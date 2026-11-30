const express = require('express');
const inicioController = require('../controllers/inicio.controller');

// rota de /api/inicio
const router = express.Router();

router.get('/', inicioController.buscar);

module.exports = router;
