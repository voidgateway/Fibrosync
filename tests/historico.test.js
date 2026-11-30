// Testa o Histórico (GET /api/historico).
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
const historicoService = require('../src/services/historico.service');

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

describe('GET /api/historico', () => {
  it('devolve hoje, o primeiro registro e os registros do paciente', async () => {
    const resposta = await fetch(new URL('/api/historico?pacienteId=1', baseUrl));
    assert.equal(resposta.status, 200);
    const corpo = await resposta.json();
    assert.match(corpo.hoje, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(corpo.diasEditaveis, 7);
    assert.ok(Array.isArray(corpo.registros));
    assert.ok(corpo.registros.every((r) => r.pacienteId === 1));
    assert.equal(corpo.primeiroRegistro, corpo.registros[0].data);
  });

  it('paciente inválido responde 400 e inexistente responde 404', async () => {
    assert.equal((await fetch(new URL('/api/historico?pacienteId=abc', baseUrl))).status, 400);
    assert.equal((await fetch(new URL('/api/historico?pacienteId=9999', baseUrl))).status, 404);
  });

  it('não manda registros depois de hoje, e vem do mais antigo para o mais recente', () => {
    const historico = historicoService.montar(1, new Date(2026, 9, 1));
    assert.equal(historico.hoje, '2026-10-01');
    assert.ok(historico.registros.length > 0);
    assert.ok(historico.registros.every((r) => r.data <= '2026-10-01'));
    const datas = historico.registros.map((r) => r.data);
    assert.deepEqual(datas, [...datas].sort());
  });

  it('sem registros até hoje, o primeiro registro é null', () => {
    const historico = historicoService.montar(1, new Date(2000, 0, 1));
    assert.equal(historico.primeiroRegistro, null);
    assert.deepEqual(historico.registros, []);
  });
});
