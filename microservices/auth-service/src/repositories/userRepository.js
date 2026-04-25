const pool = require('../../../../shared/db/pg');

class UserRepository {
  async findByEmail(email) {
    const { rows } = await pool.query(
      'SELECT id, email, password_hash FROM users WHERE email = $1',
      [email.toLowerCase()]
    );
    return rows[0] || null;
  }

  async findById(id) {
    const { rows } = await pool.query(
      'SELECT id, email FROM users WHERE id = $1',
      [id]
    );
    return rows[0] || null;
  }

  async create({ email, passwordHash }) {
    const { rows } = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email',
      [email.toLowerCase(), passwordHash]
    );
    return rows[0];
  }
}

module.exports = UserRepository;
