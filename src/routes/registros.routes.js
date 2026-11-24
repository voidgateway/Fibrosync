const express = require('express');
const registrosController = require('../controllers/registros.controller');

// rotas de /api/registros
const router = express.Router();

router.get('/', registrosController.listar);
router.post('/', registrosController.salvar);
router.get('/:data', registrosController.buscar);

module.exports = router;
