// Ela: posição, direção, animação da caminhada e o brinco que funciona de bússola.
import { VELOCIDADE } from './constantes.js';
import { sprites, sombra } from './sprites.js';

// Ordem dos quadros ao andar: passo, junta, passo com a outra perna, junta.
const CICLO = [1, 0, 2, 0];
const TEMPO_DO_QUADRO = 0.13;
const PES = 94; // linha dos pés dentro do quadro de 64x96

// Onde está o brinco em cada direção, dentro do quadro. De costas o cabelo
// cobre, então o brilho escapa pela lateral dos cachos.
const BRINCO = { frente: [47, 34], perfil: [34, 32], 'perfil-direita': [30, 32], costas: [13, 34] };

export function criarPersonagem(x, y) {
  return { x, y, direcao: 'frente', andando: false, tempo: 0, passo: 0 };
}

/** vetor: direção vinda dos controles, com tamanho entre 0 e 1. */
export function atualizarPersonagem(ela, vetor, dt, colisao) {
  const forca = Math.hypot(vetor.x, vetor.y);
  if (forca < 0.01) {
    ela.andando = false;
    ela.tempo = 0;
    return false;
  }
  // Muda de direção com uma folga: em diagonal, ela não fica alternando entre
  // de lado e de frente a cada tremidinha do dedo.
  const horizontal = Math.abs(vetor.x);
  const vertical = Math.abs(vetor.y);
  const jaDeLado = ela.direcao.startsWith('perfil');
  if (horizontal > vertical * (jaDeLado ? 0.75 : 1.35)) ela.direcao = vetor.x < 0 ? 'perfil' : 'perfil-direita';
  else ela.direcao = vetor.y < 0 ? 'costas' : 'frente';

  // distância = velocidade x tempo. É isso que deixa o ritmo igual em qualquer tela.
  const mexeu = colisao.mover(ela, vetor.x * VELOCIDADE * dt, vetor.y * VELOCIDADE * dt);
  ela.andando = true;
  ela.tempo += dt * (0.5 + forca * 0.5);
  const passoAntes = ela.passo;
  ela.passo = Math.floor(ela.tempo / TEMPO_DO_QUADRO) % CICLO.length;
  return mexeu && passoAntes !== ela.passo && CICLO[ela.passo] !== 0; // true = pisou agora
}

export function desenharPersonagem(g, ela, camera) {
  const quadro = ela.andando ? CICLO[ela.passo] : 0;
  const lado = ela.direcao === 'perfil-direita' ? `ela-perfil-${quadro}-direita` : `ela-${ela.direcao}-${quadro}`;
  const x = Math.round(ela.x) - camera.x;
  const y = Math.round(ela.y) - camera.y;
  const s = sombra(38);
  g.globalAlpha = 0.28;
  g.drawImage(s, x - 19, y - 7);
  g.globalAlpha = 1;
  g.drawImage(sprites[lado], x - 32, y - PES);
}

/** Posição do brinco no mundo, para o brilho e para a luz. */
export function posicaoDoBrinco(ela) {
  const [bx, by] = BRINCO[ela.direcao];
  return { x: Math.round(ela.x) - 32 + bx, y: Math.round(ela.y) - PES + by };
}

/**
 * O brilho das pedrinhas. `proximidade` vai de 0 (longe) a 1 (do lado);
 * `fase` anda mais rápido quanto mais perto ela está.
 */
export function desenharBrinco(g, ela, camera, proximidade, fase) {
  if (proximidade <= 0) return;
  const pulso = (Math.sin(fase * Math.PI * 2) + 1) / 2;
  if (pulso < 0.15) return;
  const p = posicaoDoBrinco(ela);
  const x = p.x - camera.x;
  const y = p.y - camera.y;
  const r = Math.round(3 + pulso * (4 + proximidade * 4));
  g.save();
  g.globalCompositeOperation = 'lighter';
  // Losango em pixels: mais claro no centro, some nas pontas.
  for (let i = r; i > 0; i -= 2) {
    g.fillStyle = `rgba(220,40,34,${(0.09 + proximidade * 0.07).toFixed(3)})`;
    for (let dy = -i; dy <= i; dy++) g.fillRect(x - (i - Math.abs(dy)), y + dy, (i - Math.abs(dy)) * 2 + 1, 1);
  }
  g.restore();
  // Cruz de brilho no auge do pulso.
  if (pulso > 0.55) {
    const c = pulso > 0.85 ? 5 : 3;
    g.fillStyle = '#eb4638';
    g.fillRect(x - c, y, c * 2 + 1, 1);
    g.fillRect(x, y - c, 1, c * 2 + 1);
    g.fillStyle = '#faf5e7';
    g.fillRect(x - 1, y, 3, 1);
    g.fillRect(x, y - 1, 1, 3);
  }
}
