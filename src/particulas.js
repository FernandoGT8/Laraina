// Vida no cenário: folhas, pétalas, vaga-lumes, fumaça, brilhos e corações.
import { TILE } from './constantes.js';
import { areaEm } from './mapa.js';

const lista = [];
const MAXIMO = 90;

export const particulas = lista;

const criar = (p) => { if (lista.length < MAXIMO) lista.push({ idade: 0, ...p }); };
const entre = (a, b) => a + Math.random() * (b - a);
const umaDe = (opcoes) => opcoes[Math.floor(Math.random() * opcoes.length)];

const FOLHAS = ['#eb7c3b', '#eb9a35', '#c9532d', '#899e26'];
const PETALAS = ['#f08588', '#faf5e7', '#c991dc'];

let relogio = 0;

/** Solta partículas novas conforme a área e envelhece as que já existem. */
export function atualizarParticulas(dt, camera, casa) {
  relogio += dt;
  while (relogio > 0.14) {
    relogio -= 0.14;
    const x = camera.x + Math.random() * camera.largura;
    const y = camera.y + Math.random() * camera.altura;
    const area = areaEm(y).id;
    if ((area === 'bosque' || area === 'vila') && Math.random() < 0.5) {
      criar({ tipo: 'folha', x, y, vx: entre(-14, -5), vy: entre(12, 22), vida: entre(3, 5), cor: umaDe(FOLHAS), fase: Math.random() * 6 });
    } else if (area === 'jardim' && Math.random() < 0.25) {
      criar({ tipo: 'folha', x, y, vx: entre(6, 14), vy: entre(6, 12), vida: entre(3, 5), cor: umaDe(PETALAS), fase: Math.random() * 6 });
    } else if ((area === 'lago' || (area === 'mirante' && y > 8 * TILE)) && Math.random() < 0.55) {
      criar({ tipo: 'vagalume', x, y, vx: entre(-8, 8), vy: entre(-8, 4), vida: entre(3, 6), fase: Math.random() * 6 });
    }
    if (casa && Math.random() < 0.3) {
      criar({ tipo: 'fumaca', x: casa.x + 45 + entre(-3, 3), y: casa.y - 194, vx: entre(2, 6), vy: entre(-16, -10), vida: 3, raio: entre(3, 5) });
    }
  }
  for (let i = lista.length - 1; i >= 0; i--) {
    const p = lista[i];
    p.idade += dt;
    p.x += p.vx * dt + (p.tipo === 'folha' ? Math.sin(p.idade * 3 + p.fase) * 12 * dt : 0);
    p.y += p.vy * dt;
    if (p.tipo === 'faisca') p.vy += 60 * dt;
    if (p.idade > p.vida) lista.splice(i, 1);
  }
}

/** Explosãozinha de brilhos quando ela encontra uma memória. */
export function festejar(x, y) {
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    lista.push({ tipo: 'faisca', idade: 0, x, y, vx: Math.cos(a) * entre(24, 60), vy: Math.sin(a) * entre(24, 60) - 24, vida: entre(0.6, 1.1), cor: umaDe(['#fad94c', '#f2b93b', '#faf5e7', '#dc1a1e']) });
  }
}

export function soltarCoracoes(x, y) {
  for (let i = 0; i < 4; i++) {
    lista.push({ tipo: 'coracao', idade: -i * 0.18, x: x + entre(-12, 12), y, vx: entre(-6, 6), vy: entre(-26, -18), vida: 1.3 });
  }
}

export function desenharParticulas(g, camera, sprites, brilhantes) {
  for (const p of lista) {
    // As que brilham no escuro são pintadas depois da luz; as outras, antes.
    if ((p.tipo === 'vagalume' || p.tipo === 'faisca' || p.tipo === 'coracao') !== brilhantes) continue;
    if (p.idade < 0) continue;
    const x = Math.round(p.x - camera.x);
    const y = Math.round(p.y - camera.y);
    if (x < -20 || y < -20 || x > camera.largura + 20 || y > camera.altura + 20) continue;
    const resta = 1 - p.idade / p.vida;
    if (p.tipo === 'folha') {
      const deitada = Math.sin(p.idade * 5 + p.fase) > 0;
      g.fillStyle = p.cor;
      g.fillRect(x, y, deitada ? 4 : 2, deitada ? 2 : 4);
    } else if (p.tipo === 'fumaca') {
      const r = Math.round(p.raio + p.idade * 2);
      g.globalAlpha = 0.5 * resta;
      g.fillStyle = '#f3e8d0';
      g.fillRect(x - r, y - r + 1, r * 2, r * 2 - 2);
      g.fillRect(x - r + 1, y - r, r * 2 - 2, r * 2);
      g.globalAlpha = 1;
    } else if (p.tipo === 'vagalume') {
      const aceso = Math.sin(p.idade * 3 + p.fase);
      if (aceso < -0.2) continue;
      if (aceso > 0.4) { g.fillStyle = 'rgba(250,217,76,0.28)'; g.fillRect(x - 2, y - 1, 6, 4); g.fillRect(x - 1, y - 2, 4, 6); }
      g.fillStyle = '#fad94c';
      g.fillRect(x, y, 2, 2);
    } else if (p.tipo === 'faisca') {
      g.fillStyle = p.cor;
      const t = resta > 0.5 ? 3 : 2;
      g.fillRect(x, y, t, t);
    } else if (p.tipo === 'coracao') {
      g.drawImage(sprites.coracao, x - 11, y - 10);
    }
  }
}
