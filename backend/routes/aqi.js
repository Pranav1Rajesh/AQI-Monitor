const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', (req, res) => {
  const data = db.prepare(
    'SELECT * FROM aqi ORDER BY timestamp DESC'
  ).all();
  res.json(data);
});

module.exports = router;
