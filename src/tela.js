// Escala da tela. É o que mantém os pixels nítidos em qualquer aparelho.
import { VISTA_MINIMA } from './constantes.js';

/**
 * Amplia o canvas para `vezes` pixels físicos por pixel do desenho.
 * Usa transform em vez de width/height porque o navegador arredonda larguras
 * para 1/64 de pixel. Em telas com densidade quebrada (2,625 é comum no
 * Android), essa sobra deixava uma coluna inteira com a largura errada.
 */
export function ampliar(canvas, vezes) {
  canvas.style.transformOrigin = '0 0';
  canvas.style.transform = `scale(${vezes / (window.devicePixelRatio || 1)})`;
}

/**
 * O jogo é desenhado num canvas pequeno (um pixel do canvas = um pixel do
 * desenho) e o navegador amplia o canvas inteiro.
 *
 * O segredo é a conta ser em pixels FÍSICOS. Um celular com devicePixelRatio 3
 * tem 3 pixels de verdade para cada pixel de CSS. Se a ampliação fosse 2,5,
 * alguns pixels do desenho sairiam mais largos que os outros. Por isso a escala
 * é sempre um número inteiro, e sobra dela o tamanho do canvas.
 */
export function ajustarTela(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const larguraFisica = Math.round(window.innerWidth * dpr);
  const alturaFisica = Math.round(window.innerHeight * dpr);
  const escala = Math.max(1, Math.floor(Math.min(larguraFisica, alturaFisica) / VISTA_MINIMA));
  const largura = Math.ceil(larguraFisica / escala);
  const altura = Math.ceil(alturaFisica / escala);
  if (canvas.width !== largura || canvas.height !== altura) {
    canvas.width = largura;
    canvas.height = altura;
  }
  ampliar(canvas, escala);
  // Quantos pixels de CSS ocupa um pixel do jogo: converte toque em posição.
  return { largura, altura, escala, cssPorPixel: escala / dpr };
}

/**
 * Cria um canvas com um sprite para usar no meio do HTML (retrato, ícones).
 * `tamanho` é a altura desejada em pixels de CSS; o resultado é a altura mais
 * próxima que mantém a ampliação inteira.
 */
export function spriteNoHtml(imagem, tamanho) {
  const dpr = window.devicePixelRatio || 1;
  const vezes = Math.max(1, Math.round((tamanho * dpr) / imagem.height));
  const canvas = document.createElement('canvas');
  canvas.width = imagem.width;
  canvas.height = imagem.height;
  canvas.className = 'pixel';
  canvas.style.width = `${(imagem.width * vezes) / dpr}px`;
  canvas.style.height = `${(imagem.height * vezes) / dpr}px`;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.getContext('2d').drawImage(imagem, 0, 0);
  return canvas;
}

/**
 * Cobre a tela inteira com uma ilustração, em escala inteira e sem repetir
 * nada: o que sobra fica para fora da tela. A âncora diz qual parte fica
 * (0 = esquerda ou topo, 0.5 = meio, 1 = direita ou base).
 */
export function cobrirTela(canvas, imagem, ancoraX = 0.5, ancoraY = 0.5) {
  const dpr = window.devicePixelRatio || 1;
  const larguraFisica = Math.round(window.innerWidth * dpr);
  const alturaFisica = Math.round(window.innerHeight * dpr);
  const vezes = Math.max(1, Math.ceil(Math.max(larguraFisica / imagem.width, alturaFisica / imagem.height)));
  canvas.width = Math.ceil(larguraFisica / vezes);
  canvas.height = Math.ceil(alturaFisica / vezes);
  ampliar(canvas, vezes);
  const x = Math.round((canvas.width - imagem.width) * ancoraX);
  const y = Math.round((canvas.height - imagem.height) * ancoraY);
  canvas.getContext('2d').drawImage(imagem, x, y);
}
