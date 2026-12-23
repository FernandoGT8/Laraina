// npm test: gera o build e roda todos os testes ao mesmo tempo.
// Só um deles:  npm test -- toque
import { spawn } from 'node:child_process';
import { mkdir, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const PASTA = import.meta.dirname;
const pedidos = process.argv.slice(2);
const executar = (arquivo) => new Promise((fim) => {
  const inicio = Date.now();
  const filho = spawn(process.execPath, [arquivo], { cwd: path.resolve(PASTA, '..') });
  let saida = '';
  filho.stdout.on('data', (d) => { saida += d; });
  filho.stderr.on('data', (d) => { saida += d; });
  filho.on('close', (codigo) => fim({ codigo, saida, segundos: (Date.now() - inicio) / 1000 }));
});

const build = await executar(path.join(PASTA, '..', 'ferramentas', 'build.mjs'));
if (build.codigo) { console.log(build.saida); process.exit(1); }

await mkdir(path.join(PASTA, 'capturas'), { recursive: true });
const nomes = (await readdir(PASTA)).filter((n) => n.endsWith('.mjs') && !['rodar.mjs', 'apoio.mjs'].includes(n))
  .map((n) => n.replace('.mjs', '')).filter((n) => !pedidos.length || pedidos.includes(n));

// Cada teste abre o próprio navegador. O limite evita travar computadores
// modestos e deixar os tempos instáveis.
const vagas = Math.max(2, Math.min(6, Math.floor(os.cpus().length / 2)));
// Os mais demorados primeiro: assim nenhum fica sozinho no fim da fila.
const DEMORADOS = ['partida', 'textos', 'fotos', 'progresso'];
const peso = (n) => (DEMORADOS.includes(n) ? DEMORADOS.indexOf(n) : 99);
const fila = [...nomes].sort((a, b) => peso(a) - peso(b));
const resultados = [];
await Promise.all(Array.from({ length: vagas }, async () => {
  while (fila.length) {
    const nome = fila.shift();
    const r = await executar(path.join(PASTA, `${nome}.mjs`));
    resultados.push({ nome, ...r });
    console.log(`\n${r.codigo ? 'FALHOU' : 'PASSOU'}  ${nome}  (${r.segundos.toFixed(0)} s)\n${r.saida.trimEnd()}`);
  }
}));

const ruins = resultados.filter((r) => r.codigo);
const checagens = resultados.reduce((n, r) => n + (r.saida.match(/^ {2}ok/gm)?.length ?? 0), 0);
console.log(`\n${resultados.length - ruins.length} de ${resultados.length} testes passaram, ${checagens} verificações ok.`);
if (ruins.length) { console.log(`Falharam: ${ruins.map((r) => r.nome).join(', ')}`); process.exit(1); }
