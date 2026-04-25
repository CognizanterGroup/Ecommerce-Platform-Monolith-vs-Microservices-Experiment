require('dotenv').config();
const { Pool } = require('pg');
const bcrypt   = require('bcryptjs');
const Redis    = require('ioredis');

const pool = new Pool({
  host:     process.env.PGHOST     || 'localhost',
  port:     parseInt(process.env.PGPORT || '5432'),
  database: process.env.PGDATABASE || 'ecommerce',
  user:     process.env.PGUSER     || 'ecommerce',
  password: process.env.PGPASSWORD || 'ecommerce_pass',
});

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  lazyConnect: true,
  retryStrategy: () => null, // don't retry if redis unavailable
});

const USERS = [
  { email: 'admin@ecommerce.test',   password: 'Admin123!' },
  { email: 'user1@ecommerce.test',   password: 'User1Pass!' },
  { email: 'user2@ecommerce.test',   password: 'User2Pass!' },
];

const PRODUCTS = [
  { name: 'Laptop Pro',       price: 1299.99, stock: 50 },
  { name: 'Wireless Mouse',   price: 29.99,   stock: 200 },
  { name: 'USB-C Hub',        price: 49.99,   stock: 150 },
  { name: 'Mechanical Keyboard', price: 89.99, stock: 80 },
  { name: 'Monitor 27"',      price: 349.99,  stock: 30 },
  { name: 'Webcam HD',        price: 69.99,   stock: 100 },
  { name: 'Headset Pro',      price: 129.99,  stock: 60 },
  { name: 'External SSD 1TB', price: 109.99,  stock: 75 },
  { name: 'Desk Lamp LED',    price: 24.99,   stock: 300 },
  { name: 'Cable Organizer',  price: 14.99,   stock: 500 },
];

async function seed() {
  const client = await pool.connect();
  try {
    console.log('[seed] Truncating tables...');
    await client.query('TRUNCATE order_items, orders, products, users RESTART IDENTITY CASCADE');

    console.log('[seed] Inserting users...');
    const userIds = [];
    for (const u of USERS) {
      const hash = await bcrypt.hash(u.password, 10);
      const { rows } = await client.query(
        'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id',
        [u.email, hash]
      );
      userIds.push(rows[0].id);
    }

    console.log('[seed] Inserting products...');
    const productIds = [];
    for (const p of PRODUCTS) {
      const { rows } = await client.query(
        'INSERT INTO products (name, price, stock) VALUES ($1, $2, $3) RETURNING id',
        [p.name, p.price, p.stock]
      );
      productIds.push(rows[0].id);
    }

    console.log('[seed] Inserting sample orders...');
    for (let i = 0; i < 2; i++) {
      const { rows: orderRows } = await client.query(
        "INSERT INTO orders (user_id, status) VALUES ($1, 'COMPLETED') RETURNING id",
        [userIds[i]]
      );
      const orderId = orderRows[0].id;
      await client.query(
        'INSERT INTO order_items (order_id, product_id, quantity) VALUES ($1, $2, $3)',
        [orderId, productIds[i], i + 1]
      );
    }

    console.log('[seed] Database seeded successfully.');
    console.log(`  Users:    ${USERS.length}`);
    console.log(`  Products: ${PRODUCTS.length}`);
    console.log(`  Orders:   2`);

    // Warm Redis cache
    try {
      await redis.connect();
      for (const row of (await client.query('SELECT id, name, price, stock FROM products')).rows) {
        await redis.setex(`product:${row.id}`, 3600, JSON.stringify(row));
      }
      console.log('[seed] Redis cache warmed.');
    } catch {
      console.warn('[seed] Redis not available — skipping cache warm.');
    }

  } finally {
    client.release();
    await pool.end();
    try { await redis.quit(); } catch {}
  }
}

seed().catch((err) => {
  console.error('[seed] Failed:', err.message);
  process.exit(1);
});
