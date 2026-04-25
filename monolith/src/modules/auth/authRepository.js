const pool = require('../../../../shared/db/pg');

class AuthRepository {
  async findByEmail(email) {
    const { rows } = await pool.query(
      'SELECT id, email, password_hash FROM users WHERE email = $1',
      [email.toLowerCase()]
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

module.exports = AuthRepository;
