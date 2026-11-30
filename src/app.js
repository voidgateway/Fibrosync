const express = require('express');
const { ASSETS_DIR } = require('./config/paths');
const routes = require('./routes');
const notFound = require('./middlewares/not-found.middleware');
const errorHandler = require('./middlewares/error.middleware');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Assets compartilhados (tokens, componentes, ícones e marca).
// As páginas usam ../../assets/... (relativo à pasta da página no disco).
// Servidas em /<pagina>/, esse caminho sobe até a raiz e vira /assets/...
// Ícones e marca mudam pouco: cache de um dia, sem perguntar de novo ao servidor a cada página.
// Eles entram por mask-image, que não segura a pintura; com max-age=0 apareciam depois do resto
// (e depois da troca de página). Trocou um ícone? Ctrl+F5 no navegador.
const CACHE_LONGO = /[\\/](icones|marca)[\\/]/;
app.use('/assets', express.static(ASSETS_DIR, {
  setHeaders(res, filePath) {
    if (CACHE_LONGO.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=86400');
  },
}));

app.use(routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
