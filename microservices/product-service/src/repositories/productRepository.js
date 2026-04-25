const pool = require('../../../../shared/db/pg');

class ProductRepository {
  async findAll() {
    const { rows } = await pool.query(
      'SELECT id, name, price, stock FROM products ORDER BY created_at DESC'
    );
    return rows;
  }

  async findById(id) {
    const { rows } = await pool.query(
      'SELECT id, name, price, stock FROM products WHERE id = $1',
      [id]
    );
    return rows[0] || null;
  }

  async create({ name, price, stock }) {
    const { rows } = await pool.query(
      'INSERT INTO products (name, price, stock) VALUES ($1, $2, $3) RETURNING id, name, price, stock',
      [name, parseFloat(price), parseInt(stock || 0)]
    );
    return rows[0];
  }

  async update(id, fields) {
    const allowed = ['name', 'price', 'stock'];
    const sets = [];
    const values = [];
    let i = 1;
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        sets.push(`${key} = $${i++}`);
        values.push(fields[key]);
      }
    }
    if (sets.length === 0) return null;
    values.push(id);
    const { rows } = await pool.query(
      `UPDATE products SET ${sets.join(', ')} WHERE id = $${i} RETURNING id, name, price, stock`,
      values
    );
    return rows[0] || null;
  }

  async delete(id) {
    const { rowCount } = await pool.query('DELETE FROM products WHERE id = $1', [id]);
    return rowCount > 0;
  }

  async decrementStock(id, quantity, client) {
    const db = client || pool;
    const { rows } = await db.query(
      `UPDATE products SET stock = stock - $1
       WHERE id = $2 AND stock >= $1
       RETURNING id, stock`,
      [quantity, id]
    );
    return rows[0] || null;
  }
}

module.exports = ProductRepository;
