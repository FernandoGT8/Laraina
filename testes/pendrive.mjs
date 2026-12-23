// Pasta do pendrive: monta de novo e confere o que vai dentro. O executável em
// si não é aberto aqui, porque mostraria uma janela na tela de quem testa.
import { readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import sharp from 'sharp';
import { RAIZ, conferir, encerrar } from './apoio.mjs';
import { iconeIco } from '../ferramentas/icone.mjs';

const r = spawnSync(process.execPath, ['ferramentas/pendrive/montar.mjs', '--sem-build'], { cwd: RAIZ, encoding: 'utf8' });
conferir(r.status === 0, 'a pasta do pendrive é montada sem erro', r.stdout + r.stderr);

const pasta = path.join(RAIZ, 'pendrive');
const arquivos = await readdir(pasta);
const html = arquivos.find((a) => a.endsWith('.html'));
conferir(!!html && (await readFile(path.join(pasta, html))).equals(await readFile(path.join(RAIZ, 'dist', 'index.html'))), 'leva a versão atual do jogo');
conferir((await readFile(path.join(pasta, 'Como abrir.txt'), 'utf8')).includes('dois cliques'), 'leva as instruções');
if (process.platform === 'win32') {
  const exe = arquivos.find((a) => a.endsWith('.exe'));
  conferir(!!exe && exe.replace('.exe', '') === html?.replace('.html', ''), 'leva o executável com o mesmo nome do jogo', arquivos.join(', '));
  const dados = exe ? await readFile(path.join(pasta, exe)) : Buffer.alloc(2);
  conferir(dados.subarray(0, 2).toString() === 'MZ' && dados.length < 200 * 1024, 'o executável é válido e pequeno', `${dados.length} bytes`);
}
const ico = await iconeIco();
const tamanhos = [];
for (let i = 0; i < ico.readUInt16LE(4); i++) {
  const p = 6 + 16 * i;
  const m = await sharp(ico.subarray(ico.readUInt32LE(p + 12), ico.readUInt32LE(p + 12) + ico.readUInt32LE(p + 8))).metadata();
  tamanhos.push(m.width === (ico[p] || 256));
}
conferir(tamanhos.length === 6 && tamanhos.every(Boolean), 'o ícone tem os 6 tamanhos certos');
encerrar();
