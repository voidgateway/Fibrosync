const env = require('../config/env');
const sessoesService = require('../services/sessoes.service');
const pacientesService = require('../services/pacientes.service');

// Sessão por cookie (29/11/2026).
// - fibrosync_sessao: o token, HttpOnly (o JavaScript da página não lê).
// - fibrosync_paciente: só o id, legível pela página, para nomear o que ela guarda no navegador
//   (rascunho, 👍/👎, lembrete). Ele não dá acesso a nada: a API usa só a sessão.

const COOKIE = 'fibrosync_sessao';
const COOKIE_ID = 'fibrosync_paciente';

function lerCookies(req) {
  const cookies = {};
  (req.headers.cookie || '').split(';').forEach((par) => {
    const i = par.indexOf('=');
    if (i > 0) cookies[par.slice(0, i).trim()] = decodeURIComponent(par.slice(i + 1).trim());
  });
  return cookies;
}

function atributos(httpOnly, maxAge) {
  return [
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
    httpOnly ? 'HttpOnly' : '',
    env.NODE_ENV === 'production' ? 'Secure' : '',
  ].filter(Boolean).join('; ');
}

// em toda requisição: req.pacienteId fica com o paciente da sessão (ou null)
function lerSessao(req, res, next) {
  const token = lerCookies(req)[COOKIE];
  const pacienteId = sessoesService.buscar(token);
  // sessão de uma conta que não existe mais vale como sem sessão
  req.pacienteId = pacienteId && pacientesService.buscarPorId(pacienteId) ? pacienteId : null;
  req.tokenDaSessao = req.pacienteId ? token : null;
  next();
}

function abrirSessao(res, pacienteId) {
  const segundos = Math.floor(sessoesService.VALIDADE / 1000);
  res.append('Set-Cookie', `${COOKIE}=${sessoesService.criar(pacienteId)}; ${atributos(true, segundos)}`);
  res.append('Set-Cookie', `${COOKIE_ID}=${pacienteId}; ${atributos(false, segundos)}`);
}

function fecharSessao(req, res) {
  if (req.tokenDaSessao) sessoesService.encerrar(req.tokenDaSessao);
  res.append('Set-Cookie', `${COOKIE}=; ${atributos(true, 0)}`);
  res.append('Set-Cookie', `${COOKIE_ID}=; ${atributos(false, 0)}`);
}

// rotas da API que precisam de alguém logado: 401 sem sessão
function exigirSessaoNaApi(req, res, next) {
  if (!req.pacienteId) return res.status(401).json({ error: 'Entre na sua conta para continuar.' });
  return next();
}

module.exports = { lerSessao, abrirSessao, fecharSessao, exigirSessaoNaApi };
