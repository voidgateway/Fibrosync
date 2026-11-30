const pacientesService = require('./pacientes.service');
const registrosService = require('./registros.service');
const padroesService = require('./padroes.service');
const registrosRepository = require('../repositories/registros.repository');

// O Início (redesign, 17/11/2026): hoje, a semana (dor do dia e sono), um achado de Padrões,
// onde mais doeu, o que a pessoa anotou e as sugestões. O servidor junta os dados; a tela desenha.

const PERIODO_DOS_ACHADOS = 30; // o período padrão de Padrões (bloco C)
const NOTAS = 3;
const REGIOES_NO_INICIO = 3;

function somarDias(data, dias) {
  const resultado = new Date(`${data}T00:00:00Z`);
  resultado.setUTCDate(resultado.getUTCDate() + dias);
  return resultado.toISOString().slice(0, 10);
}

function media(valores) {
  if (valores.length === 0) return null;
  return Math.round((valores.reduce((soma, v) => soma + v, 0) / valores.length) * 10) / 10;
}

const horasDeSono = (r) => (r.sono && r.sono.horas !== null && r.sono.horas !== undefined ? r.sono.horas : null);

// os 7 dias que terminam em "fim", um item por dia (dia sem registro = dor e sono null)
function semana(porData, fim) {
  return Array.from({ length: 7 }, (_, i) => {
    const data = somarDias(fim, i - 6);
    const r = porData.get(data);
    return { data, dor: r ? registrosService.dorDoDia(r) : null, sono: r ? horasDeSono(r) : null };
  });
}

// regiões em mais dias nos últimos 7 dias, com o número de dias
function ondeMaisDoeu(registros) {
  const dias = {};
  registros.forEach((r) => Object.keys(r.regioes).forEach((id) => { dias[id] = (dias[id] || 0) + 1; }));
  return Object.entries(dias)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, REGIOES_NO_INICIO)
    .map(([regiao, n]) => ({ regiao, nome: registrosService.NOMES_DAS_REGIOES[regiao], dias: n }));
}

// "hoje" é parâmetro para os testes não dependerem da data atual
function montar(pacienteId, hoje = new Date()) {
  const paciente = pacientesService.buscarPorId(pacienteId);
  if (!paciente) return null;

  const dia = registrosService.dataLocal(hoje);
  const todos = registrosRepository.listarPorPaciente(pacienteId).filter((r) => r.data <= dia);
  const porData = new Map(todos.map((r) => [r.data, r]));
  const entre = (de, ate) => todos.filter((r) => r.data >= de && r.data <= ate);

  const estaSemana = entre(somarDias(dia, -6), dia);
  const semanaPassada = entre(somarDias(dia, -13), somarDias(dia, -7));
  const doPeriodo = entre(somarDias(dia, -(PERIODO_DOS_ACHADOS - 1)), dia);

  return {
    paciente: {
      id: paciente.id,
      nome: paciente.nome,
      email: paciente.email,
      // contas antigas do mock não têm o campo: contam como confirmadas
      emailConfirmado: paciente.emailConfirmado !== false,
    },
    hoje: dia,
    registroDeHoje: porData.get(dia) || null,
    primeiroRegistro: todos.length ? todos[0].data : null,
    diasRegistrados: todos.length,
    semana: semana(porData, dia),
    dorMediaSemanaPassada: media(semanaPassada.map(registrosService.dorDoDia)),
    achados: {
      diasNoPeriodo: doPeriodo.length,
      faltam: Math.max(0, padroesService.MINIMO_DE_DIAS - doPeriodo.length),
      lista: padroesService.achados(doPeriodo, { clima: pacientesService.preferencias(paciente).clima.ligado }),
    },
    ondeMaisDoeu: ondeMaisDoeu(estaSemana),
    notas: todos
      .filter((r) => r.observacao)
      .slice(-NOTAS)
      .reverse()
      .map((r) => ({ data: r.data, texto: r.observacao })),
  };
}

module.exports = { montar };
