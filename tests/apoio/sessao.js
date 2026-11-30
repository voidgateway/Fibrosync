// Apoio dos testes: entrar numa conta e guardar o cookie da sessão (29/11/2026).
// As rotas da conta exigem login; o teste manda o cookie como o navegador mandaria.

// o cookie da sessão que a resposta abriu ('fibrosync_sessao=…'), ou ''
function cookieDa(resposta) {
  const linhas = typeof resposta.headers.getSetCookie === 'function' ? resposta.headers.getSetCookie() : [];
  const sessao = linhas.find((l) => l.startsWith('fibrosync_sessao='));
  return sessao ? sessao.split(';')[0] : '';
}

// entra com e-mail e senha e devolve uma função fetch que já manda o cookie
async function entrar(baseUrl, email, senha) {
  const resposta = await fetch(new URL('/api/pacientes/login', baseUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, senha }),
  });
  if (resposta.status !== 200) throw new Error(`não entrou: ${resposta.status}`);
  return comCookie(baseUrl, cookieDa(resposta));
}

// fetch com o cookie: pedir('GET', '/api/conta') · pedir('POST', '/api/registros', { … })
function comCookie(baseUrl, cookie) {
  const pedir = (metodo, caminho, corpo, extra = {}) => fetch(new URL(caminho, baseUrl), {
    method: metodo,
    redirect: 'manual',
    ...extra,
    headers: { 'Content-Type': 'application/json', cookie, ...(extra.headers || {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  pedir.cookie = cookie;
  return pedir;
}

// a conta 1 dos mocks
const VIVI = { email: 'vivi@gmail.com', senha: 'Vivi1234' };

module.exports = { cookieDa, entrar, comCookie, VIVI };
