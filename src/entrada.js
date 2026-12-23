// Controles: dedo, mouse e teclado viram a mesma coisa, um vetor de direção.

const TECLAS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
const RAIO = 46;       // até onde a alavanca acompanha o dedo, em pixels de CSS
const ZONA_MORTA = 9;  // tremida menor que isso ainda conta como toque

/**
 * `ao` recebe os avisos: agir() (botão ou tecla), tocar(x, y) (toque rápido no
 * mundo), fechar() (Esc) e primeiroToque() (libera o som).
 */
export function criarEntrada(canvas, direcional, ao) {
  const alavanca = direcional.firstElementChild;
  const apertadas = new Set();
  let dedo = null; // { id, x0, y0, x, y, arrastando, inicio }

  // ------------------------------------------------------------------ toque
  // O direcional nasce onde o dedo encosta. Um direcional fixo obrigaria ela a
  // olhar para o canto da tela em vez de olhar para o jogo.
  canvas.addEventListener('pointerdown', (e) => {
    ao.primeiroToque();
    if (dedo) return; // só o primeiro dedo anda; o segundo pode usar o botão
    dedo = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, arrastando: false, inicio: performance.now() };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* alguns navegadores antigos não têm */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dedo || e.pointerId !== dedo.id) return;
    dedo.x = e.clientX;
    dedo.y = e.clientY;
    if (!dedo.arrastando && Math.hypot(dedo.x - dedo.x0, dedo.y - dedo.y0) > ZONA_MORTA) {
      dedo.arrastando = true;
      direcional.style.left = `${dedo.x0}px`;
      direcional.style.top = `${dedo.y0}px`;
      direcional.hidden = false;
    }
    if (dedo.arrastando) {
      const d = Math.hypot(dedo.x - dedo.x0, dedo.y - dedo.y0);
      const f = Math.min(1, RAIO / (d || 1));
      alavanca.style.transform = `translate(${(dedo.x - dedo.x0) * f}px, ${(dedo.y - dedo.y0) * f}px)`;
    }
  });
  const soltar = (e) => {
    if (!dedo || e.pointerId !== dedo.id) return;
    const foiToque = !dedo.arrastando && performance.now() - dedo.inicio < 500;
    const { x, y } = dedo;
    largar();
    if (foiToque && e.type === 'pointerup') ao.tocar(x, y);
  };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);

  // Desliga os gestos do navegador: rolar, dar zoom e abrir menu de contexto.
  document.addEventListener('touchmove', (e) => {
    if (!e.target.closest?.('[data-rola]')) e.preventDefault();
  }, { passive: false });
  for (const evento of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu', 'selectstart', 'dragstart']) {
    document.addEventListener(evento, (e) => e.preventDefault(), { passive: false });
  }

  // ---------------------------------------------------------------- teclado
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    ao.primeiroToque();
    if (TECLAS[e.code]) {
      if (ao.podeAndar()) { apertadas.add(e.code); e.preventDefault(); }
    } else if (e.code === 'KeyE' || e.code === 'Space') {
      // Segurar a tecla repete o evento; só vale o primeiro aperto.
      if (e.repeat) { e.preventDefault(); return; }
      if (ao.agir()) e.preventDefault();
    } else if (e.code === 'Escape') {
      ao.fechar();
    }
  });
  window.addEventListener('keyup', (e) => apertadas.delete(e.code));
  window.addEventListener('blur', largarTudo);

  function largar() {
    dedo = null;
    direcional.hidden = true;
    alavanca.style.transform = '';
  }
  function largarTudo() {
    apertadas.clear();
    largar();
  }

  /** Direção atual, com tamanho de 0 a 1. */
  function vetor() {
    if (dedo?.arrastando) {
      const dx = dedo.x - dedo.x0;
      const dy = dedo.y - dedo.y0;
      const d = Math.hypot(dx, dy);
      if (d < ZONA_MORTA) return { x: 0, y: 0 };
      // Perto do centro ela anda devagar; com o dedo mais longe, no passo normal.
      const forca = d > 26 ? 1 : 0.55;
      return { x: (dx / d) * forca, y: (dy / d) * forca };
    }
    let x = 0;
    let y = 0;
    for (const t of apertadas) { x += TECLAS[t][0]; y += TECLAS[t][1]; }
    x = Math.sign(x);
    y = Math.sign(y);
    // Na diagonal o vetor (1, 1) teria tamanho 1,41: ela andaria mais rápido.
    const d = Math.hypot(x, y) || 1;
    return { x: x / d, y: y / d };
  }

  return { vetor, largarTudo };
}
