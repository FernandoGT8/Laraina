// Funções de tratamento de pixel art, usadas por todos os scripts de sprites.
//
// O modelo de imagem entrega um desenho com "cara" de pixel art, mas os blocos
// têm tamanhos irregulares. Aqui o desenho vira pixel de verdade: uma grade
// única, uma paleta única e transparência de tudo ou nada.
import sharp from 'sharp';

/** Uma imagem simples em memória: RGBA, 4 bytes por pixel. */
export function novaImagem(largura, altura) {
  return { largura, altura, dados: new Uint8ClampedArray(largura * altura * 4) };
}

export async function abrir(caminho) {
  const { data, info } = await sharp(caminho).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { largura: info.width, altura: info.height, dados: new Uint8ClampedArray(data) };
}

export async function salvar(img, caminho, ampliar = 1) {
  let saida = sharp(Buffer.from(img.dados.buffer), {
    raw: { width: img.largura, height: img.altura, channels: 4 },
  });
  // "nearest" repete o pixel em vez de misturar com o vizinho: amplia sem borrar.
  if (ampliar > 1) {
    saida = saida.resize(img.largura * ampliar, img.altura * ampliar, { kernel: 'nearest' });
  }
  await saida.png().toFile(caminho);
}

export const hexParaRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * Converte para OKLab, um espaço de cor em que distância numérica se parece
 * com diferença percebida pelo olho. Em RGB puro, castanho e vermelho escuro
 * ficam "perto" demais e o cabelo se misturaria com a boca e as pedrinhas.
 */
export function rgbParaLab([r, g, b]) {
  const linear = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

const distancia = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/**
 * Apaga o fundo de cor chapada. A comparação é por cor, e não por "balde de
 * tinta" a partir da borda, para alcançar também os vãos fechados entre o
 * braço e o corpo. Também resolve a transparência: ou aparece, ou não aparece.
 */
export function removerFundo(img, corDeFundo = '#FF00FF', tolerancia = 0.16) {
  const alvo = rgbParaLab(hexParaRgb(corDeFundo));
  const d = img.dados;
  // Só existe franja colorida se o fundo veio pintado; quando ele já veio
  // transparente, mexer nos roxos estragaria flores de verdade.
  const pintado = d[3] >= 128;
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    let ehFundo = d[i + 3] < 128 || distancia(rgbParaLab([r, g, b]), alvo) < tolerancia ** 2;
    if (!ehFundo && pintado && corDeFundo === '#FF00FF') {
      // Na borda, o magenta se mistura com o contorno escuro e vira um roxo em
      // que vermelho e azul são quase iguais. Claro: é fundo. Escuro: é contorno.
      const excesso = Math.min(r, b) - g;
      if (excesso > 24 && Math.abs(r - b) < 45) {
        if (excesso > 110) ehFundo = true;
        else d[i] = d[i + 2] = Math.round(g * 1.05);
      }
    }
    d[i + 3] = ehFundo ? 0 : 255;
  }
  return img;
}

/** Acha cada figura separada por colunas vazias e devolve o retângulo de cada uma. */
export function separarFiguras(img, { larguraMinima = 20, ruido = 2 } = {}) {
  const { largura: w, altura: h, dados: d } = img;
  const visivel = (x, y) => d[(y * w + x) * 4 + 3] > 0;
  const figuras = [];
  let inicio = -1;
  for (let x = 0; x <= w; x++) {
    let cheios = 0;
    if (x < w) for (let y = 0; y < h; y++) if (visivel(x, y)) cheios++;
    if (cheios > ruido && inicio < 0) inicio = x;
    if (cheios <= ruido && inicio >= 0) {
      if (x - inicio >= larguraMinima) figuras.push({ x: inicio, largura: x - inicio });
      inicio = -1;
    }
  }
  for (const f of figuras) {
    let topo = h;
    let base = 0;
    for (let y = 0; y < h; y++) {
      let cheios = 0;
      for (let x = f.x; x < f.x + f.largura; x++) if (visivel(x, y)) cheios++;
      if (cheios > ruido) { topo = Math.min(topo, y); base = y; }
    }
    f.y = topo;
    f.altura = base - topo + 1;
  }
  return figuras;
}

/**
 * Monta uma paleta com k-means. As cores reservadas entram fixas: são poucas
 * no desenho (o dourado e o vermelho do brinco) e perderiam a vaga para mais
 * um tom de castanho se disputassem por quantidade.
 */
export function criarPaleta(imagens, quantidade, reservadas = []) {
  const contagem = new Map();
  for (const { dados: d } of imagens) {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      // Agrupa cores quase iguais (passos de 8) para o cálculo ficar rápido.
      const chave = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
      contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
    }
  }
  const amostras = [...contagem].map(([k, n]) => {
    const rgb = [(k >> 10) & 31, (k >> 5) & 31, k & 31].map((c) => c * 8 + 4);
    // A raiz quadrada evita que áreas enormes engulam a paleta inteira.
    return { rgb, lab: rgbParaLab(rgb), peso: Math.sqrt(n) };
  });
  const fixas = reservadas.map((hex) => ({ rgb: hexParaRgb(hex), lab: rgbParaLab(hexParaRgb(hex)) }));
  const centros = [...fixas];

  // Escolha inicial: sempre a cor mais distante das que já entraram. Não usa
  // sorteio, então o mesmo desenho gera sempre a mesma paleta.
  while (centros.length < quantidade) {
    let melhor = null;
    let maior = 0;
    for (const a of amostras) {
      const nota = Math.min(...centros.map((c) => distancia(a.lab, c.lab)), 9) * a.peso;
      if (nota > maior) { maior = nota; melhor = a; }
    }
    if (!melhor) break;
    centros.push({ rgb: melhor.rgb, lab: melhor.lab });
  }

  for (let rodada = 0; rodada < 24; rodada++) {
    const somas = centros.map(() => [0, 0, 0, 0]);
    for (const a of amostras) {
      const s = somas[maisProxima(a.lab, centros)];
      for (let c = 0; c < 3; c++) s[c] += a.rgb[c] * a.peso;
      s[3] += a.peso;
    }
    for (let i = fixas.length; i < centros.length; i++) {
      if (somas[i][3] === 0) continue;
      const rgb = somas[i].slice(0, 3).map((v) => Math.round(v / somas[i][3]));
      centros[i] = { rgb, lab: rgbParaLab(rgb) };
    }
  }
  return centros;
}

export function maisProxima(lab, paleta) {
  let melhor = 0;
  let menor = Infinity;
  for (let i = 0; i < paleta.length; i++) {
    const dist = distancia(lab, paleta[i].lab);
    if (dist < menor) { menor = dist; melhor = i; }
  }
  return melhor;
}

/**
 * Reduz um pedaço da imagem. Cada pixel final é a cor que MAIS APARECE no
 * bloco correspondente, nunca a média: a média criaria tons lavados que não
 * existem no desenho. `pesos` (índice da cor -> multiplicador) deixa detalhes
 * finos, como o aro dourado do brinco, vencerem mesmo ocupando menos área.
 */
export function reduzir(img, area, escala, paleta, pesos = new Map(), cobertura = 0.5) {
  const largura = Math.max(1, Math.round(area.largura / escala));
  const altura = Math.max(1, Math.round(area.altura / escala));
  const saida = novaImagem(largura, altura);
  const indicePorCor = new Map();

  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const x0 = Math.floor(area.x + (x * area.largura) / largura);
      const x1 = Math.max(x0 + 1, Math.floor(area.x + ((x + 1) * area.largura) / largura));
      const y0 = Math.floor(area.y + (y * area.altura) / altura);
      const y1 = Math.max(y0 + 1, Math.floor(area.y + ((y + 1) * area.altura) / altura));
      const votos = new Map();
      let cheios = 0;
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) {
          const p = (sy * img.largura + sx) * 4;
          if (img.dados[p + 3] === 0) continue;
          cheios++;
          const chave = (img.dados[p] << 16) | (img.dados[p + 1] << 8) | img.dados[p + 2];
          let i = indicePorCor.get(chave);
          if (i === undefined) {
            i = maisProxima(rgbParaLab([img.dados[p], img.dados[p + 1], img.dados[p + 2]]), paleta);
            indicePorCor.set(chave, i);
          }
          votos.set(i, (votos.get(i) ?? 0) + (pesos.get(i) ?? 1));
        }
      }
      if (cheios < (x1 - x0) * (y1 - y0) * cobertura) continue;
      const vencedora = [...votos].sort((a, b) => b[1] - a[1])[0][0];
      const q = (y * largura + x) * 4;
      saida.dados.set([...paleta[vencedora].rgb, 255], q);
    }
  }
  return saida;
}

/** Copia uma imagem dentro de outra, respeitando a transparência. */
export function colar(destino, origem, dx, dy) {
  for (let y = 0; y < origem.altura; y++) {
    for (let x = 0; x < origem.largura; x++) {
      const tx = x + dx;
      const ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= destino.largura || ty >= destino.altura) continue;
      const p = (y * origem.largura + x) * 4;
      if (origem.dados[p + 3] === 0) continue;
      destino.dados.set(origem.dados.subarray(p, p + 4), (ty * destino.largura + tx) * 4);
    }
  }
  return destino;
}

/**
 * Centro horizontal dos pés: a referência para alinhar os quadros. Usar o
 * centro do desenho todo faria a personagem "escorregar" de lado ao virar,
 * porque o cabelo pesa mais para trás no perfil.
 */
export function centroDosPes(img, linhas = 3) {
  let soma = 0;
  let n = 0;
  for (let y = Math.max(0, img.altura - linhas); y < img.altura; y++) {
    for (let x = 0; x < img.largura; x++) {
      if (img.dados[(y * img.largura + x) * 4 + 3] > 0) { soma += x + 0.5; n++; }
    }
  }
  return n ? soma / n : img.largura / 2;
}

/**
 * Centro horizontal da cabeça (o terço de cima do desenho). No passo aberto os
 * pés se afastam e o "meio dos pés" muda de lugar; a cabeça, não. Alinhar por
 * ela evita que o corpo trema de lado durante a caminhada.
 */
export function centroDaCabeca(img) {
  const limite = Math.floor(img.altura / 3);
  let x0 = img.largura;
  let x1 = 0;
  for (let y = 0; y < limite; y++) {
    for (let x = 0; x < img.largura; x++) {
      if (img.dados[(y * img.largura + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    }
  }
  return (x0 + x1 + 1) / 2;
}

/** Põe a figura num quadro fixo: pés sempre na mesma linha, cabeça na mesma coluna. */
export function enquadrarPelosPes(figura, largura, altura, linhaDosPes, eixo = 'pes') {
  const quadro = novaImagem(largura, altura);
  const centro = eixo === 'cabeca' ? centroDaCabeca(figura) : centroDosPes(figura);
  const dx = Math.round(largura / 2 - centro);
  // Se algo passar da borda, empurra só o necessário para nada ser cortado.
  const dentro = Math.min(Math.max(dx, 0), Math.max(0, largura - figura.largura));
  return colar(quadro, figura, dentro, linhaDosPes - figura.altura);
}

/** Apaga pixels totalmente isolados, que sobram da borda do recorte. */
export function limparSoltos(img) {
  const { largura: w, altura: h, dados: d } = img;
  const cheio = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  const apagar = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!cheio(x, y)) continue;
      let vizinhos = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && cheio(x + dx, y + dy)) vizinhos++;
      if (vizinhos === 0) apagar.push((y * w + x) * 4 + 3);
    }
  }
  for (const i of apagar) d[i] = 0;
  return img;
}

/**
 * Separa objetos soltos numa folha com várias linhas. Junta pedaços que estejam
 * a menos de `uniao` pixels (as faíscas pertencem à fogueira) e devolve os
 * objetos na ordem de leitura: linha de cima primeiro, da esquerda para a direita.
 */
export function separarObjetos(img, { uniao = 14, areaMinima = 600 } = {}) {
  const passo = 4;
  const { largura: w, altura: h, dados: d } = img;
  const cw = Math.ceil(w / passo);
  const ch = Math.ceil(h / passo);
  const cheia = new Uint16Array(cw * ch);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3]) cheia[Math.floor(y / passo) * cw + Math.floor(x / passo)]++;
    }
  }
  const alcance = Math.max(1, Math.round(uniao / passo));
  const grupo = new Int32Array(cw * ch).fill(-1);
  const objetos = [];
  for (let i = 0; i < cheia.length; i++) {
    if (cheia[i] < 3 || grupo[i] >= 0) continue;
    const o = { x0: cw, y0: ch, x1: 0, y1: 0, area: 0 };
    const fila = [i];
    grupo[i] = objetos.length;
    while (fila.length) {
      const c = fila.pop();
      const cx = c % cw;
      const cy = (c - cx) / cw;
      o.area += cheia[c];
      o.x0 = Math.min(o.x0, cx); o.x1 = Math.max(o.x1, cx);
      o.y0 = Math.min(o.y0, cy); o.y1 = Math.max(o.y1, cy);
      for (let dy = -alcance; dy <= alcance; dy++) {
        for (let dx = -alcance; dx <= alcance; dx++) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
          const n = ny * cw + nx;
          if (cheia[n] < 3 || grupo[n] >= 0) continue;
          grupo[n] = objetos.length;
          fila.push(n);
        }
      }
    }
    objetos.push(o);
  }
  const caixas = objetos.filter((o) => o.area >= areaMinima).map((o) => ajustar(img, {
    x: o.x0 * passo,
    y: o.y0 * passo,
    largura: Math.min(w, (o.x1 + 1) * passo) - o.x0 * passo,
    altura: Math.min(h, (o.y1 + 1) * passo) - o.y0 * passo,
  }));
  // Mesma linha = a base de um objeto fica abaixo do meio do outro.
  caixas.sort((a, b) => a.y + a.altura - (b.y + b.altura));
  const linhas = [];
  for (const c of caixas) {
    const linha = linhas.find((l) => c.y < l.base - 10);
    if (linha) linha.itens.push(c);
    else linhas.push({ base: c.y + c.altura, itens: [c] });
  }
  return linhas.flatMap((l) => l.itens.sort((a, b) => a.x - b.x));
}

/** Encolhe a caixa até encostar no desenho. */
function ajustar(img, c) {
  const { largura: w, dados: d } = img;
  let [x0, y0, x1, y1] = [c.x + c.largura, c.y + c.altura, c.x, c.y];
  for (let y = c.y; y < c.y + c.altura; y++) {
    for (let x = c.x; x < c.x + c.largura; x++) {
      if (!d[(y * w + x) * 4 + 3]) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  return { x: x0, y: y0, largura: x1 - x0 + 1, altura: y1 - y0 + 1 };
}

/**
 * Tira o chuvisco: um pixel sem nenhum vizinho igual e quase da mesma cor que
 * a maioria em volta é ruído da redução. Se a diferença de cor for grande, é
 * detalhe de propósito (brilho, prego, miolo de flor) e fica como está.
 */
export function tirarChuvisco(img, limite = 0.13, rodadas = 2) {
  const { largura: w, altura: h, dados: d } = img;
  for (let r = 0; r < rodadas; r++) {
    const antes = d.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        if (!antes[p + 3]) continue;
        const minha = (antes[p] << 16) | (antes[p + 1] << 8) | antes[p + 2];
        const votos = new Map();
        let iguais = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const q = (ny * w + nx) * 4;
            if (!antes[q + 3]) continue;
            const cor = (antes[q] << 16) | (antes[q + 1] << 8) | antes[q + 2];
            if (cor === minha) iguais++;
            else votos.set(cor, (votos.get(cor) ?? 0) + 1);
          }
        }
        if (iguais > 1 || !votos.size) continue;
        const [cor, n] = [...votos].sort((a, b) => b[1] - a[1])[0];
        const rgb = [cor >> 16, (cor >> 8) & 255, cor & 255];
        const perto = distancia(rgbParaLab(rgb), rgbParaLab([antes[p], antes[p + 1], antes[p + 2]])) < limite ** 2;
        if (n >= 4 && perto) d.set(rgb, p);
      }
    }
  }
  return img;
}
