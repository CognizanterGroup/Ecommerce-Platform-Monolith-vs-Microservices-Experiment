const redis = require('../../../../shared/db/redis');
const ProductRepository = require('./productRepository');

const CACHE_TTL = 3600;
const cacheKey  = (id) => `product:${id}`;

class ProductService {
  constructor() {
    this.repo = new ProductRepository();
  }

  list()  { return this.repo.findAll(); }

  async getById(id) {
    const cached = await redis.get(cacheKey(id));
    if (cached) return JSON.parse(cached);
    const p = await this.repo.findById(id);
    if (p) await redis.setex(cacheKey(id), CACHE_TTL, JSON.stringify(p));
    return p;
  }

  async create(data) {
    if (!data.name || data.price === undefined) throw Object.assign(new Error('name and price required'), { status: 400 });
    return this.repo.create(data);
  }

  async update(id, fields) {
    const p = await this.repo.update(id, fields);
    if (p) await redis.del(cacheKey(id));
    return p;
  }

  async remove(id) {
    const ok = await this.repo.delete(id);
    if (ok) await redis.del(cacheKey(id));
    return ok;
  }

  getRepo() { return this.repo; }
}

module.exports = ProductService;
