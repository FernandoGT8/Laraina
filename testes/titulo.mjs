// Tela de título: centrada, sem repetir a ilustração e cobrindo a tela toda.
import path from 'node:path';
import sharp from 'sharp';
import { rodar, abrir, conferir, RAIZ, CAPTURAS } from './apoio.mjs';

const TELAS = {
  'celular 360x640': [360, 640, 2], 'celular 390x844': [390, 844, 3], 'celular deitado 844x390': [844, 390, 3],
  'tablet 768x1024': [768, 1024, 2], 'tablet deitado 1024x768': [1024, 768, 2],
  'notebook 1366x650': [1366, 650, 1], 'janela 1917x917': [1917, 917, 1], 'tela cheia 1920x1080': [1920, 1080, 1], 'larga 2560x1080': [2560, 1080, 1],
};
const tamanho = async (nome) => { const { width, height } = await sharp(path.join(RAIZ, 'assets', 'prontos', `${nome}.png`)).metadata(); return { width, height }; };
const artes = { emPe: await tamanho('titulo'), deitada: await tamanho('titulo-largo') };

await rodar((navegador) => Promise.all(Object.entries(TELAS).map(async ([tela, [width, height, deviceScaleFactor]]) => {
  const contexto = await navegador.newContext({ viewport: { width, height }, deviceScaleFactor });
  const p = await abrir(navegador, null, { contexto });
  await p.screenshot({ path: path.join(CAPTURAS, `titulo-${tela.replaceAll(' ', '-')}.png`) });
  const r = await p.evaluate(() => {
    const caixa = (s) => { const f = document.createRange(); f.selectNodeContents(document.querySelector(s)); return f.getBoundingClientRect(); };
    const fora = (s) => { const b = caixa(s); return Math.abs(b.left + b.width / 2 - innerWidth / 2); };
    const arte = document.getElementById('arte-do-titulo');
    const a = arte.getBoundingClientRect();
    return {
      desvio: Math.max(fora('.letreiro h1'), fora('#dedicatoria'), fora('#jogar')), largura: arte.width, altura: arte.height,
      cobre: a.left <= 0 && a.top <= 0 && a.right >= innerWidth - 0.5 && a.bottom >= innerHeight - 0.5,
      separados: caixa('#dedicatoria').bottom < document.getElementById('jogar').getBoundingClientRect().top,
    };
  });
  const arte = width > height ? artes.deitada : artes.emPe;
  conferir(r.desvio <= 1.5, `${tela}: título, dedicatória e botão no centro`, `${r.desvio} px fora`);
  conferir(r.cobre && r.largura <= arte.width && r.altura <= arte.height, `${tela}: uma cena só, sem repetir e sem sobrar borda`, JSON.stringify(r));
  conferir(r.separados, `${tela}: o botão não encosta no texto`);
  conferir(p.erros.length === 0, `${tela}: nenhum erro no console`, p.erros.join(' | '));
})));
