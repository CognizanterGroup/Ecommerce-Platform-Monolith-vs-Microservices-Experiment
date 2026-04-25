const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const UserRepository = require('../repositories/userRepository');

class AuthService {
  constructor() {
    this.repo   = new UserRepository();
    this.secret = process.env.JWT_SECRET || 'supersecretjwtkey';
  }

  async register({ email, password }) {
    if (!email || !password) {
      throw Object.assign(new Error('Email and password are required'), { status: 400 });
    }
    const exists = await this.repo.findByEmail(email);
    if (exists) {
      throw Object.assign(new Error('Email already registered'), { status: 409 });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.repo.create({ email, passwordHash });
    return { id: user.id, email: user.email };
  }

  async login({ email, password }) {
    if (!email || !password) {
      throw Object.assign(new Error('Email and password are required'), { status: 400 });
    }
    const user = await this.repo.findByEmail(email);
    if (!user) {
      throw Object.assign(new Error('Invalid credentials'), { status: 401 });
    }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      throw Object.assign(new Error('Invalid credentials'), { status: 401 });
    }
    const token = jwt.sign(
      { sub: user.id, email: user.email },
      this.secret,
      { expiresIn: '1d' }
    );
    return { token };
  }

  verifyToken(token) {
    return jwt.verify(token, this.secret);
  }
}

module.exports = AuthService;
