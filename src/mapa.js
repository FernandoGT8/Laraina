// O mapa inteiro: o tipo de chão em cada ponto e onde fica cada objeto.
// As posições estão em blocos (0 a 48 na horizontal, 0 a 64 na vertical).
// O mundo sobe de baixo para cima: o jardim fica no y = 63 e o mirante no y = 7.
import { TILE, MAPA_LARGURA, MAPA_ALTURA } from './constantes.js';
import { acaso, sorteador } from './acaso.js';

export const CHAO = {
  GRAMA: 0, BOSQUE: 1, TERRA: 2, PEDRA: 3, AREIA: 4, AGUA: 5, PIER: 6, CEU: 7, MIRANTE: 8,
};
const { GRAMA, BOSQUE, TERRA, PEDRA, AREIA, AGUA, PIER, CEU, MIRANTE } = CHAO;

// Cada área vai do fim da anterior até a linha "ate".
export const AREAS = [
  { id: 'mirante', ate: 14.6 },
  { id: 'lago', ate: 27.6 },
  { id: 'bosque', ate: 40 },
  { id: 'vila', ate: 52 },
  { id: 'jardim', ate: 64 },
];
export const areaEm = (yEmPixels) => AREAS.find((a) => yEmPixels / TILE < a.ate) ?? AREAS.at(-1);

export const INICIO = { x: 12.2 * TILE, y: 59.3 * TILE };

// ---------------------------------------------------------------------- chão
// Formas pintadas umas sobre as outras, como camadas: a última cobre as anteriores.
const elipse = (tipo, cx, cy, rx, ry) => ({ tipo, elipse: [cx, cy, rx, ry], caixa: [cx - rx, cy - ry, cx + rx, cy + ry] });
const retangulo = (tipo, x0, y0, x1, y1) => ({ tipo, reto: true, caixa: [x0, y0, x1, y1] });
function faixa(tipo, largura, ...pontos) {
  const xs = pontos.map((p) => p[0]);
  const ys = pontos.map((p) => p[1]);
  const r = largura / 2;
  return {
    tipo, pontos, raio: r,
    caixa: [Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r],
  };
}

const FORMAS = [
  // Lago: areia em volta, água dentro.
  elipse(AREIA, 31, 21.4, 14.6, 6.4),
  // Caminho principal, da porta de casa até o mirante.
  faixa(TERRA, 2.3, [12.2, 58], [12.4, 59.8], [18, 60], [24, 59.4], [24.2, 55], [24, 50]),
  faixa(TERRA, 2.3, [24, 44], [24, 41], [20, 38.4], [18.4, 35.4], [21.6, 32.6], [25, 30.6], [24.4, 28.4],
    [20, 27], [15, 24.6], [13.6, 20.6], [16, 16.6], [21, 15.9], [24, 15.4], [24, 11]),
  // Ramais para as memórias que ficam fora do caminho.
  faixa(TERRA, 1.7, [24, 59.4], [31, 59.8], [38, 58.6], [41, 58.4]),
  faixa(TERRA, 1.6, [18.6, 35.6], [15, 36], [11.4, 34.8]),
  faixa(TERRA, 1.6, [21.6, 32.8], [26, 34.4], [32, 35.4]),
  elipse(TERRA, 34, 35, 3.9, 2.1),
  // Vila: praça calçada e as calçadas da frente das lojas.
  elipse(PEDRA, 24, 46.8, 6.8, 3.5),
  faixa(PEDRA, 2.2, [7, 47.4], [24, 47.4], [41.5, 47.4]),
  // Mirante: calçadinha em volta do banco.
  elipse(PEDRA, 24, 10.3, 4.6, 1.7),
  elipse(AGUA, 31, 20.4, 12.6, 4.3),
  retangulo(PIER, 30.1, 19, 32.3, 25.8),
];

function dentro(f, x, y) {
  const [x0, y0, x1, y1] = f.caixa;
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  if (f.reto) return true;
  if (f.elipse) {
    const [cx, cy, rx, ry] = f.elipse;
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  }
  for (let i = 1; i < f.pontos.length; i++) {
    const [ax, ay] = f.pontos[i - 1];
    const [bx, by] = f.pontos[i];
    const vx = bx - ax;
    const vy = by - ay;
    // Ponto do trecho mais perto de (x, y): t = 0 é uma ponta, t = 1 é a outra.
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    if ((x - ax - t * vx) ** 2 + (y - ay - t * vy) ** 2 <= f.raio * f.raio) return true;
  }
  return false;
}

/**
 * Tipo de chão no ponto, em blocos. (ex, ey) é o mesmo ponto "entortado" pelo
 * ruído: as margens naturais usam ele, e o píer, que é reto, usa o original.
 */
export function chaoEm(x, y, ex = x, ey = y) {
  for (let i = FORMAS.length - 1; i >= 0; i--) {
    const f = FORMAS[i];
    if (f.reto ? dentro(f, x, y) : dentro(f, ex, ey)) return f.tipo;
  }
  if (ey < 6.95) return CEU;
  if (ey < 14.6) return MIRANTE;
  if (ey > 27.8 && ey < 40.2) return BOSQUE;
  return GRAMA;
}

export const ehVerde = (tipo) => tipo === GRAMA || tipo === BOSQUE || tipo === MIRANTE;
export const ehIntransponivel = (tipo) => tipo === AGUA || tipo === CEU;

// -------------------------------------------------------------------- objetos
// [desenho, x, y, extras]. "memoria" liga o objeto ao id de conteudo/memorias.json;
// "reacao" liga ao texto de conteudo/textos.json.
const FIXOS = [
  // Jardim de casa
  ['casa', 12.2, 57.4, { reacao: 'casa' }],
  ['correio', 17, 58.7, { memoria: 'm01' }],
  ['canteiro', 29, 58.4, { memoria: 'm02' }],
  ['varal', 40, 57.2, { memoria: 'm03' }],
  ['regador', 32.4, 58.4, { reacao: 'regador' }],
  ['arbusto-flor', 34.6, 61.8],
  ['flores-quentes', 8.2, 58.4], ['flores-frias', 16, 57], ['flores-frias', 7, 59.6],
  ['flores-quentes', 21.6, 56.6], ['arbusto-flor', 27, 54.4], ['flores-frias', 26.8, 61.6],
  ['arvore', 20.2, 63.2], ['arvore-outono', 35, 55.6], ['arvore', 6, 63.3], ['arbusto-flor', 19.6, 54.6],
  ['pedrinhas', 14.6, 61.8], ['flores-quentes', 37.4, 60.6], ['flores-quentes', 44, 59.4],
  // Vila
  ['cafe', 9.6, 46, { reacao: 'cafe' }],
  ['mesa', 16, 46, { memoria: 'm04' }],
  ['mural', 29.4, 43.8, { memoria: 'm05' }],
  ['vitrine', 38, 46, { memoria: 'm06' }],
  ['banco', 18.7, 50.4, { reacao: 'banco' }],
  ['banco', 29.4, 50.8, { reacao: 'banco' }],
  ['poste', 21.2, 43.4, { reacao: 'poste' }],
  ['poste', 33.6, 46, { reacao: 'poste' }],
  ['poste', 14.2, 49.6, { reacao: 'poste' }],
  ['placa', 21.9, 51.6, { reacao: 'placa' }],
  ['poco', 24.2, 47.8, { reacao: 'poco' }], ['flores-quentes', 13.2, 46.2], ['flores-frias', 42.4, 46.4],
  ['arbusto-flor', 32.4, 44], ['arbusto-flor', 18.6, 44], ['flores-frias', 26.4, 51.2],
  ['arvore-outono', 7, 51.6], ['arvore', 40.5, 51.6], ['arbusto', 36.6, 51], ['arbusto', 11.4, 51],
  // Bosque
  ['arvore-coracao', 10.4, 34, { memoria: 'm07' }],
  ['fogueira', 34, 35.4, { memoria: 'm08' }],
  ['bau-fechado', 43.2, 31, { memoria: 'm09' }],
  ['tronco', 30.6, 37.4, { reacao: 'tronco' }],
  ['tronco', 38, 37.4, { reacao: 'tronco' }],
  ['cogumelo', 14, 37.4, { reacao: 'cogumelo' }],
  ['cogumelo', 38.6, 33.6], ['cogumelo', 40.6, 32.8], ['cogumelo', 41.6, 32],
  ['pedra', 27.6, 31.2, { reacao: 'pedra' }],
  // Lago
  ['barquinho', 21.3, 22.2, { memoria: 'm10' }],
  ['garrafa', 41.4, 24.7, { memoria: 'm11' }],
  ['polaroid', 31.2, 19.8, { memoria: 'm12' }],
  ['pedra', 35.8, 26.6, { reacao: 'pedra' }], ['pedrinhas', 27, 26.4], ['pedrinhas', 38.6, 25.8],
  ['poste', 28.6, 26.4, { reacao: 'poste' }],
  ['flores-frias', 11.4, 22.4], ['arbusto-flor', 16.2, 21], ['flores-quentes', 15.8, 18.6],
  ['tronco', 10.6, 26.2, { reacao: 'tronco' }],
  // Mirante
  ['portao-fechado', 24, 14.9, { portao: true, reacao: 'portao' }],
  ['banco', 24, 9.6, { final: true }],
  ['luneta', 29.4, 9.3, { reacao: 'luneta' }],
  ['poste', 18.6, 9.7, { reacao: 'poste' }], ['poste', 32.4, 10.6, { reacao: 'poste' }],
  ['flores-quentes', 20.4, 12.4], ['flores-frias', 27.8, 12.6], ['arbusto-flor', 16, 9],
  ['flores-frias', 21.6, 13.2], ['flores-quentes', 26.4, 13.4], ['arbusto-flor', 35.6, 9.2],
  ['flores-quentes', 13.6, 10.4], ['flores-frias', 38.4, 11.4], ['flores-quentes', 42, 9.6],
  ['flores-frias', 9.4, 11.6], ['arbusto-flor', 6, 9.4],
];

// Onde cai a estrela depois que ela encontra tudo.
export const LUGAR_DA_ESTRELA = { x: 19.8 * TILE, y: 11.6 * TILE };

// Trilha sem marca no chão até o baú escondido: nada de árvore em cima dela.
const TRILHA_ESCONDIDA = faixa(BOSQUE, 2.4, [37, 35], [39.8, 33.8], [43.2, 32.2]);

function cercas(lista) {
  // Cerca entre o jardim e a vila, com passagem no caminho.
  for (let x = 1; x < 48; x += 1.92) if (x < 21.6 || x > 26.6) lista.push(['cerca', x, 52.6]);
  // Parapeito do mirante: atrás dele só existe o céu.
  for (let x = 0.9; x < 49; x += 1.92) lista.push(['cerca', x, 7.5]);
  // Sebe que separa o lago do mirante. O portão é a única passagem.
  for (const [linha, desvio] of [[14, 0], [14.6, 0.55]]) {
    for (let x = 0.3 + desvio; x < 48; x += 1.08) {
      if (x < 21.4 || x > 26.6) lista.push([acaso(x * 10, linha * 10) < 0.25 ? 'arbusto-flor' : 'arbusto', x, linha]);
    }
  }
  for (let x = 0.5; x < 48; x += 1.15) lista.push(['arbusto', x, 63.9]);
}

/** Planta árvores e arbustos sem tapar caminho, praia, objeto ou trilha. */
function vegetacao(lista) {
  const sorte = sorteador(2024);
  const importantes = lista.filter((o) => o[3]);

  const cabeArvore = (x, y) => {
    for (let dy = -2.8; dy <= 0.6; dy += 0.4) {
      for (let dx = -1.8; dx <= 1.8; dx += 0.4) {
        if (!ehVerde(chaoEm(x + dx, y + dy))) return false;
      }
    }
    for (let dx = -1; dx <= 1; dx += 0.5) if (dentro(TRILHA_ESCONDIDA, x + dx, y - 0.2)) return false;
    // A copa sobe quase 5 blocos: não pode esconder nada interessante atrás.
    if (importantes.some(([, ox, oy]) => Math.abs(ox - x) < 3 && oy > y - 5.6 && oy < y + 1.4)) return false;
    return !lista.some(([s, ox, oy]) => Math.abs(ox - x) < (/arvore|pinheiro/.test(s) ? 2.1 : 1.6)
      && Math.abs(oy - y) < (/arvore|pinheiro/.test(s) ? 1.5 : 1));
  };
  const escolher = (y) => {
    const n = sorte();
    if (y > 27.8 && y < 41) return n < 0.5 ? 'pinheiro' : n < 0.8 ? 'arvore' : 'arvore-outono';
    if (y > 40) return n < 0.6 ? 'arvore' : 'arvore-outono';
    return n < 0.6 ? 'pinheiro' : 'arvore';
  };

  // Paredão de árvores nos dois lados do mapa. No mirante ficam só arbustos,
  // porque uma árvore ali subiria na frente do céu.
  for (let y = 13; y < 63; y += 1.9) {
    for (const x of [0.6 + sorte() * 0.9, 46.5 + sorte() * 0.9]) {
      if (Math.abs(y - 14.4) > 0.8) lista.push([escolher(y), x, y + sorte() * 0.5]);
    }
  }
  for (let y = 8.6; y < 12.4; y += 0.9) lista.push(['arbusto', 0.8, y], ['arbusto-flor', 47.2, y]);

  // Bosque fechado e algumas árvores soltas nas outras áreas.
  for (let y = 16; y < 62; y += 1.5) {
    const denso = y > 28 && y < 41.5;
    for (let x = 3; x < 46; x += denso ? 2.1 : 3.4) {
      const px = x + (sorte() - 0.5) * 1.4;
      const py = y + (sorte() - 0.5) * 1;
      const chance = denso ? 0.95 : y > 41 ? 0.16 : 0.4;
      if (sorte() < chance && cabeArvore(px, py)) lista.push([escolher(py), px, py]);
    }
  }

  // Miudezas para o chão não ficar vazio.
  for (let i = 0; i < 260; i++) {
    const x = 2.5 + sorte() * 43;
    const y = 8.4 + sorte() * 54;
    const folga = [[0, 0], [-0.8, 0], [0.8, 0], [0, -0.7], [0, 0.6]];
    if (!folga.every(([dx, dy]) => ehVerde(chaoEm(x + dx, y + dy)))) continue;
    if (dentro(TRILHA_ESCONDIDA, x, y)) continue;
    if (lista.some(([, ox, oy]) => Math.abs(ox - x) < 1.7 && Math.abs(oy - y) < 0.9)) continue;
    if (importantes.some(([, ox, oy]) => Math.abs(ox - x) < 3 && Math.abs(oy - y) < 1.8)) continue;
    const n = sorte();
    const noBosque = y > 28 && y < 40;
    const tipo = noBosque
      ? (n < 0.35 ? 'arbusto' : n < 0.6 ? 'cogumelo' : n < 0.8 ? 'pedrinhas' : 'flores-frias')
      : (n < 0.3 ? 'flores-quentes' : n < 0.6 ? 'flores-frias' : n < 0.8 ? 'arbusto-flor' : 'pedrinhas');
    lista.push([tipo, x, y]);
  }
}

const DESENHO_POR_TIPO = { carta: 'carta', foto: 'polaroid', frase: 'coracao' };

/**
 * Monta a lista final de objetos. Memórias novas do JSON que tenham "posicao"
 * (em blocos) entram no mapa sem precisar mexer neste arquivo.
 */
export function criarObjetos(memorias = []) {
  const lista = [...FIXOS];
  cercas(lista);
  vegetacao(lista);
  const jaNoMapa = new Set(FIXOS.map((o) => o[3]?.memoria).filter(Boolean));
  for (const m of memorias) {
    if (!m.posicao || jaNoMapa.has(m.id)) continue;
    lista.push([DESENHO_POR_TIPO[m.tipo] ?? 'brilho', m.posicao.x, m.posicao.y, { memoria: m.id }]);
  }
  const ids = new Set(memorias.map((m) => m.id));
  return lista.map(([sprite, x, y, extras = {}]) => {
    const obj = { sprite, x: Math.round(x * TILE), y: Math.round(y * TILE), ...extras };
    // Se a memória foi tirada do JSON, o objeto continua lá, só como enfeite.
    if (obj.memoria && !ids.has(obj.memoria)) delete obj.memoria;
    return obj;
  }).filter((o) => o.x > -64 && o.x < MAPA_LARGURA + 64 && o.y < MAPA_ALTURA + 32);
}
