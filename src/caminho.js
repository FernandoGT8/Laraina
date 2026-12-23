// Busca de caminho em largura (BFS). Usada em dois lugares: pelo vaga-lume que
// mostra a direção da próxima memória e pelos testes que provam que dá para
// chegar em tudo.
import { MAPA_LARGURA, MAPA_ALTURA, ALCANCE } from './constantes.js';
import { distanciaAte } from './objetos.js';

const PASSO = 16;
const COLUNAS = MAPA_LARGURA / PASSO;
const LINHAS = MAPA_ALTURA / PASSO;
const centro = (i) => ({ x: (i % COLUNAS) * PASSO + PASSO / 2, y: Math.floor(i / COLUNAS) * PASSO + PASSO / 2 });

/** Divide o mapa em quadradinhos e marca em quais ela pode pisar. */
export function criarGrade(colisao) {
  const livre = new Uint8Array(COLUNAS * LINHAS);
  for (let i = 0; i < livre.length; i++) {
    const { x, y } = centro(i);
    livre[i] = colisao.bate(x, y) ? 0 : 1;
  }
  return livre;
}

/**
 * Espalha a partir de (x, y), um quadradinho por vez, até `chegou` aceitar um
 * ponto. Devolve a lista de pontos do trajeto, ou null se não houver passagem.
 */
export function acharCaminho(livre, x, y, chegou) {
  let inicio = Math.floor(y / PASSO) * COLUNAS + Math.floor(x / PASSO);
  if (!livre[inicio]) {
    // Ela pode estar entre dois quadradinhos: começa pelo vizinho livre mais perto.
    let menor = Infinity;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const n = inicio + dy * COLUNAS + dx;
        if (!livre[n]) continue;
        const c = centro(n);
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < menor) { menor = d; inicio = n; }
      }
    }
    if (menor === Infinity) return null;
  }
  const anterior = new Int32Array(livre.length).fill(-1);
  anterior[inicio] = inicio;
  const fila = [inicio];
  for (let f = 0; f < fila.length; f++) {
    const atual = fila[f];
    const c = centro(atual);
    if (chegou(c.x, c.y)) {
      const trajeto = [c];
      for (let i = atual; i !== inicio; i = anterior[i]) trajeto.push(centro(anterior[i]));
      return trajeto.reverse();
    }
    for (const vizinho of [atual - 1, atual + 1, atual - COLUNAS, atual + COLUNAS]) {
      if (vizinho < 0 || vizinho >= livre.length || !livre[vizinho] || anterior[vizinho] >= 0) continue;
      anterior[vizinho] = atual;
      fila.push(vizinho);
    }
  }
  return null;
}

/** Caminho até poder interagir com o mais próximo dos objetos dados. */
export const caminhoAte = (livre, x, y, objetos) => acharCaminho(livre, x, y,
  (px, py) => objetos.some((o) => distanciaAte(o, px, py) < ALCANCE * 0.8));
