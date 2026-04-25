const { Router } = require('express');
const AuthService = require('./authService');

const router  = Router();
const service = new AuthService();

router.post('/register', async (req, res) => {
  try {
    const result = await service.register(req.body);
    res.status(201).json(result);
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const result = await service.login(req.body);
    res.json(result);
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

router.get('/validate', (req, res) => {
  const header = req.headers['authorization'];
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing token' });
  try {
    const payload = service.verifyToken(header.slice(7));
    res.json({ valid: true, user: payload });
  } catch {
    res.status(401).json({ valid: false, error: 'Invalid or expired token' });
  }
});

module.exports = router;
