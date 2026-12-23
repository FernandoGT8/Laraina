// Transforma as imagens brutas nos sprites do jogo.
// Uso: npm run sprites
//
// Entrada: assets/brutos/*.png   Saída: assets/prontos/*.png + paleta.json
// Prévias ampliadas 8x para conferir no olho: assets/previa/
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import {
  abrir, salvar, novaImagem, colar, hexParaRgb, removerFundo,
  separarObjetos, criarPaleta, reduzir, enquadrarPelosPes, limparSoltos, tirarChuvisco,
} from './pixel.mjs';

const BRUTOS = 'assets/brutos';
const PRONTOS = 'assets/prontos';
const PREVIA = 'assets/previa';

// A personagem tem 84 pixels de altura: nessa medida a redução conserva o
// detalhe da folha de conceito aprovada (com 42 ela perdia óculos e colar).
const ALTURA_DELA = 84;
const QUADRO = { largura: 64, altura: 96, pes: 94 };

const DOURADO = '#F2B93B';
const VERMELHO = '#DC1A1E';
const PRATA = '#C4C8CE';

// Cada folha lista os objetos na ordem de leitura, com a altura final em pixels.
const FOLHAS = {
  natureza: [
    ['arvore', 150], ['pinheiro', 164], ['arvore-outono', 150],
    ['arbusto', 34], ['arbusto-flor', 34], ['flores-quentes', 32], ['flores-frias', 32],
    ['pedra', 44], ['pedrinhas', 20], ['tronco', 40], ['cogumelo', 26],
  ],
  construcoes: [['casa', 196], ['cafe', 192], ['vitrine', 192]],
  vila: [
    ['mesa', 66], ['banco', 60], ['poste', 122], ['mural', 96], ['varal', 86],
    ['correio', 66], ['canteiro', 62], ['cerca', 46], ['placa', 60], ['regador', 34], ['poco', 92],
  ],
  'lago-bosque': [
    ['portao-fechado', 136], ['portao-aberto', 136], ['arvore-coracao', 160],
    ['barquinho', 50], ['garrafa', 22], ['fogueira-1', 60], ['fogueira-2', 60],
    ['bau-fechado', 44], ['bau-aberto', 53], ['luneta', 74],
  ],
  memorias: [['carta', 20], ['polaroid', 27], ['coracao', 20], ['brilho', 21], ['balao', 26], ['estrela', 26]],
};
const FUNDO = { memorias: '#00FFFF' };

const carregar = async (nome) => removerFundo(await abrir(`${BRUTOS}/${nome}.png`), FUNDO[nome]);

await mkdir(PRONTOS, { recursive: true });
await mkdir(PREVIA, { recursive: true });
for (const f of await readdir(PRONTOS)) await rm(`${PRONTOS}/${f}`);

// ---------------------------------------------------------------- paleta única
const caminhada = {
  frente: await carregar('caminhada-frente'),
  costas: await carregar('caminhada-costas'),
  perfil: await carregar('caminhada-perfil'),
};
const retratos = await carregar('retratos');
const folhas = {};
for (const nome of [...Object.keys(FOLHAS), 'gato']) folhas[nome] = await carregar(nome);
const titulo = await abrir(`${BRUTOS}/titulo.png`);
const mirante = await abrir(`${BRUTOS}/mirante.png`);

// As 48 vagas são divididas em grupos. Sem isso, os muitos tons do pôr do sol
// da tela de título tomariam o lugar do verde das árvores e do creme da casa.
const emHex = (c) => `#${c.rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
const completar = (imagens, total, base) => criarPaleta(imagens, total, base.map(emHex));
const dela = criarPaleta([...Object.values(caminhada), retratos], 15, [DOURADO, VERMELHO, PRATA]);
const doMundo = completar(Object.values(folhas), 38, dela);
const paleta = completar([titulo, mirante], 48, doMundo);
await writeFile(`${PRONTOS}/paleta.json`, JSON.stringify(paleta.map(emHex), null, 2));

const pesos = new Map([[0, 1.6], [1, 1.6], [2, 1.5]]);
const prontos = {};

// ------------------------------------------------------------------ personagem
// A escala sai da pose parada de cada folha: as três folhas foram geradas com
// tamanhos um pouco diferentes, mas ela precisa ter sempre a mesma altura.
for (const [lado, img] of Object.entries(caminhada)) {
  const quadros = separarObjetos(img);
  const escala = quadros[0].altura / ALTURA_DELA;
  quadros.forEach((q, i) => {
    prontos[`ela-${lado}-${i}`] = enquadrarPelosPes(
      reduzir(img, q, escala, paleta, pesos), QUADRO.largura, QUADRO.altura, QUADRO.pes, 'cabeca');
  });
}

// -------------------------------------------------------------------- retratos
separarObjetos(retratos).forEach((r, i) => {
  const busto = reduzir(retratos, r, r.altura / 118, paleta, pesos);
  prontos[`retrato-${['sorrindo', 'surpresa'][i]}`] = colar(
    novaImagem(104, 120), busto, Math.floor((104 - busto.largura) / 2), 120 - busto.altura);
});

// ------------------------------------------------------------ objetos do mundo
for (const [folha, itens] of Object.entries(FOLHAS)) {
  const achados = separarObjetos(folhas[folha]);
  if (achados.length !== itens.length) {
    throw new Error(`${folha}: esperava ${itens.length} objetos, achei ${achados.length}`);
  }
  itens.forEach(([nome, altura], i) => {
    prontos[nome] = tirarChuvisco(limparSoltos(
      reduzir(folhas[folha], achados[i], achados[i].altura / altura, paleta)));
  });
}

// ------------------------------------------------------------------------ gato
const gatos = separarObjetos(folhas.gato);
const escalaDoGato = gatos[0].altura / 40;
['sentado', 'andando-0', 'andando-1', 'dormindo'].forEach((pose, i) => {
  const g = tirarChuvisco(reduzir(folhas.gato, gatos[i], escalaDoGato, paleta));
  prontos[`gato-${pose}`] = colar(novaImagem(48, 44), g, Math.floor((48 - g.largura) / 2), 43 - g.altura);
});

// ---------------------------------------------------------------------- athena
// Fica fora do cálculo da paleta, como o título deitado: nenhum sprite já
// aprovado muda de cor.
const folhaDaAthena = await carregar('athena');
const poses = separarObjetos(folhaDaAthena);
if (poses.length !== 4) throw new Error(`athena: esperava 4 poses, achei ${poses.length}`);
const escalaDaAthena = poses[0].altura / 54;
// A paleta do jogo não tem cinza neutro: sozinho, o cinza do pelo caía no verde
// da água e a capa preta, no marrom. Por isso cada pixel do desenho original é
// trocado antes da redução: azul só onde o original é azul (os olhos), e o resto
// pela claridade. Todas as cores são da mesma paleta.
const AZUL_DOS_OLHOS = '#46abbd';
const ORELHA = '#f2b186';
const PELO = [[17, '#100809'], [70, '#2a292b'], [165, '#34415b'], [226, '#c4c8ce'], [256, '#faf5e7']];
const px = folhaDaAthena.dados;
for (let p = 0; p < px.length; p += 4) {
  if (!px[p + 3]) continue;
  const [r, v, a] = [px[p], px[p + 1], px[p + 2]];
  const claridade = 0.3 * r + 0.59 * v + 0.11 * a;
  const tom = a > r + 45 ? AZUL_DOS_OLHOS
    : r > a + 22 && claridade > 150 ? ORELHA
      : PELO.find(([ate]) => claridade < ate)[1];
  px.set(hexParaRgb(tom), p);
}
const azul = paleta.findIndex((c) => emHex(c) === AZUL_DOS_OLHOS);
if ([AZUL_DOS_OLHOS, ORELHA, ...PELO.map((c) => c[1])].some((t) => !paleta.some((c) => emHex(c) === t))) {
  throw new Error('athena: a paleta mudou, escolha os tons de novo');
}
['sentado', 'andando-0', 'andando-1', 'dormindo'].forEach((pose, i) => {
  const a = tirarChuvisco(reduzir(folhaDaAthena, poses[i], escalaDaAthena, paleta, new Map([[azul, 1.8]])));
  prontos[`athena-${pose}`] = colar(novaImagem(68, 58), a, Math.floor((68 - a.largura) / 2), 57 - a.altura);
});

// ----------------------------------------------------------------- telas cheias
prontos.titulo = tirarChuvisco(reduzir(titulo, { x: 0, y: 0, largura: titulo.largura, altura: titulo.altura }, titulo.largura / 400, paleta));
// Versão deitada, para computador. Usa a paleta pronta, sem entrar no cálculo
// dela: assim nenhum sprite já aprovado muda de cor. Com 688 de largura, as
// janelas mais comuns (1366 e 1920) cortam pouco da cena.
const largo = await abrir(`${BRUTOS}/titulo-largo.png`);
prontos['titulo-largo'] = tirarChuvisco(reduzir(largo, { x: 0, y: 0, largura: largo.largura, altura: largo.altura }, largo.largura / 688, paleta));
prontos.mirante = tirarChuvisco(reduzir(mirante, { x: 0, y: 0, largura: mirante.largura, altura: mirante.altura }, mirante.altura / 288, paleta));

for (const [nome, img] of Object.entries(prontos)) await salvar(img, `${PRONTOS}/${nome}.png`);

// --------------------------------------------------------------------- prévias
function mural(nomes, colunas, fundo = '#E9E4DA') {
  const imgs = nomes.map((n) => prontos[n]);
  const lw = Math.max(...imgs.map((i) => i.largura)) + 4;
  const lh = Math.max(...imgs.map((i) => i.altura)) + 4;
  const tela = novaImagem(lw * colunas, lh * Math.ceil(imgs.length / colunas));
  const cor = [...hexParaRgb(fundo), 255];
  for (let i = 0; i < tela.dados.length; i += 4) tela.dados.set(cor, i);
  imgs.forEach((img, i) => colar(tela, img,
    (i % colunas) * lw + Math.floor((lw - img.largura) / 2),
    Math.floor(i / colunas) * lh + lh - 2 - img.altura));
  return tela;
}
const quadrosDela = Object.keys(prontos).filter((n) => n.startsWith('ela-'));
await salvar(mural(quadrosDela, 3), `${PREVIA}/ela-8x.png`, 8);
await salvar(mural(['retrato-sorrindo', 'retrato-surpresa'], 2), `${PREVIA}/retratos-8x.png`, 8);
for (const bicho of ['gato', 'athena']) {
  await salvar(mural(Object.keys(prontos).filter((n) => n.startsWith(`${bicho}-`)), 4), `${PREVIA}/${bicho}-8x.png`, 8);
}
for (const [folha, itens] of Object.entries(FOLHAS)) {
  await salvar(mural(itens.map(([n]) => n), Math.min(itens.length, 6)), `${PREVIA}/${folha}-8x.png`, 8);
}

const cores = new Set();
for (const { dados: d } of Object.values(prontos)) {
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) cores.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
}
console.log(`${Object.keys(prontos).length} sprites, ${cores.size} cores usadas de ${paleta.length} na paleta`);
