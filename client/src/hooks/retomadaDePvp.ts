// ============================================================
//  hooks/retomadaDePvp.ts
//  Regra pura para decidir o que fazer no arranque quando há uma sessão
//  de sala PvP guardada no `persist` (ex.: F5 ou aba morta no celular).
//
//  A verdade é sempre o documento da sala no Firestore, nunca o `GameState`
//  local guardado no `localStorage`. Este módulo não faz rede nem toca no
//  store — só decide.
// ============================================================
import type { GameState } from 'shared';
import type { LobbyDoc } from '../firebase/firestore';
import type { Dicionario } from '../ui/translations';

export type MotivoDeDescarte =
  | 'semSessaoGuardada'
  | 'salaNaoExiste'
  | 'salaEncerrada'
  | 'naoSouParticipante'
  | 'acordoIrrecuperavel'
  | 'partidaNaoComecou';

/**
 * Mapeamento exaustivo motivo → chave do dicionário. Um motivo novo quebra
 * o typecheck até ter texto em inglês e português (`diagnosticoPvp.ts`).
 */
export const CHAVE_DO_DESCARTE: Record<MotivoDeDescarte, keyof Dicionario> = {
  semSessaoGuardada: 'retomadaSemSessao',
  salaNaoExiste: 'retomadaSalaNaoExiste',
  salaEncerrada: 'retomadaSalaEncerrada',
  naoSouParticipante: 'retomadaNaoSouParticipante',
  acordoIrrecuperavel: 'retomadaAcordoIrrecuperavel',
  partidaNaoComecou: 'retomadaPartidaNaoComecou',
};

export type Retomada =
  /** Já existe `gameState` publicado: adota o estado remoto diretamente. */
  | { acao: 'retomar'; gameState: GameState; papel: 'p1' | 'p2'; limparSaiu: boolean }
  /**
   * Turno 1 antes da primeira jogada: as duas metades da semente já estão
   * na sala, mas `lobby.gameState` ainda é `null`. Quem consome remonta o
   * tabuleiro pela semente acordada.
   */
  | { acao: 'retomarPorAcordo'; papel: 'p1' | 'p2'; limparSaiu: boolean }
  /**
   * A sala ainda está no passo de espera ou revelação e este cliente tem
   * tudo o que precisa para concluir o acordo no `LobbyPage`.
   */
  | { acao: 'aguardarAcordo'; papel: 'p1' | 'p2'; codigo: string; limparSaiu: boolean }
  /** Não dá para retomar; limpa a sessão e informa o motivo no menu. */
  | { acao: 'descartar'; motivo: MotivoDeDescarte; fecharSala?: boolean };

export interface SessaoPvpGuardada {
  lobbyId: string | null;
  lobbyCode: string | null;
  myRole: 'p1' | 'p2' | null;
  isPvP: boolean;
}

export interface EntradaDeRetomada {
  sessao: SessaoPvpGuardada;
  uid: string | null;
  sala: LobbyDoc | null;
  /** Metade da semente do host salva em `localStorage`, se houver. */
  sementeHostLocal: string | null;
}

export function decidirRetomadaDePvp(entrada: EntradaDeRetomada): Retomada {
  const { sessao, uid, sala, sementeHostLocal } = entrada;

  if (!sessao.isPvP || !sessao.lobbyId || !sessao.myRole) {
    return { acao: 'descartar', motivo: 'semSessaoGuardada' };
  }

  if (!sala) {
    return { acao: 'descartar', motivo: 'salaNaoExiste' };
  }

  if (sala.status === 'finished') {
    return { acao: 'descartar', motivo: 'salaEncerrada' };
  }

  const souHost = uid !== null && sala.hostId === uid;
  const souGuest = uid !== null && sala.guestId === uid;
  if (!souHost && !souGuest) {
    return { acao: 'descartar', motivo: 'naoSouParticipante' };
  }

  const papel: 'p1' | 'p2' = souHost ? 'p1' : 'p2';
  // Dar F5 dispara `pagehide` e grava `saiu: papel`. Se estamos voltando
  // para a mesma sala, precisamos limpar `saiu: null` para o aviso sumir no outro.
  const limparSaiu = sala.saiu === papel;

  // Caso principal: a partida já tem estado publicado no Firestore.
  if (sala.gameState) {
    return { acao: 'retomar', gameState: sala.gameState, papel, limparSaiu };
  }

  // Turno 1 antes da primeira ação: acordo já fechou (`sementeHost` + `sementeGuest`),
  // mas ninguém ainda empurrou um `gameState` para o documento.
  if (sala.sementeHost != null && sala.sementeGuest != null) {
    return { acao: 'retomarPorAcordo', papel, limparSaiu };
  }

  // Sala ainda esperando o acordo fechar:
  if (papel === 'p1') {
    if (!sementeHostLocal) {
      // Sem a metade secreta, o host nunca consegue revelar (o compromisso é
      // imutável nas regras). Fecha a sala para não deixar zumbi no banco.
      return { acao: 'descartar', motivo: 'acordoIrrecuperavel', fecharSala: true };
    }
    return {
      acao: 'aguardarAcordo',
      papel: 'p1',
      codigo: sala.code || sessao.lobbyCode || '',
      limparSaiu,
    };
  }

  // Guest ainda esperando a revelação do host.
  if (sala.status === 'in_progress' && sala.sementeGuest != null) {
    return {
      acao: 'aguardarAcordo',
      papel: 'p2',
      codigo: sala.code || sessao.lobbyCode || '',
      limparSaiu,
    };
  }

  return { acao: 'descartar', motivo: 'partidaNaoComecou' };
}
