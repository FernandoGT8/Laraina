// Os bichos: o gato da vila e a Athena, no jardim. Os dois fazem a mesma coisa:
// andam até um ponto qualquer da área deles, sentam, cochilam e repetem.
// O que muda de um para o outro está na tabela abaixo.
import { TILE } from './constantes.js';
import { sprites, sombra } from './sprites.js';

const BICHOS = {
  gato: {
    area: { x0: 18, x1: 31, y0: 45, y1: 49.4 }, inicio: { x: 27.5, y: 46 },
    velocidade: 44, troca: 0.17, corpo: 26, sombra: 34, altura: 46, som: 'ronronar', acorda: false,
  },
  athena: {
    // Começa ao lado da porta, longe do botão do canto, para ser vista logo.
    area: { x0: 8, x1: 37, y0: 55.5, y1: 62.2 }, inicio: { x: 9.6, y: 60.2 }, olhaParaDireita: true,
    velocidade: 62, troca: 0.15, corpo: 38, sombra: 48, altura: 58, som: 'latir', acorda: true,
  },
};
const FUNDO = 10; // altura do corpo no chão, para a colisão

export function criarBicho(tipo) {
  const b = BICHOS[tipo];
  return {
    ...b, tipo, x: b.inicio.x * TILE, y: b.inicio.y * TILE,
    estado: 'sentado', espera: 3, destino: null, direita: !!b.olhaParaDireita, tempo: 0,
  };
}

/**
 * Sorteia um ponto da área que dê para alcançar em linha reta. Sem conferir
 * o caminho, o gato encostava no poço, sorteava um ponto do outro lado, batia
 * no primeiro passo e ficava mais de um minuto sentando de novo.
 */
function sortearDestino(bicho, colisao) {
  const { x0, x1, y0, y1 } = bicho.area;
  for (let tentativa = 0; tentativa < 12; tentativa++) {
    const x = (x0 + Math.random() * (x1 - x0)) * TILE;
    const y = (y0 + Math.random() * (y1 - y0)) * TILE;
    const distancia = Math.hypot(x - bicho.x, y - bicho.y);
    if (distancia < 60) continue; // passeio curto demais nem parece passeio
    let livre = true;
    for (let d = 1; d < distancia && livre; d += 6) {
      const f = d / distancia;
      livre = !colisao.bate(bicho.x + (x - bicho.x) * f, bicho.y + (y - bicho.y) * f, bicho.corpo, FUNDO);
    }
    if (livre) return { x, y };
  }
  return null;
}

export function atualizarBicho(bicho, dt, colisao) {
  bicho.tempo += dt;
  if (bicho.estado !== 'andando') {
    bicho.espera -= dt;
    if (bicho.espera <= 0) {
      const destino = sortearDestino(bicho, colisao);
      if (!destino) { bicho.espera = 1; return; }
      bicho.destino = destino;
      bicho.estado = 'andando';
      bicho.espera = 7; // desiste do passeio se demorar demais
    }
    return;
  }
  const dx = bicho.destino.x - bicho.x;
  const dy = bicho.destino.y - bicho.y;
  const falta = Math.hypot(dx, dy);
  bicho.espera -= dt;
  const passo = bicho.velocidade * dt;
  const nx = bicho.x + (dx / falta) * passo;
  const ny = bicho.y + (dy / falta) * passo;
  if (falta < 4 || bicho.espera <= 0 || colisao.bate(nx, ny, bicho.corpo, FUNDO)) {
    bicho.estado = Math.random() < 0.35 ? 'dormindo' : 'sentado';
    bicho.espera = bicho.estado === 'dormindo' ? 9 : 2 + Math.random() * 4;
    return;
  }
  bicho.x = nx;
  bicho.y = ny;
  if (Math.abs(dx) > 3) bicho.direita = dx > 0;
}

/** Carinho: para tudo e aproveita. A Athena acorda na hora; o gato nem se mexe. */
export function fazerCarinho(bicho) {
  if (bicho.acorda || bicho.estado !== 'dormindo') bicho.estado = 'sentado';
  bicho.espera = 5;
}

export function desenharBicho(g, bicho, camera) {
  const { tipo, estado } = bicho;
  const pose = estado === 'andando' ? `andando-${Math.floor(bicho.tempo / bicho.troca) % 2}` : estado;
  const img = sprites[`${tipo}-${pose}${bicho.direita ? '-direita' : ''}`];
  const x = Math.round(bicho.x) - camera.x;
  const y = Math.round(bicho.y) - camera.y;
  g.globalAlpha = 0.25;
  g.drawImage(sombra(bicho.sombra), x - bicho.sombra / 2, y - 6);
  g.globalAlpha = 1;
  g.drawImage(img, x - img.width / 2, y - img.height + 1);
}
