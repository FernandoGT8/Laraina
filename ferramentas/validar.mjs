// npm run validar: confere textos, fotos e posições antes do build.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { stat } from 'node:fs/promises';
import { lerJson, acharFoto, PASTA } from './conteudo.mjs';
import { criarObjetos, INICIO } from '../src/mapa.js';
import { criarColisao } from '../src/colisao.js';
import { criarGrade, caminhoAte } from '../src/caminho.js';

const TIPOS = ['carta', 'frase', 'foto', 'declaração'];

export async function validar() {
  const erros = [];
  const avisos = [];
  const ler = async (nome) => {
    try { return await lerJson(nome); } catch (e) { erros.push(e.message); return null; }
  };
  const [config, memorias, textos] = await Promise.all([ler('config.json'), ler('memorias.json'), ler('textos.json')]);

  if (config) {
    if (!config.titulo) erros.push('config.json: "titulo" está vazio.');
    if (!config.nomeDela) avisos.push('config.json: "nomeDela" está vazio, a tela de título fica sem o nome.');
    if (!['revelar', 'pixelado'].includes(config.modoFoto)) erros.push('config.json: "modoFoto" precisa ser "revelar" ou "pixelado".');
    if (!Number.isInteger(config.memoriasParaAbrirMirante) || config.memoriasParaAbrirMirante < 1) {
      erros.push('config.json: "memoriasParaAbrirMirante" precisa ser um número inteiro, de 1 para cima.');
    }
  }
  if (textos && !(textos.reacoes && textos.areas && textos.avisos && textos.comoJogar)) {
    erros.push('textos.json: falta um dos blocos "areas", "comoJogar", "avisos" ou "reacoes".');
  }
  if (memorias && !Array.isArray(memorias)) erros.push('memorias.json: precisa ser uma lista, entre [ e ].');
  if (Array.isArray(memorias)) await conferirMemorias(memorias, config, erros, avisos);

  const mp3 = await stat(path.join(PASTA, 'musica.mp3')).catch(() => null);
  if (mp3 && mp3.size > 5e6) avisos.push(`musica.mp3 tem ${(mp3.size / 1e6).toFixed(1)} MB e pode estourar o limite de 10 MB do jogo.`);
  return { erros, avisos };
}

async function conferirMemorias(memorias, config, erros, avisos) {
  const vistos = new Set();
  for (const [i, m] of memorias.entries()) {
    const nome = m.id ?? `item ${i + 1}`;
    if (!m.id) erros.push(`memorias.json: o ${nome} está sem "id".`);
    if (vistos.has(m.id)) erros.push(`memorias.json: o id "${m.id}" aparece duas vezes.`);
    vistos.add(m.id);
    if (!m.texto?.trim()) erros.push(`${nome}: o texto está vazio.`);
    if (!m.objeto || !m.area) erros.push(`${nome}: falta "objeto" ou "area".`);
    if (!TIPOS.includes(m.tipo)) erros.push(`${nome}: tipo "${m.tipo}" não existe. Use carta, frase ou foto.`);
    if (m.rascunho) avisos.push(`${nome} (${m.objeto}): texto ainda é rascunho.`);
    if (m.tipo === 'foto' && !m.foto) erros.push(`${nome}: é do tipo foto, mas o campo "foto" está vazio.`);
    if (m.foto && !(await acharFoto(m.foto))) avisos.push(`${nome} (${m.objeto}): falta a foto conteudo/fotos/${m.foto}. Vai aparecer a provisória.`);
  }
  for (const id of ['final', 'secreta']) if (!vistos.has(id)) erros.push(`memorias.json: falta o item "${id}".`);
  if (!memorias.find((m) => m.id === 'final')?.foto) erros.push('final: o campo "foto" está vazio.');

  // Confere se dá para chegar andando em cada memória, com o portão fechado.
  const contam = memorias.filter((m) => m.id !== 'final' && m.id !== 'secreta');
  if (config && config.memoriasParaAbrirMirante > contam.length) {
    avisos.push(`config.json: pede ${config.memoriasParaAbrirMirante} memórias para abrir o mirante, mas só existem ${contam.length}. O portão abre com todas.`);
  }
  const objetos = criarObjetos(contam);
  const grade = criarGrade(criarColisao(objetos));
  for (const m of contam) {
    const objeto = objetos.find((o) => o.memoria === m.id);
    if (!objeto) erros.push(`${m.id}: não está no mapa. Acrescente "posicao": { "x": 0 a 48, "y": 0 a 64 } (veja o LEIAME).`);
    else if (!caminhoAte(grade, INICIO.x, INICIO.y, [objeto])) erros.push(`${m.id}: não dá para chegar na posição escolhida. Tente outra perto do caminho.`);
  }
}

// Só imprime quando é chamado direto, e não quando o build importa a função.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { erros, avisos } = await validar();
  const listar = (titulo, itens) => {
    console.log(`\n${titulo} (${itens.length})`);
    for (const i of itens) console.log(`  - ${i}`);
  };
  listar('Erros, impedem o build', erros);
  listar('Avisos, o jogo funciona mesmo assim', avisos);
  if (!erros.length && !avisos.length) console.log('\nTudo pronto para presentear!');
  process.exitCode = erros.length ? 1 : 0;
}
