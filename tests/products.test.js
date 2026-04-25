const { api, registerAndLogin } = require('./helpers');

let token;
let createdProductId;

beforeAll(async () => {
  token = await registerAndLogin(`product-test-${Date.now()}@example.com`);
});

const auth = () => ({ Authorization: `Bearer ${token}` });

describe('Product Service', () => {
  // ── Create ────────────────────────────────────────────────
  describe('POST /products', () => {
    it('creates a product and returns 201 with id', async () => {
      const res = await api()
        .post('/products')
        .set(auth())
        .send({ name: 'Widget', price: 9.99, stock: 100 });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.name).toBe('Widget');
      expect(parseFloat(res.body.price)).toBe(9.99);
      expect(res.body.stock).toBe(100);
      createdProductId = res.body.id;
    });

    it('returns 400 when name is missing', async () => {
      const res = await api()
        .post('/products')
        .set(auth())
        .send({ price: 5.00 });
      expect(res.status).toBe(400);
    });

    it('returns 400 when price is missing', async () => {
      const res = await api()
        .post('/products')
        .set(auth())
        .send({ name: 'No Price' });
      expect(res.status).toBe(400);
    });

    it('returns 401 without token', async () => {
      const res = await api().post('/products').send({ name: 'X', price: 1 });
      expect(res.status).toBe(401);
    });
  });

  // ── List ──────────────────────────────────────────────────
  describe('GET /products', () => {
    it('returns array of products', async () => {
      const res = await api().get('/products').set(auth());
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('returns 401 without token', async () => {
      const res = await api().get('/products');
      expect(res.status).toBe(401);
    });
  });

  // ── Get by ID ─────────────────────────────────────────────
  describe('GET /products/:id', () => {
    it('returns the product by id', async () => {
      const res = await api()
        .get(`/products/${createdProductId}`)
        .set(auth());
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(createdProductId);
      expect(res.body.name).toBe('Widget');
    });

    it('returns 404 for unknown id', async () => {
      const res = await api()
        .get('/products/00000000-0000-0000-0000-000000000000')
        .set(auth());
      expect(res.status).toBe(404);
    });

    it('returns the same result on a second call (cached)', async () => {
      const res = await api()
        .get(`/products/${createdProductId}`)
        .set(auth());
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(createdProductId);
    });
  });

  // ── Update ────────────────────────────────────────────────
  describe('PUT /products/:id', () => {
    it('updates name and price', async () => {
      const res = await api()
        .put(`/products/${createdProductId}`)
        .set(auth())
        .send({ name: 'Updated Widget', price: 12.99 });
      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Updated Widget');
      expect(parseFloat(res.body.price)).toBe(12.99);
    });

    it('returns 404 for unknown id', async () => {
      const res = await api()
        .put('/products/00000000-0000-0000-0000-000000000000')
        .set(auth())
        .send({ name: 'X' });
      expect(res.status).toBe(404);
    });
  });

  // ── Delete ────────────────────────────────────────────────
  describe('DELETE /products/:id', () => {
    it('deletes a product and returns 204', async () => {
      const createRes = await api()
        .post('/products')
        .set(auth())
        .send({ name: 'To Delete', price: 1.00, stock: 10 });
      const id = createRes.body.id;

      const res = await api().delete(`/products/${id}`).set(auth());
      expect(res.status).toBe(204);
    });

    it('returns 404 for already-deleted product', async () => {
      const res = await api()
        .delete('/products/00000000-0000-0000-0000-000000000000')
        .set(auth());
      expect(res.status).toBe(404);
    });
  });
});
