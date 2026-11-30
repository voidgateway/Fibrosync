const pacientesService = require('./pacientes.service');
const registrosService = require('./registros.service');
const registrosRepository = require('../repositories/registros.repository');

// Achados: o que andou junto com a dor (redesign, bloco C de 14/11/2026, e protótipo de Padrões).
// - só com 7 dias registrados no período; cada grupo comparado precisa de pelo menos 3 dias;
// - o achado compara a dor média dos dias com a condição contra a dos outros dias e só conta
//   com 1 ponto ou mais de diferença;
// - abaixo de 14 dias a frase é mais leve ("pode ser que…");
// - achados parecidos (mesmo lado e 70% ou mais dos mesmos dias) viram um só, o mais forte;
// - sempre "andou junto", nunca "causou".
// O achado de chuva só entra com o clima ligado (Configurações › Clima) e usa o clima guardado
// em cada registro; dia sem clima fica fora dos dois grupos.

const MINIMO_DE_DIAS = 7;
const DIAS_FIRMES = 14;
const MINIMO_POR_GRUPO = 3;
const DIFERENCA_MINIMA = 1;
const PARECIDOS = 0.7;

const sono = (r) => (r.sono && r.sono.horas !== null && r.sono.horas !== undefined ? r.sono.horas : null);

// cond devolve true/false, ou null quando o dia não tem o dado (fica fora dos dois grupos)
const CANDIDATOS = [
  {
    id: 'sono-curto', lado: 'piora', condicao: 'depois de noites com menos de 6 h',
    cond: (r) => (sono(r) === null ? null : sono(r) < 6),
    frase: 'Nos dias depois de noites com menos de 6 h de sono, a dor foi maior.',
    leve: 'Pode ser que a dor seja maior nos dias depois de noites com menos de 6 h de sono.',
  },
  {
    id: 'cansaco-alto', lado: 'piora', condicao: 'com cansaço 7 ou mais',
    cond: (r) => (r.cansaco === null ? null : r.cansaco >= 7),
    frase: 'Nos dias com cansaço 7 ou mais, a dor foi maior.',
    leve: 'Pode ser que a dor seja maior nos dias com cansaço 7 ou mais.',
  },
  {
    id: 'humor-cansaco', lado: 'piora', condicao: 'com o humor “Com cansaço”',
    cond: (r) => (r.humor.length === 0 ? null : r.humor.includes('Com cansaço')),
    frase: 'Nos dias em que você marcou o humor “Com cansaço”, a dor foi maior.',
    leve: 'Pode ser que a dor seja maior nos dias em que você marca o humor “Com cansaço”.',
  },
  {
    id: 'chuva', lado: 'piora', condicao: 'de chuva', clima: true,
    cond: (r) => (r.clima ? r.clima.tipo === 'chuva' : null),
    frase: 'Nos dias de chuva, a dor foi maior.',
    leve: 'Pode ser que a dor seja maior nos dias de chuva.',
  },
  {
    id: 'sono-bom', lado: 'melhora', condicao: 'depois de noites de 7 h ou mais',
    cond: (r) => (sono(r) === null ? null : sono(r) >= 7),
    frase: 'Nos dias depois de noites de 7 h ou mais, a dor foi menor.',
    leve: 'Pode ser que a dor seja menor nos dias depois de noites de 7 h ou mais.',
  },
  {
    id: 'humor-bem', lado: 'melhora', condicao: 'com o humor “Calma” ou “Bem”',
    cond: (r) => (r.humor.length === 0 ? null : r.humor.some((h) => h === 'Calma' || h === 'Bem')),
    frase: 'Nos dias em que você marcou o humor “Calma” ou “Bem”, a dor foi menor.',
    leve: 'Pode ser que a dor seja menor nos dias em que você marca o humor “Calma” ou “Bem”.',
  },
  {
    id: 'cansaco-baixo', lado: 'melhora', condicao: 'com cansaço 3 ou menos',
    cond: (r) => (r.cansaco === null ? null : r.cansaco <= 3),
    frase: 'Nos dias com cansaço 3 ou menos, a dor foi menor.',
    leve: 'Pode ser que a dor seja menor nos dias com cansaço 3 ou menos.',
  },
];

function media(valores) {
  return valores.reduce((soma, v) => soma + v, 0) / valores.length;
}
const umaCasa = (v) => Math.round(v * 10) / 10;

// registros = os dias registrados do período. Devolve os achados, do mais forte ao mais fraco.
// opcoes.clima: true quando o clima está ligado (senão o achado de chuva não entra)
function achados(registros, opcoes = {}) {
  if (registros.length < MINIMO_DE_DIAS) return [];
  const poucos = registros.length < DIAS_FIRMES;

  const lista = CANDIDATOS.filter((c) => !c.clima || opcoes.clima).map((c) => {
    const com = registros.filter((r) => c.cond(r) === true);
    const sem = registros.filter((r) => c.cond(r) === false);
    if (com.length < MINIMO_POR_GRUPO || sem.length < MINIMO_POR_GRUPO) return null;

    const dorCom = media(com.map(registrosService.dorDoDia));
    const dorSem = media(sem.map(registrosService.dorDoDia));
    const diferenca = dorCom - dorSem;
    if (c.lado === 'piora' ? diferenca < DIFERENCA_MINIMA : diferenca > -DIFERENCA_MINIMA) return null;

    return {
      id: c.id,
      lado: c.lado,
      frase: poucos ? c.leve : c.frase,
      condicao: c.condicao,
      poucosDados: poucos,
      diasRegistrados: registros.length,
      com: { dias: com.length, dorMedia: umaCasa(dorCom) },
      sem: { dias: sem.length, dorMedia: umaCasa(dorSem) },
      diferenca: umaCasa(diferenca),
      datas: com.map((r) => r.data),
    };
  }).filter(Boolean).sort((a, b) => Math.abs(b.diferenca) - Math.abs(a.diferenca));

  // juntar os parecidos: do mesmo lado e com 70% ou mais dos mesmos dias, fica o mais forte
  const juntos = [];
  lista.forEach((achado) => {
    const parecido = juntos.find((outro) => {
      if (outro.lado !== achado.lado) return false;
      const dias = new Set(outro.datas);
      const comuns = achado.datas.filter((d) => dias.has(d)).length;
      return comuns / new Set([...achado.datas, ...outro.datas]).size >= PARECIDOS;
    });
    if (!parecido) juntos.push(achado);
  });

  // "O que piora minha dor?" vem primeiro (bloco G)
  return juntos
    .sort((a, b) => (a.lado === b.lado ? 0 : a.lado === 'piora' ? -1 : 1))
    .map(({ datas, ...achado }) => achado);
}

// ---------- a tela de Padrões (redesign, 18/11/2026) ----------
// Período: últimos 7, 30 ou 90 dias (padrão 30) ou um mês escolhido, sempre comparado ao período
// anterior do mesmo tamanho (no mês, o mês anterior). Hoje entra na contagem mesmo sem registro.

const PERIODOS = [7, 30, 90];
const REGIOES_EM_PADROES = 4;

function somarDias(data, dias) {
  const resultado = new Date(`${data}T00:00:00Z`);
  resultado.setUTCDate(resultado.getUTCDate() + dias);
  return resultado.toISOString().slice(0, 10);
}
const ultimoDoMes = (ano, mes) => new Date(Date.UTC(ano, mes, 0)).toISOString().slice(0, 10); // mes 1-12
const doMes = (ano, mes) => `${ano}-${String(mes).padStart(2, '0')}-01`;
const maior = (a, b) => (a > b ? a : b);
const menor = (a, b) => (a < b ? a : b);

// { tipo: '7' | '30' | '90' } ou { tipo: 'mes', ano, mes }  ->  datas do período e do anterior
function intervalo(periodo, hoje) {
  if (periodo.tipo === 'mes') {
    const anteriorAno = periodo.mes === 1 ? periodo.ano - 1 : periodo.ano;
    const anteriorMes = periodo.mes === 1 ? 12 : periodo.mes - 1;
    return {
      de: doMes(periodo.ano, periodo.mes),
      ate: menor(ultimoDoMes(periodo.ano, periodo.mes), hoje),
      anterior: { de: doMes(anteriorAno, anteriorMes), ate: ultimoDoMes(anteriorAno, anteriorMes) },
    };
  }
  const n = Number(periodo.tipo);
  const de = somarDias(hoje, -(n - 1));
  return { de, ate: hoje, anterior: { de: somarDias(de, -n), ate: somarDias(de, -1) } };
}

function mediaOuNada(valores) {
  return valores.length ? umaCasa(media(valores)) : null;
}

// os números de "Como foi o período" (null = sem dado)
function numeros(registros) {
  if (!registros.length) return null;
  const dores = registros.map(registrosService.dorDoDia);
  return {
    dorMedia: mediaOuNada(dores),
    diasComDor7: dores.filter((d) => d >= 7).length,
    sonoMedio: mediaOuNada(registros.map(sono).filter((h) => h !== null)),
    cansacoMedio: mediaOuNada(registros.map((r) => r.cansaco).filter((c) => c !== null && c !== undefined)),
  };
}

// a dor de cada dia, de "de" a "ate" (dia sem registro = null)
function serie(porData, de, ate) {
  const dias = [];
  for (let d = de; d <= ate; d = somarDias(d, 1)) {
    const r = porData.get(d);
    dias.push({ data: d, dor: r ? registrosService.dorDoDia(r) : null });
  }
  return dias;
}

// "hoje" é parâmetro para os testes não dependerem da data atual
function montar(pacienteId, periodo, hoje = new Date()) {
  const paciente = pacientesService.buscarPorId(pacienteId);
  if (!paciente) return null;

  const dia = registrosService.dataLocal(hoje);
  const todos = registrosRepository.listarPorPaciente(pacienteId).filter((r) => r.data <= dia);
  const comeco = todos.length ? todos[0].data : dia;
  const porData = new Map(todos.map((r) => [r.data, r]));
  const entre = (de, ate) => todos.filter((r) => r.data >= de && r.data <= ate);

  const I = intervalo(periodo, dia);
  // o período começa no primeiro registro, se ele vier depois
  const inicio = maior(I.de, comeco);
  const doPeriodo = entre(I.de, I.ate);
  const doAnterior = entre(I.anterior.de, I.anterior.ate);
  // a série do anterior anda junto com a deste período (mesmo corte no começo)
  const corte = Math.round((new Date(`${inicio}T00:00:00Z`) - new Date(`${I.de}T00:00:00Z`)) / 86400000);
  const atual = inicio <= I.ate ? serie(porData, inicio, I.ate) : [];
  const anteriorDe = somarDias(I.anterior.de, corte);

  const regioes = {};
  doPeriodo.forEach((r) => Object.keys(r.regioes || {}).forEach((id) => { regioes[id] = (regioes[id] || 0) + 1; }));

  // meses que dá para escolher: do mês de hoje até o do primeiro registro
  const meses = [];
  for (let d = doMes(Number(dia.slice(0, 4)), Number(dia.slice(5, 7))); d >= comeco.slice(0, 8) + '01';) {
    meses.push({ ano: Number(d.slice(0, 4)), mes: Number(d.slice(5, 7)) });
    d = somarDias(d, -1).slice(0, 8) + '01';
  }

  return {
    hoje: dia,
    registroDeHoje: porData.has(dia),
    primeiroRegistro: todos.length ? comeco : null,
    meses,
    periodo: {
      ...periodo,
      de: I.de,
      ate: I.ate,
      inicio,
      dias: atual.length, // hoje conta, mesmo sem registro
      registrados: doPeriodo.length,
    },
    anterior: {
      de: I.anterior.de,
      ate: I.anterior.ate,
      inicio: maior(I.anterior.de, comeco),
      registrados: doAnterior.length,
    },
    faltam: Math.max(0, MINIMO_DE_DIAS - doPeriodo.length),
    achados: achados(doPeriodo, { clima: pacientesService.preferencias(paciente).clima.ligado }),
    numeros: numeros(doPeriodo),
    numerosAntes: numeros(doAnterior),
    serie: atual,
    serieAntes: atual.map((_, i) => {
      const data = somarDias(anteriorDe, i);
      const r = data <= I.anterior.ate ? porData.get(data) : null;
      return { data, dor: r ? registrosService.dorDoDia(r) : null };
    }),
    ondeMaisDoeu: Object.entries(regioes)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, REGIOES_EM_PADROES)
      .map(([regiao, n]) => ({ regiao, nome: registrosService.NOMES_DAS_REGIOES[regiao], dias: n })),
  };
}

module.exports = { MINIMO_DE_DIAS, DIAS_FIRMES, PERIODOS, achados, montar };
