const Redis = require('ioredis');

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  retryStrategy: (times) => Math.min(times * 100, 3000),
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false,
});

redis.on('error',   (err) => console.error('[redis] Error:', err.message));
redis.on('connect', ()    => console.log('[redis] Connected'));
redis.on('ready',   ()    => console.log('[redis] Ready'));

module.exports = redis;
