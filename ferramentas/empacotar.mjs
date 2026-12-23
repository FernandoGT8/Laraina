// Junta código, estilo, fonte, sprites, textos e fotos num único HTML.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import esbuild from 'esbuild';
import { iconePng } from './icone.mjs';
import { lerConteudo } from './conteudo.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const PRONTOS = path.join(RAIZ, 'assets', 'prontos');

// "virtual:..." são módulos que não existem no disco: o esbuild pergunta por
// eles e respondemos com o conteúdo montado na hora.
const modulosVirtuais = {
  name: 'modulos-virtuais',
  setup(build) {
    build.onResolve({ filter: /^virtual:/ }, (a) => ({ path: a.path, namespace: 'virtual' }));
    build.onLoad({ filter: /^virtual:sprites$/, namespace: 'virtual' }, async () => {
      const nomes = (await readdir(PRONTOS)).filter((n) => n.endsWith('.png')).sort();
      const pares = await Promise.all(nomes.map(async (n) => [
        path.parse(n).name,
        `data:image/png;base64,${(await readFile(path.join(PRONTOS, n))).toString('base64')}`,
      ]));
      return { contents: JSON.stringify(Object.fromEntries(pares)), loader: 'json' };
    });
    build.onLoad({ filter: /^virtual:conteudo$/, namespace: 'virtual' }, async () => ({
      contents: JSON.stringify(await lerConteudo()), loader: 'json',
    }));
  },
};

async function fonte() {
  const pasta = path.join(RAIZ, 'node_modules', '@fontsource', 'pixelify-sans', 'files');
  const pesos = [400, 600, 700];
  const regras = await Promise.all(pesos.map(async (peso) => {
    const dados = await readFile(path.join(pasta, `pixelify-sans-latin-${peso}-normal.woff2`));
    return `@font-face{font-family:'Pixelify Sans';font-weight:${peso};font-display:block;src:url(data:font/woff2;base64,${dados.toString('base64')}) format('woff2')}`;
  }));
  // Na Pixelify Sans, o 2 parece um S ou um 8 ("5 de 12" lia-se "5 de 18").
  // Esta regra troca só os algarismos (U+30 a U+39) pelos da Silkscreen.
  const algarismos = await readFile(path.join(RAIZ, 'node_modules', '@fontsource', 'silkscreen', 'files', 'silkscreen-latin-400-normal.woff2'));
  // Uma regra por peso, igual às das letras: com uma faixa (400 a 700) o
  // navegador trata como outra família e as letras caem na fonte reserva.
  for (const peso of [400, 600, 700]) {
    regras.push(`@font-face{font-family:'Pixelify Sans';font-weight:${peso};font-style:normal;font-display:block;size-adjust:92%;unicode-range:U+30-39;src:url(data:font/woff2;base64,${algarismos.toString('base64')}) format('woff2')}`);
  }
  return regras.join('\n');
}

/** @param {{ recarregar?: boolean }} opcoes recarregar: inclui o aviso de mudança do `npm run dev`. */
export async function empacotar({ recarregar = false } = {}) {
  const pacote = await esbuild.build({
    entryPoints: [path.join(RAIZ, 'src', 'main.js')],
    bundle: true,
    write: false,
    format: 'iife',
    target: ['es2022', 'safari15', 'chrome100'],
    minify: !recarregar,
    sourcemap: recarregar ? 'inline' : false,
    charset: 'utf8',
    plugins: [modulosVirtuais],
    logLevel: 'silent',
  });
  const css = await esbuild.transform(
    `${await fonte()}\n${await readFile(path.join(RAIZ, 'src', 'estilo.css'), 'utf8')}`,
    { loader: 'css', minify: !recarregar, charset: 'utf8' },
  );
  let codigo = pacote.outputFiles[0].text;
  if (recarregar) codigo += '\nnew EventSource("/mudou").onmessage = () => location.reload();';
  // Um "</script" dentro do código fecharia a tag antes da hora.
  codigo = codigo.replaceAll('</script', '<\\/script');
  const pagina = await readFile(path.join(RAIZ, 'src', 'index.html'), 'utf8');
  // Troca por função: com texto direto, um "$&" no código seria interpretado.
  const icone = (await iconePng(96)).toString('base64');
  return pagina
    .replace('<!-- ICONE -->', () => `<link rel="icon" type="image/png" href="data:image/png;base64,${icone}">`)
    .replace('<!-- ESTILO -->', () => `<style>${css.code}</style>`)
    .replace('<!-- CODIGO -->', () => `<script>${codigo}</script>`);
}
