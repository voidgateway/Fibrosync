// Smoke test: sobe o servidor e confere se as páginas e seus arquivos carregam.
// Roda com `pnpm test` e no CI (.github/workflows/ci.yml).
//
// Página nova em public/views/ entra no teste sozinha, sem precisar mexer aqui.

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = require('../src/app');
const { VIEWS_DIR } = require('../src/config/paths');
const { entrar, VIVI } = require('./apoio/sessao');

// todas as pastas de public/views, menos a 404 (testada à parte) e a landing (abre em /)
const PAGINAS = fs
  .readdirSync(VIEWS_DIR, { withFileTypes: true })
  .filter((item) => item.isDirectory() && item.name !== '404' && item.name !== 'landing')
  .map((item) => item.name);
// telas do app: só com sessão (as outras são públicas)
const DO_APP = ['inicio', 'registro', 'historico', 'padroes', 'perfil', 'configuracoes'];
let cookie = '';

let server;
let baseUrl;

before(async () => {
  server = app.listen(0); // 0 = qualquer porta livre
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});

after(() => server.close());

// com o cookie da sessão quando houver (depois do before que entra na conta)
function pedir(caminho, opcoes = {}) {
  return fetch(new URL(caminho, baseUrl), { redirect: 'manual', ...opcoes, headers: { cookie, ...(opcoes.headers || {}) } });
}

// CSS, JS e imagens que a página carrega.
// Links <a> e window.location ficam de fora: podem apontar para telas ainda não criadas.
function recursosDaPagina(html, urlDaPagina) {
  const base = html.match(/<base\s+href="([^"]+)"/i);
  const urlBase = new URL(base ? base[1] : urlDaPagina, urlDaPagina);

  const caminhos = [
    ...[...html.matchAll(/<link\b[^>]*\bhref="([^"]+)"/gi)].map((m) => m[1]),
    ...[...html.matchAll(/\bsrc="([^"]+)"/gi)].map((m) => m[1]),
  ];

  return caminhos
    .filter((caminho) => !/^(https?:|data:|\/\/)/.test(caminho)) // externos (Google Fonts etc.)
    .map((caminho) => new URL(caminho, urlBase));
}

async function conferirRecursos(html, urlDaPagina) {
  for (const recurso of recursosDaPagina(html, urlDaPagina)) {
    const resposta = await pedir(recurso);
    assert.equal(
      resposta.status,
      200,
      `${recurso.pathname} (usado em ${urlDaPagina.pathname}) respondeu ${resposta.status}`,
    );

    // regra dos caminhos relativos também vale para os redirecionamentos do script.js
    if (recurso.pathname.endsWith('.js')) {
      assert.doesNotMatch(await resposta.text(), /["'`]\/public\//, `${recurso.pathname} usa caminho /public/`);
    }
  }
}

describe('páginas', () => {
  it('sem sessão, as telas do app mandam para Entrar e guardam a volta', async () => {
    for (const pagina of DO_APP) {
      const resposta = await fetch(new URL(`/${pagina}/?x=1`, baseUrl), { redirect: 'manual' });
      assert.equal(resposta.status, 302, pagina);
      assert.equal(resposta.headers.get('location'), `/entrar/?volta=${encodeURIComponent(`/${pagina}/?x=1`)}`);
    }
  });

  it('os endereços antigos redirecionam para os novos (301), com a busca', async () => {
    const antigos = { '/landing-page/': '/', '/dashboard/?a=1': '/inicio/?a=1', '/registro-diario/': '/registro/', '/perfil-usuario/': '/perfil/',
      '/configuracao/': '/configuracoes/', '/login-paciente/': '/entrar/', '/cadastro/': '/criar-conta/', '/trocar_senha/?token=x': '/senha/?token=x' };
    for (const [antigo, novo] of Object.entries(antigos)) {
      const resposta = await fetch(new URL(antigo, baseUrl), { redirect: 'manual' });
      assert.equal(resposta.status, 301, antigo);
      assert.equal(resposta.headers.get('location'), novo, antigo);
    }
  });

  it('/ abre a landing, com CSS, scripts e imagens', async () => {
    const url = new URL('/', baseUrl);
    const resposta = await fetch(url, { redirect: 'manual' });
    assert.equal(resposta.status, 200);
    await conferirRecursos(await resposta.text(), url);
  });

  it('as telas do app já vêm com os dados no HTML (a tela nasce cheia)', async () => {
    const daConta = await entrar(baseUrl, VIVI.email, VIVI.senha);
    const esperado = { inicio: '/api/inicio', historico: '/api/historico', 'padroes/?periodo=7': '/api/padroes?periodo=7', perfil: '/api/conta' };
    for (const [pagina, chave] of Object.entries(esperado)) {
      const html = await (await daConta('GET', `/${pagina.includes('?') ? pagina : `${pagina}/`}`)).text();
      const bloco = html.match(/<script type="application\/json" id="dados-iniciais">([\s\S]*?)<\/script>/);
      assert.ok(bloco, pagina);
      assert.ok(Object.hasOwn(JSON.parse(bloco[1]), chave), `${pagina} sem ${chave}`);
    }
  });

  it('com sessão: Entrar e Criar conta mandam para o Início, e Sair encerra a sessão', async () => {
    const daConta = await entrar(baseUrl, VIVI.email, VIVI.senha);
    for (const p of ['/entrar/', '/criar-conta/']) {
      const r = await daConta('GET', p);
      assert.equal(r.status, 302);
      assert.equal(r.headers.get('location'), '/inicio/');
    }
    const sair = await daConta('GET', '/sair/');
    assert.equal(sair.status, 302);
    assert.equal(sair.headers.get('location'), '/entrar/');
    assert.equal((await daConta('GET', '/api/conta')).status, 401);
  });

  for (const pagina of PAGINAS) {
    it(`/${pagina}/ carrega com CSS, scripts e imagens${DO_APP.includes(pagina) ? ' (com sessão)' : ''}`, async () => {
      cookie = DO_APP.includes(pagina) ? (await entrar(baseUrl, VIVI.email, VIVI.senha)).cookie : '';
      const url = new URL(`/${pagina}/`, baseUrl);
      const resposta = await pedir(url);
      assert.equal(resposta.status, 200);

      const html = await resposta.text();
      assert.doesNotMatch(html, /(href|src)="\/public\//, 'a página usa caminho /public/ (use caminho relativo)');
      await conferirRecursos(html, url);
    });
  }
});

describe('página 404', () => {
  it('URL inexistente mostra a página de erro com status 404', async () => {
    const url = new URL('/rota/que/nao/existe', baseUrl);
    const resposta = await pedir(url, { headers: { accept: 'text/html' } });
    assert.equal(resposta.status, 404);
    assert.match(resposta.headers.get('content-type'), /text\/html/);

    await conferirRecursos(await resposta.text(), url);
  });

  for (const caminho of ['/404', '/404/', '/404/index.html']) {
    it(`${caminho} acessada direto responde 404 (e não 200)`, async () => {
      const resposta = await pedir(caminho, { headers: { accept: 'text/html' } });
      assert.equal(resposta.status, 404);
    });
  }

  it('chamada de API inexistente responde 404 em JSON', async () => {
    const resposta = await pedir('/api/nao-existe', { headers: { accept: 'application/json' } });
    assert.equal(resposta.status, 404);
    assert.deepEqual(await resposta.json(), { error: 'Recurso não encontrado' });
  });
});
