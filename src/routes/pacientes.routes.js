const express = require('express');
const pacientesController = require('../controllers/pacientes.controller');

// rotas de /api/pacientes
const router = express.Router();

router.post('/', pacientesController.cadastrar);
router.post('/login', pacientesController.login);
router.post('/senha/link', pacientesController.pedirLinkDeSenha);
router.get('/senha/:token', pacientesController.conferirLinkDeSenha);
router.post('/senha', pacientesController.trocarSenha);
router.post('/email/confirmar', pacientesController.confirmarEmail);
router.post('/:id/email/link', pacientesController.reenviarLinkDeEmail);
router.get('/:id', pacientesController.buscar);
router.patch('/:id', pacientesController.atualizarPerfil);
router.delete('/:id', pacientesController.apagarConta);
router.post('/:id/senha', pacientesController.trocarSenhaComAtual);
router.get('/:id/preferencias', pacientesController.buscarPreferencias);
router.patch('/:id/preferencias', pacientesController.atualizarPreferencias);
router.delete('/:id/registros', pacientesController.apagarRegistros);

module.exports = router;
