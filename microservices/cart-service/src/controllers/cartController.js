const CartService = require('../services/cartService');

class CartController {
  constructor(logger) {
    this.service = new CartService();
    this.logger  = logger;
  }

  async get(req, res) {
    try {
      const cart = await this.service.get(req.user.sub);
      res.json(cart);
    } catch (err) {
      res.status(500).json({ error: 'Failed to get cart' });
    }
  }

  async add(req, res) {
    try {
      const cart = await this.service.add(req.user.sub, req.body);
      res.json(cart);
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  }

  async remove(req, res) {
    try {
      const cart = await this.service.remove(req.user.sub, req.body);
      res.json(cart);
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  }

  async clear(req, res) {
    try {
      await this.service.clear(req.user.sub);
      res.status(204).send();
    } catch (err) {
      res.status(500).json({ error: 'Failed to clear cart' });
    }
  }

  async checkout(req, res) {
    try {
      const token = req.headers['authorization']?.slice(7);
      const order = await this.service.checkout(req.user.sub, token);
      res.status(201).json(order);
    } catch (err) {
      this.logger.error('checkout error', { message: err.message });
      if (err.message?.includes('circuit') || err.code === 'ECIRCUITBREAKER') {
        return res.status(503).json({ error: 'Order service unavailable' });
      }
      res.status(err.status || 500).json({ error: err.message });
    }
  }
}

module.exports = CartController;
