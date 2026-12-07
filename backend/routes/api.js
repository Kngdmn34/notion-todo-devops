const express = require('express');
const router = express.Router();

router.get('/status', (req, res) => {
  res.json({ message: 'API v1 is active' });
});

module.exports = router;
