const AuthService = require('../services/authService');

class AuthController {
  constructor(logger) {
    this.service = new AuthService();
    this.logger  = logger;
  }

  async register(req, res) {
    try {
      const result = await this.service.register(req.body);
      res.status(201).json(result);
    } catch (err) {
      this.logger.warn('register error', { message: err.message });
      res.status(err.status || 400).json({ error: err.message });
    }
  }

  async login(req, res) {
    try {
      const result = await this.service.login(req.body);
      res.json(result);
    } catch (err) {
      this.logger.warn('login error', { message: err.message });
      res.status(err.status || 400).json({ error: err.message });
    }
  }

  async validate(req, res) {
    const header = req.headers['authorization'];
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing token' });
    }
    try {
      const payload = this.service.verifyToken(header.slice(7));
      res.json({ valid: true, user: payload });
    } catch {
      res.status(401).json({ valid: false, error: 'Invalid or expired token' });
    }
  }
}

module.exports = AuthController;
