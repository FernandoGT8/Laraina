// Mostra uma foto inteira, sem corte, no modo escolhido em conteudo/config.json:
//   revelar  -> começa em blocos grandes de pixel e fica nítida em 2 segundos
//   pixelado -> continua em pixel art

const DURACAO = 2000;
const BLOCOS = [5, 8, 12, 18, 28, 44, 70, 110]; // blocos no lado maior, por etapa
const BLOCOS_NO_PIXELADO = 112;

function reduzida(img, blocos) {
  const maior = Math.max(img.width, img.height);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round((img.width / maior) * blocos));
  c.height = Math.max(1, Math.round((img.height / maior) * blocos));
  const g = c.getContext('2d', { willReadFrequently: true });
  // Reduz pela metade várias vezes. De uma vez só, o navegador pularia pixels
  // e a foto ficaria cheia de pontinhos.
  let atual = img;
  let w = img.width;
  let h = img.height;
  while (w > c.width * 2) {
    const meio = document.createElement('canvas');
    meio.width = w = Math.max(c.width, w >> 1);
    meio.height = h = Math.max(c.height, h >> 1);
    meio.getContext('2d').drawImage(atual, 0, 0, w, h);
    atual = meio;
  }
  g.drawImage(atual, 0, 0, c.width, c.height);
  return c;
}

/** Menos tons por cor: é o que faz a versão pixelada parecer desenhada. */
function arredondarCores(c) {
  const g = c.getContext('2d', { willReadFrequently: true });
  const imagem = g.getImageData(0, 0, c.width, c.height);
  const d = imagem.data;
  for (let i = 0; i < d.length; i += 4) {
    for (let k = 0; k < 3; k++) d[i + k] = Math.min(255, Math.round(d[i + k] / 12) * 12);
  }
  g.putImageData(imagem, 0, 0);
  return c;
}

/**
 * Cria o canvas da foto dentro de `moldura`. Devolve uma Promise que termina
 * quando a foto está nítida. (larguraMaxima, alturaMaxima) em pixels de CSS.
 */
export async function mostrarFoto(moldura, foto, modo, larguraMaxima, alturaMaxima) {
  const canvas = document.createElement('canvas');
  canvas.className = 'foto';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', foto.provisoria ? `Foto ainda não colocada: ${foto.arquivo}` : 'Foto nossa');
  // Reserva o espaço certo antes de a imagem abrir, para nada pular na tela.
  const f = Math.min(larguraMaxima / foto.largura, alturaMaxima / foto.altura);
  const largura = Math.floor(foto.largura * f);
  const altura = Math.floor(foto.altura * f);
  canvas.style.width = `${largura}px`;
  canvas.style.height = `${altura}px`;
  moldura.append(canvas);

  const img = new Image();
  img.src = foto.src;
  await img.decode();

  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(largura * dpr);
  canvas.height = Math.round(altura * dpr);
  const g = canvas.getContext('2d');
  const pintar = (fonte, liso) => {
    g.imageSmoothingEnabled = liso;
    g.imageSmoothingQuality = 'high';
    g.drawImage(fonte, 0, 0, canvas.width, canvas.height);
  };

  const etapas = modo === 'pixelado' ? BLOCOS.filter((b) => b < 60) : BLOCOS;
  const versoes = etapas.map((b) => reduzida(img, b));
  const ultima = modo === 'pixelado' ? arredondarCores(reduzida(img, BLOCOS_NO_PIXELADO)) : img;

  await new Promise((fim) => {
    const inicio = performance.now();
    let mostrada = -1;
    const passo = () => {
      if (!canvas.isConnected) { fim(); return; }
      const i = Math.floor(((performance.now() - inicio) / DURACAO) * versoes.length);
      if (i >= versoes.length) {
        pintar(ultima, modo !== 'pixelado');
        canvas.dataset.pronta = 'sim';
        fim();
        return;
      }
      if (i !== mostrada) { pintar(versoes[i], false); mostrada = i; }
      requestAnimationFrame(passo);
    };
    passo();
  });
}
