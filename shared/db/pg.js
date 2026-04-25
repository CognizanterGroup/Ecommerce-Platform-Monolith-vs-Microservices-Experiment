const { Pool } = require('pg');

const pool = new Pool({
  host:     process.env.PGHOST     || 'localhost',
  port:     parseInt(process.env.PGPORT || '5432'),
  database: process.env.PGDATABASE || 'ecommerce',
  user:     process.env.PGUSER     || 'ecommerce',
  password: process.env.PGPASSWORD || 'ecommerce_pass',
  max:      parseInt(process.env.PG_POOL_MAX || '10'),
  idleTimeoutMillis:      30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('[pg] Unexpected error on idle client:', err.message);
});

module.exports = pool;
