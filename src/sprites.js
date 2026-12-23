// Carrega os sprites. Eles vêm embutidos no próprio arquivo do jogo (o build
// transforma cada PNG de assets/prontos em texto), então nada é baixado.
import dados from 'virtual:sprites';

export const sprites = {};

function carregarImagem(url) {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => erro(new Error('Não consegui abrir uma imagem do jogo.'));
    img.src = url;
  });
}

/** Copia para um canvas: desenhar de canvas para canvas é mais rápido que de <img>. */
function paraCanvas(img, espelhar = false) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  if (espelhar) { g.translate(img.width, 0); g.scale(-1, 1); }
  g.drawImage(img, 0, 0);
  return c;
}

export async function carregarSprites() {
  await Promise.all(Object.entries(dados).map(async ([nome, url]) => {
    const img = await carregarImagem(url);
    sprites[nome] = paraCanvas(img);
    // O perfil só foi desenhado para a esquerda. A direita é o espelho.
    if (/^(ela-perfil|gato|athena)-/.test(nome)) sprites[`${nome}-direita`] = paraCanvas(img, true);
  }));
}

const sombras = new Map();
/** Sombra oval para o chão, em pixels. Fica guardada porque se repete muito. */
export function sombra(largura) {
  if (!sombras.has(largura)) {
    const altura = Math.max(4, Math.round(largura * 0.3));
    const c = document.createElement('canvas');
    c.width = largura;
    c.height = altura;
    const g = c.getContext('2d');
    g.fillStyle = '#100809';
    for (let y = 0; y < altura; y++) {
      const t = ((y + 0.5) / altura) * 2 - 1;
      const meia = Math.round((largura / 2) * Math.sqrt(1 - t * t));
      g.fillRect(Math.round(largura / 2) - meia, y, meia * 2, 1);
    }
    sombras.set(largura, c);
  }
  return sombras.get(largura);
}
