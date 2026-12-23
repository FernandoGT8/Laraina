// npm run dev      -> abre no computador e recarrega sozinho quando algo muda
// npm run celular  -> serve na rede Wi-Fi e mostra o endereço para o celular
import http from 'node:http';
import os from 'node:os';
import { watch } from 'node:fs';
import { spawn } from 'node:child_process';
import { empacotar } from './empacotar.mjs';

const naRede = process.argv.includes('--rede');
const semAbrir = process.argv.includes('--sem-abrir');
const PORTA = Number(process.env.PORTA ?? 5173);

let html = '';
let erro = null;
const ouvintes = new Set();

async function montar() {
  const inicio = Date.now();
  try {
    html = await empacotar({ recarregar: !naRede });
    erro = null;
    console.log(`pronto em ${Date.now() - inicio} ms`);
  } catch (e) {
    erro = e;
    console.error(`\n${e.message}\n`);
  }
  for (const r of ouvintes) r.write('data: mudou\n\n');
}

const escapar = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

const servidor = http.createServer((pedido, resposta) => {
  if (pedido.url === '/mudou' && !naRede) {
    // Conexão que fica aberta: o servidor avisa por ela quando algo muda.
    resposta.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    ouvintes.add(resposta);
    pedido.on('close', () => ouvintes.delete(resposta));
    return;
  }
  if (new URL(pedido.url, 'http://local').pathname !== '/') { resposta.writeHead(404).end(); return; }
  resposta.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  resposta.end(erro
    ? `<meta charset="utf-8"><pre style="font-size:18px;white-space:pre-wrap">${escapar(erro.message)}</pre><script>new EventSource("/mudou").onmessage=()=>location.reload()</script>`
    : html);
});

servidor.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE'
    ? `A porta ${PORTA} já está em uso. Feche o outro servidor ou rode com outra porta (variável PORTA).`
    : e.message);
  process.exit(1);
});

await montar();
// No modo dev, só este computador enxerga o jogo. Na rede, só com --rede.
servidor.listen(PORTA, naRede ? '0.0.0.0' : '127.0.0.1', () => {
  if (!naRede) {
    const url = `http://localhost:${PORTA}`;
    console.log(`\nJogo em ${url}  (Ctrl+C para parar)`);
    if (!semAbrir && process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true }).unref();
    return;
  }
  console.log('\nCom o celular no mesmo Wi-Fi, abra um destes endereços:\n');
  for (const [placa, enderecos] of Object.entries(os.networkInterfaces())) {
    for (const e of enderecos) {
      if (e.family !== 'IPv4' || e.internal || e.address.startsWith('169.254.')) continue;
      console.log(`  http://${e.address}:${PORTA}   (${placa})`);
    }
  }
  console.log('\nSe não abrir, aceite o aviso do Firewall do Windows para redes privadas.');
  console.log('Qualquer pessoa no mesmo Wi-Fi consegue abrir enquanto isto estiver ligado. Ctrl+C para parar.');
});

if (!naRede) {
  let espera;
  const mudou = () => { clearTimeout(espera); espera = setTimeout(montar, 150); };
  for (const pasta of ['src', 'conteudo', 'assets/prontos']) watch(pasta, { recursive: true }, mudou);
}
