const { EXCHANGES, QUEUES } = require('../../../../shared/messaging/broker');
const OrderRepository = require('../repositories/orderRepository');

const TRANSITIONS = {
  CREATED:    ['PROCESSING'],
  PROCESSING: ['COMPLETED', 'FAILED'],
};

class OrderService {
  constructor(broker, logger) {
    this.repo   = new OrderRepository();
    this.broker = broker;
    this.logger = logger;
  }

  canTransition(from, to) {
    return (TRANSITIONS[from] || []).includes(to);
  }

  async createOrder({ userId, items }) {
    if (!items || !items.length) {
      throw Object.assign(new Error('items are required'), { status: 400 });
    }
    const order = await this.repo.create({ userId, items });
    await this.broker.publish(EXCHANGES.ORDERS, 'order.created', {
      orderId: order.id, userId, items,
    });
    this.logger.info('order created', { orderId: order.id });
    return order;
  }

  async startConsuming() {
    await this.broker.subscribe(QUEUES.ORDER_CREATED, (payload) =>
      this._onOrderCreated(payload)
    );
    await this.broker.subscribe(QUEUES.ORDER_COMPLETED, ({ orderId }) =>
      this._onOrderCompleted(orderId)
    );
    await this.broker.subscribe(QUEUES.ORDER_FAILED, ({ orderId, reason }) =>
      this._onOrderFailed(orderId, reason)
    );
    this.logger.info('Order consumers started');
  }

  async _onOrderCreated({ orderId, items }) {
    const order = await this.repo.findById(orderId);
    if (!order || !this.canTransition(order.status, 'PROCESSING')) return;
    await this.repo.updateStatus(orderId, 'PROCESSING');
    for (const item of items) {
      await this.broker.publish(EXCHANGES.PRODUCTS, 'inventory.update', {
        orderId, productId: item.productId, quantity: item.quantity,
      });
    }
    this.logger.info('order processing', { orderId });
  }

  async _onOrderCompleted(orderId) {
    const order = await this.repo.findById(orderId);
    if (!order || !this.canTransition(order.status, 'COMPLETED')) return;
    await this.repo.updateStatus(orderId, 'COMPLETED');
    this.logger.info('order completed', { orderId });
  }

  async _onOrderFailed(orderId, reason) {
    const order = await this.repo.findById(orderId);
    if (!order || !this.canTransition(order.status, 'FAILED')) return;
    await this.repo.updateStatus(orderId, 'FAILED');
    this.logger.warn('order failed', { orderId, reason });
  }

  async getOrder(id) { return this.repo.findById(id); }
  async getUserOrders(userId) { return this.repo.findByUser(userId); }
}

module.exports = OrderService;
