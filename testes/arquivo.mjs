// Arquivo final: sozinho, sem internet, sem erro, pequeno.
import { mkdtemp, copyFile, rm, stat, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rodar, abrir, comecar, conferir, RAIZ, TELAS } from './apoio.mjs';

const temp = await mkdtemp(path.join(os.tmpdir(), 'mundinho-arquivo-'));
const arquivo = path.join(temp, 'presente.html');
await copyFile(path.join(RAIZ, 'dist', 'index.html'), arquivo);

await rodar(async (navegador) => {
  const mb = (await stat(arquivo)).size / 1024 / 1024;
  conferir(mb <= 10, 'até 10 MB', `${mb.toFixed(2)} MB`);
  console.log(`  info   tamanho: ${mb.toFixed(2)} MB`);
  const html = await readFile(arquivo, 'utf8');
  conferir(/<meta name="robots" content="noindex/.test(html), 'tem noindex');
  conferir(!/<(script|link|img)[^>]+(src|href)="?https?:/.test(html), 'não aponta para nenhum endereço externo');
  conferir(!html.includes('rascunho') && !html.includes(os.userInfo().username), 'não leva marcas de rascunho nem o usuário do computador');
  // As prévias de anexo não rodam JavaScript: a pessoa precisa saber o que fazer.
  await Promise.all(Object.keys(TELAS).map(async (tela) => {
    const contexto = await navegador.newContext({ ...TELAS[tela], javaScriptEnabled: false });
    const p = await contexto.newPage();
    await p.goto(pathToFileURL(arquivo).href);
    const aviso = await p.locator('#sem-js').boundingBox();
    const { width, height } = TELAS[tela].viewport;
    conferir(!!aviso && aviso.width >= width && aviso.height >= height, `${tela}: sem JavaScript, um aviso cobre o "Carregando..."`, JSON.stringify(aviso));
    await contexto.close();
  }));
  await Promise.all(Object.keys(TELAS).map(async (tela) => {
    const contexto = await navegador.newContext({ ...TELAS[tela], offline: true });
    const pedidos = [];
    contexto.on('request', (r) => { if (!/^(data|blob):/.test(r.url())) pedidos.push(r.url()); });
    const p = await abrir(navegador, tela, { contexto, url: pathToFileURL(arquivo).href });
    await comecar(p);
    await p.evaluate(() => pausarLaco(false));
    await p.waitForTimeout(1500);
    conferir(pedidos.length === 1, `${tela}: abre sem internet, só com o próprio arquivo`, pedidos.join(', '));
    conferir(p.erros.length === 0, `${tela}: nenhum erro no console`, p.erros.join(' | '));
  }));
});
await rm(temp, { recursive: true, force: true });
