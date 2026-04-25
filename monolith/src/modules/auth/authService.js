const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const AuthRepository = require('./authRepository');

class AuthService {
  constructor() {
    this.repo   = new AuthRepository();
    this.secret = process.env.JWT_SECRET || 'supersecretjwtkey';
  }

  async register({ email, password }) {
    if (!email || !password) throw Object.assign(new Error('email and password required'), { status: 400 });
    if (await this.repo.findByEmail(email)) throw Object.assign(new Error('Email already registered'), { status: 409 });
    const passwordHash = await bcrypt.hash(password, 10);
    return this.repo.create({ email, passwordHash });
  }

  async login({ email, password }) {
    if (!email || !password) throw Object.assign(new Error('email and password required'), { status: 400 });
    const user = await this.repo.findByEmail(email);
    if (!user) throw Object.assign(new Error('Invalid credentials'), { status: 401 });
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw Object.assign(new Error('Invalid credentials'), { status: 401 });
    const token = jwt.sign({ sub: user.id, email: user.email }, this.secret, { expiresIn: '1d' });
    return { token };
  }

  verifyToken(token) {
    return jwt.verify(token, this.secret);
  }
}

module.exports = AuthService;
