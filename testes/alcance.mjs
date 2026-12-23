// Alcance: dá para chegar andando em tudo, na ordem certa.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { RAIZ, conferir, encerrar } from './apoio.mjs';
import { criarObjetos, INICIO } from '../src/mapa.js';
import { criarColisao } from '../src/colisao.js';
import { criarGrade, caminhoAte } from '../src/caminho.js';

const memorias = JSON.parse(await readFile(path.join(RAIZ, 'conteudo', 'memorias.json'), 'utf8'));
const contam = memorias.filter((m) => !['final', 'secreta'].includes(m.id));
const objetos = criarObjetos(contam);
const colisao = criarColisao(objetos);
const chega = (o) => caminhoAte(criarGrade(colisao), INICIO.x, INICIO.y, [o]) !== null;

conferir(contam.length >= 12, 'existem 12 memórias', contam.length);
for (const m of contam) conferir(chega(objetos.find((o) => o.memoria === m.id)), `portão fechado: chega em ${m.id} (${m.objeto})`);
const banco = objetos.find((o) => o.final);
conferir(!chega(banco), 'portão fechado: NÃO chega ao banco do mirante');
objetos.find((o) => o.portao).sprite = 'portao-aberto';
colisao.atualizar();
conferir(chega(banco), 'portão aberto: chega ao banco do mirante');
const reacoes = new Set(objetos.filter((o) => o.reacao && o.reacao !== 'portao' && chega(o)).map((o) => o.reacao));
conferir(reacoes.size >= 6, 'pelo menos 6 objetos com reação alcançáveis', [...reacoes].join(', '));
encerrar();
