// Ponto de partida: carrega tudo, mostra a tela de título e liga o laço do jogo.
import conteudo from 'virtual:conteudo';
import { carregarSprites, sprites } from './sprites.js';
import { ajustarTela, cobrirTela, spriteNoHtml } from './tela.js';
import { criarEntrada } from './entrada.js';
import { criarJogo } from './jogo.js';
import { carregarEstado, guardarEstado, estadoNovo } from './salvar.js';
import { iniciarSom, definirMudo } from './som.js';
import { finalAberto, apressarFinal } from './final.js';
import * as ui from './interface.js';

const $ = (id) => document.getElementById(id);
const canvas = $('mundo');
const { config, textos } = conteudo;

let jogo = null;
let tela = ajustarTela(canvas);
let rodando = false;

const entrada = criarEntrada(canvas, $('direcional'), {
  primeiroToque: () => iniciarSom(conteudo.musica),
  podeAndar: () => rodando && !ui.janelaAberta() && !finalAberto(),
  tocar: (x, y) => { if (rodando) jogo.tocar(x, y, tela.cssPorPixel); },
  fechar: () => ui.fecharJanela(),
  agir: () => {
    if (!rodando) return false;             // na tela de título, Espaço aciona o botão
    if (ui.janelaAberta()) return ui.avancarJanela();
    if (finalAberto()) { apressarFinal(); return false; }
    jogo.agir();
    return true;
  },
});

async function iniciar() {
  document.title = config.titulo;
  $('nome-do-jogo').textContent = config.titulo;
  $('dedicatoria').textContent = config.nomeDela
    ? `Para ${config.nomeDela}, de ${config.assinatura}`
    : `Feito com carinho por ${config.assinatura}`;

  await Promise.all([carregarSprites(), document.fonts?.load('20px "Pixelify Sans"')]);
  pintarTitulo();
  $('carregando').hidden = true;
  $('titulo').hidden = false;
  $('icone-album').append(spriteNoHtml(sprites.polaroid, 27));
  $('icone-agir').append(spriteNoHtml(sprites.balao, 26));

  const salvo = carregarEstado();
  const temProgresso = salvo && (salvo.encontradas.length > 0 || salvo.viuAjuda);
  const estado = salvo ?? estadoNovo();
  aplicarMudo(estado.mudo);
  jogo = criarJogo({ canvas, conteudo, estado, entrada });

  // Pinta o chão em fatias de até 12 milésimos, para o botão mostrar o avanço
  // e a página continuar viva em celulares mais lentos.
  const botao = $('jogar');
  const obra = jogo.preparar();
  await new Promise((pronto) => {
    const fatia = () => {
      const limite = performance.now() + 12;
      let r;
      do { r = obra.next(); } while (!r.done && performance.now() < limite);
      if (r.done) { pronto(); return; }
      botao.textContent = `Preparando o mundo... ${Math.round(r.value * 100)}%`;
      requestAnimationFrame(fatia);
    };
    fatia();
  });
  botao.textContent = temProgresso ? 'Continuar' : 'Começar';
  botao.disabled = false;
  botao.focus({ preventScroll: true });
  botao.onclick = () => comecar(estado);
  if (temProgresso) prepararRecomeco();

  $('botao-agir').addEventListener('click', () => jogo.agir());
  $('botao-album').addEventListener('click', () => jogo.abrirAlbum());
  $('botao-som').addEventListener('click', () => {
    iniciarSom(conteudo.musica);
    aplicarMudo(!estado.mudo);
    estado.mudo = !estado.mudo;
    jogo.salvar();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && rodando) jogo.salvar(); });
  window.jogo = jogo; // para explorar pelo console do navegador
}

function aplicarMudo(mudo) {
  definirMudo(mudo);
  ui.atualizarSom(mudo);
}

// Apagar o progresso pede dois toques, para não acontecer sem querer.
function prepararRecomeco() {
  const b = $('recomecar');
  b.hidden = false;
  b.onclick = () => {
    if (b.dataset.certeza) { guardarEstado(estadoNovo()); location.reload(); return; }
    b.dataset.certeza = 'sim';
    b.textContent = 'Apagar tudo? Toque de novo';
    setTimeout(() => { delete b.dataset.certeza; b.textContent = 'Começar de novo'; }, 4000);
  };
}

async function comecar(estado) {
  iniciarSom(conteudo.musica);
  if (rodando) return;
  rodando = true;
  document.activeElement?.blur();
  $('titulo').classList.add('saindo');
  setTimeout(() => { $('titulo').hidden = true; }, 700);
  $('hud').hidden = false;
  requestAnimationFrame(laco);
  if (!estado.viuAjuda) {
    const { titulo, celular, computador, brinco } = textos.comoJogar;
    await ui.abrirCarta({ titulo, texto: [ui.temToque() ? celular : computador, brinco], botao: 'Vamos lá' });
    estado.viuAjuda = true;
    jogo.salvar();
  }
}

// O laço do jogo: a cada quadro da tela, atualiza o mundo e desenha.
let anterior = 0;
function laco(agora) {
  // dt é o tempo desde o último quadro. O teto de 50 ms evita um salto enorme
  // quando ela volta de outra aba e o relógio andou minutos.
  const dt = Math.min(0.05, (agora - (anterior || agora)) / 1000);
  anterior = agora;
  if (!laco.pausado) {
    jogo.passo(dt);
    if (!finalAberto()) jogo.desenhar();
  }
  requestAnimationFrame(laco);
}
window.pausarLaco = (valor) => { laco.pausado = valor; }; // usado pelos testes

function pintarTitulo() {
  // Uma ilustração para a tela em pé e outra para a deitada. Nas duas ela está
  // no centro, embaixo do título. Se faltar altura, quem perde é o céu.
  const deitada = window.innerWidth > window.innerHeight;
  cobrirTela($('arte-do-titulo'), deitada ? sprites['titulo-largo'] : sprites.titulo, 0.5, deitada ? 1 : 0.94);
}

window.addEventListener('resize', () => {
  tela = ajustarTela(canvas);
  if (sprites.titulo && !$('titulo').hidden) pintarTitulo();
  if (rodando) jogo.desenhar();
});

iniciar().catch((erro) => {
  console.error(erro);
  $('carregando').textContent = 'Não consegui abrir o jogo neste navegador. Tente atualizar a página ou abrir no Chrome ou no Safari.';
  $('carregando').hidden = false;
});
