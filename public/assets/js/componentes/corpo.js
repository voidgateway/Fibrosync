// Mapa do corpo (componentes/corpo.css). Precisa de movimento.js, corpo-regioes.js e regua.js antes.
//   var mapa = corpo.ligar(div, { aoMudar: function (regioes) { … } });   // regioes = { lombar: 5 }
//   mapa.valor() · mapa.definir({ lombar: 5 }) · mapa.desabilitar(true)
//
// Comportamento (protótipo de 11/11 e Registro de 14/11/2026):
// - o mapa abre sem região escolhida;
// - escolher uma região (no desenho, no seletor ou num item da lista) abre a régua dela;
// - escolher um número pinta a região pelo tamanho da dor e ela responde com a mola;
// - "Tirar esta região" volta a região para vazia.
(function () {
  var R = window.REGIOES;

  function vista(lado, nome, esquerdaPrimeiro) {
    var todas = R.passivo.map(function (f) { return [''].concat(f); }).concat(R[lado]);
    var formas = function (attrs) { return todas.map(function (f) { return window.formaSVG(f, attrs); }).join(''); };
    var regioes = R[lado].map(function (f) {
      return window.formaSVG(f, 'class="corpo-regiao" data-regiao="' + f[0] + '"');
    }).join('');
    return '<div class="corpo-vista"><span class="corpo-vista-nome">' + nome + '</span>'
      + '<svg viewBox="0 0 200 420" aria-hidden="true"><g class="corpo-contorno">' + formas('') + '</g>'
      + '<g class="corpo-fundo">' + formas('') + '</g><g>' + regioes + '</g></svg>'
      // lado = da pessoa: na frente, a direita dela fica à esquerda da tela
      + '<div class="corpo-lados" aria-hidden="true"><span>' + (esquerdaPrimeiro ? 'esquerda' : 'direita') + '</span>'
      + '<span>' + (esquerdaPrimeiro ? 'direita' : 'esquerda') + '</span></div></div>';
  }

  var uid = 0;

  function ligar(raiz, opcoes) {
    opcoes = opcoes || {};
    var id = 'corpo' + (++uid);
    var regioes = {};
    var atual = null;
    var leitura = false;

    raiz.classList.add('corpo');
    raiz.innerHTML = '<div class="corpo-vistas">' + vista('frente', 'Frente', false) + vista('costas', 'Costas', true) + '</div>'
      + '<div class="corpo-painel">'
      + '<div><label class="corpo-rotulo" for="' + id + '-seletor">Região</label>'
      + '<select class="corpo-seletor" id="' + id + '-seletor"><option value="" disabled>Escolha uma região</option>'
      + R.ordem.map(function (r) { return '<option value="' + r + '">' + R.nomes[r] + '</option>'; }).join('')
      + '</select></div>'
      + '<div data-regiao-atual></div>'
      + '<div data-lista hidden><p class="corpo-lista-titulo">Onde dói hoje</p><div class="corpo-chips" data-chips></div></div>'
      + '</div>';

    var seletor = raiz.querySelector('select');
    var caixa = raiz.querySelector('[data-regiao-atual]');
    var chips = raiz.querySelector('[data-chips]');
    var formas = Array.prototype.slice.call(raiz.querySelectorAll('.corpo-regiao'));

    function avisar() {
      if (opcoes.aoMudar) opcoes.aoMudar(valor());
    }

    function valor() {
      var copia = {};
      Object.keys(regioes).forEach(function (r) { copia[r] = regioes[r]; });
      return copia;
    }

    function pintarDesenho() {
      formas.forEach(function (forma) {
        var r = forma.dataset.regiao;
        var v = regioes[r];
        forma.classList.toggle('marcada', v !== undefined);
        forma.classList.toggle('atual', r === atual);
        forma.style.setProperty('--intensidade', v === undefined ? 0 : (0.25 + 0.75 * v / 10).toFixed(2));
      });
    }

    function pintarLista() {
      var marcadas = R.ordem.filter(function (r) { return regioes[r] !== undefined; });
      raiz.querySelector('[data-lista]').hidden = !marcadas.length; // sem região, a lista não repete o seletor
      if (!marcadas.length) return;
      chips.innerHTML = marcadas.map(function (r) {
        return '<button type="button" class="corpo-chip" data-ir="' + r + '" aria-current="' + (r === atual) + '"><b>' + regioes[r] + '</b>' + R.nomes[r] + '</button>';
      }).join('');
      chips.querySelectorAll('[data-ir]').forEach(function (botao) {
        botao.addEventListener('click', function () { escolherRegiao(botao.dataset.ir); });
      });
    }

    function pintarRegiao() {
      seletor.value = atual || '';
      if (!atual) {
        caixa.innerHTML = '<p class="corpo-dica">Escolha onde dói, no desenho ou na lista acima.</p>';
        return;
      }
      var v = regioes[atual];
      caixa.innerHTML = '<fieldset class="regua regua-pequena corpo-regua"' + (leitura ? ' disabled' : '') + '>'
        + '<legend class="regua-titulo"><h3>' + R.nomes[atual] + ': quanto dói aqui?</h3></legend>'
        + '<div class="regua-segs">' + window.regua.segmentos(id + '-regua') + '</div></fieldset>'
        + '<div class="corpo-acoes" data-acoes></div>';
      var regua = window.regua.ligar(caixa.querySelector('fieldset'), {
        aoMudar: function (novo) {
          regioes[atual] = novo;
          var forma = raiz.querySelector('.corpo-regiao[data-regiao="' + atual + '"]');
          pintarDesenho();
          pintarLista();
          pintarAcoes();
          if (forma) window.movimento.escolher(forma);
          avisar();
        },
      });
      regua.definir(v === undefined ? null : v);
      pintarAcoes();
    }

    function pintarAcoes() {
      var acoes = caixa.querySelector('[data-acoes]');
      if (!acoes) return;
      var v = regioes[atual];
      if (v === undefined) {
        acoes.innerHTML = '<span class="corpo-dica">Escolha um número</span>';
        return;
      }
      acoes.innerHTML = '<span class="regua-valor">' + v + '<small>de 10</small></span>'
        + (leitura ? '' : '<button type="button" class="btn btn-danger">Tirar esta região</button>');
      var tirar = acoes.querySelector('button');
      if (tirar) tirar.addEventListener('click', function () {
        delete regioes[atual];
        pintar();
        avisar();
        seletor.focus();
      });
    }

    function escolherRegiao(r) {
      atual = r;
      pintar();
    }

    function pintar() {
      pintarDesenho();
      pintarLista();
      pintarRegiao();
    }

    formas.forEach(function (forma) {
      forma.addEventListener('click', function () { escolherRegiao(forma.dataset.regiao); });
    });
    seletor.addEventListener('change', function () { escolherRegiao(seletor.value || null); });

    pintar();

    return {
      valor: valor,
      definir: function (novas) {
        regioes = {};
        Object.keys(novas || {}).forEach(function (r) { regioes[r] = novas[r]; });
        atual = null;
        pintar();
      },
      desabilitar: function (sim) {
        leitura = sim;
        raiz.classList.toggle('leitura', sim);
        pintar();
      },
    };
  }

  window.corpo = { ligar: ligar };
})();
