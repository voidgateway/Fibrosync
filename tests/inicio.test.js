// Testa o Início (GET /api/inicio), os achados (padroes.service) e a confirmação de e-mail.
// O cadastro grava no arquivo de pacientes; por isso o teste usa cópias temporárias.

const { describe, it, before, after, mock } = require('node:test');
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
const inicioService = require('../src/services/inicio.service');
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

function post(caminho, corpo) {
  return fetch(new URL(caminho, baseUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
}

// um dia registrado no formato novo
let n = 0;
function dia({ dor, sono = null, cansaco = null, humor = [] }) {
  n += 1;
  return {
    data: `2026-10-${String(n).padStart(2, '0')}`,
    dor: [{ valor: dor, hora: null }],
    regioes: {},
    humor,
    sono: sono === null ? null : { horas: sono, acordou: null, deitou: null, levantou: null, acordes: null },
    cansaco,
    observacao: '',
  };
}

describe('padroes.service.achados', () => {
  it('com menos de 7 dias não há achado', () => {
    const dias = Array.from({ length: 6 }, () => dia({ dor: 8, sono: 4 }));
    assert.deepEqual(padroesService.achados(dias), []);
  });

  it('acha "sono curto" quando a dor média é 1 ponto maior, com 3 dias em cada grupo', () => {
    const dias = [
      ...Array.from({ length: 4 }, () => dia({ dor: 8, sono: 5 })),
      ...Array.from({ length: 4 }, () => dia({ dor: 4, sono: 6.5 })),
    ];
    const [achado] = padroesService.achados(dias);
    assert.equal(achado.id, 'sono-curto');
    assert.equal(achado.lado, 'piora');
    assert.equal(achado.com.dias, 4);
    assert.equal(achado.diferenca, 4);
    assert.ok(achado.poucosDados);
    assert.match(achado.frase, /^Pode ser que/);
  });

  it('não acha nada com menos de 3 dias num grupo', () => {
    const dias = [
      ...Array.from({ length: 2 }, () => dia({ dor: 9, sono: 4 })),
      ...Array.from({ length: 6 }, () => dia({ dor: 4, sono: 8 })),
    ];
    assert.equal(padroesService.achados(dias).find((a) => a.id === 'sono-curto'), undefined);
  });

  it('dia sem o dado fica fora dos dois grupos', () => {
    const dias = [
      ...Array.from({ length: 3 }, () => dia({ dor: 8, cansaco: 8 })),
      ...Array.from({ length: 5 }, () => dia({ dor: 8 })), // sem cansaço: não conta como "cansaço baixo"
    ];
    assert.equal(padroesService.achados(dias).find((a) => a.id === 'cansaco-alto'), undefined);
  });

  it('junta os parecidos: cansaço alto e humor "Com cansaço" nos mesmos dias viram um só', () => {
    const dias = [
      ...Array.from({ length: 4 }, () => dia({ dor: 8, cansaco: 8, humor: ['Com cansaço'] })),
      ...Array.from({ length: 4 }, () => dia({ dor: 3, cansaco: 5, humor: ['Calma'] })),
    ];
    const piora = padroesService.achados(dias).filter((a) => a.lado === 'piora');
    assert.equal(piora.length, 1);
  });

  it('com 14 dias ou mais a frase é firme', () => {
    const dias = [
      ...Array.from({ length: 7 }, () => dia({ dor: 8, sono: 5 })),
      ...Array.from({ length: 7 }, () => dia({ dor: 4, sono: 6.5 })),
    ];
    const [achado] = padroesService.achados(dias);
    assert.equal(achado.poucosDados, false);
    assert.match(achado.frase, /^Nos dias/);
  });
});

describe('GET /api/inicio', () => {
  it('devolve o Início do paciente', async () => {
    const pedir = await entrar(baseUrl, VIVI.email, VIVI.senha);
    const resposta = await pedir('GET', '/api/inicio');
    assert.equal(resposta.status, 200);
    const inicio = await resposta.json();
    assert.equal(inicio.paciente.senha, undefined);
    assert.equal(inicio.semana.length, 7);
    assert.equal(inicio.semana[6].data, inicio.hoje);
  });

  it('sem sessão responde 401', async () => {
    assert.equal((await fetch(new URL('/api/inicio', baseUrl))).status, 401);
  });

  it('monta a semana, a semana passada, onde mais doeu e as notas a partir dos registros', () => {
    // último registro do mock antigo: 2026-11-09
    const inicio = inicioService.montar(1, new Date(2026, 10, 10));
    assert.equal(inicio.semana[5].data, '2026-11-09');
    assert.ok(inicio.semana[5].dor !== null);
    assert.equal(inicio.semana[6].dor, null);
    assert.ok(inicio.ondeMaisDoeu.length <= 3);
    assert.ok(inicio.notas.length <= 3);
    assert.ok(inicio.achados.diasNoPeriodo > 0);
  });
});

describe('confirmar o e-mail', () => {
  let link;
  let daConta; // fetch com a sessão aberta pelo cadastro

  it('o cadastro cria a conta sem o e-mail confirmado e escreve o link no terminal', async () => {
    const log = mock.method(console, 'log', () => {});
    const resposta = await post('/api/pacientes', { nome: 'Teste', email: 'confirmar@exemplo.com', senha: 'Senha!123' });
    log.mock.restore();
    assert.equal(resposta.status, 201);
    daConta = comCookie(baseUrl, cookieDa(resposta));
    assert.ok(daConta.cookie, 'o cadastro abre a sessão');
    const { paciente } = await resposta.json();
    assert.equal(paciente.emailConfirmado, false);
    const linha = log.mock.calls.map((c) => c.arguments.join(' ')).find((t) => t.includes('confirmar o e-mail'));
    assert.ok(linha);
    link = new URL(linha.slice(linha.indexOf('http')));
    const inicio = inicioService.montar(paciente.id);
    assert.equal(inicio.paciente.emailConfirmado, false);
  });

  it('sem o e-mail confirmado, não sai link de senha nova (a resposta continua 202)', async () => {
    const log = mock.method(console, 'log', () => {});
    const resposta = await post('/api/pacientes/senha/link', { email: 'confirmar@exemplo.com' });
    const linhas = log.mock.calls.map((c) => c.arguments.join(' '));
    log.mock.restore();
    assert.equal(resposta.status, 202);
    assert.ok(!linhas.some((t) => t.includes('criar senha nova')));
  });

  it('reenviar manda um link novo (202)', async () => {
    const log = mock.method(console, 'log', () => {});
    const resposta = await daConta('POST', '/api/conta/email/link', {});
    log.mock.restore();
    assert.equal(resposta.status, 202);
  });

  it('o link confirma uma vez', async () => {
    const token = link.searchParams.get('confirmar');
    const primeira = await post('/api/pacientes/email/confirmar', { token });
    assert.equal(primeira.status, 200);
    assert.equal((await primeira.json()).paciente.emailConfirmado, true);
    const segunda = await post('/api/pacientes/email/confirmar', { token });
    assert.equal(segunda.status, 410);
  });

  it('conta já confirmada não recebe link (409)', async () => {
    const resposta = await daConta('POST', '/api/conta/email/link', {});
    assert.equal(resposta.status, 409);
  });

  it('depois de confirmar, o link de senha nova sai', async () => {
    const log = mock.method(console, 'log', () => {});
    await post('/api/pacientes/senha/link', { email: 'confirmar@exemplo.com' });
    const linhas = log.mock.calls.map((c) => c.arguments.join(' '));
    log.mock.restore();
    assert.ok(linhas.some((t) => t.includes('criar senha nova')));
  });
});
