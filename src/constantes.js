// Medidas do mundo. Tudo aqui é em "pixels do jogo" (os pixels do desenho),
// não em pixels da tela. Quem converte um no outro é o arquivo tela.js.

export const TILE = 32;
export const MAPA_LARGURA = 48 * TILE;
export const MAPA_ALTURA = 64 * TILE;

// O menor lado da tela mostra pelo menos 11 blocos. É daqui que sai o zoom.
export const VISTA_MINIMA = 11 * TILE;

// Pixels do jogo por segundo. Multiplicado pelo tempo de cada quadro, dá a mesma
// velocidade num celular de 60 Hz e num de 120 Hz.
export const VELOCIDADE = 144;

// Retângulo de colisão nos pés dela. Só os pés colidem: assim a cabeça pode
// passar "na frente" de uma cerca, o que dá a sensação de profundidade.
export const CORPO_LARGURA = 20;
export const CORPO_ALTURA = 12;

// Distância máxima entre os pés dela e um objeto para poder interagir.
export const ALCANCE = 34;

// Limites para ela não encostar na borda do mapa.
export const LIMITES = { x0: 44, x1: MAPA_LARGURA - 44, y0: 7.6 * TILE, y1: 62.8 * TILE };

// Segundos sem achar nada até o vaga-lume aparecer para ajudar.
export const ESPERA_DO_VAGALUME = 90;
