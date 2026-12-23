// Tudo que é HTML por cima do jogo: janelas de carta, frase e foto, álbum,
// avisos e contador. O canvas não desenha texto: letra em HTML fica nítida,
// quebra linha sozinha e funciona com leitor de tela.
import { spriteNoHtml } from './tela.js';
import { sprites } from './sprites.js';
import { mostrarFoto } from './fotos.js';
import { efeito } from './som.js';

const $ = (id) => document.getElementById(id);

/** Cria um elemento: el('p', 'classe', 'texto ou filhos'). */
export function el(tag, classe, ...filhos) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  e.append(...filhos.filter((f) => f != null));
  return e;
}

export const temToque = () => window.matchMedia('(pointer: coarse)').matches;

/** Troca {achadas}, {total}... pelos valores. */
export const preencher = (texto, valores = {}) => texto.replace(/\{(\w+)\}/g, (tudo, k) => valores[k] ?? tudo);

// --------------------------------------------------------------------- janelas
let janela = null; // { fechar, avancar, abertaEm }

export const janelaAberta = () => janela !== null;

/** Tecla de ação com janela aberta. Devolve false se a janela não quis a tecla. */
export function avancarJanela() {
  if (!janela?.avancar) return false;
  if (performance.now() - janela.abertaEm > 350) janela.avancar();
  return true;
}
export function fecharJanela() {
  if (janela && !janela.travada) janela.fechar();
}

/**
 * Abre uma janela e devolve uma Promise que termina quando ela fecha. Assim
 * quem chama pode escrever "await abrirCarta(...)" e seguir na linha de baixo.
 */
function abrirJanela(conteudo, { rotulo, avancar = 'fechar', classe = '', embaixo = false } = {}) {
  return new Promise((resolver) => {
    const cortina = $('cortina');
    $('aviso').classList.remove('visivel'); // aviso por cima de foto atrapalha
    const focoAntes = document.activeElement;
    cortina.className = `${classe} ${embaixo ? 'embaixo' : ''}`;
    conteudo.setAttribute('role', 'dialog');
    conteudo.setAttribute('aria-modal', 'true');
    conteudo.setAttribute('aria-label', rotulo);
    conteudo.tabIndex = -1;
    cortina.replaceChildren(conteudo);
    cortina.hidden = false;
    const esta = {
      abertaEm: performance.now(),
      fechar: () => {
        if (janela !== esta) return;
        janela = null;
        cortina.hidden = true;
        cortina.replaceChildren();
        cortina.onclick = null;
        focoAntes?.focus?.({ preventScroll: true });
        efeito('fechar');
        resolver();
      },
    };
    esta.avancar = avancar === 'fechar' ? esta.fechar : avancar && (() => avancar(esta.fechar));
    janela = esta;
    conteudo.focus({ preventScroll: true });
    // Tocar fora fecha. A folga de tempo evita que o mesmo toque que abriu a
    // janela já feche ela.
    cortina.onclick = (e) => {
      if (performance.now() - esta.abertaEm < 350) return;
      if (e.target === cortina) esta.fechar();
      else if (embaixo) esta.avancar?.();
    };
  });
}

function botaoFechar(texto = 'Fechar') {
  const b = el('button', 'botao', texto);
  b.type = 'button';
  b.onclick = (e) => { e.stopPropagation(); fecharJanela(); };
  return b;
}

/** Caixa de fala com o retrato dela e o texto aparecendo letra por letra. */
/** A caixa fica embaixo. Com `noAlto`, sobe para não cobrir quem está falando. */
export function abrirFrase({ texto, retrato = 'retrato-sorrindo', noAlto = false }) {
  const visivel = el('span');
  const escondido = el('span', 'escondido', texto);
  const dica = el('p', 'dica', temToque() ? 'Toque para continuar' : 'Espaço para continuar');
  const caixa = el('div', 'fala',
    el('div', 'retrato', spriteNoHtml(sprites[retrato], 116)),
    el('div', 'papel', el('p', 'texto', visivel, escondido), dica));
  // O texto inteiro já ocupa o lugar dele, só que invisível. Assim a caixa não
  // cresce nem as palavras pulam de linha enquanto as letras aparecem.
  let n = 0;
  const relogio = setInterval(() => {
    n++;
    visivel.textContent = texto.slice(0, n);
    escondido.textContent = texto.slice(n);
    if (n % 3 === 0) efeito('letra');
    if (n >= texto.length || !caixa.isConnected) clearInterval(relogio);
  }, 24);
  efeito('abrir');
  return abrirJanela(caixa, {
    rotulo: texto,
    embaixo: true,
    classe: noAlto ? 'no-alto' : '',
    avancar: (fechar) => {
      if (n >= texto.length) { fechar(); return; }
      n = texto.length;
      visivel.textContent = texto;
      escondido.textContent = '';
    },
  });
}

export function abrirCarta({ texto, assinatura, titulo, botao }) {
  const carta = el('div', 'carta',
    el('div', 'selo', spriteNoHtml(sprites.carta, 40)),
    titulo && el('h2', '', titulo),
    ...[texto].flat().map((t) => el('p', 'texto', t)),
    assinatura && el('p', 'assinatura', assinatura),
    botaoFechar(botao));
  carta.dataset.rola = '';
  efeito('abrir');
  return abrirJanela(carta, { rotulo: titulo ?? 'Carta' });
}

export function abrirFoto({ texto, foto, modo }) {
  const moldura = el('div', 'moldura');
  const polaroid = el('div', 'polaroid', moldura, el('p', 'texto', texto), botaoFechar());
  polaroid.dataset.rola = '';
  efeito('abrir');
  const fim = abrirJanela(polaroid, { rotulo: 'Foto' });
  mostrarFoto(moldura, foto, modo, Math.min(window.innerWidth - 76, 460), window.innerHeight * 0.52);
  return fim;
}

/**
 * Álbum. `itens`: [{ rotulo, icone, achada, abrir }]. Abrir um item fecha o
 * álbum, mostra a memória e volta para o álbum.
 */
export async function abrirAlbum({ itens, achadas, total }) {
  let escolhido = null;
  do {
    escolhido = null;
    const grade = el('ul', 'grade');
    for (const item of itens) {
      const icone = item.achada ? spriteNoHtml(sprites[item.icone], 40) : el('span', 'interrogacao', '?');
      const b = el('button', `item${item.achada ? '' : ' falta'}`, icone, el('span', '', item.rotulo));
      b.type = 'button';
      b.disabled = !item.achada;
      b.onclick = (e) => { e.stopPropagation(); escolhido = item; fecharJanela(); };
      grade.append(el('li', '', b));
    }
    const album = el('div', 'album',
      el('h2', '', 'Nosso álbum'),
      el('p', 'contagem', `${achadas} de ${total} memórias`),
      grade, botaoFechar());
    album.dataset.rola = '';
    grade.dataset.rola = '';
    efeito('abrir');
    await abrirJanela(album, { rotulo: 'Álbum de memórias', avancar: null, classe: 'cheia' });
    if (escolhido) await escolhido.abrir();
  } while (escolhido);
}

// ---------------------------------------------------------------------- avisos
let tempoDoAviso;
export function avisar(texto, duracao = 3400) {
  const a = $('aviso');
  a.textContent = texto;
  a.classList.add('visivel');
  clearTimeout(tempoDoAviso);
  tempoDoAviso = setTimeout(() => a.classList.remove('visivel'), duracao);
}

let tempoDaArea;
export function anunciarArea(nome) {
  const a = $('area');
  a.textContent = nome;
  a.classList.add('visivel');
  clearTimeout(tempoDaArea);
  tempoDaArea = setTimeout(() => a.classList.remove('visivel'), 2400);
}

export function atualizarContador(achadas, total) {
  $('contador').textContent = `${achadas} de ${total}`;
  $('botao-album').setAttribute('aria-label', `Abrir álbum: ${achadas} de ${total} memórias`);
}

/** O botão grande muda de nome conforme o que está por perto. */
export function atualizarBotao(acao) {
  const b = $('botao-agir');
  const texto = acao ?? 'Ver';
  if (b.dataset.acao === `${acao}`) return;
  b.dataset.acao = `${acao}`;
  b.classList.toggle('ativo', acao !== null);
  b.lastElementChild.textContent = texto;
}

export function atualizarSom(mudo) {
  const b = $('botao-som');
  b.setAttribute('aria-pressed', String(mudo));
  b.setAttribute('aria-label', mudo ? 'Ligar o som' : 'Desligar o som');
  b.classList.toggle('mudo', mudo);
}
