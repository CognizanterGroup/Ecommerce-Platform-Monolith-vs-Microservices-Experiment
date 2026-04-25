const { Router } = require('express');
const OrderService = require('./orderService');

const router  = Router();
const service = new OrderService();

router.post('/', async (req, res) => {
  try {
    const order = await service.createOrderSync({
      userId: req.user.sub,
      items:  req.body.items,
    });
    res.status(201).json(order);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.get('/', async (req, res) => {
  try { res.json(await service.getUserOrders(req.user.sub)); }
  catch { res.status(500).json({ error: 'Failed to list orders' }); }
});

router.get('/:id', async (req, res) => {
  try {
    const order = await service.getOrder(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  } catch { res.status(500).json({ error: 'Failed to get order' }); }
});

module.exports = router;
