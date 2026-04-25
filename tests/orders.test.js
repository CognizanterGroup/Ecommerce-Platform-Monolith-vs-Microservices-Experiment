const { api, registerAndLogin } = require('./helpers');

let token;
let productId;
let orderId;

beforeAll(async () => {
  token = await registerAndLogin(`order-test-${Date.now()}@example.com`);
  const pRes = await api()
    .post('/products')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Order Product', price: 15.00, stock: 100 });
  productId = pRes.body.id;
});

const auth = () => ({ Authorization: `Bearer ${token}` });

describe('Order Service', () => {
  // ── Create ────────────────────────────────────────────────
  describe('POST /orders', () => {
    it('creates an order and returns 201', async () => {
      const res = await api()
        .post('/orders')
        .set(auth())
        .send({ items: [{ productId, quantity: 1 }] });
      expect([200, 201]).toContain(res.status);
      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('status');
      orderId = res.body.id;
    });

    it('returns 400 when items is empty array', async () => {
      const res = await api()
        .post('/orders')
        .set(auth())
        .send({ items: [] });
      expect(res.status).toBe(400);
    });

    it('returns 400 when items is missing', async () => {
      const res = await api()
        .post('/orders')
        .set(auth())
        .send({});
      expect(res.status).toBe(400);
    });

    it('returns 401 without token', async () => {
      const res = await api()
        .post('/orders')
        .send({ items: [{ productId, quantity: 1 }] });
      expect(res.status).toBe(401);
    });
  });

  // ── Get by ID ─────────────────────────────────────────────
  describe('GET /orders/:id', () => {
    it('retrieves an order by id', async () => {
      if (!orderId) return;
      const res = await api().get(`/orders/${orderId}`).set(auth());
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(orderId);
      expect(res.body).toHaveProperty('status');
    });

    it('returns 404 for unknown order id', async () => {
      const res = await api()
        .get('/orders/00000000-0000-0000-0000-000000000000')
        .set(auth());
      expect(res.status).toBe(404);
    });

    it('returns 401 without token', async () => {
      if (!orderId) return;
      const res = await api().get(`/orders/${orderId}`);
      expect(res.status).toBe(401);
    });
  });

  // ── List user orders ──────────────────────────────────────
  describe('GET /orders', () => {
    it('returns array of orders for authenticated user', async () => {
      const res = await api().get('/orders').set(auth());
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('returns 401 without token', async () => {
      const res = await api().get('/orders');
      expect(res.status).toBe(401);
    });
  });

  // ── Order status ──────────────────────────────────────────
  describe('Order status transitions', () => {
    it('order status is a valid state', async () => {
      if (!orderId) return;
      const res = await api().get(`/orders/${orderId}`).set(auth());
      const validStates = ['CREATED', 'PROCESSING', 'COMPLETED', 'FAILED'];
      expect(validStates).toContain(res.body.status);
    });
  });
});
