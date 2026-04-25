const client = require('prom-client');

function createMetricsMiddleware(serviceName) {
  const register = new client.Registry();
  client.collectDefaultMetrics({ register, prefix: `${serviceName}_` });

  const httpDuration = new client.Histogram({
    name:       `${serviceName}_http_request_duration_seconds`,
    help:       'HTTP request duration in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets:    [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
    registers:  [register],
  });

  const httpRequests = new client.Counter({
    name:       `${serviceName}_http_requests_total`,
    help:       'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code'],
    registers:  [register],
  });

  const httpErrors = new client.Counter({
    name:       `${serviceName}_http_errors_total`,
    help:       'Total number of HTTP 5xx errors',
    labelNames: ['method', 'route'],
    registers:  [register],
  });

  function middleware(req, res, next) {
    const start = Date.now();
    const end = httpDuration.startTimer({ method: req.method, route: req.path });
    res.on('finish', () => {
      const route = req.route ? req.route.path : req.path;
      const labels = { method: req.method, route, status_code: String(res.statusCode) };
      end({ route, status_code: String(res.statusCode) });
      httpRequests.inc(labels);
      if (res.statusCode >= 500) {
        httpErrors.inc({ method: req.method, route });
      }
    });
    next();
  }

  async function metricsHandler(req, res) {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  }

  return { middleware, metricsHandler, register };
}

module.exports = { createMetricsMiddleware };
