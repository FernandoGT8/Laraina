// Pixels: cada pixel do jogo precisa virar um quadrado perfeito na tela.
import path from 'node:path';
import sharp from 'sharp';
import { rodar, abrir, comecar, conferir, CAPTURAS } from './apoio.mjs';

// Além das três telas do pedido, densidades quebradas de Android (2,625) e tablet.
const TELAS = {
  '360x640': [360, 640, 2], '390x844': [390, 844, 3], '1366x768': [1366, 768, 1],
  'android 412x915': [412, 915, 2.625], 'tablet 768x1024': [768, 1024, 2],
};
const LUGARES = [[24, 47], [31, 22], [24, 11], [19, 35]];

await rodar((navegador) => Promise.all(Object.entries(TELAS).map(async ([tela, [width, height, dpr]]) => {
  const contexto = await navegador.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
  const p = await abrir(navegador, null, { contexto });
  await comecar(p);
  await p.addStyleTag({ content: '#hud,#area,#aviso,#direcional{display:none!important}' });
  const escala = await p.evaluate(() => Math.round((document.getElementById('mundo').getBoundingClientRect().width * devicePixelRatio) / document.getElementById('mundo').width));
  const esperada = Math.max(1, Math.floor((Math.min(width, height) * dpr) / 352));
  conferir(escala === esperada, `${tela}: escala inteira de ${esperada}x`, escala);
  let borrados = 0;
  let buracos = 0;
  for (const [i, [x, y]] of LUGARES.entries()) {
    await p.evaluate(([px, py]) => { jogo.ela.x = px * 32; jogo.ela.y = py * 32; }, [x, y]);
    for (let quadro = 0; quadro < 2; quadro++) {
      // Anda na diagonal: é em posição quebrada que linhas entre blocos apareceriam.
      buracos += await p.evaluate((n) => {
        piloto.tecla('keydown', 'ArrowRight'); piloto.tecla('keydown', 'ArrowDown');
        for (let k = 0; k < 5 + n * 4; k++) jogo.passo(1 / 57);
        jogo.desenhar();
        piloto.tecla('keyup', 'ArrowRight'); piloto.tecla('keyup', 'ArrowDown');
        const c = document.getElementById('mundo');
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let vazios = 0;
        for (let k = 3; k < d.length; k += 4) if (d[k] !== 255) vazios++;
        return vazios;
      }, quadro);
      const png = await p.screenshot(quadro === 0 && i === 0 ? { path: path.join(CAPTURAS, `pixels-${tela.replace(' ', '-')}.png`) } : {});
      const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      // Todo bloco de escala x escala tem que ter uma cor só.
      for (let by = 0; by + escala <= info.height; by += escala) {
        for (let bx = 0; bx + escala <= info.width; bx += escala) {
          const b = (by * info.width + bx) * 3;
          bloco: for (let dy = 0; dy < escala; dy++) {
            for (let dx = 0; dx < escala; dx++) {
              const q = ((by + dy) * info.width + bx + dx) * 3;
              if (data[q] !== data[b] || data[q + 1] !== data[b + 1] || data[q + 2] !== data[b + 2]) { borrados++; break bloco; }
            }
          }
        }
      }
    }
  }
  conferir(borrados === 0, `${tela}: nenhum bloco borrado em ${LUGARES.length * 2} quadros em movimento`, `${borrados} blocos`);
  conferir(buracos === 0, `${tela}: nenhum buraco entre os blocos do chão`, buracos);
})));
