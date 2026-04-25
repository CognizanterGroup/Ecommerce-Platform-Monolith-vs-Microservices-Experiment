module.exports = {
  pg:                      require('./db/pg'),
  redis:                   require('./db/redis'),
  MessageBroker:           require('./messaging/broker').MessageBroker,
  EXCHANGES:               require('./messaging/broker').EXCHANGES,
  QUEUES:                  require('./messaging/broker').QUEUES,
  authMiddleware:          require('./middleware/auth'),
  createMetricsMiddleware: require('./middleware/metrics').createMetricsMiddleware,
  createLogger:            require('./middleware/logger').createLogger,
};
