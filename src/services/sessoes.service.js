const crypto = require('node:crypto');

// Sessões de quem entrou: um token aleatório no cookie, o paciente guardado aqui no servidor.
// Ficam só em memória: reiniciar o servidor desloga todo mundo (decidido em 29/11/2026).
// A validade se renova a cada uso: quem usa o app não é deslogado no meio ("nada expira enquanto preenche").

const VALIDADE = 30 * 24 * 60 * 60 * 1000; // 30 dias sem usar
const sessoes = new Map(); // token -> { pacienteId, expira }

function criar(pacienteId) {
  const token = crypto.randomBytes(32).toString('base64url');
  sessoes.set(token, { pacienteId, expira: Date.now() + VALIDADE });
  return token;
}

// devolve o pacienteId da sessão, ou null se ela não existe ou venceu
function buscar(token) {
  const sessao = token ? sessoes.get(token) : null;
  if (!sessao) return null;
  if (sessao.expira < Date.now()) {
    sessoes.delete(token);
    return null;
  }
  sessao.expira = Date.now() + VALIDADE;
  return sessao.pacienteId;
}

function encerrar(token) {
  sessoes.delete(token);
}

// ao apagar a conta: encerra as sessões dela em todos os aparelhos
function encerrarDoPaciente(pacienteId) {
  sessoes.forEach((sessao, token) => {
    if (sessao.pacienteId === pacienteId) sessoes.delete(token);
  });
}

module.exports = { VALIDADE, criar, buscar, encerrar, encerrarDoPaciente };
