// Peças usadas por todos os testes.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

export const RAIZ = path.resolve(import.meta.dirname, '..');
export const JOGO = pathToFileURL(path.join(RAIZ, 'dist', 'index.html')).href;
export const CAPTURAS = path.join(RAIZ, 'testes', 'capturas');

export const TELAS = {
  '360x640': { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  '390x844': { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
  '1366x768': { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 },
};

const falhas = [];
/** Confere uma condição e segue em frente: um relatório mostra todas as falhas. */
export function conferir(ok, descricao, detalhe = '') {
  console.log(`${ok ? '  ok    ' : '  FALHOU'} ${descricao}${ok || detalhe === '' ? '' : ` -> ${detalhe}`}`);
  if (!ok) falhas.push(descricao);
}

/** Código de saída 1 se algo falhou: é assim que o rodar.mjs fica sabendo. */
export function encerrar() { process.exitCode = falhas.length ? 1 : 0; }

/** Abre o navegador, roda o teste e encerra com código 1 se algo falhou. */
export async function rodar(teste) {
  const navegador = await chromium.launch();
  try {
    await teste(navegador);
  } catch (e) {
    console.log(`  FALHOU erro inesperado -> ${e.stack}`);
    falhas.push(e.message);
  } finally {
    await navegador.close();
  }
  encerrar();
}

/** Abre o jogo numa aba nova e guarda qualquer erro do console. */
export async function abrir(navegador, tela, { url = JOGO, antes, contexto } = {}) {
  const ctx = contexto ?? await navegador.newContext(TELAS[tela]);
  const pagina = await ctx.newPage();
  pagina.erros = [];
  pagina.on('pageerror', (e) => pagina.erros.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') pagina.erros.push(m.text()); });
  if (antes) await pagina.addInitScript(antes);
  await pagina.goto(url);
  await esperarPronto(pagina);
  return pagina;
}
export const esperarPronto = (pagina) => pagina.waitForFunction(
  () => { const b = document.getElementById('jogar'); return b && !b.disabled; }, null, { timeout: 45000 });

/** Aperta Começar e fecha a carta de ajuda. */
export async function comecar(pagina, { manterAjuda = false } = {}) {
  await pagina.click('#jogar');
  await pagina.waitForSelector('#titulo', { state: 'hidden' });
  if (!manterAjuda && await pagina.locator('.carta .botao').count()) {
    await pagina.click('.carta .botao');
    await pagina.waitForSelector('#cortina', { state: 'hidden' });
  }
  await pagina.evaluate(instalarPiloto);
}

/**
 * Piloto: roda dentro da página e joga apertando as MESMAS teclas que uma
 * pessoa apertaria. O laço normal é pausado e o tempo avança em passos de
 * 1/60 s, para uma partida de minutos caber em segundos.
 */
function instalarPiloto() {
  const tecla = (tipo, code) => window.dispatchEvent(new KeyboardEvent(tipo, { code, bubbles: true, cancelable: true }));
  const apertadas = new Set();
  const segurar = (codigos) => {
    for (const c of [...apertadas]) if (!codigos.includes(c)) { tecla('keyup', c); apertadas.delete(c); }
    for (const c of codigos) if (!apertadas.has(c)) { tecla('keydown', c); apertadas.add(c); }
  };
  window.piloto = {
    tecla,
    passar: (segundos) => { for (let i = 0; i < segundos * 60; i++) jogo.passo(1 / 60); },
    /** Anda até o objeto ficar ao alcance. Devolve os segundos de jogo gastos. */
    irAte: (achar, chave) => {
      const objeto = jogo.objetos.find(new Function('o', `return ${achar}`));
      const rota = jogo.caminhoAte([objeto]);
      if (!rota) throw new Error(`sem caminho até ${chave}`);
      let quadros = 0;
      for (const ponto of rota) {
        let presa = 0;
        while (Math.hypot(ponto.x - jogo.ela.x, ponto.y - jogo.ela.y) > 5) {
          const dx = ponto.x - jogo.ela.x;
          const dy = ponto.y - jogo.ela.y;
          segurar([dx > 3 && 'ArrowRight', dx < -3 && 'ArrowLeft', dy > 3 && 'ArrowDown', dy < -3 && 'ArrowUp'].filter(Boolean));
          jogo.passo(1 / 60);
          quadros++;
          if (++presa > 240) throw new Error(`presa em ${JSON.stringify(jogo.situacao())} indo para ${chave}`);
        }
      }
      segurar([]);
      jogo.passo(1 / 60);
      return quadros / 60;
    },
  };
  window.pausarLaco(true);
}

export const irAteMemoria = (pagina, id) => pagina.evaluate((m) => piloto.irAte(`o.memoria === '${m}'`, m), id);
export const situacao = (pagina) => pagina.evaluate(() => jogo.situacao());
export const agir = (pagina) => pagina.evaluate(() => { piloto.tecla('keydown', 'KeyE'); piloto.tecla('keyup', 'KeyE'); });

/** Fecha a janela aberta pelo teclado, como uma jogadora faria. */
export async function fecharJanela(pagina) {
  await pagina.waitForTimeout(380); // folga que evita fechar sem querer
  await pagina.keyboard.press('Escape');
  await pagina.waitForSelector('#cortina', { state: 'hidden' });
}

/** Anda até a memória, abre, fecha e assiste ao portão se for a hora. */
export async function pegarMemoria(pagina, id, { capturar } = {}) {
  const segundos = await irAteMemoria(pagina, id);
  const { alvo } = await situacao(pagina);
  if (alvo !== id) throw new Error(`cheguei em ${id}, mas o alvo é ${alvo}`);
  await agir(pagina);
  await pagina.waitForSelector('#cortina:not([hidden])');
  if (capturar) await capturar();
  await fecharJanela(pagina);
  await pagina.evaluate(async () => { for (let i = 0; i < 8; i++) { piloto.passar(1); await Promise.resolve(); } });
  await pagina.waitForFunction(() => !jogo.situacao().ocupado);
  return segundos;
}
