const crypto = require('node:crypto');
const pacientesRepository = require('../repositories/pacientes.repository');
const registrosRepository = require('../repositories/registros.repository');

// regras de negócio dos pacientes

// as mesmas regras da lista que a tela mostra (public/assets/js/entrada.js)
const REGRAS_SENHA = [
  (senha) => senha.length >= 8,
  (senha) => /[A-ZÀ-Ý]/.test(senha),
  (senha) => /\d/.test(senha),
  (senha) => /[^A-Za-zÀ-ÿ0-9\s]/.test(senha),
];

function senhaValida(senha) {
  return REGRAS_SENHA.every((regra) => regra(senha));
}

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

// devolve o paciente (sem a senha) se as credenciais baterem, senão null
function autenticar(email, senha) {
  const paciente = pacientesRepository.buscarPorEmail(email);

  if (!paciente || paciente.senha !== senha) {
    return null;
  }

  return semSenha(paciente);
}

// devolve o paciente (sem a senha) ou null
function buscarPorId(id) {
  const paciente = pacientesRepository.buscarPorId(id);
  return paciente ? semSenha(paciente) : null;
}

// devolve { paciente } ou { erro: 'existe' }
function cadastrar({ nome, email, senha }) {
  if (pacientesRepository.buscarPorEmail(email)) {
    return { erro: 'existe' };
  }

  return { paciente: semSenha(pacientesRepository.criar({ nome, email, senha })) };
}

// ---------- recuperar a senha ----------
// TODO(e-mail): sem envio de e-mail, o link sai no terminal do servidor.
// os tokens ficam só em memória: reiniciar o servidor invalida os links.
const VALIDADE_DO_LINK = 60 * 60 * 1000; // 1 hora, como diz a tela
const links = new Map(); // token -> { id, expira }

// devolve o token, ou null quando não existe conta com o e-mail ou o e-mail não foi confirmado
// ("Sem a confirmação, não dá para recuperar a senha", aviso do Início, 24/11/2026).
// A resposta da API é a mesma nos dois casos, para não revelar quem tem conta.
function criarLinkDeSenha(email) {
  const paciente = pacientesRepository.buscarPorEmail(email);
  if (!paciente || paciente.emailConfirmado === false) return null;

  const token = crypto.randomBytes(24).toString('base64url');
  links.set(token, { id: paciente.id, expira: Date.now() + VALIDADE_DO_LINK });
  return token;
}

// devolve o e-mail da conta do link, ou null se ele não vale mais
function contaDoLink(token) {
  const link = links.get(token);

  if (!link || link.expira < Date.now()) {
    links.delete(token);
    return null;
  }

  const paciente = pacientesRepository.buscarPorId(link.id);
  return paciente ? paciente.email : null;
}

// devolve o paciente (sem a senha), ou null se o link não vale mais
function trocarSenha(token, senha) {
  if (!contaDoLink(token)) return null;

  const { id } = links.get(token);
  links.delete(token); // cada link serve uma vez
  return semSenha(pacientesRepository.atualizarSenha(id, senha));
}

// ---------- confirmar o e-mail ----------
// TODO(e-mail): como na senha, o link sai no terminal do servidor e os tokens ficam só em memória.
// A confirmação não bloqueia nada: o Início só lembra de confirmar (gosto.md, 18/11/2026).
const VALIDADE_DA_CONFIRMACAO = 7 * 24 * 60 * 60 * 1000; // 7 dias
const confirmacoes = new Map(); // token -> { id, expira }

// devolve o token, ou null quando a conta não existe ou já está confirmada
function criarLinkDeEmail(id) {
  const paciente = pacientesRepository.buscarPorId(id);
  if (!paciente || paciente.emailConfirmado !== false) return null;

  const token = crypto.randomBytes(24).toString('base64url');
  confirmacoes.set(token, { id, expira: Date.now() + VALIDADE_DA_CONFIRMACAO });
  return token;
}

// devolve o paciente (sem a senha), ou null se o link não vale mais
function confirmarEmail(token) {
  const link = confirmacoes.get(token);
  confirmacoes.delete(token); // cada link serve uma vez

  if (!link || link.expira < Date.now()) return null;
  return semSenha(pacientesRepository.confirmarEmail(link.id));
}

// ---------- perfil (redesign, Perfil de 18/11/2026) ----------
// Nome e e-mail obrigatórios; nascimento, peso e altura opcionais ("Tudo opcional").
// Gênero (03/12/2026) opcional: uma das opções da tela ou o que a pessoa escrever em "Outro" (até 40 letras).
// Trocar o e-mail pede confirmar o novo (o link sai no terminal, como no cadastro).
const dataValida = (t) => /^\d{4}-\d{2}-\d{2}$/.test(t) && new Date(`${t}T00:00:00Z`).toISOString().slice(0, 10) === t;

// devolve a mensagem do primeiro problema, ou null
function problemaNoPerfil(dados, hoje = new Date()) {
  if (!dados.nome) return 'Escreva o seu nome.';
  if (!emailValido(dados.email)) return 'Confira o e-mail, como nome@email.com.';
  if (dados.nascimento !== null && (!dataValida(dados.nascimento) || dados.nascimento > hoje.toISOString().slice(0, 10) || dados.nascimento < '1900-01-01')) {
    return 'Confira a data de nascimento.';
  }
  if (dados.peso !== null && !(typeof dados.peso === 'number' && dados.peso >= 20 && dados.peso <= 400)) return 'Confira o peso, em kg.';
  if (dados.altura !== null && !(Number.isInteger(dados.altura) && dados.altura >= 50 && dados.altura <= 250)) return 'Confira a altura, em cm.';
  if (dados.genero !== null && dados.genero !== undefined && !(typeof dados.genero === 'string' && dados.genero.length <= 40)) return 'Confira o gênero: até 40 letras.';
  return null;
}

// devolve { paciente, emailMudou } ou { erro: 'paciente' | 'existe' | <mensagem> }
function atualizarPerfil(id, dados) {
  const atual = pacientesRepository.buscarPorId(id);
  if (!atual) return { erro: 'paciente' };
  const mensagem = problemaNoPerfil(dados);
  if (mensagem) return { erro: mensagem };

  const emailMudou = dados.email.toLowerCase() !== atual.email.toLowerCase();
  if (emailMudou && pacientesRepository.buscarPorEmail(dados.email)) return { erro: 'existe' };

  const campos = { nome: dados.nome, email: dados.email, nascimento: dados.nascimento, peso: dados.peso, altura: dados.altura };
  if (dados.genero !== undefined) campos.genero = dados.genero;
  if (emailMudou) campos.emailConfirmado = false;
  return { paciente: semSenha(pacientesRepository.atualizar(id, campos)), emailMudou };
}

// devolve { paciente } ou { erro: 'paciente' | 'atual' | 'regras' }
function trocarSenhaComAtual(id, atual, nova) {
  const paciente = pacientesRepository.buscarPorId(id);
  if (!paciente) return { erro: 'paciente' };
  if (paciente.senha !== atual) return { erro: 'atual' };
  if (!senhaValida(nova)) return { erro: 'regras' };
  return { paciente: semSenha(pacientesRepository.atualizarSenha(id, nova)) };
}

// ---------- preferências (Configurações: lembrete e clima) ----------
// tema e reduzir movimento ficam no navegador (tema.js), porque valem para o aparelho
const PREFERENCIAS_PADRAO = { lembrete: { ligado: false, hora: '20:00' }, clima: { ligado: false, cidade: '' } };

function preferencias(paciente) {
  const p = paciente.preferencias || {};
  return {
    lembrete: { ...PREFERENCIAS_PADRAO.lembrete, ...p.lembrete },
    clima: { ...PREFERENCIAS_PADRAO.clima, ...p.clima },
  };
}

// muda só o que vier; devolve as preferências, ou { erro }
function atualizarPreferencias(id, mudancas) {
  const paciente = pacientesRepository.buscarPorId(id);
  if (!paciente) return { erro: 'paciente' };
  const prefs = preferencias(paciente);
  const l = mudancas.lembrete || {};
  const c = mudancas.clima || {};
  if (l.ligado !== undefined && typeof l.ligado !== 'boolean') return { erro: 'Confira o lembrete.' };
  if (l.hora !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(l.hora)) return { erro: 'Confira o horário do lembrete.' };
  if (c.ligado !== undefined && typeof c.ligado !== 'boolean') return { erro: 'Confira o clima.' };
  if (c.cidade !== undefined && (typeof c.cidade !== 'string' || c.cidade.trim().length > 80)) return { erro: 'Confira a cidade.' };
  Object.assign(prefs.lembrete, l);
  Object.assign(prefs.clima, c, c.cidade !== undefined ? { cidade: c.cidade.trim() } : {});
  pacientesRepository.atualizar(id, { preferencias: prefs });
  return { preferencias: prefs };
}

// ---------- apagar (Configurações › Apagar, sempre com confirmação na tela) ----------
// devolve quantos registros foram apagados, ou null se o paciente não existe
function apagarRegistros(id) {
  if (!pacientesRepository.buscarPorId(id)) return null;
  return registrosRepository.apagarPorPaciente(id);
}

function apagarConta(id) {
  if (!pacientesRepository.buscarPorId(id)) return false;
  registrosRepository.apagarPorPaciente(id);
  return pacientesRepository.apagar(id);
}

// ---------- foto de perfil (03/12/2026) ----------
// Por ora só vem dos mocks (campo "foto", uma URL); enviar foto ainda não existe.
// Só endereços http(s): nada de javascript: ou data: dentro do src.
function fotoDe(paciente) {
  const foto = paciente && typeof paciente.foto === 'string' ? paciente.foto.trim() : '';
  return /^https?:\/\/\S+$/i.test(foto) ? foto : null;
}

// a senha nunca sai do servidor
function semSenha(paciente) {
  const { senha, ...resto } = paciente;
  return resto;
}

module.exports = {
  autenticar,
  buscarPorId,
  cadastrar,
  criarLinkDeSenha,
  contaDoLink,
  trocarSenha,
  criarLinkDeEmail,
  confirmarEmail,
  senhaValida,
  emailValido,
  atualizarPerfil,
  trocarSenhaComAtual,
  preferencias,
  atualizarPreferencias,
  apagarRegistros,
  apagarConta,
  fotoDe,
};
