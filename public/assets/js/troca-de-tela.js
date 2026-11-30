// Troca de tela com a barra lateral (30/11/2026, opção C de redesign/revisao/movimento/03-troca-de-tela.html):
// o conteúdo desliza na direção da barra. Ir para um item abaixo na barra: o conteúdo sobe;
// acima: desce; a mesma tela (outro dia, outro período): só o fade. O CSS está nos tokens.
//   <script src="../../assets/js/troca-de-tela.js"></script>   (no <head>, sem defer: precisa
//   ouvir o pagereveal antes da primeira pintura)
// Quem decide é a página nova: compara a tela de onde veio com a atual e marca <html data-troca>.
(function () {
  // a posição de cada tela na barra
  var ORDEM = { inicio: 0, historico: 1, padroes: 2, perfil: 3, configuracoes: 4 };

  function tela(url) {
    if (!url) return null;
    try { return new URL(url).pathname.split('/')[1]; } catch (e) { return null; }
  }
  function posicao(nome) {
    return Object.prototype.hasOwnProperty.call(ORDEM, nome) ? ORDEM[nome] : null;
  }

  window.addEventListener('pagereveal', function (evento) {
    if (!evento.viewTransition) return;
    var veio = window.navigation && navigation.activation && navigation.activation.from
      ? navigation.activation.from.url
      : document.referrer;
    var de = tela(veio);
    var para = tela(window.location.href);
    var sentido;
    if (de === para) sentido = 'mesma';
    // o Registro não está na barra: entrar nele faz o conteúdo subir (como abrir algo); sair dele, descer
    else if (para === 'registro') sentido = 'desce';
    else if (de === 'registro') sentido = 'sobe';
    else if (posicao(de) === null || posicao(para) === null) sentido = 'desce';
    else sentido = posicao(para) > posicao(de) ? 'desce' : 'sobe';
    document.documentElement.setAttribute('data-troca', sentido);
  });
})();
