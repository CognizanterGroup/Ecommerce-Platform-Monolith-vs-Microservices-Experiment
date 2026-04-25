const express = require('express');
const { createMetricsMiddleware } = require('../../../shared/middleware/metrics');
const { createLogger }            = require('../../../shared/middleware/logger');
const authMiddleware              = require('../../../shared/middleware/auth');
const CartController              = require('./controllers/cartController');

class App {
  constructor() {
    this.app    = express();
    this.logger = createLogger('cart-service');
    const { middleware, metricsHandler } = createMetricsMiddleware('cart');
    this.app.use(middleware);
    this.app.use(express.json());
    this._setRoutes(authMiddleware, metricsHandler);
  }

  _setRoutes(auth, metricsHandler) {
    const ctrl = new CartController(this.logger);
    this.app.get('/cart',          auth, (req, res) => ctrl.get(req, res));
    this.app.post('/cart/add',     auth, (req, res) => ctrl.add(req, res));
    this.app.post('/cart/remove',  auth, (req, res) => ctrl.remove(req, res));
    this.app.delete('/cart',       auth, (req, res) => ctrl.clear(req, res));
    this.app.post('/cart/checkout', auth, (req, res) => ctrl.checkout(req, res));
    this.app.get('/metrics',       metricsHandler);
    this.app.get('/health',        (_, res) => res.json({ status: 'ok', service: 'cart' }));
  }

  start() {
    const port = parseInt(process.env.PORT || '3004');
    this.server = this.app.listen(port, () =>
      this.logger.info(`Cart service listening on port ${port}`)
    );
    return this;
  }

  stop() { this.server?.close(); }
  getApp() { return this.app; }
}

module.exports = App;
