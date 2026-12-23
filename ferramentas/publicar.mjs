// npm run publicar: põe o jogo no GitHub Pages.
//
// Vai para um repositório SEPARADO e público, que leva só o arquivo do jogo. O
// código, o pedido e as fotos originais continuam no repositório privado.
// ATENÇÃO: as fotos vão dentro do arquivo. Quem tiver o link consegue ver.
import { spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const RAIZ = path.resolve(import.meta.dirname, '..');
const REPOSITORIO = 'nosso-mundinho';

function rodar(programa, opcoes, cwd = RAIZ) {
  const r = spawnSync(programa, opcoes, { cwd, encoding: 'utf8' });
  if (r.error) throw new Error(`Não consegui rodar o ${programa}: ${r.error.message}`);
  if (r.status) throw new Error(`${programa} ${opcoes[0]} falhou:\n${r.stdout}${r.stderr}`);
  return r.stdout.trim();
}

/**
 * Monta em `pasta` um repositório novo, com um commit só, e envia para
 * `destino`. Começar do zero é de propósito: a versão nova substitui a antiga,
 * e uma foto trocada não fica guardada no histórico.
 */
export async function enviar(pasta, destino, autor) {
  await copyFile(path.join(RAIZ, 'dist', 'index.html'), path.join(pasta, 'index.html'));
  await writeFile(path.join(pasta, '.nojekyll'), ''); // o GitHub entrega o arquivo como está
  rodar('git', ['init', '--quiet', '--initial-branch=main'], pasta);
  rodar('git', ['config', 'core.autocrlf', 'false'], pasta);
  rodar('git', ['config', 'user.name', autor.nome], pasta);
  rodar('git', ['config', 'user.email', autor.email], pasta);
  rodar('git', ['add', 'index.html', '.nojekyll'], pasta);
  rodar('git', ['commit', '--quiet', '-m', 'Publica o jogo'], pasta);
  rodar('git', ['push', '--quiet', '--force', destino, 'main'], pasta);
}

/** O Pages leva um tempo para trocar a versão. Espera até 4 minutos por ela. */
async function esperarNoAr(endereco) {
  const certo = await readFile(path.join(RAIZ, 'dist', 'index.html'), 'utf8');
  for (let i = 0; i < 48; i++) {
    const texto = await fetch(`${endereco}?v=${Date.now()}`).then((r) => (r.ok ? r.text() : ''), () => '');
    if (texto === certo) return true;
    await new Promise((ok) => { setTimeout(ok, 5000); });
  }
  return false;
}

async function publicar() {
  const conta = JSON.parse(rodar('gh', ['api', 'user']));
  const repo = `${conta.login}/${REPOSITORIO}`;
  const existe = spawnSync('gh', ['api', `repos/${repo}`], { encoding: 'utf8' }).status === 0;
  // A primeira vez torna as fotos públicas: não pode acontecer sem querer.
  if (!existe && !process.argv.includes('--criar')) {
    throw new Error(`O repositório ${repo} ainda não existe.\nPara criar um repositório público e publicar: npm run publicar -- --criar`);
  }
  rodar(process.execPath, ['ferramentas/build.mjs']);
  if (!existe) rodar('gh', ['repo', 'create', repo, '--public', '--disable-issues', '--disable-wiki']);

  const pasta = await mkdtemp(path.join(os.tmpdir(), 'mundinho-publicar-'));
  try {
    // O e-mail "noreply" do GitHub evita mostrar o endereço de verdade no commit.
    await enviar(pasta, `https://github.com/${repo}.git`, {
      nome: conta.login, email: `${conta.id}+${conta.login}@users.noreply.github.com`,
    });
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }

  const pagina = spawnSync('gh', ['api', `repos/${repo}/pages`], { encoding: 'utf8' });
  const { html_url: endereco } = JSON.parse(pagina.status === 0
    ? pagina.stdout
    : rodar('gh', ['api', '-X', 'POST', `repos/${repo}/pages`, '-f', 'source[branch]=main', '-f', 'source[path]=/']));
  console.log(`Enviado. Esperando entrar no ar: ${endereco}`);
  console.log(await esperarNoAr(endereco) ? 'Está no ar.' : 'Ainda não entrou no ar. Confira o endereço daqui a alguns minutos.');
}

// Os testes importam a função `enviar`; só publica quem roda este arquivo.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await publicar().catch((e) => { console.error(e.message); process.exitCode = 1; });
}
