// Progresso guardado no próprio aparelho. Se o navegador bloquear o
// localStorage (aba anônima, por exemplo), o jogo segue sem salvar.

const CHAVE = 'nosso-mundinho';

export function estadoNovo() {
  return { encontradas: [], portaoAberto: false, viuFinal: false, viuSecreta: false, viuAjuda: false, mudo: false, posicao: null };
}

export function carregarEstado() {
  try {
    const lido = JSON.parse(localStorage.getItem(CHAVE));
    if (!lido || !Array.isArray(lido.encontradas)) return null;
    return { ...estadoNovo(), ...lido };
  } catch {
    return null;
  }
}

export function guardarEstado(estado) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado));
    return true;
  } catch {
    return false;
  }
}
