const { Router } = require('express');
const ProductService = require('./productService');

const router  = Router();
const service = new ProductService();

router.post('/', async (req, res) => {
  try { res.status(201).json(await service.create(req.body)); }
  catch (err) { res.status(err.status || 500).json({ error: err.message }); }
});

router.get('/', async (req, res) => {
  try { res.json(await service.list()); }
  catch { res.status(500).json({ error: 'Failed to list products' }); }
});

router.get('/:id', async (req, res) => {
  try {
    const p = await service.getById(req.params.id);
    if (!p) return res.status(404).json({ error: 'Product not found' });
    res.json(p);
  } catch { res.status(500).json({ error: 'Failed to get product' }); }
});

router.put('/:id', async (req, res) => {
  try {
    const p = await service.update(req.params.id, req.body);
    if (!p) return res.status(404).json({ error: 'Product not found' });
    res.json(p);
  } catch { res.status(500).json({ error: 'Failed to update product' }); }
});

router.delete('/:id', async (req, res) => {
  try {
    const ok = await service.remove(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Product not found' });
    res.status(204).send();
  } catch { res.status(500).json({ error: 'Failed to delete product' }); }
});

module.exports = router;
