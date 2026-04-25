const { api, registerAndLogin } = require('./helpers');

const email    = `auth-test-${Date.now()}@example.com`;
const password = 'SecurePass123!';

describe('Auth Service', () => {
  // ── Register ──────────────────────────────────────────────
  describe('POST /auth/register', () => {
    it('registers a new user and returns id + email', async () => {
      const res = await api().post('/auth/register').send({ email, password });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.email).toBe(email);
    });

    it('returns 409 when email already registered', async () => {
      const res = await api().post('/auth/register').send({ email, password });
      expect(res.status).toBe(409);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 when email is missing', async () => {
      const res = await api().post('/auth/register').send({ password });
      expect(res.status).toBe(400);
    });

    it('returns 400 when password is missing', async () => {
      const res = await api().post('/auth/register').send({ email: 'x@x.com' });
      expect(res.status).toBe(400);
    });

    it('returns 400 when body is empty', async () => {
      const res = await api().post('/auth/register').send({});
      expect(res.status).toBe(400);
    });
  });

  // ── Login ─────────────────────────────────────────────────
  describe('POST /auth/login', () => {
    it('returns a JWT token on valid credentials', async () => {
      const res = await api().post('/auth/login').send({ email, password });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(typeof res.body.token).toBe('string');
      expect(res.body.token.split('.').length).toBe(3); // valid JWT structure
    });

    it('returns 401 for unknown email', async () => {
      const res = await api().post('/auth/login').send({ email: 'nobody@example.com', password });
      expect(res.status).toBe(401);
    });

    it('returns 401 for wrong password', async () => {
      const res = await api().post('/auth/login').send({ email, password: 'WrongPass!' });
      expect(res.status).toBe(401);
    });

    it('returns 400 when email is missing', async () => {
      const res = await api().post('/auth/login').send({ password });
      expect(res.status).toBe(400);
    });
  });

  // ── Validate ──────────────────────────────────────────────
  describe('GET /auth/validate', () => {
    let token;

    beforeAll(async () => {
      token = await registerAndLogin(`validate-${Date.now()}@example.com`);
    });

    it('returns valid:true with a good token', async () => {
      const res = await api()
        .get('/auth/validate')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(true);
      expect(res.body.user).toHaveProperty('sub');
    });

    it('returns 401 with no Authorization header', async () => {
      const res = await api().get('/auth/validate');
      expect(res.status).toBe(401);
    });

    it('returns 401 with a malformed token', async () => {
      const res = await api()
        .get('/auth/validate')
        .set('Authorization', 'Bearer not.a.token');
      expect(res.status).toBe(401);
    });

    it('returns 401 with a tampered token', async () => {
      const tampered = token.slice(0, -5) + 'XXXXX';
      const res = await api()
        .get('/auth/validate')
        .set('Authorization', `Bearer ${tampered}`);
      expect(res.status).toBe(401);
    });
  });
});
