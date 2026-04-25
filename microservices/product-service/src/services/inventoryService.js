const pool = require('../../../../shared/db/pg');
const redis = require('../../../../shared/db/redis');
const { QUEUES, EXCHANGES } = require('../../../../shared/messaging/broker');

const cacheKey = (id) => `product:${id}`;

class InventoryService {
  constructor(broker, logger) {
    this.broker = broker;
    this.logger = logger;
  }

  async startConsuming() {
    await this.broker.subscribe(QUEUES.INVENTORY_UPDATE, (payload) =>
      this._handleInventoryUpdate(payload)
    );
    this.logger.info('Inventory consumer started');
  }

  async _handleInventoryUpdate({ orderId, productId, quantity }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        'UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id, stock',
        [quantity, productId]
      );

      if (!rows[0]) {
        await client.query('ROLLBACK');
        this.logger.warn('Insufficient stock', { orderId, productId, quantity });
        await this.broker.publish(EXCHANGES.ORDERS, 'order.failed', { orderId, reason: 'Insufficient stock' });
        return;
      }

      await client.query('COMMIT');
      await redis.del(cacheKey(productId));
      this.logger.info('Inventory updated', { orderId, productId, newStock: rows[0].stock });
      await this.broker.publish(EXCHANGES.ORDERS, 'order.completed', { orderId });
    } catch (err) {
      await client.query('ROLLBACK');
      this.logger.error('Inventory update failed', { orderId, err: err.message });
      await this.broker.publish(EXCHANGES.ORDERS, 'order.failed', { orderId, reason: err.message });
    } finally {
      client.release();
    }
  }
}

module.exports = InventoryService;
