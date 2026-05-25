import Product from '../models/Product.js';

export const getProducts = async (req, res) => {
  try {
    // Fix: Handle undefined category - return all products if no category specified
    const filter = req.query.category ? { category: req.query.category } : {};
    const products = await Product.find(filter);
    res.json(products);
  } catch (err) {
    console.error('getProducts failed:', err.message, {
      category: req.query.category,
      path: req.path,
      timestamp: new Date().toISOString()
    });
    res.status(500).json({ error: 'Server error' });
  }
};
