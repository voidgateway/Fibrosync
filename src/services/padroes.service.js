const registrosService = require('./registros.service');

// Achados: o que andou junto com a dor (redesign, bloco C de 14/11/2026, e protótipo de Padrões).
// - só com 7 dias registrados no período; cada grupo comparado precisa de pelo menos 3 dias;
// - o achado compara a dor média dos dias com a condição contra a dos outros dias e só conta
//   com 1 ponto ou mais de diferença;
// - abaixo de 14 dias a frase é mais leve ("pode ser que…");
// - achados parecidos (mesmo lado e 70% ou mais dos mesmos dias) viram um só, o mais forte;
// - sempre "andou junto", nunca "causou".
// O clima ainda não entra: não há clima por dia nos registros.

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
function achados(registros) {
  if (registros.length < MINIMO_DE_DIAS) return [];
  const poucos = registros.length < DIAS_FIRMES;

  const lista = CANDIDATOS.map((c) => {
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

module.exports = { MINIMO_DE_DIAS, DIAS_FIRMES, achados };
