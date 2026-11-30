const express = require('express');
const historicoController = require('../controllers/historico.controller');

// rota de /api/historico
const router = express.Router();

router.get('/', historicoController.buscar);

module.exports = router;
