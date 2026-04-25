const redis = require('../../../../shared/db/redis');

const cartKey  = (userId) => `cart:${userId}`;
const CART_TTL = 86400;

class CartService {
  async get(userId) {
    const data = await redis.get(cartKey(userId));
    return data ? JSON.parse(data) : [];
  }

  async add(userId, { productId, quantity }) {
    if (!productId || !quantity || quantity <= 0)
      throw Object.assign(new Error('productId and positive quantity required'), { status: 400 });
    const cart = await this.get(userId);
    const existing = cart.find((i) => i.productId === productId);
    if (existing) { existing.quantity += parseInt(quantity); }
    else           { cart.push({ productId, quantity: parseInt(quantity) }); }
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

  getItems(userId) { return this.get(userId); }
}

module.exports = CartService;
