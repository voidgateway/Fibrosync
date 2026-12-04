const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const dadosIniciaisService = require('../services/dados-iniciais.service');
const pacientesService = require('../services/pacientes.service');
const { VIEWS_DIR } = require('../config/paths');
const notFound = require('../middlewares/not-found.middleware');
const { fecharSessao } = require('../middlewares/sessao.middleware');

const router = express.Router();

// views/404 só deve aparecer como resposta de erro. Acessada direto,
// responde com status 404 em vez de 200 (evita "soft 404").
// Só o HTML é bloqueado: o /404/style.css continua sendo servido.
router.get(['/404', '/404/index.html'], notFound);

// ---------- endereços antigos (até 29/11/2026) -> novos, com 301 ----------
// a busca (?…) vai junto; style.css e script.js antigos não precisam (as páginas novas não os pedem)
const ANTIGOS = {
  'landing-page': '',
  dashboard: 'inicio',
  'registro-diario': 'registro',
  'perfil-usuario': 'perfil',
  configuracao: 'configuracoes',
  'login-paciente': 'entrar',
  cadastro: 'criar-conta',
  trocar_senha: 'senha',
  landing: '', // a pasta da landing não é um endereço: ela abre em /
};
Object.keys(ANTIGOS).forEach((antigo) => {
  router.get([`/${antigo}`, `/${antigo}/`, `/${antigo}/index.html`], (req, res) => {
    const busca = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
    res.redirect(301, `/${ANTIGOS[antigo] ? `${ANTIGOS[antigo]}/` : ''}${busca}`);
  });
});

// ---------- foto de perfil na barra lateral (03/12/2026) ----------
// Com foto, o item "Perfil" troca o ícone pela foto; sem foto (ou se ela não carregar), fica o ícone.
// Vai no HTML, como os dados iniciais: a barra nasce pronta e não pisca na troca de página.
const ICONE_PERFIL = '<span class="icone" style="--icone: url(../../assets/icones/perfil.svg)" aria-hidden="true"></span>';
function comFotoNaBarra(html, pacienteId) {
  const foto = pacientesService.fotoDe(pacientesService.buscarPorId(pacienteId));
  if (!foto) return html;
  const atributo = foto.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const img = `<img class="barra-foto" src="${atributo}" alt="" onerror="this.previousElementSibling.hidden=false;this.remove()">`;
  return html.replace(ICONE_PERFIL, `${ICONE_PERFIL.replace('<span ', '<span hidden ')}${img}`);
}

// ---------- sessão nas páginas ----------
// as telas do app exigem login; sem ele, vão para Entrar e voltam depois (?volta=)
const DO_APP = ['inicio', 'registro', 'historico', 'padroes', 'perfil', 'configuracoes'];
router.get(DO_APP.flatMap((p) => [`/${p}/`, `/${p}/index.html`]), (req, res, next) => {
  if (!req.pacienteId) return res.redirect(302, `/entrar/?volta=${encodeURIComponent(req.originalUrl)}`);
  // não guardar a página: depois de Sair, o voltar do navegador não mostra os dados
  res.setHeader('Cache-Control', 'no-store');
  // a tela já vai com os dados dentro (dados-iniciais.service.js): nasce cheia, sem esperar a API
  const pagina = req.path.split('/')[1];
  return fs.readFile(path.join(VIEWS_DIR, pagina, 'index.html'), 'utf8', (erro, html) => {
    if (erro) return next(erro);
    const dados = dadosIniciaisService.montar(pagina, req.pacienteId, req.query);
    // "<" escapado: nenhum texto do usuário fecha o <script> nem abre comentário
    const json = JSON.stringify(dados).replace(/</g, '\\u003c');
    const bloco = `<script type="application/json" id="dados-iniciais">${json}</script>\n`;
    return res.type('html').send(comFotoNaBarra(html.replace('</head>', `${bloco}</head>`), req.pacienteId));
  });
});
// quem já entrou não precisa de Entrar nem de Criar conta
router.get(['/entrar/', '/entrar/index.html', '/criar-conta/', '/criar-conta/index.html'], (req, res, next) => {
  if (req.pacienteId) return res.redirect(302, '/inicio/');
  return next();
});
// Sair: encerra a sessão e vai para Entrar (um link comum, funciona sem JS)
router.get(['/sair', '/sair/'], (req, res) => {
  fecharSessao(req, res);
  res.redirect(302, '/entrar/');
});

// ---------- a landing abre em / ----------
// Ela usa caminhos relativos (style.css, ../criar-conta/, ../../assets/…). Servida em /, eles
// viram /style.css, /criar-conta/ e /assets/…; por isso os arquivos da pasta dela são servidos na raiz.
router.use(express.static(path.join(VIEWS_DIR, 'landing')));

// Cada pasta em public/views vira uma página:
//   /                -> public/views/landing/index.html
//   /entrar/         -> public/views/entrar/index.html
//   /criar-conta/    -> public/views/criar-conta/index.html
//   /senha/          -> public/views/senha/index.html (esqueci a senha, veja o e-mail, senha nova)
//   /inicio/         -> public/views/inicio/index.html
//   /registro/       -> public/views/registro/index.html
//   /historico/      -> public/views/historico/index.html
//   /padroes/        -> public/views/padroes/index.html
//   /perfil/         -> public/views/perfil/index.html
//   /configuracoes/  -> public/views/configuracoes/index.html
//   /termos/         -> public/views/termos/index.html
//   /privacidade/    -> public/views/privacidade/index.html
// Os style.css e script.js de cada pasta são servidos junto.
router.use(express.static(VIEWS_DIR));

module.exports = router;
