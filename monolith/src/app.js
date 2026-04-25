const express = require('express');
const { createMetricsMiddleware } = require('../../shared/middleware/metrics');
const { createLogger }            = require('../../shared/middleware/logger');
const authMiddleware              = require('../../shared/middleware/auth');

const authRoutes    = require('./modules/auth/authRoutes');
const productRoutes = require('./modules/product/productRoutes');
const cartRoutes    = require('./modules/cart/cartRoutes');
const orderRoutes   = require('./modules/order/orderRoutes');

class App {
  constructor() {
    this.app    = express();
    this.logger = createLogger('monolith');
    const { middleware, metricsHandler } = createMetricsMiddleware('monolith');
    this.app.use(middleware);
    this.app.use(express.json());
    this._setRoutes(authMiddleware, metricsHandler);
  }

  _setRoutes(auth, metricsHandler) {
    this.app.use('/auth',     authRoutes);
    this.app.use('/products', auth, productRoutes);
    this.app.use('/cart',     auth, cartRoutes);
    this.app.use('/orders',   auth, orderRoutes);
    this.app.get('/metrics',  metricsHandler);
    this.app.get('/health',   (_, res) => res.json({ status: 'ok', service: 'monolith' }));
  }

  start() {
    const port = parseInt(process.env.PORT || '4000');
    this.server = this.app.listen(port, () =>
      this.logger.info(`Monolith listening on port ${port}`)
    );
    return this;
  }

  stop() { this.server?.close(); }
  getApp() { return this.app; }
}

module.exports = App;
