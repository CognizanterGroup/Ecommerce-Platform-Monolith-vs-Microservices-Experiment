const { api, registerAndLogin } = require('./helpers');

let token;
let productId;

beforeAll(async () => {
  token = await registerAndLogin(`cart-test-${Date.now()}@example.com`);
  // Create a product to use in cart tests
  const res = await api()
    .post('/products')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Cart Product', price: 5.00, stock: 50 });
  productId = res.body.id;
});

const auth = () => ({ Authorization: `Bearer ${token}` });

describe('Cart Service', () => {
  // ── Get empty cart ────────────────────────────────────────
  describe('GET /cart', () => {
    it('returns empty array for new user', async () => {
      const res = await api().get('/cart').set(auth());
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it('returns 401 without token', async () => {
      const res = await api().get('/cart');
      expect(res.status).toBe(401);
    });
  });

  // ── Add items ─────────────────────────────────────────────
  describe('POST /cart/add', () => {
    it('adds a product to cart', async () => {
      const res = await api()
        .post('/cart/add')
        .set(auth())
        .send({ productId, quantity: 2 });
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].productId).toBe(productId);
      expect(res.body[0].quantity).toBe(2);
    });

    it('merges quantity when adding same product again', async () => {
      const res = await api()
        .post('/cart/add')
        .set(auth())
        .send({ productId, quantity: 3 });
      expect(res.status).toBe(200);
      expect(res.body[0].quantity).toBe(5);
    });

    it('returns 400 when productId is missing', async () => {
      const res = await api()
        .post('/cart/add')
        .set(auth())
        .send({ quantity: 1 });
      expect(res.status).toBe(400);
    });

    it('returns 400 when quantity is 0 or negative', async () => {
      const res = await api()
        .post('/cart/add')
        .set(auth())
        .send({ productId, quantity: -1 });
      expect(res.status).toBe(400);
    });
  });

  // ── Get cart with items ───────────────────────────────────
  describe('GET /cart (with items)', () => {
    it('returns cart with previously added items', async () => {
      const res = await api().get('/cart').set(auth());
      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThan(0);
    });
  });

  // ── Remove item ───────────────────────────────────────────
  describe('POST /cart/remove', () => {
    it('removes a product from cart', async () => {
      const res = await api()
        .post('/cart/remove')
        .set(auth())
        .send({ productId });
      expect(res.status).toBe(200);
      const item = res.body.find((i) => i.productId === productId);
      expect(item).toBeUndefined();
    });

    it('returns 400 when productId is missing', async () => {
      const res = await api()
        .post('/cart/remove')
        .set(auth())
        .send({});
      expect(res.status).toBe(400);
    });
  });

  // ── Checkout ──────────────────────────────────────────────
  describe('POST /cart/checkout', () => {
    it('creates an order and clears cart', async () => {
      await api().post('/cart/add').set(auth()).send({ productId, quantity: 1 });
      const res = await api().post('/cart/checkout').set(auth());
      expect([200, 201]).toContain(res.status);
      expect(res.body).toHaveProperty('id');

      const cartRes = await api().get('/cart').set(auth());
      expect(cartRes.body).toEqual([]);
    });

    it('returns 400 when cart is empty', async () => {
      const res = await api().post('/cart/checkout').set(auth());
      expect(res.status).toBe(400);
    });
  });
});
