// Detalhes do mundo: brinco, vaga-lume, bichos, portão, velocidade e som.
import { rodar, abrir, comecar, conferir, situacao, irAteMemoria, fecharJanela, TELAS } from './apoio.mjs';

await rodar(async (navegador) => {
  const p = await abrir(navegador, '390x844');
  await comecar(p);

  const longe = await p.evaluate(() => { jogo.ela.x = 24 * 32; jogo.ela.y = 63 * 32 - 20; jogo.passo(1 / 60); return jogo.situacao().proximidade; });
  await irAteMemoria(p, 'm01');
  const perto = (await situacao(p)).proximidade;
  conferir(perto > 0.9 && perto > longe, 'o brinco brilha mais perto da memória', `${longe} -> ${perto}`);

  // Mesma distância em 60 Hz, 120 Hz e 30 Hz.
  const andado = await p.evaluate(() => [30, 60, 120].map((hz) => {
    jogo.ela.x = 14 * 32; jogo.ela.y = 60 * 32;
    piloto.tecla('keydown', 'KeyD');
    for (let i = 0; i < hz; i++) jogo.passo(1 / hz);
    piloto.tecla('keyup', 'KeyD');
    return jogo.ela.x - 14 * 32;
  }));
  conferir(andado.every((d) => Math.abs(d - 144) < 5), 'mesma velocidade em 30, 60 e 120 quadros por segundo', andado.join(' / '));

  await p.evaluate(() => piloto.passar(80));
  conferir((await situacao(p)).vagalume === null, 'antes de 90 segundos não aparece vaga-lume');
  const v = await p.evaluate(() => {
    piloto.passar(16);
    const s = jogo.situacao();
    const alvo = jogo.objetos.find((o) => o.memoria === 'm01');
    const dist = (q) => Math.hypot(q.x - alvo.x, q.y - alvo.y);
    return { vagalume: s.vagalume, aproxima: s.vagalume && dist(s.vagalume) <= dist(jogo.ela) + 40 };
  });
  conferir(v.vagalume !== null && v.aproxima, 'depois de 90 segundos o vaga-lume aponta para a memória mais próxima', JSON.stringify(v));

  // Os dois bichos seguem as mesmas regras. Como andam ao acaso, o teste olha
  // muitas posições em vez de confiar na sorte.
  for (const [tipo, nome, memoria] of [['gato', 'o gato', 'm04'], ['athena', 'a Athena', 'm02']]) {
    const passeio = await p.evaluate((t) => {
      const b = jogo[t];
      const inicio = { x: b.x, y: b.y };
      let andou = 0;
      let bateu = 0;
      for (let i = 0; i < 120; i++) {
        piloto.passar(0.5);
        andou = Math.max(andou, Math.hypot(b.x - inicio.x, b.y - inicio.y));
        if (jogo.colisao.bate(b.x, b.y, b.corpo, 10)) bateu++;
      }
      return { andou: Math.round(andou), bateu };
    }, tipo);
    conferir(passeio.andou > 40 && passeio.bateu === 0, `${nome} passeia sem entrar em nada`, JSON.stringify(passeio));

    const vistos = await p.evaluate((t) => {
      const v = {};
      for (let i = 0; i < 300; i++) {
        piloto.passar(1.5);
        jogo.ela.x = jogo[t].x + 18; jogo.ela.y = jogo[t].y;
        jogo.passo(1 / 60);
        const chave = `${jogo.situacao().alvo}: ${document.getElementById('botao-agir').textContent.trim()}`;
        v[chave] = (v[chave] ?? 0) + 1;
      }
      return v;
    }, tipo);
    conferir(Object.keys(vistos).every((v) => v === `${tipo}: Carinho` || /^m\d\d: Ver$/.test(v)) && vistos[`${tipo}: Carinho`] > 150,
      `encostada n${nome}, o botão vira Carinho em qualquer lugar`, JSON.stringify(vistos));

    // E o contrário: com o bicho em cima dela, a memória nova continua ganhando.
    await irAteMemoria(p, memoria);
    conferir(await p.evaluate((t) => { jogo[t].x = jogo.ela.x + 4; jogo[t].y = jogo.ela.y; jogo.passo(1 / 60); return jogo.situacao().alvo; }, tipo) === memoria,
      `${nome} nunca tampa uma memória nova`);
  }

  conferir(await p.evaluate(() => jogo.noite()) < 0.4, 'ainda é tarde na vila');
  conferir(await p.evaluate(() => { jogo.ela.y = 11 * 32; return jogo.noite(); }) > 0.8, 'é noite no mirante');

  await p.click('#botao-som');
  conferir((await p.getAttribute('#botao-som', 'aria-pressed')) === 'true', 'o botão de mudo liga e desliga');
  conferir(p.erros.length === 0, 'nenhum erro no console', p.erros.join(' | '));

  // No carinho, dá para ver o bicho: nem a caixa de texto nem o botão cobrem.
  await Promise.all(Object.keys(TELAS).map(async (tela) => {
    const q = await abrir(navegador, tela);
    await comecar(q);
    const cobertos = [];
    const caixaDo = (tipo, seletor) => q.evaluate(([t, sel]) => {
      jogo.desenhar();
      const m = document.getElementById('mundo');
      const f = m.getBoundingClientRect().width / m.width;
      const b = jogo[t];
      const r = document.querySelector(sel).getBoundingClientRect();
      const [x, y] = [(b.x - jogo.camera.x) * f, (b.y - jogo.camera.y) * f];
      return x + 24 * f > r.left && x - 24 * f < r.right && y > r.top && y - (b.altura - 6) * f < r.bottom;
    }, [tipo, seletor]);
    await q.evaluate(() => jogo.passo(1 / 60));
    if (await caixaDo('athena', '#botao-agir')) cobertos.push('no começo, pelo botão');
    for (const [tipo, x, y] of [['athena', 24, 56], ['athena', 24, 58], ['athena', 24, 60], ['athena', 24, 62], ['athena', 9.6, 60.2], ['gato', 27, 46], ['gato', 20, 49]]) {
      await q.evaluate(([t, px, py]) => {
        jogo[t].x = px * 32; jogo[t].y = py * 32; jogo[t].estado = 'sentado'; jogo[t].espera = 9;
        jogo.ela.x = px * 32 + 40; jogo.ela.y = py * 32;
        jogo.passo(1 / 60);
        jogo.agir(jogo[t]);
      }, [tipo, x, y]);
      await q.waitForSelector('.fala');
      await q.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
      if (await caixaDo(tipo, '.papel')) cobertos.push(`${tipo} em ${x},${y}`);
      await fecharJanela(q);
      await q.waitForFunction(() => !jogo.situacao().ocupado);
    }
    conferir(cobertos.length === 0, `${tela}: no carinho o bicho fica à vista`, cobertos.join('; '));
    conferir(q.erros.length === 0, `${tela}: nenhum erro no console`, q.erros.join(' | '));
  }));
});
