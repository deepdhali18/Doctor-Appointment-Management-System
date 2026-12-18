const express = require('express');
const router = express.Router();
const reasons = require('../config/reasons');
const { protect } = require('../middleware/auth');

router.get('/', protect, (req, res) => {
  res.json(reasons);
});

module.exports = router;
