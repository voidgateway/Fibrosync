// Humor (componentes/humor.css). Precisa de movimento.js antes.
//   var humor = humorLista.ligar(div.humor-lista, { nome: 'humor', aoMudar: function (lista) { … } });
//   humor.valor()               -> ['Calma', 'Com cansaço']
//   humor.definir(['Triste'])   -> marca sem avisar
//   humor.desabilitar(true)
// "Não sei" vale sozinho: marcá-lo desmarca os outros, e marcar outro desmarca o "Não sei".
(function () {
  var HUMORES = ['Bem', 'Calma', 'Com cansaço', 'Com ansiedade', 'Triste', 'Com irritação', 'Não sei'];
  var NAO_SEI = 'Não sei';

  // rostos do set de ícones (traço com respiro); '.' no começo = ponto (olho), com traço mais grosso
  var ARO = 'M19.7 8.41A8.5 8.5 0 1 1 16.25 4.64';
  var ROSTOS = {
    'Bem': [ARO, '.M9 10h.01M15 10h.01', 'M8.5 14c1 1.5 2.2 2.3 3.5 2.3s2.5-.8 3.5-2.3'],
    'Calma': [ARO, 'M7.9 10.3c.6.6 1.5.6 2.1 0M14 10.3c.6.6 1.5.6 2.1 0', 'M9.5 15c.8.6 1.6.9 2.5.9s1.7-.3 2.5-.9'],
    'Com cansaço': [ARO, 'M7.9 10.6h2.2M13.9 10.6h2.2', 'M12 14.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Z'],
    'Com ansiedade': [ARO, 'M7.8 9.2 10 8.1M16.2 9.2 14 8.1', '.M9 11h.01M15 11h.01', 'M8.5 15.6c.9-.8 1.6-.8 2.3 0s1.4.8 2.3 0 1.4-.8 2.3 0'],
    'Triste': [ARO, '.M9 10.5h.01M15 10.5h.01', 'M8.5 16.3c1-1.3 2.2-2 3.5-2s2.5.7 3.5 2'],
    'Com irritação': [ARO, 'M7.8 8.8 10 9.8M16.2 8.8 14 9.8', '.M9 11.8h.01M15 11.8h.01', 'M9.3 15.6h5.4'],
    'Não sei': [ARO, '.M9 10.5h.01M15 10.5h.01', 'M9.5 15h3.2'],
  };
  var MARCA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';

  function rosto(nome) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ROSTOS[nome].map(function (d) {
      return d.charAt(0) === '.' ? '<path class="ponto" d="' + d.slice(1) + '"/>' : '<path d="' + d + '"/>';
    }).join('') + '</svg>';
  }

  function ligar(lista, opcoes) {
    opcoes = opcoes || {};
    lista.innerHTML = HUMORES.map(function (h) {
      return '<label class="humor' + (h === NAO_SEI ? ' nao-sei' : '') + '">'
        + '<input type="checkbox" name="' + (opcoes.nome || 'humor') + '" value="' + h + '">'
        + '<span class="humor-rosto">' + rosto(h) + '</span>'
        + '<span class="humor-texto">' + h + '</span>'
        + '<span class="humor-marca">' + MARCA + '</span></label>';
    }).join('');
    var caixas = Array.prototype.slice.call(lista.querySelectorAll('input'));

    function valor() {
      return caixas.filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
    }

    caixas.forEach(function (caixa) {
      caixa.addEventListener('change', function () {
        if (caixa.checked) {
          caixas.forEach(function (outra) {
            if (outra === caixa) return;
            if (caixa.value === NAO_SEI || outra.value === NAO_SEI) outra.checked = false;
          });
          window.movimento.escolher(caixa.parentNode.querySelector('.humor-rosto'));
        }
        if (opcoes.aoMudar) opcoes.aoMudar(valor());
      });
    });

    return {
      valor: valor,
      definir: function (marcados) {
        caixas.forEach(function (c) { c.checked = (marcados || []).indexOf(c.value) !== -1; });
      },
      desabilitar: function (sim) {
        caixas.forEach(function (c) { c.disabled = sim; });
      },
    };
  }

  // rosto() também serve para mostrar o humor de um dia salvo (Histórico)
  window.humorLista = { ligar: ligar, rosto: rosto, HUMORES: HUMORES };
})();
