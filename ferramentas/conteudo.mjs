// Lê a pasta conteudo/ e prepara textos, fotos e música para o jogo.
// Usado pelo build, pelo servidor de desenvolvimento e pelo validador.
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Os testes apontam para uma cópia, para nunca mexer nas fotos de verdade.
export const PASTA = process.env.PASTA_CONTEUDO ?? path.resolve(import.meta.dirname, '..', 'conteudo');
const EXTENSOES = ['.jpg', '.jpeg', '.png', '.webp'];
const LADO_MAXIMO = 1080;

export async function lerJson(nome) {
  const texto = await readFile(path.join(PASTA, nome), 'utf8');
  try {
    // O Bloco de Notas pode gravar uma marca invisível (BOM) no começo.
    return JSON.parse(texto.replace(/^\uFEFF/, ''));
  } catch (erro) {
    throw new Error(`conteudo/${nome} tem um erro de escrita: ${explicar(texto, erro)}`);
  }
}

/** Transforma "position 512" em linha, para ser fácil de achar no editor. */
function explicar(texto, erro) {
  const posicao = Number(/position (\d+)/.exec(erro.message)?.[1]);
  if (Number.isNaN(posicao)) return erro.message;
  const linha = texto.slice(0, posicao).split('\n').length;
  return `perto da linha ${linha}. Confira vírgulas e aspas nessa linha e na anterior.`;
}

/** Acha a foto pelo nome, aceitando qualquer uma das extensões. */
export async function acharFoto(arquivo) {
  const base = path.parse(arquivo).name.toLowerCase();
  const nomes = await readdir(path.join(PASTA, 'fotos')).catch(() => []);
  const nome = nomes.find((n) => {
    const p = path.parse(n);
    return p.name.toLowerCase() === base && EXTENSOES.includes(p.ext.toLowerCase());
  });
  return nome ? path.join(PASTA, 'fotos', nome) : null;
}

const guardadas = new Map(); // evita refazer a mesma foto a cada recarga no dev

export async function prepararFoto(arquivo) {
  const caminho = await acharFoto(arquivo);
  if (!caminho) return provisoria(arquivo);
  const { mtimeMs, size } = await stat(caminho);
  const chave = `${caminho}|${mtimeMs}|${size}`;
  if (!guardadas.has(chave)) {
    // rotate() sem ângulo aplica a rotação anotada pela câmera. Depois disso a
    // anotação não faz falta, e o sharp grava o arquivo novo sem nenhum
    // metadado: nem localização, nem data, nem modelo do celular.
    const { data, info } = await sharp(caminho)
      .rotate()
      .resize(LADO_MAXIMO, LADO_MAXIMO, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .toColourspace('srgb')
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    guardadas.set(chave, {
      src: `data:image/jpeg;base64,${data.toString('base64')}`,
      largura: info.width, altura: info.height, arquivo, provisoria: false,
    });
  }
  return guardadas.get(chave);
}

/** Imagem com moldura, coração e o nome do arquivo que está faltando. */
async function provisoria(arquivo) {
  if (guardadas.has(arquivo)) return guardadas.get(arquivo);
  const coracao = ['.xx...xx.', 'xxxx.xxxx', 'xoxxxxxxx', 'xxxxxxxxx', '.xxxxxxx.', '..xxxxx..', '...xxx...', '....x....'];
  const p = 36;
  const quadrados = coracao.flatMap((linha, y) => [...linha].map((c, x) => (c === '.' ? ''
    : `<rect x="${238 + x * p}" y="${230 + y * p}" width="${p}" height="${p}" fill="${c === 'o' ? '#faf5e7' : '#eb4638'}"/>`))).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800">
    <rect width="800" height="800" fill="#95251e"/><rect x="28" y="28" width="744" height="744" fill="#eecea2"/>
    <rect x="52" y="52" width="696" height="696" fill="#f3e8d0"/>${quadrados}
    <text x="400" y="640" font-family="Trebuchet MS, Arial, sans-serif" font-size="60" font-weight="bold" text-anchor="middle" fill="#221313">${arquivo}</text></svg>`;
  const dados = await sharp(Buffer.from(svg)).png({ palette: true }).toBuffer();
  const foto = { src: `data:image/png;base64,${dados.toString('base64')}`, largura: 800, altura: 800, arquivo, provisoria: true };
  guardadas.set(arquivo, foto);
  return foto;
}

/** Junta tudo no formato que o jogo espera (ver src/jogo.js). */
export async function lerConteudo() {
  const [config, memorias, textos] = await Promise.all([
    lerJson('config.json'), lerJson('memorias.json'), lerJson('textos.json'),
  ]);
  const fotos = {};
  for (const m of memorias) if (m.foto) fotos[m.id] = await prepararFoto(m.foto);
  const mp3 = await readFile(path.join(PASTA, 'musica.mp3')).catch(() => null);
  return {
    config,
    textos,
    fotos,
    // "rascunho" só interessa ao validador; não precisa ir para o jogo.
    memorias: memorias.map(({ rascunho, foto, ...m }) => m),
    musica: mp3 ? `data:audio/mpeg;base64,${mp3.toString('base64')}` : null,
  };
}
