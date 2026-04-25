const redis = require('../../../../shared/db/redis');
const ProductRepository = require('../repositories/productRepository');

const CACHE_TTL = 3600;
const cacheKey  = (id) => `product:${id}`;

class ProductService {
  constructor() {
    this.repo = new ProductRepository();
  }

  async list() {
    return this.repo.findAll();
  }

  async getById(id) {
    const key = cacheKey(id);
    const cached = await redis.get(key);
    if (cached) return JSON.parse(cached);

    const product = await this.repo.findById(id);
    if (product) await redis.setex(key, CACHE_TTL, JSON.stringify(product));
    return product;
  }

  async create(data) {
    if (!data.name || data.price === undefined) {
      throw Object.assign(new Error('name and price are required'), { status: 400 });
    }
    return this.repo.create(data);
  }

  async update(id, fields) {
    const product = await this.repo.update(id, fields);
    if (product) await redis.del(cacheKey(id));
    return product;
  }

  async remove(id) {
    const deleted = await this.repo.delete(id);
    if (deleted) await redis.del(cacheKey(id));
    return deleted;
  }
}

module.exports = ProductService;
