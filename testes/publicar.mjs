// Publicação: ensaia o envio para um repositório nesta máquina e abre o jogo
// por HTTP dentro de uma subpasta, como no GitHub Pages. Nada vai para a internet.
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { rodar, abrir, comecar, conferir, RAIZ } from './apoio.mjs';
import { enviar } from '../ferramentas/publicar.mjs';

const temp = await mkdtemp(path.join(os.tmpdir(), 'mundinho-ensaio-'));
const destino = path.join(temp, 'destino.git');
const git = (...opcoes) => spawnSync('git', ['--git-dir', destino, ...opcoes], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout.trim();
const autor = { nome: 'teste', email: '1+teste@users.noreply.github.com' };

await rodar(async (navegador) => {
  spawnSync('git', ['init', '--quiet', '--bare', '--initial-branch=main', destino]);
  for (const vez of ['um', 'dois']) {
    await mkdir(path.join(temp, vez));
    await enviar(path.join(temp, vez), destino, autor);
  }
  conferir(git('ls-tree', '-r', '--name-only', 'main') === '.nojekyll\nindex.html', 'só o arquivo do jogo é enviado', git('ls-tree', '-r', '--name-only', 'main'));
  conferir(git('rev-list', '--count', 'main') === '1', 'publicar de novo não guarda a versão antiga no histórico');
  const commit = git('log', '-1', '--format=%ae %ce %B', 'main');
  conferir(commit === `${autor.email} ${autor.email} Publica o jogo`, 'o commit não mostra o e-mail de verdade', commit);
  conferir(git('show', 'main:index.html') === (await readFile(path.join(RAIZ, 'dist', 'index.html'), 'utf8')).trim(), 'o arquivo enviado é igual ao do build');

  const pagina = await readFile(path.join(temp, 'dois', 'index.html'));
  const servidor = http.createServer((pedido, resposta) => {
    const certo = pedido.url === '/nosso-mundinho/';
    resposta.writeHead(certo ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }).end(certo ? pagina : '');
  });
  await new Promise((ok) => { servidor.listen(0, '127.0.0.1', ok); });
  const url = `http://127.0.0.1:${servidor.address().port}/nosso-mundinho/`;
  await Promise.all(['360x640', '390x844'].map(async (tela) => {
    const pedidos = [];
    const p = await abrir(navegador, tela, { url, antes: () => {} });
    p.on('request', (r) => { if (!/^(data|blob):/.test(r.url())) pedidos.push(r.url()); });
    await p.reload();
    await p.waitForFunction(() => !document.getElementById('jogar')?.disabled);
    await comecar(p);
    conferir(pedidos.length === 1, `${tela}: abre pelo endereço, sem buscar mais nada`, pedidos.join(', '));
    conferir(p.erros.length === 0, `${tela}: nenhum erro no console`, p.erros.join(' | '));
  }));
  servidor.close();
  servidor.closeAllConnections();
});
await rm(temp, { recursive: true, force: true });
