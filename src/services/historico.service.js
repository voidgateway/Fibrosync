const pacientesService = require('./pacientes.service');
const registrosService = require('./registros.service');
const registrosRepository = require('../repositories/registros.repository');

// O Histórico (redesign, 17/11/2026): rever dias passados no mês, abrir um dia e buscar nas
// anotações. O servidor manda todos os registros até hoje (um por dia, poucos por ano); a tela
// monta o mês, a tabela e a busca a partir deles.

// "hoje" é parâmetro para os testes não dependerem da data atual
function montar(pacienteId, hoje = new Date()) {
  const paciente = pacientesService.buscarPorId(pacienteId);
  if (!paciente) return null;

  const dia = registrosService.dataLocal(hoje);
  const registros = registrosRepository.listarPorPaciente(pacienteId).filter((r) => r.data <= dia);

  return {
    hoje: dia,
    diasEditaveis: registrosService.DIAS_EDITAVEIS,
    primeiroRegistro: registros.length ? registros[0].data : null,
    registros,
  };
}

module.exports = { montar };
