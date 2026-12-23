// Números "sorteados" que saem sempre iguais para a mesma posição ou semente.
// Com Math.random() as árvores mudariam de lugar a cada visita.

/** Um número de 0 a 1 que depende só de x, y e da semente. */
export function acaso(x, y, semente = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(semente, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Sorteador em sequência: cada chamada devolve o próximo número. */
export function sorteador(semente) {
  let n = 0;
  return () => acaso(n++, semente, 77);
}

const LADO = 64;
const tabela = new Float32Array(LADO * LADO);
for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) tabela[y * LADO + x] = acaso(x, y, 5);

/**
 * Ruído suave: como `acaso`, mas pontos vizinhos têm valores parecidos. Serve
 * para entortar as margens do caminho e do lago, que retas pareceriam artificiais.
 */
export function ruido(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let fx = x - xi;
  let fy = y - yi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const x0 = xi & (LADO - 1);
  const x1 = (xi + 1) & (LADO - 1);
  const y0 = (yi & (LADO - 1)) * LADO;
  const y1 = ((yi + 1) & (LADO - 1)) * LADO;
  const cima = tabela[y0 + x0] + (tabela[y0 + x1] - tabela[y0 + x0]) * fx;
  const baixo = tabela[y1 + x0] + (tabela[y1 + x1] - tabela[y1 + x0]) * fx;
  return cima + (baixo - cima) * fy;
}
