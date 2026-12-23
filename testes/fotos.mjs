// Fotos: proporção, troca sem mexer em código e privacidade. Usa fotos
// inventadas numa pasta temporária; as suas nunca são tocadas.
import { mkdtemp, cp, rm, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { rodar, abrir, comecar, conferir, fecharJanela, RAIZ, CAPTURAS, TELAS } from './apoio.mjs';

sharp.cache(false); // com cache, o Windows mantém os arquivos presos e a limpeza falha
const temp = await mkdtemp(path.join(os.tmpdir(), 'mundinho-fotos-'));
const conteudo = path.join(temp, 'conteudo');
await mkdir(path.join(conteudo, 'fotos'), { recursive: true });
for (const f of ['config.json', 'memorias.json', 'textos.json']) await cp(path.join(RAIZ, 'conteudo', f), path.join(conteudo, f));
process.env.PASTA_CONTEUDO = conteudo; // precisa vir antes de importar o empacotador
const { empacotar } = await import('../ferramentas/empacotar.mjs');

// Cada canto de uma cor: se a foto for cortada ou virada, a cor do canto muda.
const CANTOS = { vermelho: [220, 30, 30], verde: [30, 180, 60], azul: [40, 70, 220], amarelo: [240, 210, 40] };
function desenho(largura, altura) {
  const c = Object.values(CANTOS).map((x) => `rgb(${x})`);
  const q = Math.round(Math.min(largura, altura) / 5);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#f7c99b"/><stop offset="1" stop-color="#5b4a8a"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="50%" cy="50%" r="${q}" fill="#fff"/>
    <rect width="${q}" height="${q}" fill="${c[0]}"/><rect x="${largura - q}" width="${q}" height="${q}" fill="${c[1]}"/><rect y="${altura - q}" width="${q}" height="${q}" fill="${c[2]}"/><rect x="${largura - q}" y="${altura - q}" width="${q}" height="${q}" fill="${c[3]}"/></svg>`);
}
const exif = { IFD0: { Make: 'CelularSecreto', Model: 'ModeloSecreto' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '23/1 33/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '46/1 38/1 0/1' } };
const gravar = (nome, l, a, f = (s) => s) => f(sharp(desenho(l, a)).withExif(exif)).toFile(path.join(conteudo, 'fotos', nome));
const CASOS = { m03: ['vertical', 1200, 2000], m05: ['horizontal', 2400, 1350], m08: ['quadrada', 1500, 1500], m10: ['deitada pela câmera', 1200, 1600] };

const semFoto = await empacotar();
await gravar('m03.jpg', 1200, 2000);
await gravar('m05.JPEG', 2400, 1350, (s) => s.jpeg());
await gravar('m08.webp', 1500, 1500);
// Como o celular grava: pixels deitados e uma anotação "gire 90 graus".
await sharp(await sharp(desenho(1200, 1600)).rotate(-90).toBuffer()).withExif(exif).withMetadata({ orientation: 6 }).jpeg().toFile(path.join(conteudo, 'fotos', 'm10.jpg'));

const original = await sharp(path.join(conteudo, 'fotos', 'm03.jpg')).metadata();
conferir(!!original.exif && original.exif.includes('CelularSecreto'), 'a foto de teste tem metadados de verdade');

await rodar(async (navegador) => {
  const versoes = {};
  for (const modo of ['revelar', 'pixelado']) {
    const config = { ...JSON.parse(await (await import('node:fs/promises')).readFile(path.join(RAIZ, 'conteudo', 'config.json'), 'utf8')), modoFoto: modo };
    await writeFile(path.join(conteudo, 'config.json'), JSON.stringify(config));
    versoes[modo] = await empacotar();
    await writeFile(path.join(temp, `${modo}.html`), versoes[modo]);
  }
  conferir(versoes.revelar !== semFoto, 'colocar a foto na pasta muda o jogo sem mexer em código');
  conferir(semFoto.includes('"arquivo":"m03.jpg"') || semFoto.includes('m03.jpg'), 'sem a foto, entra a provisória com o nome do arquivo');

  // Privacidade: abre cada imagem embutida no arquivo final.
  const embutidas = [...versoes.revelar.matchAll(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/g)].map((m) => Buffer.from(m[1], 'base64'));
  conferir(embutidas.length === 4, 'as 4 fotos foram embutidas', embutidas.length);
  for (const [i, b] of embutidas.entries()) {
    const m = await sharp(b).metadata();
    const limpa = !m.exif && !m.xmp && !m.iptc && !m.icc && !b.includes('Secreto') && !b.includes('GPS');
    conferir(limpa, `foto ${i + 1}: sem localização, câmera ou outro metadado`);
    conferir(Math.max(m.width, m.height) <= 1080, `foto ${i + 1}: no máximo 1080 px`, `${m.width}x${m.height}`);
  }

  await Promise.all(Object.keys(versoes).flatMap((modo) => Object.keys(TELAS).map(async (tela) => {
    const p = await abrir(navegador, tela, { url: pathToFileURL(path.join(temp, `${modo}.html`)).href });
    await comecar(p);
    for (const [id, [forma, l, a]] of Object.entries(CASOS)) {
      await p.evaluate((m) => { jogo.agir(jogo.objetos.find((o) => o.memoria === m)); }, id);
      await p.waitForSelector('.polaroid .foto');
      if (id === 'm03' && tela === '390x844') { await p.waitForTimeout(500); await p.screenshot({ path: path.join(CAPTURAS, `foto-${modo}-abrindo.png`) }); }
      await p.waitForSelector('.foto[data-pronta]', { timeout: 20000 });
      const r = await p.evaluate(() => {
        const c = document.querySelector('.foto');
        const caixa = c.getBoundingClientRect();
        const pol = document.querySelector('.polaroid').getBoundingClientRect();
        const g = c.getContext('2d');
        const cor = (x, y) => [...g.getImageData(Math.round(x * c.width), Math.round(y * c.height), 1, 1).data.slice(0, 3)];
        return { proporcao: caixa.width / caixa.height, dentro: pol.left >= 0 && pol.right <= innerWidth && pol.top >= 0 && pol.bottom <= innerHeight, cantos: [cor(0.05, 0.03), cor(0.95, 0.03), cor(0.05, 0.97), cor(0.95, 0.97)] };
      });
      const certos = Object.values(CANTOS).every((c, i) => c.every((v, k) => Math.abs(v - r.cantos[i][k]) < 40));
      conferir(certos && r.dentro && Math.abs(r.proporcao / (l / a) - 1) < 0.02, `${modo} ${tela}: foto ${forma} inteira, na posição certa e dentro da tela`, JSON.stringify(r));
      if (tela === '390x844') await p.screenshot({ path: path.join(CAPTURAS, `foto-${modo}-${id}.png`) });
      await fecharJanela(p);
      await p.waitForFunction(() => !jogo.situacao().ocupado);
    }
    conferir(p.erros.length === 0, `${modo} ${tela}: nenhum erro no console`, p.erros.join(' | '));
  })));
});
await rm(temp, { recursive: true, force: true });
