const express = require('express');
const padroesController = require('../controllers/padroes.controller');

// rota de /api/padroes
const router = express.Router();

router.get('/', padroesController.buscar);

module.exports = router;
