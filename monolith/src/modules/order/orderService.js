const pool = require('../../../../shared/db/pg');
const redis = require('../../../../shared/db/redis');
const OrderRepository   = require('./orderRepository');
const ProductRepository = require('../product/productRepository');

const cacheKey = (id) => `product:${id}`;

class OrderService {
  constructor() {
    this.orderRepo   = new OrderRepository();
    this.productRepo = new ProductRepository();
  }

  // Synchronous checkout: creates order + decrements inventory in one transaction
  async createOrderSync({ userId, items }) {
    if (!items || !items.length) throw Object.assign(new Error('items required'), { status: 400 });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: orderRows } = await client.query(
        "INSERT INTO orders (user_id, status) VALUES ($1, 'CREATED') RETURNING *",
        [userId]
      );
      const order = orderRows[0];

      for (const item of items) {
        await client.query(
          'INSERT INTO order_items (order_id, product_id, quantity) VALUES ($1, $2, $3)',
          [order.id, item.productId, item.quantity]
        );
        const { rows } = await client.query(
          'UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1 RETURNING id',
          [item.quantity, item.productId]
        );
        if (!rows[0]) {
          await client.query('ROLLBACK');
          throw Object.assign(new Error(`Insufficient stock for product ${item.productId}`), { status: 400 });
        }
        await redis.del(cacheKey(item.productId));
      }

      await client.query("UPDATE orders SET status = 'COMPLETED' WHERE id = $1", [order.id]);
      await client.query('COMMIT');

      return { ...order, status: 'COMPLETED', items };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getOrder(id)          { return this.orderRepo.findById(id); }
  async getUserOrders(userId) { return this.orderRepo.findByUser(userId); }
}

module.exports = OrderService;
