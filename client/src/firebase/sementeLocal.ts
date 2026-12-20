// ============================================================
//  firebase/sementeLocal.ts
//  Guarda a metade secreta da semente do host em `localStorage` durante
//  o commit-reveal para que um F5 antes da revelação não mate a sala.
//
//  Chave derivada do `lobbyId` (`hexum-semente-<lobbyId>`). É seguro guardar
//  localmente: é o segredo do próprio host, na própria máquina, e será
//  revelado em segundos assim que o guest entrar. Apagado assim que a partida
//  começa ou a sala é encerrada.
// ============================================================

export function chaveSementeLocal(lobbyId: string): string {
  return `hexum-semente-${lobbyId}`;
}

export function guardarSementeHost(lobbyId: string, semente: string): void {
  try {
    localStorage.setItem(chaveSementeLocal(lobbyId), semente);
  } catch (err) {
    console.error('sementeLocal: falha ao salvar a metade da semente —', err);
  }
}

export function lerSementeHost(lobbyId: string): string | null {
  try {
    return localStorage.getItem(chaveSementeLocal(lobbyId));
  } catch (err) {
    console.error('sementeLocal: falha ao ler a metade da semente —', err);
    return null;
  }
}

export function apagarSementeHost(lobbyId: string): void {
  try {
    localStorage.removeItem(chaveSementeLocal(lobbyId));
  } catch (err) {
    console.error('sementeLocal: falha ao apagar a metade da semente —', err);
  }
}
