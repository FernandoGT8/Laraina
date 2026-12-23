// Partida completa, do título à carta secreta, nas três telas.
import path from 'node:path';
import { rodar, abrir, comecar, conferir, pegarMemoria, situacao, agir, TELAS, CAPTURAS } from './apoio.mjs';

const ORDEM = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm12', 'm11'];

await rodar((navegador) => Promise.all(Object.keys(TELAS).map(async (tela) => {
  const p = await abrir(navegador, tela);
  const foto = (nome) => p.screenshot({ path: path.join(CAPTURAS, `partida-${tela}-${nome}.png`) });
  await comecar(p);
  let andando = 0;
  for (const [i, id] of ORDEM.entries()) {
    const portaoAntes = await p.evaluate(() => jogo.estado.portaoAberto);
    andando += await pegarMemoria(p, id, {
      capturar: async () => { if (id === 'm02') { await p.waitForTimeout(1500); await foto(id); } },
    });
    const portao = await p.evaluate(() => jogo.estado.portaoAberto);
    if (i + 1 < 8) conferir(!portao, `${tela}: com ${i + 1} o portão segue fechado`);
    if (i + 1 === 8) conferir(!portaoAntes && portao, `${tela}: o portão abre na oitava memória`);
  }
  const s = await situacao(p);
  conferir(s.achadas === 12, `${tela}: encontrou as 12 memórias`, s.achadas);
  conferir((await p.textContent('#contador')) === '12 de 12', `${tela}: contador mostra 12 de 12`);

  andando += await p.evaluate(() => piloto.irAte('o.final', 'banco'));
  await agir(p);
  await p.waitForSelector('#final .polaroid');
  await p.waitForTimeout(3600);
  conferir(await p.evaluate(() => { const [a, b] = document.querySelectorAll('#final .texto span'); return a.textContent.length > 0 && b.textContent.length > 0; }),
    `${tela}: a declaração aparece aos poucos`);
  await p.click('#final .cartao', { position: { x: 5, y: 5 } }); // toque mostra o resto
  await p.waitForSelector('#final .botoes:not(.some) .destaque', { timeout: 20000 });
  await p.waitForTimeout(700);
  await foto('final');
  await p.click('#final .destaque');
  await p.waitForSelector('.carta');
  conferir((await p.textContent('.carta .texto')).startsWith('Achou tudo'), `${tela}: a carta secreta aparece com 12 memórias`);
  await p.waitForTimeout(500);
  await foto('secreta');
  await p.click('.carta .botao');
  await p.click('#final .botoes .botao:last-child');
  await p.waitForSelector('#final', { state: 'hidden' });
  await p.waitForFunction(() => !jogo.situacao().ocupado);
  const antes = await situacao(p);
  await p.evaluate(() => { piloto.tecla('keydown', 'KeyS'); piloto.passar(0.5); piloto.tecla('keyup', 'KeyS'); });
  const depois = await situacao(p);
  conferir(Math.hypot(antes.x - depois.x, antes.y - depois.y) > 20, `${tela}: depois do final ela continua passeando`);
  conferir(p.erros.length === 0, `${tela}: nenhum erro no console`, p.erros.join(' | '));
  if (tela === '390x844') console.log(`  info   só andando em linha reta pelas 12 memórias: ${Math.round(andando)} s de jogo`);
})));
