// Catálogo: como cada tipo de objeto se comporta no mundo.
//
// corpos: retângulos sólidos, medidos a partir do "pé" do objeto (o meio da base
//         do desenho): { dx, largura, fundo }. "fundo" cresce para cima.
// luz:    clarão à noite: { dy, raio, cor }.
// alto:   objetos que cobrem a personagem e por isso ficam translúcidos.

const c = (largura, fundo, dx = 0) => ({ dx, largura, fundo });
const AMARELO = [255, 205, 120];

export const CATALOGO = {
  casa: { corpos: [c(188, 128)], alto: true, luz: { dy: -60, raio: 110, cor: AMARELO } },
  cafe: { corpos: [c(196, 128, -10)], alto: true, luz: { dy: -50, raio: 130, cor: AMARELO } },
  vitrine: { corpos: [c(204, 128)], alto: true, luz: { dy: -50, raio: 120, cor: AMARELO } },
  arvore: { corpos: [c(38, 18)], alto: true },
  pinheiro: { corpos: [c(34, 18)], alto: true },
  'arvore-outono': { corpos: [c(38, 18)], alto: true },
  'arvore-coracao': { corpos: [c(84, 30)], alto: true },
  arbusto: { corpos: [c(34, 14)] },
  'arbusto-flor': { corpos: [c(34, 14)] },
  'flores-quentes': { corpos: [] },
  'flores-frias': { corpos: [] },
  pedra: { corpos: [c(46, 20)] },
  pedrinhas: { corpos: [] },
  tronco: { corpos: [c(78, 18)] },
  cogumelo: { corpos: [] },
  mesa: { corpos: [c(102, 26)] },
  banco: { corpos: [c(72, 18)] },
  poste: { corpos: [c(18, 10)], luz: { dy: -96, raio: 120, cor: AMARELO } },
  mural: { corpos: [c(80, 16)] },
  varal: { corpos: [c(126, 12)] },
  correio: { corpos: [c(18, 12)] },
  canteiro: { corpos: [c(88, 34)] },
  cerca: { corpos: [c(62, 12)] },
  placa: { corpos: [c(16, 10)] },
  regador: { corpos: [c(26, 10)] },
  poco: { corpos: [c(68, 34)] },
  'portao-fechado': { corpos: [c(150, 20)], alto: true },
  'portao-aberto': { corpos: [c(38, 20, -56), c(38, 20, 56)], alto: true },
  barquinho: { corpos: [c(104, 28)] },
  garrafa: { corpos: [] },
  fogueira: { corpos: [c(52, 26)], luz: { dy: -24, raio: 170, cor: [255, 170, 90], treme: true } },
  'bau-fechado': { corpos: [c(50, 24)] },
  'bau-aberto': { corpos: [c(50, 24)], luz: { dy: -30, raio: 60, cor: AMARELO } },
  luneta: { corpos: [c(28, 14)] },
  polaroid: { corpos: [], flutua: true },
  carta: { corpos: [], flutua: true },
  coracao: { corpos: [], flutua: true },
  estrela: { corpos: [], flutua: true, luz: { dy: -12, raio: 90, cor: [255, 235, 160] } },
};

/** Retângulos sólidos do objeto, já na posição do mundo. */
export function solidosDe(obj) {
  return CATALOGO[obj.sprite].corpos.map((corpo) => ({
    x0: obj.x + corpo.dx - corpo.largura / 2,
    x1: obj.x + corpo.dx + corpo.largura / 2,
    y0: obj.y - corpo.fundo,
    y1: obj.y,
  }));
}

/** Distância dos pés dela (x, y) até a parte mais próxima do objeto. */
export function distanciaAte(obj, x, y) {
  const solidos = solidosDe(obj);
  if (!solidos.length) solidos.push({ x0: obj.x - 8, x1: obj.x + 8, y0: obj.y - 10, y1: obj.y });
  return Math.min(...solidos.map((s) => Math.hypot(
    Math.max(s.x0 - x, 0, x - s.x1),
    Math.max(s.y0 - y, 0, y - s.y1),
  )));
}
