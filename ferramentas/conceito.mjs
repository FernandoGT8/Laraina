// Reduz a folha de conceito ao tamanho real do jogo e monta a prévia de 8x.
// Uso: node ferramentas/conceito.mjs [arquivo]   (padrão: assets/brutos/conceito.png)
import {
  abrir, salvar, novaImagem, colar, hexParaRgb, removerFundo,
  separarFiguras, criarPaleta, reduzir, enquadrarPelosPes,
} from './pixel.mjs';

const ARQUIVO = process.argv[2] ?? 'assets/brutos/conceito.png';
const ALTURA_DA_FIGURA = 42;  // "cerca de 40" dentro do quadro de 32x48
const DOURADO = '#F2B93B';
const VERMELHO = '#DC1A1E';
const PRATA = '#C4C8CE';     // armação dos óculos

const folha = removerFundo(await abrir(ARQUIVO));
const figuras = separarFiguras(folha);
if (figuras.length !== 4) throw new Error(`Esperava 3 poses e 1 retrato, achei ${figuras.length} figuras.`);
const [frente, perfil, costas, busto] = figuras;

const paleta = criarPaleta([folha], 24, [DOURADO, VERMELHO, PRATA]);
// Pesos por tamanho: na pose pequena as pedrinhas precisam de mais força para
// aparecer; no retrato, a mesma força espalharia vermelho pela boca.
const pesosDaPose = new Map([[0, 2.2], [1, 2.8], [2, 1.5]]);
const pesosDoRetrato = new Map([[0, 2.2], [1, 1.5], [2, 2.4]]);

// Mesma escala para as três poses: senão ela "cresceria" ao virar de lado.
const escala = Math.max(frente.altura, perfil.altura, costas.altura) / ALTURA_DA_FIGURA;
const poses = [frente, perfil, costas].map((f) => enquadrarPelosPes(
  reduzir(folha, f, escala, paleta, pesosDaPose), 32, 48, 47));

const escalaDoBusto = Math.max(busto.altura, busto.largura) / 96;
const bustoPequeno = reduzir(folha, busto, escalaDoBusto, paleta, pesosDoRetrato);
const retrato = colar(novaImagem(96, 96), bustoPequeno,
  Math.floor((96 - bustoPequeno.largura) / 2), 96 - bustoPequeno.altura);

// Prévia: poses e retrato sobre um verde de grama, para julgar o contorno.
const previa = novaImagem(32 * 3 + 96 + 8, 96);
const [r, g, b] = hexParaRgb('#7FA85B');
for (let i = 0; i < previa.dados.length; i += 4) previa.dados.set([r, g, b, 255], i);
poses.forEach((p, i) => colar(previa, p, i * 32, 40));
colar(previa, retrato, 32 * 3 + 4, 0);

await salvar(previa, 'assets/previa/conceito-8x.png', 8);
await salvar(previa, 'assets/previa/conceito-1x.png');
console.log(`escala das poses: ${escala.toFixed(2)} | paleta: ${paleta.length} cores`);
console.log('prévia: assets/previa/conceito-8x.png');
