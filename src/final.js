// O final no mirante: céu estrelado, foto e a declaração aparecendo aos poucos.
import { el, abrirCarta, temToque } from './interface.js';
import { sprites } from './sprites.js';
import { ampliar, spriteNoHtml } from './tela.js';
import { mostrarFoto } from './fotos.js';
import { efeito } from './som.js';

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

let pular = null;
let aberto = false;
export const finalAberto = () => aberto;
/** Tecla de ação durante o final: apressa o texto. */
export function apressarFinal() { pular?.(); }

/**
 * @param {object} dados texto, foto, modo, assinatura, secreta (texto da carta
 *   extra, ou null se ainda faltam memórias) e recado (linha de despedida).
 * @returns {Promise<{viuSecreta: boolean}>}
 */
export async function mostrarFinal({ texto, foto, modo, assinatura, secreta, recado }) {
  aberto = true;
  let viuSecreta = false;
  const tela = document.getElementById('final');
  const ceu = el('canvas', 'pixel ceu');
  ceu.setAttribute('aria-hidden', 'true');
  const moldura = el('div', 'moldura');
  const visivel = el('span');
  const escondido = el('span', 'escondido', texto);
  const declaracao = el('p', 'texto', visivel, escondido);
  const nome = el('p', 'assinatura some', assinatura);
  const botoes = el('div', 'botoes some');
  const cartao = el('div', 'cartao', el('div', 'polaroid sem-texto', moldura), declaracao, nome, botoes);
  cartao.dataset.rola = '';
  tela.replaceChildren(ceu, cartao);
  tela.hidden = false;
  const pararCeu = animarCeu(ceu);
  requestAnimationFrame(() => tela.classList.add('visivel'));
  await pausa(900);

  // A foto cede espaço em telas baixas, para texto e botões caberem sem rolar.
  const alturaDaFoto = Math.max(140, Math.min(window.innerHeight * 0.36, window.innerHeight - 505));
  mostrarFoto(moldura, foto, modo, Math.min(window.innerWidth - 80, 420), alturaDaFoto);
  await pausa(1500);

  // Texto letra por letra, com respiro na pontuação. Um toque mostra tudo.
  let tudo = false;
  pular = () => { tudo = true; };
  cartao.onclick = pular;
  for (let i = 1; i <= texto.length && !tudo; i++) {
    visivel.textContent = texto.slice(0, i);
    escondido.textContent = texto.slice(i);
    if (i % 3 === 0) efeito('letra');
    const letra = texto[i - 1];
    await pausa(/[.!?]/.test(letra) ? 480 : /[,:]/.test(letra) ? 220 : 42);
  }
  visivel.textContent = texto;
  escondido.textContent = '';
  pular = null;
  nome.classList.remove('some');
  await pausa(700);

  if (recado) botoes.before(el('p', 'recado', recado));
  const continuar = el('button', 'botao', 'Continuar passeando');
  continuar.type = 'button';
  const sair = new Promise((ok) => { continuar.onclick = ok; });

  if (secreta) {
    cairEstrela(tela);
    efeito('estrela');
    await pausa(1300);
    const abrir = el('button', 'botao destaque', spriteNoHtml(sprites.estrela, 28), 'Caiu uma estrela!');
    abrir.type = 'button';
    abrir.onclick = async () => {
      viuSecreta = true;
      await abrirCarta({ texto: secreta, assinatura });
      continuar.focus({ preventScroll: true });
    };
    botoes.append(abrir);
  }
  botoes.append(continuar);
  botoes.classList.remove('some');
  botoes.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (!temToque()) botoes.firstElementChild.focus({ preventScroll: true });

  await sair;
  tela.classList.remove('visivel');
  await pausa(700);
  pararCeu();
  tela.hidden = true;
  tela.replaceChildren();
  aberto = false;
  return { viuSecreta };
}

/** Pinta o céu e faz algumas estrelas piscarem por cima dele. */
function animarCeu(canvas) {
  let vivo = true;
  const estrelas = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random() * 0.62, fase: Math.random() * 7, ritmo: 0.6 + Math.random() * 1.6 }));
  const paisagem = sprites.mirante;
  const desenhar = (t) => {
    if (!vivo) return;
    // Em pé, o horizonte ocupa pouco mais da metade de baixo. Acima dele a cor
    // é a mesma da faixa mais alta da ilustração: o céu continua sem emenda.
    // Deitada, a ilustração cobre a altura toda.
    const dpr = window.devicePixelRatio || 1;
    const larguraFisica = Math.round(window.innerWidth * dpr);
    const alturaFisica = Math.round(window.innerHeight * dpr);
    const vezes = larguraFisica > alturaFisica
      ? Math.ceil(alturaFisica / paisagem.height)
      : Math.max(1, Math.round((alturaFisica * 0.6) / paisagem.height));
    canvas.width = Math.ceil(larguraFisica / vezes);
    canvas.height = Math.ceil(alturaFisica / vezes);
    ampliar(canvas, vezes);
    const g = canvas.getContext('2d');
    g.fillStyle = '#0f0e53';
    g.fillRect(0, 0, canvas.width, canvas.height);
    const x0 = Math.round((canvas.width - paisagem.width) * 0.36);
    const y0 = canvas.height - paisagem.height;
    g.drawImage(paisagem, x0, y0);
    for (const borda of [x0, x0 + paisagem.width * 2]) {
      g.save();
      g.translate(borda, y0);
      g.scale(-1, 1);
      g.drawImage(paisagem, 0, 0);
      g.fillRect(432, 34, 36, 38); // só uma lua: tampa a da cópia espelhada
      g.restore();
    }
    for (const e of estrelas) {
      const brilho = Math.sin((t / 1000) * e.ritmo + e.fase);
      if (brilho < 0) continue;
      const x = Math.floor(e.x * canvas.width);
      const y = Math.floor(e.y * canvas.height);
      g.fillStyle = '#faf5e7';
      g.fillRect(x, y, 1, 1);
      if (brilho > 0.8) { g.fillStyle = '#c991dc'; g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x, y - 1, 1, 1); g.fillRect(x, y + 1, 1, 1); }
    }
    setTimeout(() => requestAnimationFrame(desenhar), 90);
  };
  desenhar(0);
  return () => { vivo = false; };
}

function cairEstrela(tela) {
  const e = el('div', 'cadente', spriteNoHtml(sprites.estrela, 40));
  tela.append(e);
  setTimeout(() => e.remove(), 1600);
}
