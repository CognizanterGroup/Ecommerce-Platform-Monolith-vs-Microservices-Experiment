const express = require('express');
const { createMetricsMiddleware } = require('../../../shared/middleware/metrics');
const { createLogger }            = require('../../../shared/middleware/logger');
const { MessageBroker }           = require('../../../shared/messaging/broker');
const authMiddleware              = require('../../../shared/middleware/auth');
const OrderController             = require('./controllers/orderController');
const OrderService                = require('./services/orderService');

class App {
  constructor() {
    this.app    = express();
    this.logger = createLogger('order-service');
    this.broker = new MessageBroker();

    const { middleware, metricsHandler } = createMetricsMiddleware('order');
    this._metricsHandler = metricsHandler;

    this.app.use(middleware);
    this.app.use(express.json());
  }

  _setRoutes(orderService) {
    const ctrl = new OrderController(orderService, this.logger);
    this.app.post('/orders',     authMiddleware, (req, res) => ctrl.create(req, res));
    this.app.get('/orders',      authMiddleware, (req, res) => ctrl.listByUser(req, res));
    this.app.get('/orders/:id',  authMiddleware, (req, res) => ctrl.getById(req, res));
    this.app.get('/metrics',     this._metricsHandler);
    this.app.get('/health',      (_, res) => res.json({ status: 'ok', service: 'order' }));
  }

  async start() {
    await this.broker.connect();
    const orderService = new OrderService(this.broker, this.logger);
    await orderService.startConsuming();
    this._setRoutes(orderService);

    const port = parseInt(process.env.PORT || '3002');
    this.server = this.app.listen(port, () =>
      this.logger.info(`Order service listening on port ${port}`)
    );
    return this;
  }

  stop() { this.server?.close(); }
  getApp() { return this.app; }
}

module.exports = App;
