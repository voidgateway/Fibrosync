const pacientesService = require('../services/pacientes.service');
const sessoesService = require('../services/sessoes.service');
const { abrirSessao, fecharSessao } = require('../middlewares/sessao.middleware');

// lê a requisição e monta a resposta

function texto(valor) {
  return typeof valor === 'string' ? valor : '';
}

// POST /api/pacientes/login  { email, senha }
// confere as credenciais e abre a sessão (cookie HttpOnly; sessao.middleware.js)
function login(req, res) {
  const email = texto(req.body?.email).trim();
  const senha = texto(req.body?.senha);

  if (!email || !senha) {
    return res.status(400).json({ error: 'Informe e-mail e senha.' });
  }

  const paciente = pacientesService.autenticar(email, senha);

  if (!paciente) {
    return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
  }

  abrirSessao(res, paciente.id);
  return res.json({ paciente });
}

// POST /api/pacientes  { nome, email, senha }
// 201 com o paciente e a sessão aberta; 409 quando o e-mail já tem conta.
function cadastrar(req, res) {
  const nome = texto(req.body?.nome).trim();
  const email = texto(req.body?.email).trim();
  const senha = texto(req.body?.senha);

  if (!nome || !pacientesService.emailValido(email) || !pacientesService.senhaValida(senha)) {
    return res.status(400).json({ error: 'Confira o nome, o e-mail e as regras da senha.' });
  }

  const { paciente, erro } = pacientesService.cadastrar({ nome, email, senha });

  if (erro === 'existe') {
    return res.status(409).json({ error: 'Já existe uma conta com este e-mail.' });
  }

  avisarLinkDeEmail(req, paciente);
  abrirSessao(res, paciente.id);
  return res.status(201).json({ paciente });
}

// TODO(e-mail): sem envio de e-mail, o link de confirmar sai no terminal do servidor.
function avisarLinkDeEmail(req, paciente) {
  const token = pacientesService.criarLinkDeEmail(paciente.id);
  if (!token) return false;
  const link = `${req.protocol}://${req.get('host')}/inicio/?confirmar=${token}`;
  console.log(`[e-mail falso] link para confirmar o e-mail ${paciente.email}: ${link}`);
  return true;
}

// POST /api/conta/email/link
// 202 quando o link foi mandado de novo; 409 quando o e-mail já está confirmado.
function reenviarLinkDeEmail(req, res) {
  const paciente = pacientesService.buscarPorId(req.pacienteId);

  if (!paciente) {
    return res.status(404).json({ error: 'Paciente não encontrado.' });
  }

  if (!avisarLinkDeEmail(req, paciente)) {
    return res.status(409).json({ error: 'Este e-mail já está confirmado.' });
  }

  return res.status(202).json({ ok: true });
}

// POST /api/pacientes/email/confirmar  { token }
// 200 com o paciente; 410 quando o link venceu, já foi usado ou não existe.
function confirmarEmail(req, res) {
  const paciente = pacientesService.confirmarEmail(texto(req.body?.token));

  if (!paciente) {
    return res.status(410).json({ error: 'Este link não vale mais.' });
  }

  abrirSessao(res, paciente.id); // "Salvar e entrar"
  return res.json({ paciente });
}

// POST /api/pacientes/senha/link  { email }
// Responde 202 sempre, exista a conta ou não, para não revelar quem tem conta.
// TODO(e-mail): sem envio de e-mail, o link é escrito no terminal do servidor.
function pedirLinkDeSenha(req, res) {
  const email = texto(req.body?.email).trim();

  if (!pacientesService.emailValido(email)) {
    return res.status(400).json({ error: 'Informe um e-mail válido.' });
  }

  const token = pacientesService.criarLinkDeSenha(email);

  if (token) {
    const link = `${req.protocol}://${req.get('host')}/senha/?token=${token}`;
    console.log(`[e-mail falso] link para criar senha nova de ${email}: ${link}`);
  }

  return res.status(202).json({ ok: true });
}

// GET /api/pacientes/senha/:token
// 200 com o e-mail da conta; 410 quando o link venceu, já foi usado ou não existe.
function conferirLinkDeSenha(req, res) {
  const email = pacientesService.contaDoLink(req.params.token);

  if (!email) {
    return res.status(410).json({ error: 'Este link não vale mais.' });
  }

  return res.json({ email });
}

// POST /api/pacientes/senha  { token, senha }
function trocarSenha(req, res) {
  const token = texto(req.body?.token);
  const senha = texto(req.body?.senha);

  if (!pacientesService.senhaValida(senha)) {
    return res.status(400).json({ error: 'A senha não cumpre as regras.' });
  }

  const paciente = pacientesService.trocarSenha(token, senha);

  if (!paciente) {
    return res.status(410).json({ error: 'Este link não vale mais.' });
  }

  abrirSessao(res, paciente.id); // "Salvar e entrar"
  return res.json({ paciente });
}

// GET /api/conta  -> o paciente da sessão
function buscar(req, res) {
  const paciente = pacientesService.buscarPorId(req.pacienteId);
  if (!paciente) return res.status(404).json({ error: 'Paciente não encontrado.' });
  return res.json({ paciente });
}

// POST /api/conta/sair  -> encerra a sessão
function sair(req, res) {
  fecharSessao(req, res);
  return res.status(204).end();
}

// ---------- Perfil e Configurações (/api/conta, sempre o paciente da sessão) ----------
const idDaUrl = (req) => req.pacienteId;
// número ou null (campo opcional vazio)
const numeroOuNada = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

// PATCH /api/conta  { nome, email, nascimento, peso, altura, genero? }
// 200 com o paciente e emailMudou; 409 quando o e-mail novo já tem conta
function atualizarPerfil(req, res) {
  const id = idDaUrl(req);
  const corpo = req.body || {};
  const { paciente, emailMudou, erro } = pacientesService.atualizarPerfil(id, {
    nome: texto(corpo.nome).trim(),
    email: texto(corpo.email).trim(),
    nascimento: texto(corpo.nascimento).trim() || null,
    peso: numeroOuNada(corpo.peso),
    altura: numeroOuNada(corpo.altura),
    // sem o campo no pedido, o gênero fica como está
    genero: corpo.genero === undefined ? undefined : texto(corpo.genero).trim() || null,
  });
  if (erro === 'paciente') return res.status(404).json({ error: 'Paciente não encontrado.' });
  if (erro === 'existe') return res.status(409).json({ error: 'Já existe uma conta com este e-mail.' });
  if (erro) return res.status(400).json({ error: erro });
  if (emailMudou) avisarLinkDeEmail(req, paciente);
  return res.json({ paciente, emailMudou });
}

// POST /api/conta/senha  { atual, nova }
// 204; 403 quando a senha atual não confere; 400 quando a nova não cumpre as regras
function trocarSenhaComAtual(req, res) {
  const id = idDaUrl(req);
  const { erro } = pacientesService.trocarSenhaComAtual(id, texto(req.body?.atual), texto(req.body?.nova));
  if (erro === 'paciente') return res.status(404).json({ error: 'Paciente não encontrado.' });
  if (erro === 'atual') return res.status(403).json({ error: 'A senha atual não confere.' });
  if (erro === 'regras') return res.status(400).json({ error: 'A senha nova não cumpre as regras.' });
  return res.status(204).end();
}

// GET /api/conta/preferencias
function buscarPreferencias(req, res) {
  const id = idDaUrl(req);
  const paciente = pacientesService.buscarPorId(id);
  if (!paciente) return res.status(404).json({ error: 'Paciente não encontrado.' });
  return res.json({ preferencias: pacientesService.preferencias(paciente) });
}

// PATCH /api/conta/preferencias  { lembrete?: { ligado?, hora? }, clima?: { ligado?, cidade? } }
function atualizarPreferencias(req, res) {
  const id = idDaUrl(req);
  const { preferencias, erro } = pacientesService.atualizarPreferencias(id, req.body || {});
  if (erro === 'paciente') return res.status(404).json({ error: 'Paciente não encontrado.' });
  if (erro) return res.status(400).json({ error: erro });
  return res.json({ preferencias });
}

// DELETE /api/conta/registros  -> { apagados }
function apagarRegistros(req, res) {
  const id = idDaUrl(req);
  const apagados = pacientesService.apagarRegistros(id);
  if (apagados === null) return res.status(404).json({ error: 'Paciente não encontrado.' });
  return res.json({ apagados });
}

// DELETE /api/conta  (a conta e todos os registros; encerra as sessões dela)
function apagarConta(req, res) {
  const id = idDaUrl(req);
  if (!pacientesService.apagarConta(id)) return res.status(404).json({ error: 'Paciente não encontrado.' });
  fecharSessao(req, res);
  sessoesService.encerrarDoPaciente(id);
  return res.status(204).end();
}

module.exports = {
  atualizarPerfil,
  trocarSenhaComAtual,
  buscarPreferencias,
  atualizarPreferencias,
  apagarRegistros,
  apagarConta,
  login,
  cadastrar,
  pedirLinkDeSenha,
  conferirLinkDeSenha,
  trocarSenha,
  reenviarLinkDeEmail,
  confirmarEmail,
  buscar,
  sair,
};
