// Testa a API do registro do dia (src/mocks/registros.json).
// Salvar grava no arquivo; por isso o teste usa uma cópia temporária.

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'fibrosync-'));
process.env.REGISTROS_ARQUIVO = path.join(pasta, 'registros.json');
// a cópia começa sem registros do paciente 1 nos últimos dias: o teste não depende do que
// foi salvo no mock de verdade (ao usar o app, o registro de hoje vai para lá)
{
  const limite = new Date();
  limite.setDate(limite.getDate() - 8);
  const corte = limite.toISOString().slice(0, 10);
  const mock = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'mocks', 'registros.json'), 'utf8'));
  const semRecentes = mock.filter((registro) => !(registro.pacienteId === 1 && registro.data >= corte));
  fs.writeFileSync(process.env.REGISTROS_ARQUIVO, JSON.stringify(semRecentes));
}

const app = require('../src/app');
const registrosService = require('../src/services/registros.service');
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

const HOJE = registrosService.dataLocal(new Date());

function diasAtras(dias) {
  const data = new Date();
  data.setDate(data.getDate() - dias);
  return registrosService.dataLocal(data);
}

// a conta 1 dos mocks; a sessão abre na primeira chamada (o servidor já subiu)
let sessao;
async function comSessao(metodo, caminho, corpo) {
  sessao = sessao || await entrar(baseUrl, VIVI.email, VIVI.senha);
  return sessao(metodo, caminho, corpo);
}

function salvar(corpo) {
  return comSessao('POST', '/api/registros', corpo);
}

const registro = (extra = {}) => ({
  data: HOJE,
  dor: [{ valor: 4, hora: '09:00' }, { valor: 6, hora: '15:02' }],
  regioes: { lombar: 5, 'joelho-d': 6 },
  humor: ['Com cansaço'],
  sono: { horas: 6, acordou: 'mal', deitou: null, levantou: null, acordes: null },
  cansaco: 7,
  observacao: '',
  ...extra,
});

describe('POST /api/registros', () => {
  it('cria o registro do dia (201) e depois substitui o mesmo dia (200)', async () => {
    const criado = await salvar(registro());
    assert.equal(criado.status, 201);
    const { registro: salvo } = await criado.json();
    assert.equal(salvo.data, HOJE);
    assert.ok(salvo.salvoEm);

    const editado = await salvar(registro({ cansaco: 3 }));
    assert.equal(editado.status, 200);
    const { registro: novo } = await editado.json();
    assert.equal(novo.id, salvo.id);
    assert.equal(novo.cansaco, 3);
  });

  it('grava no arquivo', () => {
    const noArquivo = JSON.parse(fs.readFileSync(process.env.REGISTROS_ARQUIVO, 'utf8'));
    assert.ok(noArquivo.some((item) => item.pacienteId === 1 && item.data === HOJE));
  });

  it('ordena as medidas de dor pela hora', async () => {
    const resposta = await salvar(registro({ dor: [{ valor: 8, hora: '18:00' }, { valor: 2, hora: '07:30' }] }));
    const { registro: salvo } = await resposta.json();
    assert.deepEqual(salvo.dor.map((medida) => medida.hora), ['07:30', '18:00']);
  });

  it('só a dor é obrigatória', async () => {
    const resposta = await salvar(registro({ regioes: {}, humor: [], sono: null, cansaco: null }));
    assert.equal(resposta.status, 200);
  });

  it('sem dor responde 400', async () => {
    const resposta = await salvar(registro({ dor: [] }));
    assert.equal(resposta.status, 400);
  });

  it('valores fora das regras respondem 400', async () => {
    const invalidos = [
      { dor: [{ valor: 11, hora: '09:00' }] },
      { dor: [{ valor: 4, hora: '25:00' }] },
      { regioes: { nariz: 4 } },
      { humor: ['Não sei', 'Bem'] },
      { sono: { horas: 6.3, acordou: null, deitou: null, levantou: null, acordes: null } },
      { cansaco: -1 },
    ];
    for (const extra of invalidos) {
      const resposta = await salvar(registro(extra));
      assert.equal(resposta.status, 400, JSON.stringify(extra));
    }
  });

  it('até 7 dias atrás dá para registrar', async () => {
    const resposta = await salvar(registro({ data: diasAtras(7) }));
    assert.ok([200, 201].includes(resposta.status));
  });

  it('depois de 7 dias o dia é só para leitura (403)', async () => {
    const resposta = await salvar(registro({ data: diasAtras(8) }));
    assert.equal(resposta.status, 403);
  });

  it('dia que ainda não chegou responde 400', async () => {
    const resposta = await salvar(registro({ data: diasAtras(-1) }));
    assert.equal(resposta.status, 400);
  });

  it('sem sessão responde 401', async () => {
    const resposta = await fetch(new URL('/api/registros', baseUrl), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(registro()),
    });
    assert.equal(resposta.status, 401);
  });
});

describe('GET /api/registros', () => {
  it('devolve o registro de um dia', async () => {
    const resposta = await comSessao('GET', `/api/registros/${HOJE}`);
    assert.equal(resposta.status, 200);
    const { registro: salvo } = await resposta.json();
    assert.equal(salvo.data, HOJE);
  });

  it('dia sem registro devolve registro null', async () => {
    const resposta = await comSessao('GET', '/api/registros/2020-01-01');
    assert.equal(resposta.status, 200);
    assert.equal((await resposta.json()).registro, null);
  });

  it('lista os registros do período', async () => {
    const resposta = await comSessao('GET', '/api/registros?de=2026-11-01&ate=2026-11-09');
    assert.equal(resposta.status, 200);
    const { registros } = await resposta.json();
    assert.ok(registros.length > 0);
    assert.ok(registros.every((item) => item.data >= '2026-11-01' && item.data <= '2026-11-09'));
  });

  it('período inválido responde 400', async () => {
    const resposta = await comSessao('GET', '/api/registros?de=2026-11-09&ate=2026-11-01');
    assert.equal(resposta.status, 400);
  });
});
