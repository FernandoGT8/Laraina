// Progresso: sobrevive a recarregar, e o jogo termina mesmo sem poder salvar.
import { rodar, abrir, comecar, conferir, pegarMemoria, situacao, esperarPronto, agir } from './apoio.mjs';

await rodar((navegador) => Promise.all([
  (async () => {
    const p = await abrir(navegador, '390x844');
    await comecar(p);
    for (const id of ['m01', 'm02', 'm03']) await pegarMemoria(p, id);
    const antes = await situacao(p);
    await p.evaluate(() => jogo.salvar());
    await p.reload();
    await esperarPronto(p);
    conferir((await p.textContent('#jogar')) === 'Continuar', 'depois de recarregar, o botão vira Continuar');
    await comecar(p);
    const depois = await situacao(p);
    conferir(depois.achadas === 3 && (await p.textContent('#contador')) === '3 de 12', 'recarregar mantém as memórias', depois.achadas);
    conferir(Math.hypot(antes.x - depois.x, antes.y - depois.y) < 3, 'ela volta para onde estava');
    // Começar de novo pede confirmação.
    await p.reload();
    await esperarPronto(p);
    await p.click('#recomecar');
    conferir((await p.textContent('#recomecar')).includes('Apagar'), 'começar de novo pede confirmação');
    await p.click('#recomecar');
    await p.waitForFunction(() => document.getElementById('jogar')?.textContent === 'Começar', null, { timeout: 30000 });
    conferir(true, 'confirmando, o progresso volta para zero');
  })(),
  (async () => {
    const p = await abrir(navegador, '390x844', {
      antes: () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('bloqueado', 'SecurityError'); } }),
    });
    await comecar(p);
    for (const id of ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08']) await pegarMemoria(p, id);
    await p.evaluate(() => piloto.irAte('o.final', 'banco'));
    await agir(p);
    await p.waitForTimeout(3000);
    await p.click('#final .cartao', { position: { x: 5, y: 5 } });
    await p.waitForSelector('#final .botoes:not(.some) .botao', { timeout: 20000 });
    conferir((await p.textContent('#final .recado')).includes('8 de 12'), 'com localStorage bloqueado o jogo chega ao final');
    conferir(await p.locator('#final .destaque').count() === 0, 'com 8 memórias a carta secreta não aparece');
    conferir(p.erros.length === 0, 'nenhum erro no console com localStorage bloqueado', p.erros.join(' | '));
  })(),
]));
