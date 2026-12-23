// Música e efeitos feitos na hora com Web Audio: nenhuma gravação é usada.
// O navegador só libera som depois de um toque, por isso existe iniciarSom().

let ctx = null;
let mestre = null;
let mudo = false;
let agenda = null;
let gravacao = null; // conteudo/musica.mp3, se existir

const nota = (n) => 440 * 2 ** ((n - 69) / 12); // número MIDI -> frequência

export function iniciarSom(musica) {
  if (ctx) {
    // O iPhone suspende o som sozinho; cada toque é uma chance de religar.
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
    return;
  }
  const Contexto = window.AudioContext || window.webkitAudioContext;
  if (!Contexto) return;
  try {
    ctx = new Contexto();
    ctx.resume?.().catch(() => {});
    mestre = ctx.createGain();
    mestre.gain.value = mudo ? 0 : 0.8;
    mestre.connect(ctx.destination);
    if (musica) tocarGravacao(musica);
    else comecarMusica();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { ctx.suspend().catch(() => {}); gravacao?.pause(); }
      else { ctx.resume().catch(() => {}); if (!mudo) gravacao?.play().catch(() => {}); }
    });
  } catch {
    ctx = null; // sem som, mas com jogo
  }
}

export function definirMudo(valor) {
  mudo = valor;
  if (ctx) mestre.gain.setTargetAtTime(mudo ? 0 : 0.8, ctx.currentTime, 0.05);
  if (gravacao) { if (mudo) gravacao.pause(); else gravacao.play().catch(() => {}); }
}

function tocarGravacao(url) {
  gravacao = new Audio(url);
  gravacao.loop = true;
  gravacao.volume = 0.5;
  if (!mudo) gravacao.play().catch(() => {});
}

/** Um som simples com começo suave e final que vai sumindo. */
function tocar(frequencia, quando, duracao, { tipo = 'triangle', volume = 0.1, ataque = 0.01, saida = mestre, ate = null } = {}) {
  const osc = ctx.createOscillator();
  const ganho = ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(frequencia, quando);
  if (ate) osc.frequency.exponentialRampToValueAtTime(ate, quando + duracao);
  ganho.gain.setValueAtTime(0.0001, quando);
  ganho.gain.linearRampToValueAtTime(volume, quando + ataque);
  ganho.gain.exponentialRampToValueAtTime(0.0001, quando + duracao);
  osc.connect(ganho).connect(saida);
  osc.start(quando);
  osc.stop(quando + duracao + 0.05);
}

// ---------------------------------------------------------------------- música
// Oito compassos que se repetem. Cada linha: baixo, acorde e melodia em
// colcheias (0 = silêncio). Os números são notas MIDI: 60 é o dó central.
const COMPASSOS = [
  [36, [60, 64, 67, 74], [76, 0, 79, 0, 0, 74, 72, 0]],
  [33, [57, 60, 64, 67], [76, 0, 0, 72, 69, 0, 0, 0]],
  [41, [57, 60, 65, 72], [69, 0, 72, 0, 0, 67, 69, 0]],
  [43, [59, 62, 67, 69], [71, 0, 74, 0, 0, 0, 0, 0]],
  [40, [59, 62, 64, 67], [79, 0, 0, 76, 74, 0, 71, 0]],
  [33, [57, 60, 64, 71], [72, 0, 76, 0, 0, 74, 72, 0]],
  [38, [57, 60, 62, 65], [69, 0, 0, 72, 74, 0, 77, 0]],
  [43, [55, 60, 62, 67], [76, 0, 74, 0, 0, 0, 0, 0]],
];
const COLCHEIA = 60 / 68 / 2; // 68 batidas por minuto

function comecarMusica() {
  // Eco leve: a melodia repete baixinho e dá sensação de espaço aberto.
  const eco = ctx.createDelay(1);
  const volta = ctx.createGain();
  const melodia = ctx.createGain();
  const filtro = ctx.createBiquadFilter();
  eco.delayTime.value = COLCHEIA * 1.5;
  volta.gain.value = 0.32;
  filtro.type = 'lowpass';
  filtro.frequency.value = 2400;
  melodia.connect(filtro).connect(mestre);
  filtro.connect(eco);
  eco.connect(volta).connect(eco);
  volta.connect(mestre);

  let passo = 0;
  let proxima = ctx.currentTime + 0.3;
  // O relógio do JavaScript atrasa; o do áudio não. Por isso as notas são
  // marcadas com antecedência no relógio do áudio, e o setInterval só confere.
  agenda = setInterval(() => {
    if (ctx.state !== 'running') return;
    if (proxima < ctx.currentTime) proxima = ctx.currentTime + 0.1;
    while (proxima < ctx.currentTime + 0.5) {
      const volta8 = Math.floor(passo / 64);
      const [baixo, acorde, notas] = COMPASSOS[Math.floor(passo / 8) % 8];
      const tempo = passo % 8;
      if (tempo === 0) {
        tocar(nota(baixo), proxima, COLCHEIA * 7, { tipo: 'sine', volume: 0.1, ataque: 0.05 });
        acorde.forEach((n, i) => tocar(nota(n), proxima + i * 0.05, COLCHEIA * 9, { tipo: 'sine', volume: 0.026, ataque: 0.5 }));
      }
      if (tempo % 2 === 0) tocar(nota(acorde[(tempo / 2 + volta8) % 4]), proxima, 0.7, { volume: 0.02, saida: melodia });
      // A cada duas voltas a melodia descansa, para não cansar o ouvido.
      if (notas[tempo] && volta8 % 3 !== 2) {
        tocar(nota(notas[tempo]), proxima, 1.5, { volume: 0.062, saida: melodia });
        tocar(nota(notas[tempo] + 12), proxima, 0.6, { tipo: 'sine', volume: 0.014, saida: melodia });
      }
      passo++;
      proxima += COLCHEIA;
    }
  }, 120);
}

// --------------------------------------------------------------------- efeitos
const EFEITOS = {
  passo: (t) => tocar(150 + Math.random() * 30, t, 0.05, { volume: 0.018, ate: 80 }),
  abrir: (t) => [72, 79].forEach((n, i) => tocar(nota(n), t + i * 0.06, 0.18, { volume: 0.06 })),
  fechar: (t) => [76, 71].forEach((n, i) => tocar(nota(n), t + i * 0.05, 0.14, { volume: 0.045 })),
  memoria: (t) => [72, 76, 79, 84, 88].forEach((n, i) => tocar(nota(n), t + i * 0.09, 0.6, { volume: 0.085 })),
  portao: (t) => {
    tocar(90, t, 0.7, { tipo: 'sawtooth', volume: 0.022, ate: 140 });
    [60, 67, 72, 76, 79, 84].forEach((n, i) => tocar(nota(n), t + 0.35 + i * 0.12, 1, { volume: 0.07 }));
  },
  estrela: (t) => [96, 91, 88, 84, 79, 76, 72].forEach((n, i) => tocar(nota(n), t + i * 0.08, 0.5, { tipo: 'sine', volume: 0.05 })),
  letra: (t) => tocar(620 + Math.random() * 60, t, 0.03, { tipo: 'sine', volume: 0.016 }),
  ronronar: (t) => {
    // Ronronado: um grave que abre e fecha umas 24 vezes por segundo.
    for (let i = 0; i < 34; i++) tocar(58 + Math.sin(i / 4) * 6, t + i * 0.042, 0.04, { tipo: 'sawtooth', volume: 0.05 });
  },
  latir: (t) => {
    // Dois latidos curtos: um tom que despenca, com um grave junto para dar corpo.
    for (const [quando, tom] of [[0, 430], [0.21, 470]]) {
      tocar(tom, t + quando, 0.13, { tipo: 'sawtooth', volume: 0.05, ate: 170 });
      tocar(tom / 2, t + quando, 0.15, { tipo: 'triangle', volume: 0.09, ate: 90 });
    }
  },
};

export function efeito(nome) {
  if (!ctx || mudo || ctx.state !== 'running') return;
  EFEITOS[nome](ctx.currentTime + 0.01);
}
