const redis = require('../../../../shared/db/redis');
const axios = require('axios');
const CircuitBreaker = require('opossum');

const cartKey  = (userId) => `cart:${userId}`;
const CART_TTL = 86400;

async function _callOrderService(payload) {
  const url = process.env.ORDER_SERVICE_URL || 'http://order-service:3002';
  const { data } = await axios.post(`${url}/orders`, { items: payload.items }, {
    headers: { Authorization: `Bearer ${payload.token}` },
    timeout: 5000,
  });
  return data;
}

const breaker = new CircuitBreaker(_callOrderService, {
  timeout:                  5000,
  errorThresholdPercentage: 50,
  resetTimeout:             30000,
  name:                     'cart->order',
});

breaker.on('open',     () => console.warn('[cart] Circuit OPEN — order-service unavailable'));
breaker.on('halfOpen', () => console.info('[cart] Circuit HALF-OPEN — probing order-service'));
breaker.on('close',    () => console.info('[cart] Circuit CLOSED — order-service recovered'));

class CartService {
  async get(userId) {
    const data = await redis.get(cartKey(userId));
    return data ? JSON.parse(data) : [];
  }

  async add(userId, { productId, quantity }) {
    if (!productId || !quantity || quantity <= 0) {
      throw Object.assign(new Error('productId and positive quantity required'), { status: 400 });
    }
    const cart = await this.get(userId);
    const existing = cart.find((i) => i.productId === productId);
    if (existing) {
      existing.quantity += parseInt(quantity);
    } else {
      cart.push({ productId, quantity: parseInt(quantity) });
    }
    await redis.setex(cartKey(userId), CART_TTL, JSON.stringify(cart));
    return cart;
  }

  async remove(userId, { productId }) {
    if (!productId) throw Object.assign(new Error('productId required'), { status: 400 });
    const cart = (await this.get(userId)).filter((i) => i.productId !== productId);
    await redis.setex(cartKey(userId), CART_TTL, JSON.stringify(cart));
    return cart;
  }

  async clear(userId) {
    await redis.del(cartKey(userId));
  }

  async checkout(userId, token) {
    const items = await this.get(userId);
    if (!items.length) {
      throw Object.assign(new Error('Cart is empty'), { status: 400 });
    }
    const order = await breaker.fire({ items, token });
    await redis.del(cartKey(userId));
    return order;
  }
}

module.exports = CartService;
