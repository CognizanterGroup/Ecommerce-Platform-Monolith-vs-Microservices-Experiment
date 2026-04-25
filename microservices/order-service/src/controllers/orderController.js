class OrderController {
  constructor(orderService, logger) {
    this.service = orderService;
    this.logger  = logger;
  }

  async create(req, res) {
    try {
      const order = await this.service.createOrder({
        userId: req.user.sub,
        items:  req.body.items,
      });
      res.status(201).json(order);
    } catch (err) {
      this.logger.error('create order error', { message: err.message });
      res.status(err.status || 500).json({ error: err.message });
    }
  }

  async getById(req, res) {
    try {
      const order = await this.service.getOrder(req.params.id);
      if (!order) return res.status(404).json({ error: 'Order not found' });
      res.json(order);
    } catch (err) {
      this.logger.error('get order error', { message: err.message });
      res.status(500).json({ error: 'Failed to get order' });
    }
  }

  async listByUser(req, res) {
    try {
      const orders = await this.service.getUserOrders(req.user.sub);
      res.json(orders);
    } catch (err) {
      this.logger.error('list orders error', { message: err.message });
      res.status(500).json({ error: 'Failed to list orders' });
    }
  }
}

module.exports = OrderController;
