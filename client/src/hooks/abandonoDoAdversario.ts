// ============================================================
//  hooks/abandonoDoAdversario.ts
//  Regra pura para decidir se o adversário no PvP sumiu.
//
//  Sem heartbeat (dobraria o custo do plano grátis do Firestore) e sem
//  timeout automático do relógio alheio (divergiria entre clientes).
//  Combina duas informações baratas:
//    1. sinal explícito de saída (`saiu` escrito uma vez no `pagehide`);
//    2. tempo local sem notícia no turno do adversário (`RITMO.abandono*`).
//
//  Quem encerra a partida é sempre a pessoa, clicando no botão — nunca
//  este módulo.
// ============================================================
import { RITMO } from '../art/motion';

export type SituacaoDoAdversario = 'presente' | 'suspeito' | 'confirmado' | 'saiu';

export interface EntradaDeAbandono {
  /** O adversário gravou `saiu` no documento da sala (fechou a aba). */
  saiuSinalizado: boolean;
  /** Tempo decorrido (ms) desde a última notícia do adversário no turno dele. */
  msDesdeAUltimaNoticia: number;
  /** É a minha vez? Quem está pensando na própria jogada não é quem sumiu. */
  ehMinhaVez: boolean;
  /** A partida já terminou? Não avisa sobre quem já perdeu ou venceu. */
  partidaAcabou: boolean;
}

export function situacaoDoAdversario(entrada: EntradaDeAbandono): SituacaoDoAdversario {
  if (entrada.partidaAcabou) return 'presente';
  if (entrada.saiuSinalizado) return 'saiu';
  if (entrada.ehMinhaVez) return 'presente';
  if (entrada.msDesdeAUltimaNoticia >= RITMO.abandonoConfirmado) return 'confirmado';
  if (entrada.msDesdeAUltimaNoticia >= RITMO.abandonoSuspeito) return 'suspeito';
  return 'presente';
}
