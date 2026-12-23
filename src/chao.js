// Pinta o chão pixel por pixel, uma vez só, no carregamento. O resultado fica
// num canvas do tamanho do mapa e o jogo só copia o pedaço que aparece na tela.
// Como tudo sai de uma pintura única, não existem emendas entre blocos.
import { TILE, MAPA_LARGURA as L, MAPA_ALTURA as A } from './constantes.js';
import { acaso, ruido } from './acaso.js';
import { CHAO, chaoEm, ehVerde } from './mapa.js';

const { GRAMA, BOSQUE, TERRA, PEDRA, AREIA, AGUA, PIER, CEU, MIRANTE } = CHAO;

// Todas as cores saem da paleta dos sprites (assets/prontos/paleta.json).
const cor = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  // O ImageData é lido como inteiros de 32 bits na ordem ABGR.
  return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
};
const C = {
  verdeLuz: cor('#899e26'), verde: cor('#6a822f'), verdeMeio: cor('#4f692c'),
  verdeSombra: cor('#37532a'), verdeEscuro: cor('#293c21'),
  terra: cor('#c67f51'), terraEscura: cor('#aa723d'), terraBorda: cor('#874d27'), terraLuz: cor('#f2b186'),
  pedra: cor('#b59d82'), pedraLuz: cor('#eecea2'), junta: cor('#98603f'), pedraQuente: cor('#c67f51'),
  areia: cor('#eecea2'), areiaLuz: cor('#f3e8d0'), areiaMolhada: cor('#b59d82'),
  espuma: cor('#faf5e7'), madeira: cor('#aa723d'), madeiraLuz: cor('#c67f51'),
  madeiraSombra: cor('#874d27'), madeiraFenda: cor('#533124'), contorno: cor('#221313'),
};

const PASSO = 16;

/**
 * Gerador: pinta um pouco e devolve o progresso (0 a 1). Assim a tela de
 * carregamento continua respondendo enquanto três milhões de pixels são feitos.
 */
export function* pintarChao(canvas) {
  canvas.width = L;
  canvas.height = A;
  const g = canvas.getContext('2d');
  const tipos = new Uint8Array(L * A);

  // 1ª passada: que tipo de chão é cada pixel.
  for (let cy = 0; cy < A / PASSO; cy++) {
    for (let cx = 0; cx < L / PASSO; cx++) {
      const x0 = cx * PASSO;
      const y0 = cy * PASSO;
      // Se o quadradinho e os arredores são todos iguais, preenche de uma vez.
      const t = chaoEm((x0 + 8) / TILE, (y0 + 8) / TILE);
      let igual = true;
      for (const [dx, dy] of [[-10, -10], [26, -10], [-10, 26], [26, 26], [8, -10], [8, 26], [-10, 8], [26, 8]]) {
        if (chaoEm((x0 + dx) / TILE, (y0 + dy) / TILE) !== t) { igual = false; break; }
      }
      for (let y = y0; y < y0 + PASSO; y++) {
        if (igual) { tipos.fill(t, y * L + x0, y * L + x0 + PASSO); continue; }
        for (let x = x0; x < x0 + PASSO; x++) {
          // Na margem, consulta um ponto deslocado pelo ruído: a borda ondula.
          const ex = x + (ruido(x / 13, y / 13) - 0.5) * 13;
          const ey = y + (ruido(x / 13 + 31, y / 13 + 17) - 0.5) * 13;
          tipos[y * L + x] = chaoEm(x / TILE, y / TILE, ex / TILE, ey / TILE);
        }
      }
    }
    if (cy % 8 === 7) yield (cy / (A / PASSO)) * 0.45;
  }

  const tipo = (x, y) => (x < 0 || y < 0 || x >= L || y >= A ? GRAMA : tipos[y * L + x]);

  // 2ª passada: a cor de cada pixel.
  const FAIXA = 64;
  for (let topo = 0; topo < A; topo += FAIXA) {
    const imagem = g.createImageData(L, FAIXA);
    const px = new Uint32Array(imagem.data.buffer);
    for (let y = topo; y < topo + FAIXA; y++) {
      for (let x = 0; x < L; x++) px[(y - topo) * L + x] = corDoPixel(x, y, tipo);
    }
    g.putImageData(imagem, 0, topo);
    if (topo % 256 === 0) yield 0.45 + (topo / A) * 0.5;
  }

  enfeitar(g, tipo);
  yield 1;
}

function corDoPixel(x, y, tipo) {
  const t = tipo(x, y);
  switch (t) {
    case CEU: return 0; // transparente: o céu é desenhado por trás
    case AGUA: {
      // A água é animada e fica por trás; aqui entram só a margem e a espuma.
      for (let d = 1; d <= 5; d++) {
        const cima = tipo(x, y - d);
        if (cima === AREIA) return d <= 2 ? C.areiaMolhada : d <= 4 ? C.espuma : 0;
        if (cima === PIER) return d <= 4 ? C.madeiraFenda : 0;
      }
      if (tipo(x, y + 2) === AREIA || tipo(x - 2, y) === AREIA || tipo(x + 2, y) === AREIA) return C.espuma;
      return 0;
    }
    case AREIA: {
      for (let d = 1; d <= 6; d += 1) {
        if (tipo(x, y + d) === AGUA || tipo(x + d, y) === AGUA || tipo(x - d, y) === AGUA || tipo(x, y - d) === AGUA) {
          return C.areiaMolhada;
        }
      }
      if (ehVerde(tipo(x, y - 1)) || ehVerde(tipo(x, y - 2))) return C.areiaMolhada;
      const n = acaso(x >> 1, y >> 1, 3);
      return n < 0.018 ? C.areiaMolhada : n > 0.975 ? C.areiaLuz : C.areia;
    }
    case TERRA: {
      if (ehVerde(tipo(x, y - 1)) || ehVerde(tipo(x, y - 2)) || ehVerde(tipo(x, y - 3))) return C.terraBorda;
      if (ehVerde(tipo(x - 1, y)) || ehVerde(tipo(x + 1, y))) return C.terraEscura;
      const n = acaso(x >> 1, y >> 1, 4);
      const mancha = ruido(x / 22, y / 14);
      if (n < 0.03 || (mancha > 0.72 && n < 0.35)) return C.terraEscura;
      return n > 0.985 ? C.terraLuz : C.terra;
    }
    case PEDRA: return corDaCalcada(x, y, tipo);
    case PIER: {
      if (tipo(x - 1, y) !== PIER || tipo(x + 1, y) !== PIER || tipo(x - 2, y) !== PIER || tipo(x + 2, y) !== PIER) return C.contorno;
      if (tipo(x, y - 1) !== PIER || tipo(x, y - 2) !== PIER || tipo(x, y + 1) !== PIER) return C.contorno;
      const tabua = y % 11;
      if (tabua === 10) return C.madeiraFenda;
      if (tabua === 0) return C.madeiraLuz;
      const veio = acaso(x >> 3, y, 9);
      return veio < 0.1 ? C.madeiraSombra : C.madeira;
    }
    default: {
      // Grama. Uma linha escura onde ela termina dá a impressão de altura.
      const baixo = tipo(x, y + 1);
      if (!ehVerde(baixo) || !ehVerde(tipo(x, y - 1)) || !ehVerde(tipo(x - 1, y)) || !ehVerde(tipo(x + 1, y))) return C.verdeEscuro;
      const n = acaso(x, y, 1);
      const mancha = ruido(x / 34, y / 26) + (n - 0.5) * 0.06;
      if (t === BOSQUE) return mancha > 0.66 ? C.verdeSombra : C.verdeMeio;
      if (t === MIRANTE) return mancha > 0.64 ? C.verdeMeio : C.verde;
      if (mancha < 0.36 && n < 0.16) return C.verdeLuz;
      return mancha > 0.74 ? C.verdeMeio : C.verde;
    }
  }
}

/** Calçada de pedras irregulares: cada pixel pertence à pedra de centro mais próximo. */
function corDaCalcada(x, y, tipo) {
  if (tipo(x, y - 2) !== PEDRA && ehVerde(tipo(x, y - 2))) return C.junta;
  const lx = 18;
  const ly = 13;
  const linha = Math.floor(y / ly);
  const desvio = (linha & 1) * 9;
  const coluna = Math.floor((x + desvio) / lx);
  // Junta entre as pedras, com os cantos arredondados.
  const ix = (x + desvio) - coluna * lx;
  const iy = y - linha * ly;
  const canto = (ix < 2 || ix > lx - 2) && (iy < 2 || iy > ly - 2);
  if (ix === 0 || iy === 0 || canto) return C.junta;
  if (iy === 1 || ix === 1) return C.pedraLuz;
  const n = acaso(coluna, linha, 6);
  if (acaso(x, y, 7) < 0.02) return C.junta;
  return n < 0.14 ? C.pedraQuente : n > 0.86 ? C.pedraLuz : C.pedra;
}

// Tufos e florzinhas: desenhos mínimos, "carimbados" onde só tem grama.
const TUFO = ['.a...', '.a.a.', 'aa.a.', '.aaa.'];
const TUFO2 = ['..a..', 'a.a..', 'a.a.a', '.aaa.'];
const FLOR = ['.b.', 'bcb', '.b.'];

function enfeitar(g, tipo) {
  const carimbo = (desenho, x, y, tintas) => desenho.forEach((linha, dy) => [...linha].forEach((letra, dx) => {
    if (letra === '.') return;
    g.fillStyle = tintas[letra];
    g.fillRect(x + dx, y + dy, 1, 1);
  }));
  const PETALAS = ['#faf5e7', '#fad94c', '#f08588', '#9071ce'];
  for (let cy = 0; cy < A / 14; cy++) {
    for (let cx = 0; cx < L / 14; cx++) {
      const n = acaso(cx, cy, 11);
      const x = Math.floor(cx * 14 + acaso(cx, cy, 12) * 9);
      const y = Math.floor(cy * 14 + acaso(cx, cy, 13) * 9);
      const t = tipo(x, y);
      if (!ehVerde(t) || ![[-2, -2], [7, -2], [-2, 7], [7, 7]].every(([dx, dy]) => tipo(x + dx, y + dy) === t)) continue;
      const noBosque = t === BOSQUE;
      if (n < 0.4) {
        carimbo(n < 0.17 ? TUFO : TUFO2, x, y, { a: noBosque ? '#6a822f' : '#899e26' });
      } else if (n < 0.52) {
        carimbo(n < 0.43 ? TUFO : TUFO2, x, y, { a: noBosque ? '#293c21' : '#4f692c' });
      } else if (n < (noBosque ? 0.535 : 0.6)) {
        const petala = PETALAS[Math.floor(acaso(cx, cy, 14) * PETALAS.length)];
        carimbo(FLOR, x, y, { b: petala, c: petala === '#fad94c' ? '#eb7c3b' : '#f2b93b' });
      }
    }
  }
  // Conchinhas e pedrinhas na areia.
  for (let i = 0; i < 160; i++) {
    const x = Math.floor((16 + acaso(i, 1, 21) * 30) * TILE);
    const y = Math.floor((14.6 + acaso(i, 2, 21) * 13.4) * TILE);
    if (tipo(x - 3, y) !== AREIA || tipo(x + 5, y) !== AREIA || tipo(x, y + 6) !== AREIA || tipo(x, y - 6) !== AREIA) continue;
    if (acaso(i, 3, 21) < 0.4) carimbo(['.ab.', 'abab', '.bb.'], x, y, { a: '#faf5e7', b: '#f2b186' });
    else carimbo(['aa', 'bb'], x, y, { a: '#c4c8ce', b: '#98603f' });
  }
}

/** Quatro quadros de água que se repetem lado a lado sem emenda. */
export function pintarAgua() {
  const LADO = 96;
  return [0, 1, 2, 3].map((quadro) => {
    const c = document.createElement('canvas');
    c.width = LADO;
    c.height = LADO;
    const g = c.getContext('2d');
    g.fillStyle = '#46abbd';
    g.fillRect(0, 0, LADO, LADO);
    for (let i = 0; i < 26; i++) {
      const comprimento = 8 + Math.floor(acaso(i, 1, 31) * 16);
      const balanco = Math.round(Math.sin((quadro / 4) * Math.PI * 2 + i) * 3);
      const x = Math.floor(acaso(i, 2, 31) * LADO) + balanco;
      const y = Math.floor(acaso(i, 3, 31) * (LADO / 3)) * 3;
      g.fillStyle = i % 5 === 0 ? '#c4c8ce' : i % 2 ? '#497a7b' : '#4d628c';
      const encolhe = i % 5 === 0 ? Math.abs(balanco) * 2 : 0;
      // Desenha duas vezes para a onda que sai de um lado entrar pelo outro.
      for (const dx of [0, -LADO, LADO]) g.fillRect(x + dx, y, Math.max(3, comprimento - encolhe), i % 5 === 0 ? 1 : 2);
    }
    return c;
  });
}
