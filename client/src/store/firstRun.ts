/**
 * Marca de "já viu o tutorial", guardada fora do `persist` do jogo.
 *
 * O `partialize` do store guarda só a PARTIDA, de propósito: guardar estado de
 * sessão foi o que fazia um reload reabrir sala de PvP morta. Isto aqui não é
 * estado de partida nem de sessão — é preferência do jogador, que precisa
 * sobreviver a "Nova Batalha" e ao fim do jogo. Então mora na sua própria
 * chave.
 *
 * Toda leitura e escrita é protegida: em aba anônima, com dados do site
 * bloqueados, o acessor LANÇA. Falhar aqui não pode impedir o jogo de abrir —
 * no pior caso o tutorial aparece de novo.
 */
const CHAVE = 'hexum-tutorial-v1';

export function jaViuTutorial(): boolean {
  try {
    return localStorage.getItem(CHAVE) === 'visto';
  } catch {
    return false;
  }
}

export function marcarTutorialVisto(): void {
  try {
    localStorage.setItem(CHAVE, 'visto');
  } catch {
    /* sem armazenamento: o tutorial volta a aparecer, e tudo bem */
  }
}

export function esquecerTutorial(): void {
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    /* idem */
  }
}
