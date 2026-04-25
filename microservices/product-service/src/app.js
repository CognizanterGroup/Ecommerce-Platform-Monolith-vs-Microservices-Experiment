const express = require('express');
const { createMetricsMiddleware } = require('../../../shared/middleware/metrics');
const { createLogger }            = require('../../../shared/middleware/logger');
const { MessageBroker }           = require('../../../shared/messaging/broker');
const authMiddleware              = require('../../../shared/middleware/auth');
const ProductController           = require('./controllers/productController');
const InventoryService            = require('./services/inventoryService');

class App {
  constructor() {
    this.app    = express();
    this.logger = createLogger('product-service');
    this.broker = new MessageBroker();
    const { middleware, metricsHandler } = createMetricsMiddleware('product');
    this.app.use(middleware);
    this.app.use(express.json());
    this._setRoutes(authMiddleware, metricsHandler);
  }

  _setRoutes(auth, metricsHandler) {
    const ctrl = new ProductController(this.logger);
    this.app.post('/products',     auth, (req, res) => ctrl.create(req, res));
    this.app.get('/products',      auth, (req, res) => ctrl.list(req, res));
    this.app.get('/products/:id',  auth, (req, res) => ctrl.getById(req, res));
    this.app.put('/products/:id',  auth, (req, res) => ctrl.update(req, res));
    this.app.delete('/products/:id', auth, (req, res) => ctrl.remove(req, res));
    this.app.get('/metrics',       metricsHandler);
    this.app.get('/health',        (_, res) => res.json({ status: 'ok', service: 'product' }));
  }

  async start() {
    await this.broker.connect();
    const inventoryService = new InventoryService(this.broker, this.logger);
    await inventoryService.startConsuming();

    const port = parseInt(process.env.PORT || '3001');
    this.server = this.app.listen(port, () =>
      this.logger.info(`Product service listening on port ${port}`)
    );
    return this;
  }

  stop() { this.server?.close(); }
  getApp() { return this.app; }
}

module.exports = App;
