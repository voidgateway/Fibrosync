// Testa a tela de Padrões (GET /api/padroes e padroes.service.montar).
// Usa cópias temporárias dos mocks, como os outros testes que leem registros.

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'fibrosync-'));
process.env.PACIENTES_ARQUIVO = path.join(pasta, 'pacientes.json');
process.env.REGISTROS_ARQUIVO = path.join(pasta, 'registros.json');
fs.copyFileSync(path.join(__dirname, '..', 'src', 'mocks', 'pacientes.json'), process.env.PACIENTES_ARQUIVO);
fs.copyFileSync(path.join(__dirname, '..', 'src', 'mocks', 'registros.json'), process.env.REGISTROS_ARQUIVO);

const app = require('../src/app');
const padroesService = require('../src/services/padroes.service');
const { entrar, comCookie, cookieDa, VIVI } = require('./apoio/sessao');

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});

after(() => {
  server.close();
  fs.rmSync(pasta, { recursive: true, force: true });
});

// a sessão abre na primeira chamada (o servidor já subiu)
let comSessao;
const pedir = async (consulta) => {
  comSessao = comSessao || await entrar(baseUrl, VIVI.email, VIVI.senha);
  return comSessao('GET', `/api/padroes?${consulta}`);
};

describe('GET /api/padroes', () => {
  it('sem período, usa os últimos 30 dias', async () => {
    const resposta = await pedir('');
    assert.equal(resposta.status, 200);
    const corpo = await resposta.json();
    assert.equal(corpo.periodo.tipo, '30');
    assert.equal(corpo.serie.length, corpo.periodo.dias);
    assert.equal(corpo.serieAntes.length, corpo.serie.length);
  });

  it('aceita 7, 90 e um mês; recusa o resto', async () => {
    assert.equal((await pedir('periodo=7')).status, 200);
    assert.equal((await pedir('periodo=90')).status, 200);
    assert.equal((await pedir('periodo=mes&ano=2026&mes=10')).status, 200);
    assert.equal((await pedir('periodo=15')).status, 400);
    assert.equal((await pedir('periodo=mes&ano=2026&mes=13')).status, 400);
    assert.equal((await fetch(new URL('/api/padroes', baseUrl))).status, 401); // sem sessão
  });
});

describe('padroes.service.montar', () => {
  const hoje = new Date(2026, 10, 9); // 9 de novembro de 2026

  it('30 dias: de 11 out a hoje, comparado aos 30 anteriores, e hoje conta nos dias', () => {
    const p = padroesService.montar(1, { tipo: '30' }, hoje);
    assert.equal(p.periodo.de, '2026-10-11');
    assert.equal(p.periodo.ate, '2026-11-09');
    assert.equal(p.anterior.de, '2026-09-11');
    assert.equal(p.anterior.ate, '2026-10-10');
    assert.equal(p.periodo.dias, 30);
    assert.equal(p.faltam, Math.max(0, 7 - p.periodo.registrados));
  });

  it('um mês: o mês até hoje, comparado ao mês anterior inteiro', () => {
    const p = padroesService.montar(1, { tipo: 'mes', ano: 2026, mes: 11 }, hoje);
    assert.equal(p.periodo.de, '2026-11-01');
    assert.equal(p.periodo.ate, '2026-11-09');
    assert.equal(p.anterior.de, '2026-10-01');
    assert.equal(p.anterior.ate, '2026-10-31');
  });

  it('o período começa no primeiro registro quando ele vem depois', () => {
    const p = padroesService.montar(1, { tipo: '90' }, new Date(2026, 7, 20)); // o primeiro registro é 12 ago
    assert.equal(p.periodo.inicio, '2026-08-12');
    assert.equal(p.serie[0].data, '2026-08-12');
    assert.equal(p.periodo.dias, 9);
    assert.equal(p.numerosAntes, null); // nada antes do primeiro registro
  });

  it('os números do período: dor média, dias com dor 7 ou mais', () => {
    const p = padroesService.montar(1, { tipo: '30' }, hoje);
    const dores = p.serie.filter((d) => d.dor !== null).map((d) => d.dor);
    assert.equal(p.numeros.diasComDor7, dores.filter((d) => d >= 7).length);
    assert.equal(p.numeros.dorMedia, Math.round((dores.reduce((a, b) => a + b, 0) / dores.length) * 10) / 10);
  });

  it('lista os meses do mês de hoje até o do primeiro registro', () => {
    const p = padroesService.montar(1, { tipo: '30' }, hoje);
    assert.deepEqual(p.meses, [{ ano: 2026, mes: 11 }, { ano: 2026, mes: 10 }, { ano: 2026, mes: 9 }, { ano: 2026, mes: 8 }]);
  });

  it('onde mais doeu: até 4 regiões, da que doeu em mais dias para a de menos', () => {
    const p = padroesService.montar(1, { tipo: '90' }, hoje);
    assert.ok(p.ondeMaisDoeu.length <= 4);
    const dias = p.ondeMaisDoeu.map((r) => r.dias);
    assert.deepEqual(dias, [...dias].sort((a, b) => b - a));
  });
});
