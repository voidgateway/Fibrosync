const express = require('express');
const pagesRoutes = require('./pages.routes');

const router = express.Router();

// Rotas da API entram aqui, antes das páginas. 
// router.use('/api/auth', require('./auth.routes'));
router.use('/api/pacientes', require('./pacientes.routes'));
router.use('/api/registros', require('./registros.routes'));
router.use('/api/inicio', require('./inicio.routes'));
router.use('/api/historico', require('./historico.routes'));
router.use('/api/padroes', require('./padroes.routes'));
router.use('/api/clima', require('./clima.routes'));

router.use(pagesRoutes);

module.exports = router;
