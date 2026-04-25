const { Router } = require('express');
const CartService   = require('./cartService');
const OrderService  = require('../order/orderService');

const router      = Router();
const cartService = new CartService();
const orderService = new OrderService();

router.get('/', async (req, res) => {
  try { res.json(await cartService.get(req.user.sub)); }
  catch { res.status(500).json({ error: 'Failed to get cart' }); }
});

router.post('/add', async (req, res) => {
  try { res.json(await cartService.add(req.user.sub, req.body)); }
  catch (err) { res.status(err.status || 500).json({ error: err.message }); }
});

router.post('/remove', async (req, res) => {
  try { res.json(await cartService.remove(req.user.sub, req.body)); }
  catch (err) { res.status(err.status || 500).json({ error: err.message }); }
});

router.delete('/', async (req, res) => {
  try { await cartService.clear(req.user.sub); res.status(204).send(); }
  catch { res.status(500).json({ error: 'Failed to clear cart' }); }
});

router.post('/checkout', async (req, res) => {
  try {
    const items = await cartService.get(req.user.sub);
    if (!items.length) return res.status(400).json({ error: 'Cart is empty' });
    const order = await orderService.createOrderSync({ userId: req.user.sub, items });
    await cartService.clear(req.user.sub);
    res.status(201).json(order);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

module.exports = router;
