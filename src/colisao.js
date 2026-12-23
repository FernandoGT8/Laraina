// Colisão: descobre onde ela pode pisar e faz o corpo deslizar nas quinas.
import { TILE, CORPO_LARGURA, CORPO_ALTURA, LIMITES } from './constantes.js';
import { chaoEm, ehIntransponivel } from './mapa.js';
import { solidosDe } from './objetos.js';

const CASA = 64; // tamanho de cada "gaveta" da busca, em pixels

export function criarColisao(objetos) {
  // Testar centenas de objetos a cada passo seria desperdício. Cada sólido é
  // guardado nas gavetas do mapa que ele toca, e só olhamos a gaveta dela.
  let gavetas = new Map();
  const chave = (cx, cy) => cy * 1000 + cx;

  function atualizar() {
    gavetas = new Map();
    for (const obj of objetos) {
      for (const s of solidosDe(obj)) {
        for (let cy = Math.floor(s.y0 / CASA); cy <= Math.floor(s.y1 / CASA); cy++) {
          for (let cx = Math.floor(s.x0 / CASA); cx <= Math.floor(s.x1 / CASA); cx++) {
            const k = chave(cx, cy);
            if (!gavetas.has(k)) gavetas.set(k, []);
            gavetas.get(k).push(s);
          }
        }
      }
    }
  }
  atualizar();

  /** O corpo com os pés em (x, y) encosta em alguma coisa? */
  function bate(x, y, largura = CORPO_LARGURA, altura = CORPO_ALTURA) {
    const x0 = x - largura / 2;
    const x1 = x + largura / 2;
    const y0 = y - altura;
    if (x0 < LIMITES.x0 || x1 > LIMITES.x1 || y0 < LIMITES.y0 || y > LIMITES.y1) return true;
    for (const [px, py] of [[x0, y0], [x1, y0], [x0, y], [x1, y]]) {
      if (ehIntransponivel(chaoEm(px / TILE, py / TILE))) return true;
    }
    for (let cy = Math.floor(y0 / CASA); cy <= Math.floor(y / CASA); cy++) {
      for (let cx = Math.floor(x0 / CASA); cx <= Math.floor(x1 / CASA); cx++) {
        for (const s of gavetas.get(chave(cx, cy)) ?? []) {
          if (x1 > s.x0 && x0 < s.x1 && y > s.y0 && y0 < s.y1) return true;
        }
      }
    }
    return false;
  }

  /**
   * Move o corpo. Um eixo de cada vez: se bater na horizontal, o movimento
   * vertical continua valendo, e ela desliza pela parede em vez de grudar.
   */
  function mover(corpo, dx, dy) {
    const antes = { x: corpo.x, y: corpo.y };
    if (dx) {
      if (!bate(corpo.x + dx, corpo.y)) corpo.x += dx;
      else if (Math.abs(dy) < Math.abs(dx) * 0.5) contornar(corpo, dx, 0);
    }
    if (dy) {
      if (!bate(corpo.x, corpo.y + dy)) corpo.y += dy;
      else if (Math.abs(dx) < Math.abs(dy) * 0.5) contornar(corpo, 0, dy);
    }
    return corpo.x !== antes.x || corpo.y !== antes.y;
  }

  // Bateu de frente só com a pontinha? Procura uma folga de até 14 pixels para
  // um dos lados e empurra ela para lá. Sem isso, passar pelo portão no celular
  // exigiria mira.
  function contornar(corpo, dx, dy) {
    const passo = Math.min(2, Math.abs(dx || dy));
    for (let folga = 2; folga <= 14; folga += 2) {
      for (const lado of [-1, 1]) {
        const x = corpo.x + (dy ? lado * folga : dx);
        const y = corpo.y + (dx ? lado * folga : dy);
        if (bate(x, y)) continue;
        const nx = corpo.x + (dy ? lado * passo : 0);
        const ny = corpo.y + (dx ? lado * passo : 0);
        if (!bate(nx, ny)) { corpo.x = nx; corpo.y = ny; }
        return;
      }
    }
  }

  return { bate, mover, atualizar };
}
