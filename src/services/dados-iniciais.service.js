const inicioService = require('./inicio.service');
const historicoService = require('./historico.service');
const padroesService = require('./padroes.service');
const registrosService = require('./registros.service');
const pacientesService = require('./pacientes.service');
const climaService = require('./clima.service');

// Dados que já vão dentro do HTML das telas do app (30/11/2026): a tela nasce cheia, sem cards vazios
// esperando a API, e a troca de página vai de uma tela pronta para outra.
// A chave é exatamente o endereço que a página buscaria; a resposta é a mesma da API.
// O sessao.js da página responde essas buscas na hora; as outras vão à API normalmente.
// Se uma chave não bater (ex.: a data do navegador difere da do servidor), a página só busca na API.

function padroes(pacienteId, query) {
  let periodo = { tipo: '30' };
  if (['7', '30', '90'].includes(query.periodo)) periodo = { tipo: query.periodo };
  const ano = Number(query.ano);
  const mes = Number(query.mes);
  if (query.periodo === 'mes' && ano && mes >= 1 && mes <= 12) periodo = { tipo: 'mes', ano, mes };
  const chave = `/api/padroes?periodo=${periodo.tipo}${periodo.tipo === 'mes' ? `&ano=${ano}&mes=${mes}` : ''}`;
  return { [chave]: padroesService.montar(pacienteId, periodo) };
}

function registro(pacienteId, query) {
  const hoje = registrosService.dataLocal(new Date());
  const pedida = typeof query.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.data) && query.data <= hoje ? query.data : hoje;
  return { [`/api/registros/${pedida}`]: { registro: registrosService.buscar(pacienteId, pedida) } };
}

const conta = (id) => ({ paciente: pacientesService.buscarPorId(id) });

const POR_PAGINA = {
  inicio: (id) => ({ '/api/inicio': inicioService.montar(id) }),
  historico: (id) => ({ '/api/historico': historicoService.montar(id) }),
  padroes,
  registro,
  perfil: (id) => ({ '/api/conta': conta(id), '/api/historico': historicoService.montar(id) }),
  configuracoes: (id) => ({
    '/api/conta': conta(id),
    '/api/conta/preferencias': { preferencias: pacientesService.preferencias(pacientesService.buscarPorId(id)) },
    '/api/historico': historicoService.montar(id),
    '/api/clima/cidades': climaService.listarCidades(),
  }),
};

// { 'endereço da API': resposta } para a página, ou null
function montar(pagina, pacienteId, query) {
  const montarDados = POR_PAGINA[pagina];
  return montarDados ? montarDados(pacienteId, query || {}) : null;
}

module.exports = { montar };
