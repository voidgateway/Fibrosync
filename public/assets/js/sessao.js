// Telas do app: sessão e dados que já vêm no HTML.
//   <script src="../../assets/js/sessao.js"></script>   (no <head>, antes dos outros scripts)
//
// 1. Dados iniciais (30/11/2026): o servidor põe no HTML, num <script id="dados-iniciais">, as
//    respostas das buscas que a página faz ao abrir (src/services/dados-iniciais.service.js).
//    Uma busca GET com esse endereço é respondida na hora, uma vez, só com promessas já resolvidas:
//    a página desenha antes da primeira pintura (o script dela tem blocking="render"), a tela nasce
//    cheia e a troca de página vai de uma tela pronta para outra. As outras buscas vão à API.
// 2. Sessão (29/11/2026): o servidor já manda para Entrar quem abre uma tela sem sessão; isto cobre a
//    sessão que acaba com a tela aberta (servidor reiniciado, Sair em outra aba): a próxima chamada à
//    API responde 401 e a pessoa vai para Entrar, voltando depois para esta tela.
(function () {
  var iniciais = null;
  function lerIniciais() {
    if (iniciais) return iniciais;
    var el = document.getElementById('dados-iniciais');
    try { iniciais = el ? JSON.parse(el.textContent) : {}; } catch (e) { iniciais = {}; }
    return iniciais;
  }

  // uma resposta já pronta, com o que as páginas usam (ok, status, json, text)
  function respostaPronta(dados) {
    return {
      ok: true,
      status: 200,
      headers: { get: function (k) { return /content-type/i.test(k) ? 'application/json' : null; } },
      json: function () { return Promise.resolve(dados); },
      text: function () { return Promise.resolve(JSON.stringify(dados)); },
      clone: function () { return respostaPronta(dados); },
    };
  }

  var original = window.fetch;
  window.fetch = function (recurso, opcoes) {
    var url = typeof recurso === 'string' ? recurso : recurso.url;
    var endereco = new URL(url, window.location.href);
    var metodo = ((opcoes && opcoes.method) || (typeof recurso === 'string' ? 'GET' : recurso.method) || 'GET').toUpperCase();
    var chave = endereco.pathname + endereco.search;
    var guardados = lerIniciais();
    if (metodo === 'GET' && endereco.origin === window.location.origin && Object.prototype.hasOwnProperty.call(guardados, chave)) {
      var dados = guardados[chave];
      delete guardados[chave]; // vale só para a primeira busca; depois, a API
      return Promise.resolve(respostaPronta(dados));
    }
    return original.call(this, recurso, opcoes).then(function (resposta) {
      if (resposta.status === 401 && /^\/api\//.test(endereco.pathname)) {
        window.location.href = '/entrar/?volta=' + encodeURIComponent(window.location.pathname + window.location.search);
      }
      return resposta;
    });
  };
})();
