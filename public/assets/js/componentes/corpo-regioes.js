// Copiado de redesign/revisao/componentes/corpo/regioes.js (aprovado em 11/11/2026, joelho só na frente desde 14/11).
// Não edite aqui à mão: mude a origem e copie de novo. Os ids também valem no servidor (registros.service.js).
//
// Mapa do corpo · 18 regiões em duas vistas (frente e costas), canvas 200 × 420.
// Lado = da pessoa: na frente, o lado ESQUERDO dela fica à DIREITA da tela; nas costas, à esquerda.
// Cada forma: [id, tipo, ...geometria]. tipo: 'e' = elipse (cx, cy, rx, ry) · 'r' = retângulo (x, y, w, h, raio) · 'p' = caminho (d; null = contorno do corpo).
window.REGIOES = {
  nomes: {
    'cabeca': 'Cabeça', 'pescoco': 'Pescoço', 'ombro-d': 'Ombro direito', 'ombro-e': 'Ombro esquerdo',
    'braco-d': 'Braço direito', 'braco-e': 'Braço esquerdo', 'mao-d': 'Mão direita', 'mao-e': 'Mão esquerda',
    'peito': 'Peito e abdômen', 'costas': 'Costas, parte alta', 'lombar': 'Lombar', 'quadril': 'Quadril',
    'coxa-d': 'Coxa direita', 'coxa-e': 'Coxa esquerda', 'joelho-d': 'Joelho direito', 'joelho-e': 'Joelho esquerdo',
    'pe-d': 'Pé direito', 'pe-e': 'Pé esquerdo',
  },
  // ordem de leitura (cabeça → pés, direita antes da esquerda), usada no teclado e na lista
  ordem: ['cabeca', 'pescoco', 'ombro-d', 'ombro-e', 'braco-d', 'braco-e', 'mao-d', 'mao-e', 'peito', 'costas', 'lombar', 'quadril', 'coxa-d', 'coxa-e', 'joelho-d', 'joelho-e', 'pe-d', 'pe-e'],
  // silhueta-base: cabeça + um contorno único e suave (metade direita espelhada; ver contornoCorpo) + mãos
  passivo: [['e', 100, 40, 27, 31], ['p', null], ['e', 43, 226, 13, 15], ['e', 157, 226, 13, 15]],
  frente: [
    ['cabeca', 'e', 100, 40, 26, 30], ['pescoco', 'r', 87, 66, 26, 24, 9],
    ['ombro-d', 'e', 64, 100, 20, 14], ['ombro-e', 'e', 136, 100, 20, 14],
    ['braco-d', 'r', 34, 112, 19, 88, 9.5], ['braco-e', 'r', 147, 112, 19, 88, 9.5],
    ['mao-d', 'e', 43, 225, 12, 14], ['mao-e', 'e', 157, 225, 12, 14],
    ['peito', 'r', 72, 92, 56, 94, 20], ['quadril', 'r', 70, 190, 60, 34, 14],
    ['coxa-d', 'r', 69, 226, 26, 80, 13], ['coxa-e', 'r', 105, 226, 26, 80, 13],
    ['joelho-d', 'e', 81.5, 318, 14, 13], ['joelho-e', 'e', 118.5, 318, 14, 13],
    ['pe-d', 'e', 81, 400, 15, 12], ['pe-e', 'e', 119, 400, 15, 12],
  ],
  costas: [
    ['cabeca', 'e', 100, 40, 26, 30], ['pescoco', 'r', 87, 66, 26, 24, 9],
    ['ombro-e', 'e', 64, 100, 20, 14], ['ombro-d', 'e', 136, 100, 20, 14],
    ['braco-e', 'r', 34, 112, 19, 88, 9.5], ['braco-d', 'r', 147, 112, 19, 88, 9.5],
    ['mao-e', 'e', 43, 225, 12, 14], ['mao-d', 'e', 157, 225, 12, 14],
    ['costas', 'r', 72, 92, 56, 52, 18], ['lombar', 'r', 74, 148, 52, 38, 14], ['quadril', 'r', 70, 190, 60, 34, 14],
    ['coxa-e', 'r', 69, 226, 26, 80, 13], ['coxa-d', 'r', 105, 226, 26, 80, 13],
    // joelho só na frente (revisão 14/11: nas costas parecia uma segunda marcação)
    ['pe-e', 'e', 81, 400, 15, 12], ['pe-d', 'e', 119, 400, 15, 12],
  ],
};
// metade direita do corpo: segmentos [tipo, ...pontos] a partir de (100, 62)
const METADE = [
  ['L', 112, 62], ['C', 112, 74, 113, 82, 120, 86], ['C', 128, 90, 144, 88, 154, 92], ['C', 163, 96, 168, 106, 168, 118],
  ['L', 168, 206], ['C', 168, 214, 163, 219, 157, 219], ['C', 151, 219, 146, 214, 146, 206], ['L', 146, 132],
  ['C', 146, 126, 143, 123, 139, 126], ['C', 137, 146, 136, 166, 135, 180], ['C', 135, 192, 138, 202, 138, 216],
  ['C', 138, 250, 134, 300, 133, 332], ['L', 131, 392], ['C', 131, 398, 136, 400, 136, 405], ['C', 136, 410, 128, 412, 119, 412],
  ['C', 110, 412, 104, 409, 104, 403], ['L', 104, 380], ['C', 104, 330, 104, 280, 103, 240], ['C', 103, 233, 101, 229, 100, 229],
]
window.contornoCorpo = (() => {
  let d = 'M100 62', pts = [[100, 62]]
  for (const sg of METADE) { d += sg[0] + sg.slice(1).join(' '); pts.push(sg.slice(-2)) }
  // volta pela esquerda: mesmos segmentos, de trás para frente, espelhados em x
  const mx = x => 200 - x
  for (let k = METADE.length - 1; k >= 0; k--) { const sg = METADE[k], ini = pts[k]
    if (sg[0] === 'L') d += `L${mx(ini[0])} ${ini[1]}`
    else d += `C${mx(sg[3])} ${sg[4]} ${mx(sg[1])} ${sg[2]} ${mx(ini[0])} ${ini[1]}`
  }
  return d + 'Z'
})()
window.formaSVG = (f, attrs = '') => f[1] === 'p' ? `<path d="${f[2] || window.contornoCorpo}" ${attrs}/>` : f[1] === 'e'
  ? `<ellipse cx="${f[2]}" cy="${f[3]}" rx="${f[4]}" ry="${f[5]}" ${attrs}/>`
  : `<rect x="${f[2]}" y="${f[3]}" width="${f[4]}" height="${f[5]}" rx="${f[6]}" ${attrs}/>`;
