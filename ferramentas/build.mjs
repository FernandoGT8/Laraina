// npm run build: gera dist/index.html, o jogo inteiro num arquivo só.
import { mkdir, writeFile } from 'node:fs/promises';
import { empacotar } from './empacotar.mjs';
import { validar } from './validar.mjs';

const LIMITE_MB = 10;

const { erros, avisos } = await validar();
for (const a of avisos) console.log(`aviso: ${a}`);
if (erros.length) {
  for (const e of erros) console.error(`ERRO: ${e}`);
  console.error('\nBuild cancelado: corrija os erros acima e rode de novo.');
  process.exit(1);
}
const html = await empacotar();
await mkdir('dist', { recursive: true });
await writeFile('dist/index.html', html);
const mb = Buffer.byteLength(html) / 1024 / 1024;
console.log(`\ndist/index.html pronto: ${mb.toFixed(2)} MB`);
if (mb > LIMITE_MB) {
  console.error(`Passou do limite de ${LIMITE_MB} MB. Use fotos ou música menores.`);
  process.exit(1);
}
