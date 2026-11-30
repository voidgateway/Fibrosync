// Testa o que Perfil e Configurações usam: editar o perfil, trocar a senha com a atual,
// preferências (lembrete e clima), o clima guardado no registro de hoje, o achado de chuva
// e apagar registros e conta. Usa cópias temporárias dos mocks.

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
const registrosService = require('../src/services/registros.service');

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

function pedir(metodo, caminho, corpo) {
  return fetch(new URL(caminho, baseUrl), {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
}

// conta nova para cada grupo, para um teste não mexer no outro
let n = 0;
async function contaNova() {
  n += 1;
  const r = await pedir('POST', '/api/pacientes', { nome: 'Pessoa', email: `conta${n}@teste.com`, senha: 'Senha!123' });
  return (await r.json()).paciente;
}

describe('PATCH /api/pacientes/:id (perfil)', () => {
  it('salva nome, nascimento, peso e altura; vazio vira null', async () => {
    const p = await contaNova();
    const r = await pedir('PATCH', `/api/pacientes/${p.id}`, { nome: 'Ana', email: p.email, nascimento: '1990-05-20', peso: '64,5'.replace(',', '.'), altura: 163 });
    assert.equal(r.status, 200);
    const corpo = await r.json();
    assert.equal(corpo.paciente.nome, 'Ana');
    assert.equal(corpo.paciente.peso, 64.5);
    assert.equal(corpo.emailMudou, false);
    const r2 = await pedir('PATCH', `/api/pacientes/${p.id}`, { nome: 'Ana', email: p.email, nascimento: '', peso: '', altura: '' });
    const c2 = await r2.json();
    assert.equal(c2.paciente.nascimento, null);
    assert.equal(c2.paciente.peso, null);
    assert.equal(c2.paciente.senha, undefined);
  });

  it('recusa dados fora do lugar', async () => {
    const p = await contaNova();
    const base = { nome: 'Ana', email: p.email, nascimento: '', peso: '', altura: '' };
    assert.equal((await pedir('PATCH', `/api/pacientes/${p.id}`, { ...base, nome: '' })).status, 400);
    assert.equal((await pedir('PATCH', `/api/pacientes/${p.id}`, { ...base, email: 'sem-arroba' })).status, 400);
    assert.equal((await pedir('PATCH', `/api/pacientes/${p.id}`, { ...base, nascimento: '2990-01-01' })).status, 400);
    assert.equal((await pedir('PATCH', `/api/pacientes/${p.id}`, { ...base, peso: 5 })).status, 400);
    assert.equal((await pedir('PATCH', `/api/pacientes/${p.id}`, { ...base, altura: 16.3 })).status, 400);
  });

  it('trocar o e-mail pede confirmar o novo; e-mail de outra conta responde 409', async () => {
    const p = await contaNova();
    const outra = await contaNova();
    const r = await pedir('PATCH', `/api/pacientes/${p.id}`, { nome: 'Ana', email: 'novo@teste.com' });
    const corpo = await r.json();
    assert.equal(corpo.emailMudou, true);
    assert.equal(corpo.paciente.emailConfirmado, false);
    assert.equal((await pedir('PATCH', `/api/pacientes/${p.id}`, { nome: 'Ana', email: outra.email })).status, 409);
  });
});

describe('POST /api/pacientes/:id/senha (com a senha atual)', () => {
  it('confere a atual e as regras, e a senha nova passa a valer no login', async () => {
    const p = await contaNova();
    assert.equal((await pedir('POST', `/api/pacientes/${p.id}/senha`, { atual: 'errada', nova: 'Nova!1234' })).status, 403);
    assert.equal((await pedir('POST', `/api/pacientes/${p.id}/senha`, { atual: 'Senha!123', nova: 'fraca' })).status, 400);
    assert.equal((await pedir('POST', `/api/pacientes/${p.id}/senha`, { atual: 'Senha!123', nova: 'Nova!1234' })).status, 204);
    assert.equal((await pedir('POST', '/api/pacientes/login', { email: p.email, senha: 'Nova!1234' })).status, 200);
  });
});

describe('preferências e clima do dia', () => {
  it('começam desligadas e mudam só no que vier', async () => {
    const p = await contaNova();
    const r = await pedir('GET', `/api/pacientes/${p.id}/preferencias`);
    assert.deepEqual((await r.json()).preferencias, { lembrete: { ligado: false, hora: '20:00' }, clima: { ligado: false, cidade: '' } });
    const r2 = await pedir('PATCH', `/api/pacientes/${p.id}/preferencias`, { lembrete: { ligado: true } });
    assert.deepEqual((await r2.json()).preferencias.lembrete, { ligado: true, hora: '20:00' });
    assert.equal((await pedir('PATCH', `/api/pacientes/${p.id}/preferencias`, { lembrete: { hora: '25:00' } })).status, 400);
  });

  it('com o clima ligado, o registro de hoje guarda o clima da cidade; sem ele, não', async () => {
    const p = await contaNova();
    const hoje = registrosService.dataLocal(new Date());
    const registro = { pacienteId: p.id, data: hoje, dor: [{ valor: 5, hora: '10:00' }], regioes: {}, humor: [], sono: null, cansaco: null, observacao: '' };
    let r = await pedir('POST', '/api/registros', registro);
    assert.equal((await r.json()).registro.clima, null);
    await pedir('PATCH', `/api/pacientes/${p.id}/preferencias`, { clima: { ligado: true, cidade: 'floriano' } });
    r = await pedir('POST', '/api/registros', registro);
    const clima = (await r.json()).registro.clima;
    assert.equal(clima.cidade, 'Floriano');
    assert.equal(clima.tipo, 'nuvem');
  });

  it('o tipo do clima vem da condição', () => {
    assert.equal(registrosService.tipoDoClima('Chuva fraca'), 'chuva');
    assert.equal(registrosService.tipoDoClima('Parcialmente nublado'), 'nuvem');
    assert.equal(registrosService.tipoDoClima('Céu limpo'), 'sol');
  });

  it('o achado de chuva só entra com o clima ligado', () => {
    const dias = Array.from({ length: 8 }, (_, i) => ({
      data: `2026-10-${String(i + 1).padStart(2, '0')}`,
      dor: [{ valor: i < 4 ? 8 : 3, hora: null }],
      regioes: {}, humor: [], sono: null, cansaco: null,
      clima: { tipo: i < 4 ? 'chuva' : 'sol' },
    }));
    assert.ok(padroesService.achados(dias, { clima: true }).some((a) => a.id === 'chuva'));
    assert.ok(!padroesService.achados(dias, { clima: false }).some((a) => a.id === 'chuva'));
  });
});

describe('apagar', () => {
  it('apagar os registros deixa a conta, vazia', async () => {
    const p = await contaNova();
    const hoje = registrosService.dataLocal(new Date());
    await pedir('POST', '/api/registros', { pacienteId: p.id, data: hoje, dor: [{ valor: 4, hora: null }], regioes: {}, humor: [], sono: null, cansaco: null, observacao: '' });
    const r = await pedir('DELETE', `/api/pacientes/${p.id}/registros`);
    assert.equal((await r.json()).apagados, 1);
    const h = await (await pedir('GET', `/api/historico?pacienteId=${p.id}`)).json();
    assert.deepEqual(h.registros, []);
  });

  it('apagar a conta tira a conta e o login para de funcionar', async () => {
    const p = await contaNova();
    assert.equal((await pedir('DELETE', `/api/pacientes/${p.id}`)).status, 204);
    assert.equal((await pedir('GET', `/api/pacientes/${p.id}`)).status, 404);
    assert.equal((await pedir('POST', '/api/pacientes/login', { email: p.email, senha: 'Senha!123' })).status, 401);
    assert.equal((await pedir('DELETE', `/api/pacientes/${p.id}`)).status, 404);
  });
});
