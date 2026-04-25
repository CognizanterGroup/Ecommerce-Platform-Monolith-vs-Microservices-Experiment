const express = require('express');
const { createMetricsMiddleware } = require('../../../shared/middleware/metrics');
const { createLogger }            = require('../../../shared/middleware/logger');
const AuthController              = require('./controllers/authController');

class App {
  constructor() {
    this.app    = express();
    this.logger = createLogger('auth-service');
    const { middleware, metricsHandler } = createMetricsMiddleware('auth');
    this.app.use(middleware);
    this.app.use(express.json());
    this._setRoutes(metricsHandler);
  }

  _setRoutes(metricsHandler) {
    const ctrl = new AuthController(this.logger);
    this.app.post('/auth/register', (req, res) => ctrl.register(req, res));
    this.app.post('/auth/login',    (req, res) => ctrl.login(req, res));
    this.app.get('/auth/validate',  (req, res) => ctrl.validate(req, res));
    this.app.get('/metrics',        metricsHandler);
    this.app.get('/health',         (_, res) => res.json({ status: 'ok', service: 'auth' }));
  }

  start() {
    const port = parseInt(process.env.PORT || '3000');
    this.server = this.app.listen(port, () =>
      this.logger.info(`Auth service listening on port ${port}`)
    );
    return this;
  }

  stop() { this.server?.close(); }
  getApp() { return this.app; }
}

module.exports = App;
