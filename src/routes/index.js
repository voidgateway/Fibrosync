const express = require('express');
const pagesRoutes = require('./pages.routes');
const { lerSessao, exigirSessaoNaApi } = require('../middlewares/sessao.middleware');

const router = express.Router();

// Rotas da API entram aqui, antes das páginas. 
// router.use('/api/auth', require('./auth.routes'));
// toda requisição sabe quem entrou (req.pacienteId), inclusive as páginas
router.use(lerSessao);

router.use('/api/pacientes', require('./pacientes.routes'));
router.use('/api/clima', require('./clima.routes'));
// daqui para baixo, só com login (401 sem sessão)
router.use('/api/conta', exigirSessaoNaApi, require('./conta.routes'));
router.use('/api/registros', exigirSessaoNaApi, require('./registros.routes'));
router.use('/api/inicio', exigirSessaoNaApi, require('./inicio.routes'));
router.use('/api/historico', exigirSessaoNaApi, require('./historico.routes'));
router.use('/api/padroes', exigirSessaoNaApi, require('./padroes.routes'));

router.use(pagesRoutes);

module.exports = router;
