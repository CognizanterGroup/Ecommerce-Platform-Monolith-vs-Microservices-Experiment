const ProductService = require('../services/productService');

class ProductController {
  constructor(logger) {
    this.service = new ProductService();
    this.logger  = logger;
  }

  async create(req, res) {
    try {
      const product = await this.service.create(req.body);
      res.status(201).json(product);
    } catch (err) {
      this.logger.warn('create product error', { message: err.message });
      res.status(err.status || 500).json({ error: err.message });
    }
  }

  async list(req, res) {
    try {
      const products = await this.service.list();
      res.json(products);
    } catch (err) {
      this.logger.error('list products error', { message: err.message });
      res.status(500).json({ error: 'Failed to list products' });
    }
  }

  async getById(req, res) {
    try {
      const product = await this.service.getById(req.params.id);
      if (!product) return res.status(404).json({ error: 'Product not found' });
      res.json(product);
    } catch (err) {
      this.logger.error('get product error', { message: err.message });
      res.status(500).json({ error: 'Failed to get product' });
    }
  }

  async update(req, res) {
    try {
      const product = await this.service.update(req.params.id, req.body);
      if (!product) return res.status(404).json({ error: 'Product not found' });
      res.json(product);
    } catch (err) {
      this.logger.error('update product error', { message: err.message });
      res.status(500).json({ error: 'Failed to update product' });
    }
  }

  async remove(req, res) {
    try {
      const deleted = await this.service.remove(req.params.id);
      if (!deleted) return res.status(404).json({ error: 'Product not found' });
      res.status(204).send();
    } catch (err) {
      this.logger.error('delete product error', { message: err.message });
      res.status(500).json({ error: 'Failed to delete product' });
    }
  }
}

module.exports = ProductController;
