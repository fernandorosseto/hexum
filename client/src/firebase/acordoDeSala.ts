// ============================================================
//  firebase/acordoDeSala.ts
//  Em que passo do commit-reveal esta sala está?
// ============================================================

import {
  ehCompromissoValido, ehSementeValida, revelacaoConfere, sementeDaPartida,
} from 'shared';
import type { LobbyDoc } from './firestore';

/**
 * O protocolo tem três passos e a sala é um documento só, então "em que passo
 * estamos?" tem que ser lido dos CAMPOS, não de uma máquina de estados que cada
 * cliente mantém por conta própria — dois clientes, duas memórias, e qualquer
 * desencontro de rede faz um achar que já acordou e o outro ainda esperar.
 *
 * A pergunta é a mesma nos dois lados, e a resposta também: é o documento que
 * diz. O host olha e vê se já pode revelar; o guest olha e vê se já pode
 * montar a partida. Ninguém guarda estado de protocolo na memória.
 */
export type MotivoDeQuebra =
  /** A sala nasceu sem compromisso válido — versão velha do cliente, ou mexida. */
  | 'compromisso-invalido'
  /**
   * O compromisso MUDOU depois de a gente tê-lo visto.
   *
   * É o ataque que arruinaria o protocolo inteiro: o host vê `sementeGuest`,
   * calcula que partida lhe agrada, e sobrescreve compromisso E revelação
   * juntos — a conferência passaria, porque os dois são dele. As regras do
   * Firestore proíbem a sobrescrita, mas quem depende SÓ de regra de servidor
   * para uma garantia de protocolo está confiando em configuração; o cliente
   * fixa o compromisso que leu e compara.
   */
  | 'compromisso-trocado'
  /** A metade do guest não tem a forma de semente. */
  | 'semente-guest-invalida'
  /** O host revelou OUTRA semente. É a trapaça que o commit existe para pegar. */
  | 'revelacao-nao-confere';

export type SituacaoDoAcordo =
  | { situacao: 'esperando-guest' }
  | { situacao: 'esperando-revelacao' }
  | { situacao: 'pronto'; semente: number }
  | { situacao: 'quebrado'; motivo: MotivoDeQuebra };

/** O recorte da sala que o acordo precisa — o resto do documento não importa. */
export type CamposDoAcordo = Pick<LobbyDoc, 'compromissoHost' | 'sementeGuest' | 'sementeHost'>;

/**
 * É assíncrono por causa do SHA-256 (`crypto.subtle`), e isso é de propósito:
 * conferir a revelação é a única parte que não dá para fazer de olho.
 */
export async function situacaoDoAcordo(
  sala: CamposDoAcordo,
  /** O compromisso visto no primeiro contato com a sala, se já houve um. */
  compromissoFixado?: string | null,
): Promise<SituacaoDoAcordo> {
  if (!ehCompromissoValido(sala.compromissoHost)) {
    return { situacao: 'quebrado', motivo: 'compromisso-invalido' };
  }
  if (compromissoFixado && sala.compromissoHost !== compromissoFixado) {
    return { situacao: 'quebrado', motivo: 'compromisso-trocado' };
  }
  if (sala.sementeGuest == null) return { situacao: 'esperando-guest' };
  if (!ehSementeValida(sala.sementeGuest)) {
    return { situacao: 'quebrado', motivo: 'semente-guest-invalida' };
  }
  if (sala.sementeHost == null) return { situacao: 'esperando-revelacao' };
  if (!(await revelacaoConfere(sala.sementeHost, sala.compromissoHost))) {
    return { situacao: 'quebrado', motivo: 'revelacao-nao-confere' };
  }
  return {
    situacao: 'pronto',
    semente: sementeDaPartida(sala.sementeHost, sala.sementeGuest),
  };
}
