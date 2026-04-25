const pool = require('../../../../shared/db/pg');

class OrderRepository {
  async create({ userId, items }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        "INSERT INTO orders (user_id, status) VALUES ($1, 'CREATED') RETURNING *",
        [userId]
      );
      const order = rows[0];
      for (const item of items) {
        await client.query(
          'INSERT INTO order_items (order_id, product_id, quantity) VALUES ($1, $2, $3)',
          [order.id, item.productId, item.quantity]
        );
      }
      await client.query('COMMIT');
      return order;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async updateStatus(id, status) {
    const { rows } = await pool.query(
      'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );
    return rows[0] || null;
  }

  async findById(id) {
    const { rows: orders } = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
    if (!orders[0]) return null;
    const { rows: items } = await pool.query(
      'SELECT product_id, quantity FROM order_items WHERE order_id = $1',
      [id]
    );
    return { ...orders[0], items };
  }

  async findByUser(userId) {
    const { rows } = await pool.query(
      'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    return rows;
  }
}

module.exports = OrderRepository;
