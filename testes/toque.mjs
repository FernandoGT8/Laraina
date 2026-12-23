// Toque: eventos de dedo de verdade (protocolo do Chrome), não cliques de mouse.
import path from 'node:path';
import { rodar, abrir, comecar, conferir, situacao, irAteMemoria, CAPTURAS } from './apoio.mjs';

await rodar((navegador) => Promise.all(['360x640', '390x844'].map(async (tela) => {
  const p = await abrir(navegador, tela);
  await comecar(p);
  await p.evaluate(() => pausarLaco(false));
  const cdp = await p.context().newCDPSession(p);
  const dedo = (type, ...pontos) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pontos.map(([x, y, id = 0]) => ({ x, y, id })) });
  const arrastar = async (x0, y0, x1, y1, ms) => {
    await dedo('touchStart', [x0, y0]);
    for (let i = 1; i <= 6; i++) await dedo('touchMove', [x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6]);
    await p.waitForTimeout(ms);
  };

  const a = await situacao(p);
  await arrastar(150, 420, 220, 420, 700);
  conferir(await p.isVisible('#direcional'), `${tela}: o direcional aparece onde o dedo encostou`);
  const caixa = await p.locator('#direcional').boundingBox();
  conferir(Math.abs(caixa.x + caixa.width / 2 - 150) < 2 && Math.abs(caixa.y + caixa.height / 2 - 420) < 2, `${tela}: direcional centrado no dedo`);
  await p.screenshot({ path: path.join(CAPTURAS, `toque-${tela}.png`) });
  // Segundo dedo no botão enquanto o primeiro continua andando.
  await dedo('touchStart', [220, 420, 0], [300, 300, 1]);
  await p.waitForTimeout(200);
  await dedo('touchEnd');
  const b = await situacao(p);
  conferir(b.x - a.x > 50, `${tela}: arrastar para a direita move a personagem`, b.x - a.x);
  await p.waitForTimeout(250);
  const c = await situacao(p);
  await p.waitForTimeout(250);
  conferir((await situacao(p)).x === c.x, `${tela}: soltar o dedo para na hora`);
  conferir(!(await p.isVisible('#direcional')), `${tela}: o direcional some ao soltar`);

  // Arrasto longo na vertical: não pode rolar, dar zoom nem selecionar.
  await arrastar(180, 560, 180, 120, 150);
  await dedo('touchEnd');
  await dedo('touchStart', [120, 300, 0], [240, 300, 1]); // pinça
  for (let i = 1; i <= 5; i++) await dedo('touchMove', [120 - i * 14, 300, 0], [240 + i * 14, 300, 1]);
  await dedo('touchEnd');
  for (let i = 0; i < 2; i++) { await dedo('touchStart', [60, 330]); await dedo('touchEnd'); } // toque duplo
  await dedo('touchStart', [80, 60]); await p.waitForTimeout(700); await dedo('touchEnd'); // dedo parado no texto
  await p.waitForTimeout(300);
  const pg = await p.evaluate(() => ({ rolagem: scrollY + scrollX + document.body.scrollTop, zoom: visualViewport.scale, selecao: String(getSelection()) }));
  conferir(pg.rolagem === 0, `${tela}: a página não rola`, pg.rolagem);
  conferir(pg.zoom === 1, `${tela}: a página não dá zoom`, pg.zoom);
  conferir(pg.selecao === '', `${tela}: nenhum texto fica selecionado`, pg.selecao);
  if (await p.isVisible('#cortina')) { await p.waitForTimeout(400); await p.keyboard.press('Escape'); }

  // Tocar direto no objeto e tocar no botão grande.
  await p.evaluate(() => pausarLaco(true));
  await irAteMemoria(p, 'm01');
  const alvo = await p.evaluate(() => {
    const o = jogo.objetos.find((x) => x.memoria === 'm01');
    const m = document.getElementById('mundo');
    const f = m.getBoundingClientRect().width / m.width;
    jogo.passo(1 / 60);
    return [(o.x - jogo.camera.x) * f, (o.y - 40 - jogo.camera.y) * f];
  });
  await dedo('touchStart', alvo); await dedo('touchEnd');
  await p.waitForSelector('.carta', { timeout: 3000 });
  conferir(true, `${tela}: tocar direto no objeto abre a memória`);
  await p.waitForTimeout(400);
  await p.tap('.carta .botao');
  await p.waitForSelector('#cortina', { state: 'hidden' });
  await p.evaluate(() => jogo.passo(1 / 60));
  const botao = await p.locator('#botao-agir').boundingBox();
  conferir(botao.width >= 80 && botao.height >= 80, `${tela}: botão de interagir é grande`, `${botao.width}x${botao.height}`);
  await p.tap('#botao-agir');
  await p.waitForSelector('.carta', { timeout: 3000 });
  conferir(true, `${tela}: o botão do canto também interage`);
  conferir(p.erros.length === 0, `${tela}: nenhum erro no console`, p.erros.join(' | '));
})));
