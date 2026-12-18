const express = require('express');
const router = express.Router();
const { getContact, createRequest, getRequests, updateRequest } = require('../controllers/supportController');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/contact', getContact);
router.post('/requests', createRequest);
router.get('/requests', protect, adminOnly, getRequests);
router.put('/requests/:id', protect, adminOnly, updateRequest);

module.exports = router;
