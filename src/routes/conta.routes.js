const express = require('express');
const pacientesController = require('../controllers/pacientes.controller');

// rotas de /api/conta: sempre a conta da sessão (exigem login; ver routes/index.js)
const router = express.Router();

router.get('/', pacientesController.buscar);
router.patch('/', pacientesController.atualizarPerfil);
router.delete('/', pacientesController.apagarConta);
router.post('/sair', pacientesController.sair);
router.post('/senha', pacientesController.trocarSenhaComAtual);
router.post('/email/link', pacientesController.reenviarLinkDeEmail);
router.get('/preferencias', pacientesController.buscarPreferencias);
router.patch('/preferencias', pacientesController.atualizarPreferencias);
router.delete('/registros', pacientesController.apagarRegistros);

module.exports = router;
