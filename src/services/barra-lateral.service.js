// Barra lateral no HTML das telas do app (03/12/2026).
//
// Os ícones da barra viram SVG embutido para cada um fazer o seu gesto ao passar o mouse
// (redesign/revisao/movimento/04-icones-barra.html; CSS em barra-lateral.css, gatilho em movimento.js).
// Fora da barra, os ícones continuam sendo <span class="icone"> com mask-image.
// O desenho é o mesmo de public/assets/icones/*.svg, com as partes que se movem marcadas em data-parte.
// Em Configurações, cada traço é uma linha inteira e o botão, preenchido com o fundo do item, cobre a linha.
// Com foto, o item "Perfil" mostra a foto e guarda o ícone escondido para o caso de ela não carregar.

const PARTES = {
  inicio: '<path data-parte="telhado" d="M4 10.5 12 4l8 6.5"/><path d="M18 13v5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 18.5v-9"/><path d="M10 20v-4.5a2 2 0 0 1 4 0V20"/>',
  historico: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v3.2h3.2"/><path data-parte="ponteiros" d="M12 8.5V12l2.8 1.8"/>',
  padroes: '<path d="M4 19.5h11M18 19.5h2"/><path data-parte="linha" pathLength="1" d="M5 15.5l4-4.5 4 3 6-6.5"/>'
    + '<path data-parte="ponto" style="--origem:9px 11px" d="M9 11h.01"/>'
    + '<path data-parte="ponto" style="--origem:13px 14px;--quando:.15" d="M13 14h.01"/>'
    + '<path data-parte="ponto" style="--origem:19px 7.5px;--quando:.35" d="M19 7.5h.01"/>',
  perfil: '<path data-parte="cabeca" d="M15.62 7.28A3.75 3.75 0 1 1 13.88 5"/><path d="M5 20c.9-3.5 3.6-5.5 7-5.5s6.1 2 7 5.5"/>',
  configuracoes: '<path d="M4 7h16M4 12h16M4 17h16"/>'
    + '<path data-parte="botao" style="--x:-2px" d="M16.7 5.9A2 2 0 1 1 15 5"/>'
    + '<path data-parte="botao" style="--x:3px" d="M9 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"/>'
    + '<path data-parte="botao" style="--x:-2px" d="M17 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"/>',
  sair: '<path d="M10 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H10"/><g data-parte="seta"><path d="M14 8l4 4-4 4"/><path d="M18 12H9"/></g>',
};

const svg = (nome, escondido) => `<svg class="icone-barra"${escondido ? ' hidden' : ''} viewBox="0 0 24 24" aria-hidden="true">${PARTES[nome]}</svg>`;
const ICONE = /<span class="icone" style="--icone: url\(\.\.\/\.\.\/assets\/icones\/([a-z]+)\.svg\)" aria-hidden="true"><\/span>/g;

// html da página -> html com a barra animada; foto: URL já conferida (pacientes.service.fotoDe) ou null
function montar(html, foto) {
  const inicio = html.indexOf('<aside class="barra">');
  const fim = html.indexOf('</aside>', inicio);
  if (inicio === -1 || fim === -1) return html;
  const barra = html.slice(inicio, fim).replace(ICONE, (original, nome) => {
    if (!PARTES[nome]) return original;
    if (nome !== 'perfil' || !foto) return svg(nome);
    const src = foto.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    return `${svg('perfil', true)}<img class="barra-foto" src="${src}" alt="" onerror="this.previousElementSibling.hidden=false;this.remove()">`;
  });
  return html.slice(0, inicio) + barra + html.slice(fim);
}

module.exports = { montar };
