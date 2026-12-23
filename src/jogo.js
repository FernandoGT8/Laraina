// O coração do jogo: guarda o estado, atualiza tudo a cada quadro e desenha.
import { TILE, MAPA_LARGURA, MAPA_ALTURA, ALCANCE, ESPERA_DO_VAGALUME } from './constantes.js';
import { criarObjetos, areaEm, INICIO, LUGAR_DA_ESTRELA } from './mapa.js';
import { CATALOGO, distanciaAte } from './objetos.js';
import { criarColisao } from './colisao.js';
import { criarGrade, caminhoAte } from './caminho.js';
import { pintarChao, pintarAgua } from './chao.js';
import { aplicarLuz, compensarNoite, noiteEm } from './luz.js';
import { sprites, sombra } from './sprites.js';
import { criarPersonagem, atualizarPersonagem, desenharPersonagem, desenharBrinco, posicaoDoBrinco } from './personagem.js';
import { criarBicho, atualizarBicho, desenharBicho, fazerCarinho } from './bichos.js';
import { atualizarParticulas, desenharParticulas, festejar, soltarCoracoes } from './particulas.js';
import * as ui from './interface.js';
import { mostrarFinal, finalAberto } from './final.js';
import { guardarEstado } from './salvar.js';
import { efeito } from './som.js';

const SEM_SOMBRA = new Set(['cerca', 'garrafa', 'polaroid', 'barquinho', 'casa', 'cafe', 'vitrine', 'estrela', 'carta', 'coracao']);
const ACOES = { bicho: 'Carinho', final: 'Sentar', portao: 'Abrir' };

export function criarJogo({ canvas, conteudo, estado, entrada }) {
  const g = canvas.getContext('2d');
  const { config, textos, fotos } = conteudo;

  // "final" e "secreta" ficam no mesmo JSON, mas não entram na contagem.
  const memorias = conteudo.memorias.filter((m) => m.id !== 'final' && m.id !== 'secreta');
  const declaracao = conteudo.memorias.find((m) => m.id === 'final');
  const secreta = conteudo.memorias.find((m) => m.id === 'secreta');
  const porId = new Map(conteudo.memorias.map((m) => [m.id, m]));
  const achadas = new Set(estado.encontradas.filter((id) => memorias.some((m) => m.id === id)));
  const total = memorias.length;
  // Se alguém pedir mais memórias do que existem, o portão ainda precisa abrir.
  const paraAbrir = Math.min(config.memoriasParaAbrirMirante, total);

  const objetos = criarObjetos(memorias).sort((a, b) => a.y - b.y);
  const portao = objetos.find((o) => o.portao);
  const casa = objetos.find((o) => o.sprite === 'casa');
  if (estado.portaoAberto) portao.sprite = 'portao-aberto';
  for (const o of objetos) if (o.sprite === 'bau-fechado' && achadas.has(o.memoria)) o.sprite = 'bau-aberto';
  const colisao = criarColisao(objetos);
  let grade = criarGrade(colisao);
  if (estado.viuSecreta) porEstrela();

  const guardada = estado.posicao;
  const comeco = guardada && !colisao.bate(guardada.x, guardada.y) ? guardada : INICIO;
  const ela = criarPersonagem(comeco.x, comeco.y);
  const gato = criarBicho('gato');
  const athena = criarBicho('athena');
  const bichos = [gato, athena];

  const camera = { x: 0, y: 0, largura: 1, altura: 1 };
  const chao = document.createElement('canvas');
  let agua = null;
  let ceu = null;
  let tempo = 0;
  let alvo = null;          // o que está ao alcance agora
  let proximidade = 0;      // 0 a 1: quão perto está a memória mais próxima
  let faseDoBrinco = 0;
  let semAchar = 0;         // segundos andando sem achar nada
  let vagalume = null;      // { x, y, rota, proximaBusca }
  let cena = null;          // passeio de câmera em andamento
  let areaAtual = null;
  let ocupado = false;      // uma janela ou cena está no comando
  let salvarEm = 5;
  let vezes = {};           // quantas vezes cada reação já apareceu

  const faltando = () => objetos.filter((o) => o.memoria && o.memoria !== 'secreta' && !achadas.has(o.memoria));

  function salvar() {
    estado.encontradas = [...achadas];
    estado.posicao = { x: Math.round(ela.x), y: Math.round(ela.y) };
    guardarEstado(estado);
  }

  // ------------------------------------------------------------------- passo
  /** Avança o mundo em `dt` segundos. Não desenha nada. */
  function passo(dt) {
    tempo += dt;
    const parado = ocupado || ui.janelaAberta() || finalAberto() || cena;
    const vetor = parado ? { x: 0, y: 0 } : entrada.vetor();
    if (atualizarPersonagem(ela, vetor, dt, colisao)) efeito('passo');
    if (!parado || cena) for (const b of bichos) atualizarBicho(b, dt, colisao);
    if (cena) atualizarCena(dt);
    enquadrar();
    atualizarParticulas(dt, camera, naTela(casa) ? casa : null);
    procurarAlvo();
    atualizarBussola(dt);
    if (!parado) {
      semAchar += dt;
      atualizarVagalume(dt);
      anunciarSeMudou();
      salvarEm -= dt;
      if (salvarEm <= 0) { salvarEm = 5; salvar(); }
    }
  }

  function procurarAlvo() {
    alvo = null;
    let menor = ALCANCE;
    for (const o of objetos) {
      if (!o.memoria && !o.reacao && !o.final) continue;
      if (o.portao && estado.portaoAberto) continue;
      if (Math.abs(o.x - ela.x) > 190 || Math.abs(o.y - ela.y) > 190) continue;
      let d = distanciaAte(o, ela.x, ela.y);
      // No empate, a memória que ela ainda não viu ganha da piadinha.
      if (o.memoria && !achadas.has(o.memoria)) d -= 14;
      if (d < menor) { menor = d; alvo = o; }
    }
    // Memória nova sempre ganha: um bicho não pode tampar uma. Das piadinhas
    // quem ganha é o bicho, porque o poço continua lá depois e ele não.
    const bicho = bichos.find((b) => Math.hypot(b.x - ela.x, b.y - ela.y) < 26 + b.corpo / 2);
    const memoriaNova = alvo?.memoria && !achadas.has(alvo.memoria);
    if (bicho && !memoriaNova) alvo = bicho;
    ui.atualizarBotao(alvo ? (alvo.tipo ? ACOES.bicho : alvo.final ? ACOES.final : alvo.portao ? ACOES.portao : 'Ver') : null);
  }

  // O brinco é a bússola: a distância vira brilho, e o brilho vira ritmo.
  function atualizarBussola(dt) {
    let menor = Infinity;
    for (const o of faltando()) menor = Math.min(menor, distanciaAte(o, ela.x, ela.y));
    proximidade = Math.max(0, Math.min(1, 1 - (menor - 24) / 236));
    faseDoBrinco += dt * (0.7 + 3.3 * proximidade * proximidade);
  }

  // Ajuda discreta: um vaga-lume que voa pelo caminho até a memória mais perto.
  function atualizarVagalume(dt) {
    const faltam = faltando();
    if (!faltam.length) { vagalume = null; return; }
    if (!vagalume) {
      if (semAchar < ESPERA_DO_VAGALUME) return;
      vagalume = { x: ela.x + 60, y: ela.y - 90, rota: null, proximaBusca: 0 };
      ui.avisar(textos.avisos.vagalume);
    }
    vagalume.proximaBusca -= dt;
    if (vagalume.proximaBusca <= 0) {
      vagalume.proximaBusca = 0.6;
      vagalume.rota = caminhoAte(grade, ela.x, ela.y, faltam);
    }
    const rota = vagalume.rota;
    // Fica uns 5 passos à frente dela, nunca longe a ponto de sumir da tela.
    const ponto = rota ? rota[Math.min(rota.length - 1, 5)] : ela;
    const f = Math.min(1, dt * 2.4);
    vagalume.x += (ponto.x + Math.sin(tempo * 2.1) * 9 - vagalume.x) * f;
    vagalume.y += (ponto.y - 34 + Math.cos(tempo * 2.7) * 7 - vagalume.y) * f;
  }

  function anunciarSeMudou() {
    const area = areaEm(ela.y).id;
    if (area === areaAtual) return;
    areaAtual = area;
    ui.anunciarArea(textos.areas[area]);
  }

  // ------------------------------------------------------------------ câmera
  function enquadrar() {
    camera.largura = canvas.width;
    camera.altura = canvas.height;
    const foco = cena ? cena.foco : { x: ela.x, y: ela.y - 34 };
    // A câmera usa posições inteiras, iguais às do desenho dela. Se cada uma
    // arredondasse por conta própria, ela tremeria um pixel ao andar.
    const prender = (v, vista, mapa) => (vista >= mapa ? Math.round((mapa - vista) / 2) : Math.max(0, Math.min(mapa - vista, v)));
    camera.x = prender(Math.round(foco.x) - (camera.largura >> 1), camera.largura, MAPA_LARGURA);
    camera.y = prender(Math.round(foco.y) - (camera.altura >> 1), camera.altura, MAPA_ALTURA);
  }

  /** Leva a câmera até um ponto, executa `noMeio` e volta para ela. */
  function passearCamera(x, y, noMeio) {
    return new Promise((fim) => {
      const de = { x: ela.x, y: ela.y - 34 };
      cena = { t: 0, de, para: { x, y }, foco: { ...de }, noMeio, fim };
    });
  }
  function atualizarCena(dt) {
    cena.t += dt;
    const { t, de, para } = cena;
    const suave = (v) => v * v * (3 - 2 * v);
    const ida = suave(Math.min(1, t / 1.5));
    const volta = suave(Math.max(0, Math.min(1, (t - 3.6) / 1.2)));
    const f = ida * (1 - volta);
    cena.foco = { x: de.x + (para.x - de.x) * f, y: de.y + (para.y - de.y) * f };
    if (t > 1.7 && cena.noMeio) { cena.noMeio(); cena.noMeio = null; }
    if (t > 4.8) { const { fim } = cena; cena = null; fim(); }
  }

  // --------------------------------------------------------------- interação
  /** Botão, tecla ou toque: interage com o que estiver ao alcance. */
  function agir(objeto = alvo) {
    if (!objeto || ocupado || cena || ui.janelaAberta() || finalAberto()) return false;
    entrada.largarTudo();
    ocupado = true;
    interagir(objeto).finally(() => { ocupado = false; salvar(); });
    return true;
  }

  async function interagir(o) {
    if (bichos.includes(o)) {
      fazerCarinho(o);
      efeito(o.som);
      soltarCoracoes(o.x, o.y - o.altura + 6);
      // No pé do mapa a câmera não desce mais, e a caixa cobriria o bicho.
      await reagir(o.tipo, (o.y - camera.y) / camera.altura > 0.66);
    } else if (o.memoria) {
      await encontrar(o);
    } else if (o.final) {
      await verFinal();
    } else if (o.portao) {
      const faltam = paraAbrir - achadas.size;
      await ui.abrirFrase({ texto: ui.preencher(textos.avisos.portaoFalta, { faltam: `${faltam} ${faltam === 1 ? 'memória' : 'memórias'}` }) });
    } else {
      await reagir(o.reacao);
    }
  }

  async function reagir(chave, noAlto = false) {
    const opcoes = textos.reacoes[chave];
    if (!opcoes?.length) return;
    vezes[chave] = (vezes[chave] ?? -1) + 1;
    await ui.abrirFrase({ texto: opcoes[vezes[chave] % opcoes.length], noAlto });
  }

  async function encontrar(o) {
    const nova = o.memoria !== 'secreta' && !achadas.has(o.memoria);
    if (nova) {
      achadas.add(o.memoria);
      semAchar = 0;
      vagalume = null;
      if (o.sprite === 'bau-fechado') o.sprite = 'bau-aberto';
      festejar(o.x, o.y - 30);
      efeito('memoria');
      ui.atualizarContador(achadas.size, total);
      salvar(); // antes da janela: se ela fechar a aba agora, não perde
    }
    await mostrarMemoria(o.memoria, nova);
    if (!nova) return;
    // O aviso espera a janela fechar, para não cobrir a foto.
    if (!estado.portaoAberto && achadas.size >= paraAbrir) await abrirPortao();
    else if (achadas.size === total) ui.avisar(textos.avisos.todasAchadas, 5000);
    else ui.avisar(ui.preencher(textos.avisos.memoriaNova, { achadas: achadas.size, total }));
  }

  function mostrarMemoria(id, nova = false) {
    const m = porId.get(id);
    if (m.tipo === 'carta') return ui.abrirCarta({ texto: m.texto, assinatura: config.assinatura });
    if (m.tipo === 'foto') return ui.abrirFoto({ texto: m.texto, foto: fotos[m.id], modo: config.modoFoto });
    return ui.abrirFrase({ texto: m.texto, retrato: nova ? 'retrato-surpresa' : 'retrato-sorrindo' });
  }

  async function abrirPortao() {
    // Durante a cena, o nome da área e o botão de interagir saem da frente.
    document.body.classList.add('em-cena');
    await passearCamera(portao.x, portao.y - 40, () => {
      portao.sprite = 'portao-aberto';
      estado.portaoAberto = true;
      colisao.atualizar();
      grade = criarGrade(colisao);
      festejar(portao.x - 40, portao.y - 70);
      festejar(portao.x + 40, portao.y - 70);
      efeito('portao');
      ui.avisar(textos.avisos.portaoAbriu, 4200);
      salvar();
    });
    document.body.classList.remove('em-cena');
  }

  async function verFinal() {
    const todas = achadas.size === total;
    const { viuSecreta } = await mostrarFinal({
      texto: declaracao.texto,
      foto: fotos.final,
      modo: config.modoFoto,
      assinatura: config.assinatura,
      secreta: todas && secreta ? secreta.texto : null,
      recado: todas ? null : ui.preencher(textos.avisos.aindaFaltam, { achadas: achadas.size, total }),
    });
    estado.viuFinal = true;
    if (todas && secreta && !estado.viuSecreta) {
      estado.viuSecreta = true;
      porEstrela();
      if (!viuSecreta) ui.avisar(textos.avisos.estrelaCaiu, 4500);
    }
    salvar();
  }

  function porEstrela() {
    if (!secreta || objetos.some((o) => o.memoria === 'secreta')) return;
    objetos.push({ sprite: 'estrela', ...LUGAR_DA_ESTRELA, memoria: 'secreta' });
    objetos.sort((a, b) => a.y - b.y);
  }

  function abrirAlbum() {
    if (ocupado || cena || ui.janelaAberta() || finalAberto()) return;
    entrada.largarTudo();
    ocupado = true;
    const icones = { carta: 'carta', foto: 'polaroid', frase: 'coracao' };
    const itens = memorias.map((m) => ({
      achada: achadas.has(m.id),
      rotulo: achadas.has(m.id) ? m.objeto : m.area,
      icone: icones[m.tipo] ?? 'brilho',
      abrir: () => mostrarMemoria(m.id),
    }));
    if (estado.viuFinal) itens.push({ achada: true, rotulo: declaracao.objeto, icone: 'coracao', abrir: () => ui.abrirFoto({ texto: declaracao.texto, foto: fotos.final, modo: config.modoFoto }) });
    if (estado.viuSecreta && secreta) itens.push({ achada: true, rotulo: secreta.objeto, icone: 'estrela', abrir: () => mostrarMemoria('secreta') });
    ui.abrirAlbum({ itens, achadas: achadas.size, total }).finally(() => { ocupado = false; });
  }

  /** Toque rápido na tela: interage se foi em cima de algo que ela alcança. */
  function tocar(xCss, yCss, cssPorPixel) {
    const x = xCss / cssPorPixel + camera.x;
    const y = yCss / cssPorPixel + camera.y;
    const emCima = (o, img) => Math.abs(x - o.x) < Math.max(34, img.width / 2 + 10) && y > o.y - img.height - 14 && y < o.y + 20;
    if (alvo && emCima(alvo, alvo.tipo ? sprites[`${alvo.tipo}-sentado`] : desenhoDe(alvo))) agir();
  }

  // ----------------------------------------------------------------- desenho
  const desenhoDe = (o) => sprites[o.sprite === 'fogueira' ? `fogueira-${1 + (Math.floor(tempo * 6) % 2)}` : o.sprite];
  function naTela(o) {
    const img = desenhoDe(o);
    return o.x + img.width / 2 > camera.x && o.x - img.width / 2 < camera.x + camera.largura
      && o.y + 8 > camera.y && o.y - img.height - 8 < camera.y + camera.altura;
  }

  function desenhar() {
    g.imageSmoothingEnabled = false;
    enquadrar();
    const { x: cx, y: cy, largura: w, altura: h } = camera;
    g.fillStyle = '#0f0e53';
    g.fillRect(0, 0, w, h);
    if (cy < 7 * TILE) desenharCeu();
    if (cy < 27 * TILE && cy + h > 15 * TILE) desenharAgua();

    // Copia só o pedaço do chão que aparece.
    const sx = Math.max(0, cx);
    const sy = Math.max(0, cy);
    const sw = Math.min(MAPA_LARGURA - sx, w);
    const sh = Math.min(MAPA_ALTURA - sy, h);
    g.drawImage(chao, sx, sy, sw, sh, sx - cx, sy - cy, sw, sh);

    // Quem está mais embaixo no mapa é desenhado por último e fica na frente.
    // É isso que faz ela passar por trás das árvores e pela frente das casas.
    const visiveis = objetos.filter(naTela);
    const fila = [...visiveis, ela, ...bichos].sort((a, b) => a.y - b.y);
    for (const o of fila) {
      if (o === ela) desenharPersonagem(g, ela, camera);
      else if (o.tipo) desenharBicho(g, o, camera);
      else desenharObjeto(o);
    }
    desenharParticulas(g, camera, sprites, false);

    const luzes = [];
    if (proximidade > 0) luzes.push({ ...posicaoDoBrinco(ela), raio: 34, cor: [255, 90, 80], forca: 0.35 * proximidade });
    if (vagalume) luzes.push({ x: vagalume.x, y: vagalume.y, raio: 60, cor: [255, 230, 120], forca: 0.8 });
    // Uma luz bem fraca acompanha ela, para o rosto não sumir no escuro.
    luzes.push({ x: ela.x, y: ela.y - 40, raio: 90, cor: [150, 140, 150], forca: 0.55 });
    aplicarLuz(g, camera, visiveis, luzes, tempo);

    // Daqui para baixo, o que tem luz própria: a noite não escurece.
    if (cy < 5 * TILE) desenharEstrelas();
    desenharParticulas(g, camera, sprites, true);
    desenharBrinco(g, ela, camera, proximidade, faseDoBrinco);
    desenharBrilhos(visiveis);
    if (vagalume) desenharVagalume();
    desenharBalao();
  }

  function desenharObjeto(o) {
    const img = desenhoDe(o);
    const ficha = CATALOGO[o.sprite];
    let x = Math.round(o.x - img.width / 2) - camera.x;
    let y = o.y - img.height - camera.y;
    if (ficha.flutua) y += Math.round(Math.sin(tempo * 2.4 + o.x) * 2) - 3;
    if (o.sprite === 'barquinho') y += Math.round(Math.sin(tempo * 1.3) * 1.5);
    if (ficha.corpos.length && !SEM_SOMBRA.has(o.sprite)) {
      const s = sombra(Math.round(ficha.corpos[0].largura * 1.15));
      g.globalAlpha = 0.24;
      g.drawImage(s, Math.round(o.x - s.width / 2) - camera.x, o.y - camera.y - Math.round(s.height * 0.62));
      g.globalAlpha = 1;
    }
    // Árvore ou casa na frente dela fica translúcida, para ela nunca sumir.
    const cobre = ficha.alto && o.y > ela.y && o.y - img.height < ela.y - 20
      && Math.abs(o.x - ela.x) < img.width / 2 + 6;
    if (cobre) g.globalAlpha = 0.45;
    g.drawImage(img, x, y);
    g.globalAlpha = 1;
  }

  function desenharCeu() {
    const altura = 7.4 * TILE;
    const topo = ceu.height - altura;
    // O céu anda mais devagar que o chão: parece estar longe.
    const desvio = Math.round(camera.x * 0.7);
    const primeiro = Math.floor((camera.x - desvio) / ceu.width);
    for (let i = primeiro; i * ceu.width + desvio - camera.x < camera.largura; i++) {
      const x = i * ceu.width + desvio - camera.x;
      g.save();
      // Um sim, um não, espelhado: assim as bordas sempre combinam.
      if (i & 1) { g.translate(x + ceu.width, 0); g.scale(-1, 1); } else g.translate(x, 0);
      g.drawImage(ceu, 0, topo, ceu.width, altura, 0, -camera.y, ceu.width, altura);
      g.restore();
    }
  }

  // Estrelas que piscam. São pintadas depois da luz, para brilharem de verdade,
  // e por isso pulam a área em que ela está: ficariam por cima do cabelo.
  function desenharEstrelas() {
    g.fillStyle = '#faf5e7';
    for (let i = 0; i < 110; i++) {
      const brilho = Math.sin(tempo * (0.8 + (i % 5) * 0.3) + i * 1.7);
      if (brilho < -0.2) continue;
      const mundoX = (i * 379) % MAPA_LARGURA;
      const mundoY = 6 + ((i * 53) % 112);
      if (Math.abs(mundoX - ela.x) < 34 && mundoY > ela.y - 100) continue;
      const x = mundoX - camera.x;
      const y = mundoY - camera.y;
      g.fillRect(x, y, 1, 1);
      if (brilho > 0.55 && i % 3 === 0) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
    }
  }

  function desenharAgua() {
    const quadro = agua[Math.floor(tempo * 2.5) % agua.length];
    const lado = quadro.width;
    const x0 = 17 * TILE;
    const y0 = 15 * TILE;
    for (let y = y0; y < 26 * TILE; y += lado) {
      for (let x = x0; x < 45 * TILE; x += lado) {
        if (x + lado < camera.x || x > camera.x + camera.largura || y + lado < camera.y || y > camera.y + camera.altura) continue;
        g.drawImage(quadro, x - camera.x, y - camera.y);
      }
    }
  }

  // Memória ainda não vista ganha um brilho discreto quando ela chega perto.
  function desenharBrilhos(visiveis) {
    for (const o of visiveis) {
      if (!o.memoria || achadas.has(o.memoria) || o.memoria === 'secreta') continue;
      if (distanciaAte(o, ela.x, ela.y) > 170) continue;
      const img = desenhoDe(o);
      for (let i = 0; i < 2; i++) {
        const fase = (tempo * 0.7 + i * 0.5) % 1;
        const t = Math.round(Math.sin(fase * Math.PI) * 5);
        if (t < 1) continue;
        const semente = Math.floor(tempo * 0.7 + i * 0.5) + i * 7;
        const x = Math.round(o.x + (((semente * 37) % 100) / 100 - 0.5) * img.width * 0.8) - camera.x;
        const y = Math.round(o.y - img.height * (0.25 + ((semente * 53) % 100) / 140)) - camera.y;
        g.fillStyle = '#fad94c';
        g.fillRect(x - t, y, t * 2 + 1, 1);
        g.fillRect(x, y - t, 1, t * 2 + 1);
        g.fillStyle = '#faf5e7';
        g.fillRect(x - 1, y - 1, 3, 3);
      }
    }
  }

  function desenharVagalume() {
    const x = Math.round(vagalume.x) - camera.x;
    const y = Math.round(vagalume.y) - camera.y;
    // Halo que respira, em três camadas. O contorno escuro é o que faz o
    // vaga-lume aparecer também de dia, em cima da grama clara.
    const halo = 11 + Math.round(Math.sin(tempo * 4) * 3);
    for (const [r, forca] of [[halo + 6, 0.14], [halo, 0.22], [halo - 5, 0.38]]) {
      g.fillStyle = `rgba(255,226,92,${forca})`;
      g.fillRect(x - r, y - Math.round(r * 0.55), r * 2 + 1, Math.round(r * 0.55) * 2 + 1);
      g.fillRect(x - Math.round(r * 0.55), y - r, Math.round(r * 0.55) * 2 + 1, r * 2 + 1);
    }
    const asa = Math.floor(tempo * 14) % 2 ? 2 : 0;
    g.fillStyle = '#221313';
    g.fillRect(x - 4, y - 4, 9, 10);
    g.fillRect(x - 8, y - 7 - asa, 6, 6);
    g.fillRect(x + 3, y - 7 - asa, 6, 6);
    g.fillStyle = '#c4c8ce';
    g.fillRect(x - 7, y - 6 - asa, 4, 4);
    g.fillRect(x + 4, y - 6 - asa, 4, 4);
    g.fillStyle = '#734530';
    g.fillRect(x - 3, y - 3, 7, 3);
    g.fillStyle = '#f2b93b';
    g.fillRect(x - 3, y, 7, 5);
    g.fillStyle = '#faf5e7';
    g.fillRect(x - 1, y + 1, 3, 3);
  }

  function desenharBalao() {
    if (ocupado || cena) return;
    // Na primeiríssima vez, o balão já aparece na caixa de correio.
    const o = alvo ?? (achadas.size === 0 ? objetos.find((x) => x.memoria === memorias[0]?.id && naTela(x)) : null);
    if (!o) return;
    const topo = o.tipo ? o.altura : desenhoDe(o).height;
    const b = sprites.balao;
    // Em casa e árvore o balão ficaria lá no telhado: limita a altura.
    const y = o.y - Math.min(topo, 104) - 30 + Math.round(Math.sin(tempo * 5) * 2);
    const x = Math.max(4, Math.min(camera.largura - b.width - 4, Math.round(o.x - b.width / 2) - camera.x));
    g.drawImage(b, x, Math.max(56, y - camera.y));
  }

  /** Prepara o chão aos poucos. Chame em laço até terminar. */
  function* preparar() {
    agua = pintarAgua();
    ceu = compensarNoite(sprites.mirante);
    yield* pintarChao(chao);
  }

  ui.atualizarContador(achadas.size, total);
  enquadrar();

  return {
    preparar, passo, desenhar, agir, tocar, abrirAlbum, salvar,
    ela, gato, athena, objetos, estado, camera, memorias, achadas, colisao,
    noite: () => noiteEm(ela.y),
    /** Um retrato do momento, útil no console do navegador e nos testes. */
    situacao: () => ({
      x: ela.x, y: ela.y, area: areaEm(ela.y).id, achadas: achadas.size, total,
      alvo: alvo?.memoria ?? alvo?.reacao ?? alvo?.tipo ?? (alvo?.final ? 'final' : null),
      proximidade, vagalume: vagalume && { x: vagalume.x, y: vagalume.y }, emCena: !!cena, ocupado,
    }),
    caminhoAte: (lista) => caminhoAte(grade, ela.x, ela.y, lista),
  };
}
