const { api } = require('../helpers');

/**
 * End-to-end flow: register → login → create product → add to cart → checkout → verify order
 * This test runs against BASE_URL and validates the full user journey.
 */

describe('End-to-end user flow', () => {
  const email    = `e2e-${Date.now()}@example.com`;
  const password = 'E2eTestPass123!';
  let token;
  let productId;
  let orderId;

  it('1. registers a new user', async () => {
    const res = await api().post('/auth/register').send({ email, password });
    expect(res.status).toBe(201);
  });

  it('2. logs in and gets a token', async () => {
    const res = await api().post('/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    token = res.body.token;
  });

  it('3. creates a product', async () => {
    const res = await api()
      .post('/products')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'E2E Product', price: 25.00, stock: 20 });
    expect(res.status).toBe(201);
    productId = res.body.id;
  });

  it('4. adds the product to cart', async () => {
    const res = await api()
      .post('/cart/add')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId, quantity: 2 });
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('5. verifies cart contains the item', async () => {
    const res = await api().get('/cart').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const item = res.body.find((i) => i.productId === productId);
    expect(item).toBeDefined();
    expect(item.quantity).toBe(2);
  });

  it('6. checks out and creates an order', async () => {
    const res = await api()
      .post('/cart/checkout')
      .set('Authorization', `Bearer ${token}`);
    expect([200, 201]).toContain(res.status);
    expect(res.body).toHaveProperty('id');
    orderId = res.body.id;
  });

  it('7. cart is empty after checkout', async () => {
    const res = await api().get('/cart').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('8. order is retrievable and has valid status', async () => {
    if (!orderId) return;
    // Allow async processing time for microservices
    await new Promise((r) => setTimeout(r, 1500));
    const res = await api()
      .get(`/orders/${orderId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(orderId);
    expect(['CREATED', 'PROCESSING', 'COMPLETED']).toContain(res.body.status);
  });
});
