// Luz do dia. O sol "se põe" conforme ela sobe o mapa: tarde no jardim, noite
// no mirante. Fazer isso por posição, e não por relógio, deixa ela sem pressa.
import { TILE } from './constantes.js';
import { CATALOGO } from './objetos.js';

// Cor da luz em cada altura do mapa. Cada valor multiplica o desenho:
// 255 não muda nada, 128 deixa pela metade.
const HORAS = [
  [7, [120, 126, 192]],
  [15, [126, 130, 196]],
  [23, [154, 146, 200]],
  [30, [194, 166, 186]],
  [37, [236, 192, 174]],
  [44, [255, 220, 184]],
  [52, [255, 238, 212]],
  [60, [255, 251, 240]],
];

export function luzEm(y) {
  const bloco = y / TILE;
  if (bloco <= HORAS[0][0]) return HORAS[0][1];
  for (let i = 1; i < HORAS.length; i++) {
    if (bloco > HORAS[i][0]) continue;
    const [a, corA] = HORAS[i - 1];
    const [b, corB] = HORAS[i];
    const t = (bloco - a) / (b - a);
    return corA.map((v, c) => Math.round(v + (corB[c] - v) * t));
  }
  return HORAS.at(-1)[1];
}

/** Quanto é noite nesta altura: 0 no jardim, 1 no mirante. */
export const noiteEm = (y) => Math.max(0, Math.min(1, (255 - luzEm(y)[0]) / 150));

const BLOCO = 4; // a luz é feita em quadradinhos de 4 pixels, como o resto do desenho
const mapaDeLuz = document.createElement('canvas');
const ctx = mapaDeLuz.getContext('2d');

/**
 * Monta um "mapa de luz" pequeno (fundo com a cor da hora, círculos claros nas
 * lâmpadas) e multiplica a cena por ele. Perto de um poste a multiplicação
 * volta para perto do branco, e a cor original reaparece.
 */
export function aplicarLuz(g, camera, objetos, extras, tempo) {
  mapaDeLuz.width = Math.ceil(camera.largura / BLOCO) + 1;
  mapaDeLuz.height = Math.ceil(camera.altura / BLOCO) + 1;
  for (let y = 0; y < mapaDeLuz.height; y++) {
    const [r, v, b] = luzEm(camera.y + y * BLOCO);
    ctx.fillStyle = `rgb(${r},${v},${b})`;
    ctx.fillRect(0, y, mapaDeLuz.width, 1);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const o of objetos) {
    const luz = CATALOGO[o.sprite].luz;
    if (luz) clarao(o.x, o.y + luz.dy, luz.raio * (luz.treme ? 0.94 + 0.06 * Math.sin(tempo * 9 + o.x) : 1), luz.cor, 1, camera);
  }
  for (const e of extras) clarao(e.x, e.y, e.raio, e.cor, e.forca, camera);
  ctx.globalCompositeOperation = 'source-over';

  g.save();
  g.globalCompositeOperation = 'multiply';
  g.imageSmoothingEnabled = false;
  g.drawImage(mapaDeLuz, 0, 0, mapaDeLuz.width * BLOCO, mapaDeLuz.height * BLOCO);
  g.restore();
}

function clarao(mundoX, mundoY, raio, cor, forca, camera) {
  const noite = noiteEm(mundoY);
  if (noite <= 0.02) return;
  const x = (mundoX - camera.x) / BLOCO;
  const y = (mundoY - camera.y) / BLOCO;
  const r = raio / BLOCO;
  if (x < -r || y < -r || x > mapaDeLuz.width + r || y > mapaDeLuz.height + r) return;
  // Degraus em vez de degradê liso, para combinar com a pixel art.
  const DEGRAUS = 7;
  for (let i = DEGRAUS; i >= 1; i--) {
    const f = 0.1 * forca * noite;
    ctx.fillStyle = `rgb(${Math.round(cor[0] * f)},${Math.round(cor[1] * f)},${Math.round(cor[2] * f)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, (r * i) / DEGRAUS, (r * i * 0.86) / DEGRAUS, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * O céu já foi desenhado de noite: se a luz passasse por ele, escureceria duas
 * vezes. Mas também não dá para pular essa parte da tela, porque a cerca e o
 * cabelo dela aparecem na frente dele. A saída é clarear o céu antes, na medida
 * exata do que a luz vai tirar depois.
 */
export function compensarNoite(imagem) {
  const c = document.createElement('canvas');
  c.width = imagem.width;
  c.height = imagem.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(imagem, 0, 0);
  // Tampa a lua: no mapa ela ficaria cortada pela borda de cima.
  const [r, v, b] = g.getImageData(428, 44, 1, 1).data;
  g.fillStyle = `rgb(${r},${v},${b})`;
  g.fillRect(432, 34, 36, 38);
  const dados = g.getImageData(0, 0, c.width, c.height);
  const noite = HORAS[0][1];
  for (let i = 0; i < dados.data.length; i++) {
    if (i % 4 < 3) dados.data[i] = Math.min(255, (dados.data[i] * 255) / noite[i % 4]);
  }
  g.putImageData(dados, 0, 0);
  return c;
}
