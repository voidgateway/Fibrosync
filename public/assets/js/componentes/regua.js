// Régua de intensidade (componentes/regua.css). Precisa de movimento.js antes.
//   var dor = regua.ligar(fieldset, { vazia: 'Escolha um número', aoMudar: function (valor) { … } });
//   dor.valor()          -> número ou null
//   dor.definir(6)       -> marca sem avisar (para carregar um registro)
//   dor.limpar()
//
// Comportamento (protótipo de 09/11/2026):
// - onze radios nativos: o leitor anuncia "Dor agora, 4"; começa sem nada marcado;
// - as setas param nas pontas (o radio nativo daria a volta de 10 para 0); Home e End vão a 0 e 10;
// - arrastar pelos blocos vai escolhendo o que está sob o dedo ou o cursor;
// - "Limpar" aparece só com valor; o número escolhido responde com a mola (nunca ao limpar).
(function () {
  function ligar(fieldset, opcoes) {
    opcoes = opcoes || {};
    var radios = Array.prototype.slice.call(fieldset.querySelectorAll('input[type="radio"]'));
    var segs = Array.prototype.slice.call(fieldset.querySelectorAll('.regua-seg'));
    var leitura = fieldset.querySelector('.regua-leitura');

    function valor() {
      var marcado = radios.find(function (r) { return r.checked; });
      return marcado ? Number(marcado.value) : null;
    }

    function pintar(mola) {
      var v = valor();
      segs.forEach(function (seg, i) { seg.classList.toggle('cheio', v !== null && i < v); });
      if (!leitura) return;
      if (v === null) {
        leitura.innerHTML = '<span class="regua-vazia"></span>';
        leitura.firstChild.textContent = opcoes.vazia || 'Escolha um número';
        return;
      }
      leitura.innerHTML = '<span class="regua-valor">' + v + '<small>de 10</small></span>'
        + (fieldset.disabled ? '' : '<button type="button" class="regua-limpar">Limpar</button>');
      if (mola) window.movimento.escolher(leitura.querySelector('.regua-valor'));
      var botao = leitura.querySelector('.regua-limpar');
      if (botao) botao.addEventListener('click', function () {
        limpar();
        avisar();
        radios[0].focus();
      });
    }

    function avisar() {
      if (opcoes.aoMudar) opcoes.aoMudar(valor());
    }

    function escolher(i) {
      if (fieldset.disabled || radios[i].checked) return;
      radios[i].checked = true;
      pintar(true);
      avisar();
    }

    function definir(v) {
      radios.forEach(function (r) { r.checked = v !== null && v !== undefined && Number(r.value) === v; });
      pintar(false);
    }

    function limpar() {
      definir(null);
    }

    radios.forEach(function (r, i) {
      r.addEventListener('change', function () {
        pintar(true);
        avisar();
      });
      r.addEventListener('keydown', function (e) {
        var ultimo = radios.length - 1;
        if ((e.key === 'ArrowRight' || e.key === 'ArrowUp') && i === ultimo) e.preventDefault();
        else if ((e.key === 'ArrowLeft' || e.key === 'ArrowDown') && i === 0) e.preventDefault();
        else if (e.key === 'Home' || e.key === 'End') {
          e.preventDefault();
          var alvo = e.key === 'Home' ? 0 : ultimo;
          radios[alvo].focus();
          escolher(alvo);
        }
      });
    });

    // arrastar pelos blocos
    var arrastando = false;
    var trilho = fieldset.querySelector('.regua-segs');
    function pegar(e) {
      var el = document.elementFromPoint(e.clientX, e.clientY);
      var seg = el && el.closest('.regua-seg');
      if (!seg || !trilho.contains(seg)) return;
      var i = segs.indexOf(seg);
      radios[i].focus({ preventScroll: true });
      escolher(i);
    }
    trilho.addEventListener('pointerdown', function (e) {
      if (fieldset.disabled) return;
      arrastando = true;
      pegar(e);
    });
    trilho.addEventListener('pointermove', function (e) { if (arrastando) pegar(e); });
    window.addEventListener('pointerup', function () { arrastando = false; });

    pintar(false);
    return { valor: valor, definir: definir, limpar: limpar, pintar: function () { pintar(false); } };
  }

  // monta o HTML dos onze blocos (o título e as pontas ficam na página)
  function segmentos(nome) {
    var html = '';
    for (var i = 0; i <= 10; i++) {
      html += '<label class="regua-seg"><input type="radio" name="' + nome + '" value="' + i + '" aria-label="' + i + '">' + i + '</label>';
    }
    return html;
  }

  window.regua = { ligar: ligar, segmentos: segmentos };
})();
