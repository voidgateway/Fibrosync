const express = require('express');
const pacientesController = require('../controllers/pacientes.controller');

// rotas públicas de /api/pacientes (criar conta, entrar, senha nova, confirmar o e-mail).
// O que é da conta de quem entrou fica em /api/conta (conta.routes.js).
const router = express.Router();

router.post('/', pacientesController.cadastrar);
router.post('/login', pacientesController.login);
router.post('/senha/link', pacientesController.pedirLinkDeSenha);
router.get('/senha/:token', pacientesController.conferirLinkDeSenha);
router.post('/senha', pacientesController.trocarSenha);
router.post('/email/confirmar', pacientesController.confirmarEmail);

module.exports = router;
