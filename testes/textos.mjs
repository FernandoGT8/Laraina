// Textos: abre TODAS as janelas do jogo e mede cada uma.
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { rodar, abrir, comecar, conferir, fecharJanela, TELAS, RAIZ, CAPTURAS } from './apoio.mjs';

/** Roda na página: procura letra miúda e texto cortado ou para fora. */
function medir() {
  const problemas = [];
  const vis = (e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0 && !e.closest('[hidden]') && !e.closest('#mundo'); };
  let textos = 0;
  for (const e of document.querySelectorAll('body *')) {
    if (/SCRIPT|STYLE/.test(e.tagName) || !vis(e)) continue;
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (e.closest('.escondido, #carregando')) continue;
    textos++;
    const estilo = getComputedStyle(e);
    const nome = `<${e.tagName.toLowerCase()} ${e.className}> "${e.textContent.slice(0, 24)}"`;
    if (parseFloat(estilo.fontSize) < 16) problemas.push(`${nome} tem ${estilo.fontSize}`);
    if (!estilo.fontFamily.includes('Pixelify')) problemas.push(`${nome} fora da fonte do jogo`);
    // A caixa do texto precisa caber na largura da tela e dentro de quem a contém.
    const faixa = document.createRange();
    faixa.selectNodeContents(e);
    const r = faixa.getBoundingClientRect();
    if (r.left < -0.5 || r.right > innerWidth + 0.5) problemas.push(`${nome} sai da tela na horizontal`);
    const caixa = e.closest('button, .papel, .carta, .polaroid, .album, .cartao, #aviso');
    if (caixa) {
      const c = caixa.getBoundingClientRect();
      if (r.left < c.left - 0.5 || r.right > c.right + 0.5) problemas.push(`${nome} vaza da caixa`);
      if (!caixa.matches('[data-rola]') && (r.top < c.top - 2 || r.bottom > c.bottom + 2)) problemas.push(`${nome} vaza na vertical`);
    }
    const rola = e.closest('[data-rola]');
    if (!rola && (r.top < -0.5 || r.bottom > innerHeight + 0.5)) problemas.push(`${nome} sai da tela na vertical`);
  }
  const janela = document.querySelector('#cortina:not([hidden]) > *');
  if (janela) {
    const r = janela.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight + 0.5 || r.left < 0 || r.right > innerWidth + 0.5) problemas.push('janela maior que a tela');
    const fechar = janela.querySelector('.botao');
    const f = fechar?.getBoundingClientRect();
    if (f && (f.bottom > r.bottom || f.top < r.top)) problemas.push('o botão de fechar fica escondido');
  }
  return { problemas, textos };
}

const { reacoes } = JSON.parse(await readFile(path.join(RAIZ, 'conteudo', 'textos.json'), 'utf8'));

// Cada tela é medida em três abas ao mesmo tempo, uma para cada grupo de
// janelas. Nenhuma depende da outra, e o teste termina em um terço do tempo.
const GRUPOS = ['reacoes', 'mais reacoes', 'memorias'];

await rodar((navegador) => Promise.all(Object.keys(TELAS).flatMap((tela) => GRUPOS.map(async (grupo) => {
  const p = await abrir(navegador, tela);
  const problemas = [];
  let janelas = 0;
  const olhar = async (nome, capturar = false) => {
    // Espera a janela terminar de subir: no meio da animação ela está fora do lugar.
    await p.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
    const m = await p.evaluate(medir);
    janelas++;
    problemas.push(...m.problemas.map((x) => `[${nome}] ${x}`));
    if (capturar) await p.screenshot({ path: path.join(CAPTURAS, `texto-${tela}-${nome}.png`) });
  };
  const memorias = grupo === 'memorias';
  if (memorias) await olhar('titulo', true);
  await comecar(p, { manterAjuda: true });
  if (memorias) await olhar('ajuda', true);
  await p.click('.carta .botao');
  await p.waitForSelector('#cortina', { state: 'hidden' });

  // Todas as reações e memórias, chamadas direto, sem precisar andar.
  const abrirObjeto = (filtro) => p.evaluate((f) => { jogo.agir(jogo.objetos.find(new Function('o', `return ${f}`))); }, filtro);
  const completarTexto = () => p.evaluate(() => { const [a, b] = document.querySelectorAll('.fala .texto span'); if (a) { a.textContent += b.textContent; b.textContent = ''; } });
  const livre = () => p.waitForFunction(() => !jogo.situacao().ocupado);
  const minhas = Object.entries(reacoes).filter((_, i) => !memorias && i % 2 === GRUPOS.indexOf(grupo));
  for (const [chave, frases] of minhas) {
    for (let i = 0; i < frases.length; i++) {
      if (['gato', 'athena'].includes(chave)) await p.evaluate((b) => jogo.agir(jogo[b]), chave);
      else await abrirObjeto(`o.reacao === '${chave}'`);
      await p.waitForSelector('.fala');
      await completarTexto();
      await olhar(`${chave}-${i}`, ['gato', 'athena'].includes(chave) && i === 0);
      await fecharJanela(p);
      await livre();
    }
  }
  if (!memorias) {
    conferir(problemas.length === 0, `${tela} (${grupo}): ${janelas} janelas com texto de 16 px ou mais, sem corte`, `\n           ${[...new Set(problemas)].slice(0, 8).join('\n           ')}`);
    conferir(p.erros.length === 0, `${tela} (${grupo}): nenhum erro no console`, p.erros.join(' | '));
    return;
  }
  await abrirObjeto('o.portao');
  await p.waitForSelector('.fala');
  await completarTexto();
  await olhar('portao');
  await fecharJanela(p);
  await livre();
  for (const id of await p.evaluate(() => jogo.memorias.map((m) => m.id))) {
    await abrirObjeto(`o.memoria === '${id}'`);
    await p.waitForSelector('#cortina:not([hidden])');
    await completarTexto();
    await olhar(id, id === 'm07' || id === 'm06');
    await fecharJanela(p);
    await p.evaluate(async () => { for (let i = 0; i < 7; i++) { piloto.passar(1); await Promise.resolve(); } });
    await livre();
  }
  await p.click('#botao-album');
  await p.waitForSelector('.album');
  await olhar('album', true);
  await fecharJanela(p);
  await livre();
  await abrirObjeto('o.final');
  await p.waitForTimeout(3000);
  await p.click('#final .cartao', { position: { x: 5, y: 5 } });
  await p.waitForSelector('#final .botoes:not(.some)', { timeout: 20000 });
  await p.waitForTimeout(700);
  await olhar('final');
  conferir(await p.evaluate(() => document.fonts.check('20px "Pixelify Sans"') && [...'ãáâàçéêíóôõúÃÇÉ'].every((l) => {
    // Se a fonte não tivesse o acento, a largura seria a da fonte reserva.
    const c = document.createElement('canvas').getContext('2d');
    c.font = '40px "Pixelify Sans", monospace'; const a = c.measureText(l).width;
    c.font = '40px "Pixelify Sans", serif'; return a === c.measureText(l).width;
  })), `${tela}: a fonte tem todos os acentos`);
  conferir(problemas.length === 0, `${tela} (${grupo}): ${janelas} janelas com texto de 16 px ou mais, sem corte`, `\n           ${[...new Set(problemas)].slice(0, 8).join('\n           ')}`);
  conferir(p.erros.length === 0, `${tela} (${grupo}): nenhum erro no console`, p.erros.join(' | '));
}))));
