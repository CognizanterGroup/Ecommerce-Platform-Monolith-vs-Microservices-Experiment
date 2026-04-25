import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Counter, Rate } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3003';

// Custom metrics for comparison export
export const authLatency    = new Trend('auth_latency_ms',    true);
export const productLatency = new Trend('product_latency_ms', true);
export const cartLatency    = new Trend('cart_latency_ms',    true);
export const orderLatency   = new Trend('order_latency_ms',   true);
export const errorRate      = new Rate('error_rate');
export const totalRequests  = new Counter('total_requests');

export const THRESHOLDS = {
  http_req_duration:    ['p(95)<1000', 'p(99)<2000'],
  http_req_failed:      ['rate<0.05'],
  error_rate:           ['rate<0.05'],
};

// Seeded test credentials (from seed/seed.js)
const TEST_USERS = [
  { email: 'admin@ecommerce.test',   password: 'Admin123!' },
  { email: 'user1@ecommerce.test',   password: 'User1Pass!' },
  { email: 'user2@ecommerce.test',   password: 'User2Pass!' },
];

export function authenticate() {
  const user = TEST_USERS[Math.floor(Math.random() * TEST_USERS.length)];
  const res = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email: user.email, password: user.password }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  authLatency.add(res.timings.duration);
  totalRequests.add(1);
  const ok = check(res, { 'login 200': (r) => r.status === 200 });
  errorRate.add(!ok);
  return res.json('token') || null;
}

export function getProducts(token) {
  const res = http.get(`${BASE_URL}/products`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  productLatency.add(res.timings.duration);
  totalRequests.add(1);
  const ok = check(res, { 'products 200': (r) => r.status === 200 });
  errorRate.add(!ok);
  return res.json() || [];
}

export function getProduct(token, id) {
  const res = http.get(`${BASE_URL}/products/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  productLatency.add(res.timings.duration);
  totalRequests.add(1);
  const ok = check(res, { 'product/:id 200': (r) => r.status === 200 });
  errorRate.add(!ok);
  return res.json();
}

export function addToCart(token, productId, quantity = 1) {
  const res = http.post(
    `${BASE_URL}/cart/add`,
    JSON.stringify({ productId, quantity }),
    { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } }
  );
  cartLatency.add(res.timings.duration);
  totalRequests.add(1);
  const ok = check(res, { 'cart/add 200': (r) => r.status === 200 });
  errorRate.add(!ok);
}

export function checkout(token) {
  const res = http.post(
    `${BASE_URL}/cart/checkout`,
    null,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  orderLatency.add(res.timings.duration);
  totalRequests.add(1);
  const ok = check(res, { 'checkout 201': (r) => [200, 201].includes(r.status) });
  errorRate.add(!ok);
  return res.json();
}

export function createOrder(token, productId) {
  const res = http.post(
    `${BASE_URL}/orders`,
    JSON.stringify({ items: [{ productId, quantity: 1 }] }),
    { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } }
  );
  orderLatency.add(res.timings.duration);
  totalRequests.add(1);
  const ok = check(res, { 'order 201': (r) => [200, 201].includes(r.status) });
  errorRate.add(!ok);
}

/**
 * Mixed traffic function implementing the required distribution:
 * 40% product reads, 20% auth, 25% cart, 15% orders
 */
export function mixedTraffic(token, products) {
  const roll = Math.random();

  if (roll < 0.40) {
    // 40% product reads
    if (products && products.length > 0) {
      const p = products[Math.floor(Math.random() * products.length)];
      getProduct(token, p.id);
    } else {
      getProducts(token);
    }
  } else if (roll < 0.60) {
    // 20% auth (validate token)
    http.get(`${BASE_URL}/auth/validate`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    totalRequests.add(1);
  } else if (roll < 0.85) {
    // 25% cart operations
    if (products && products.length > 0) {
      const p = products[Math.floor(Math.random() * products.length)];
      addToCart(token, p.id, 1);
    }
  } else {
    // 15% orders
    if (products && products.length > 0) {
      const p = products[Math.floor(Math.random() * products.length)];
      createOrder(token, p.id);
    }
  }
  sleep(0.1);
}
