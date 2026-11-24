const pacientesService = require('./pacientes.service');
const registrosRepository = require('../repositories/registros.repository');

// regras do registro do dia (redesign, bloco B de 14/11/2026):
// - um registro por dia, editável; só a dor é obrigatória;
// - várias medidas de dor no mesmo dia, cada uma com a hora (a dor do dia é a maior);
// - preencher ou editar só até 7 dias atrás; depois disso o dia fica só para leitura.

const DIAS_EDITAVEIS = 7;

// os mesmos ids e nomes de public/assets/js/componentes/corpo-regioes.js
const NOMES_DAS_REGIOES = {
  'cabeca': 'Cabeça', 'pescoco': 'Pescoço', 'ombro-d': 'Ombro direito', 'ombro-e': 'Ombro esquerdo',
  'braco-d': 'Braço direito', 'braco-e': 'Braço esquerdo', 'mao-d': 'Mão direita', 'mao-e': 'Mão esquerda',
  'peito': 'Peito e abdômen', 'costas': 'Costas, parte alta', 'lombar': 'Lombar', 'quadril': 'Quadril',
  'coxa-d': 'Coxa direita', 'coxa-e': 'Coxa esquerda', 'joelho-d': 'Joelho direito', 'joelho-e': 'Joelho esquerdo',
  'pe-d': 'Pé direito', 'pe-e': 'Pé esquerdo',
};
const REGIOES = Object.keys(NOMES_DAS_REGIOES);
const HUMORES = ['Bem', 'Calma', 'Com cansaço', 'Com ansiedade', 'Triste', 'Com irritação', 'Não sei'];
const ACORDOU = ['bem', 'mais-ou-menos', 'mal'];
const MAX_OBSERVACAO = 2000;

// ---------- datas (AAAA-MM-DD, sem depender do fuso do servidor) ----------
function dataLocal(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function dataValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === texto;
}

function diasEntre(de, ate) {
  return Math.round((new Date(`${ate}T00:00:00Z`) - new Date(`${de}T00:00:00Z`)) / 86400000);
}

// 'futuro' | 'editavel' | 'leitura'
function situacaoDoDia(data, hoje = new Date()) {
  const dias = diasEntre(data, dataLocal(hoje));
  if (dias < 0) return 'futuro';
  return dias <= DIAS_EDITAVEIS ? 'editavel' : 'leitura';
}

// ---------- validação ----------
const inteiro = (valor, min, max) => Number.isInteger(valor) && valor >= min && valor <= max;
const hora = (valor) => typeof valor === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor);
const horaOuNada = (valor) => valor === null || hora(valor);

function validarDor(dor) {
  if (!Array.isArray(dor) || dor.length === 0 || dor.length > 24) return false;
  return dor.every((medida) => medida && inteiro(medida.valor, 0, 10) && horaOuNada(medida.hora));
}

function validarRegioes(regioes) {
  if (!regioes || typeof regioes !== 'object' || Array.isArray(regioes)) return false;
  return Object.entries(regioes).every(([id, valor]) => REGIOES.includes(id) && inteiro(valor, 0, 10));
}

function validarHumor(humor) {
  if (!Array.isArray(humor) || new Set(humor).size !== humor.length) return false;
  if (!humor.every((item) => HUMORES.includes(item))) return false;
  return !(humor.includes('Não sei') && humor.length > 1); // "Não sei" vale sozinho
}

function validarSono(sono) {
  if (sono === null) return true;
  if (!sono || typeof sono !== 'object') return false;
  const { horas, acordou, deitou, levantou, acordes } = sono;
  const horasOk = horas === null || (typeof horas === 'number' && horas >= 0 && horas <= 16 && Number.isInteger(horas * 2));
  return horasOk
    && (acordou === null || ACORDOU.includes(acordou))
    && horaOuNada(deitou) && horaOuNada(levantou)
    && (acordes === null || inteiro(acordes, 0, 20));
}

// devolve a mensagem do primeiro problema, ou null
function problema(corpo) {
  if (!validarDor(corpo.dor)) return 'Informe a dor: um número de 0 a 10 em cada medida.';
  if (!validarRegioes(corpo.regioes)) return 'Confira as regiões do corpo.';
  if (!validarHumor(corpo.humor)) return 'Confira o humor.';
  if (!validarSono(corpo.sono)) return 'Confira o sono.';
  if (!(corpo.cansaco === null || inteiro(corpo.cansaco, 0, 10))) return 'Informe o cansaço de 0 a 10.';
  if (typeof corpo.observacao !== 'string' || corpo.observacao.length > MAX_OBSERVACAO) return 'Confira a observação.';
  return null;
}

// medidas sem hora (registros antigos) vêm antes; depois, em ordem de hora
function ordenarMedidas(dor) {
  return [...dor].sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
}

// ---------- casos de uso ----------
// a dor do dia é a maior medida
function dorDoDia(registro) {
  return Math.max(...registro.dor.map((medida) => medida.valor));
}

function listar(pacienteId, de, ate) {
  return registrosRepository
    .listarPorPaciente(pacienteId)
    .filter((registro) => registro.data >= de && registro.data <= ate);
}

function buscar(pacienteId, data) {
  return registrosRepository.buscarPorData(pacienteId, data);
}

// devolve { registro, criado } ou { erro: 'paciente' | 'data' | 'futuro' | 'leitura' | <mensagem> }
function salvar(corpo, hoje = new Date()) {
  if (!pacientesService.buscarPorId(corpo.pacienteId)) return { erro: 'paciente' };
  if (!dataValida(corpo.data)) return { erro: 'data' };

  const situacao = situacaoDoDia(corpo.data, hoje);
  if (situacao !== 'editavel') return { erro: situacao };

  const mensagem = problema(corpo);
  if (mensagem) return { erro: 'invalido', mensagem };

  return registrosRepository.salvar({
    pacienteId: corpo.pacienteId,
    data: corpo.data,
    dor: ordenarMedidas(corpo.dor),
    regioes: corpo.regioes,
    humor: corpo.humor,
    sono: corpo.sono,
    cansaco: corpo.cansaco,
    observacao: corpo.observacao.trim(),
    salvoEm: hoje.toISOString(),
  });
}

module.exports = {
  DIAS_EDITAVEIS,
  NOMES_DAS_REGIOES,
  dataLocal,
  dataValida,
  situacaoDoDia,
  dorDoDia,
  listar,
  buscar,
  salvar,
};
