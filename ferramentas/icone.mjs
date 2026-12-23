// Faz o ícone do jogo a partir do retrato dela: o PNG da aba do navegador e o
// .ico do executável do pendrive.
import path from 'node:path';
import sharp from 'sharp';

const RETRATO = path.resolve(import.meta.dirname, '..', 'assets', 'prontos', 'retrato-sorrindo.png');
const INTEIRO = { left: 4, top: 1, width: 96, height: 96 };
const ROSTO = { left: 17, top: 22, width: 64, height: 64 };

/** Ícone quadrado, com fundo transparente. */
export async function iconePng(tamanho) {
  // Nos tamanhos pequenos só cabe o rosto: com o cabelo todo, ela viraria borrão.
  const recorte = await sharp(RETRATO).extract(tamanho <= 32 ? ROSTO : INTEIRO).toBuffer();
  return sharp(recorte).resize(tamanho, tamanho, { kernel: tamanho >= 96 ? 'nearest' : 'mitchell' }).png().toBuffer();
}

/** Um .ico é um índice seguido das imagens, uma para cada tamanho. */
export async function iconeIco(tamanhos = [16, 24, 32, 48, 64, 256]) {
  const imagens = await Promise.all(tamanhos.map(iconePng));
  const indice = Buffer.alloc(6 + 16 * imagens.length);
  indice.writeUInt16LE(1, 2); // tipo 1 = ícone
  indice.writeUInt16LE(imagens.length, 4);
  let inicio = indice.length;
  imagens.forEach((img, i) => {
    const p = 6 + 16 * i;
    indice.writeUInt8(tamanhos[i] % 256, p); // no formato, 0 quer dizer 256
    indice.writeUInt8(tamanhos[i] % 256, p + 1);
    indice.writeUInt16LE(1, p + 4);
    indice.writeUInt16LE(32, p + 6);
    indice.writeUInt32LE(img.length, p + 8);
    indice.writeUInt32LE(inicio, p + 12);
    inicio += img.length;
  });
  return Buffer.concat([indice, ...imagens]);
}
