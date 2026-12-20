import { getHexNeighbors, isInsideBoard, type HexCoordinates, type UnitClass } from 'shared';
// Import só de TIPO: este módulo é dado, não desenha nada e não carrega
// componente nenhum. As variantes vivem com o componente que as desenha.
import type { VarianteDeCorte } from '../animations/Corte';
import type { VarianteDeConjuracao } from '../animations/Conjuracao';

/**
 * O QUE DESENHAR, como dado.
 *
 * Três primitivas respondem por todo golpe e todo feitiço do jogo: o corte
 * (quatro traços), o projétil e a conjuração (cinco direções de onde a coisa
 * vem). `Baque` e `VeuDeNevoa` não entram aqui porque não são escolhidos por
 * classe nem por carta: o baque é de quem APANHA (sai de `animatingUnits`) e o
 * véu é estado em curso, que fica enquanto o buff durar.
 */
export type Desenho =
  | { tipo: 'projetil' }
  | { tipo: 'corte'; variante: VarianteDeCorte }
  | { tipo: 'conjuracao'; variante: VarianteDeConjuracao };

/**
 * CLASSE → O TRAÇO DO SEU ATAQUE.
 *
 * Isto era uma cadeia de oito `if (unitClass === 'Arqueiro') … else if …`
 * escrita DUAS VEZES, idêntica: uma em `store/combatActions.ts`, para a
 * jogada local, e outra em `gameStore.triggerRemoteVfx`, para repetir a
 * jogada do adversário no PvP. Quem trocasse a animação de uma classe num
 * lugar e esquecesse o outro teria duas animações para a mesma peça — a mesma
 * forma do bug que o `CLAUDE.md` §3.2 existe para impedir, e a mesma do
 * artefato cravado por `includes('art_…')` em cinco arquivos.
 *
 * `Mago` é apelido de `Alquimista` (§4), como em `glyphMap.ts`.
 *
 * Hoje Rei, Clérigo e Estrutura dividem a `lamina` do corpo a corpo padrão.
 * Isso está declarado aqui, à vista, em vez de acontecer por dois agendadores
 * byte a byte iguais com nomes diferentes (`scheduleCleaveAttack` e
 * `scheduleMeleeAnimation` eram o mesmo código). Dar um traço próprio a uma
 * classe é trocar UMA linha abaixo.
 */
export const EFEITO_DE_ATAQUE: Record<UnitClass, Desenho> = {
  Arqueiro: { tipo: 'projetil' },
  Lanceiro: { tipo: 'corte', variante: 'haste' },
  Assassino: { tipo: 'corte', variante: 'adaga' },
  Cavaleiro: { tipo: 'corte', variante: 'pesado' },
  Rei: { tipo: 'corte', variante: 'lamina' },
  Clerigo: { tipo: 'corte', variante: 'lamina' },
  Estrutura: { tipo: 'corte', variante: 'lamina' },
  Alquimista: { tipo: 'conjuracao', variante: 'queda' },
  Mago: { tipo: 'conjuracao', variante: 'queda' },
};

/** O traço de quem não está no mapa (classe nova, peça remota desconhecida). */
export const EFEITO_PADRAO: Desenho = { tipo: 'corte', variante: 'lamina' };

/**
 * CARTA → O EFEITO QUE ELA DESENHA.
 *
 * Mesma história, em outro lugar: o mapeamento de feitiço existia duas vezes
 * também — uma cadeia de nove `else if (cardId === …)` em `attemptPlayCard` e,
 * no `triggerRemoteVfx`, um `Record<string, string>` com NOMES DE CAMPO do
 * store como texto (`'spl_aurarunica': 'activeAuraRunica'`), que depois virava
 * `set({ [stateKey]: alvo })`. Errar uma letra ali não dava erro de tipo nem
 * de execução: o feitiço simplesmente não desenhava nada.
 *
 * Carta fora deste mapa não tem efeito próprio — invocação, artefato e os
 * feitiços cujo desenho sai de `animatingUnits` (o raio, que marca as peças
 * atingidas; o meteoro, que também marca). Elas entram aqui mesmo assim
 * quando têm um desenho NA CASA, como o meteoro.
 *
 * Cinco cartas dividem a `bencao` hoje (aura, benção, fúria, névoa e passos):
 * são cinco regras diferentes com o mesmo desenho, e isso está escrito aqui
 * em vez de escondido em cinco campos de store distintos que renderizavam a
 * mesma coisa. Separar uma delas é trocar a variante nesta linha.
 */
export const EFEITO_DE_CARTA: Record<string, Desenho> = {
  spl_raio: { tipo: 'conjuracao', variante: 'raio' },
  spl_meteoro: { tipo: 'conjuracao', variante: 'meteoro' },
  spl_transfusao: { tipo: 'conjuracao', variante: 'elo' },
  spl_muralha: { tipo: 'conjuracao', variante: 'broto' },
  spl_raizes: { tipo: 'conjuracao', variante: 'broto' },
  spl_aurarunica: { tipo: 'conjuracao', variante: 'bencao' },
  spl_bencao: { tipo: 'conjuracao', variante: 'bencao' },
  spl_furia: { tipo: 'conjuracao', variante: 'bencao' },
  spl_nevoa: { tipo: 'conjuracao', variante: 'bencao' },
  spl_passos: { tipo: 'conjuracao', variante: 'bencao' },
};

/**
 * Fração de `DURACAO.feitico` em que o efeito toca o alvo e dispara o impacto
 * visual na peça (`Lampejo`, `Baque`, recuo, `-N`, troca de HP e queda de morte).
 *
 * Sem esse atraso, as peças piscavam e recuavam em `t = 0` enquanto o raio ou o
 * meteoro ainda estavam descendo do alto da tela.
 */
export const ATRASO_IMPACTO_CONJURACAO: Partial<Record<VarianteDeConjuracao, number>> = {
  raio: 0.35,
  meteoro: 0.38,
  queda: 0.5,
  elo: 0.15,
};

/** Fração de `duracaoMs` que cada meteoro leva cruzando o céu até tocar o solo. */
export const METEORO_QUEDA_F = 0.38;

/** Atraso (fração de `duracaoMs`) até o meteoro do vizinho `i` iniciar a queda. */
export function atrasoInicioVizinhoMeteoro(indice: number): number {
  return 0.1 + indice * 0.048;
}

/**
 * Fração de `duracaoMs` em que o meteoro da casa `casa` toca o solo.
 *
 * Fonte única lida tanto por `ChuvaDeMeteoros` quanto por `combatActions`:
 * garante que cada peça (epicentro e cada um dos vizinhos) só dispare
 * `Lampejo`, `Baque`, recuo, `-N` e queda de HP no instante exato em que o
 * SEU meteoro atinge aquela casa.
 */
export function fracaoImpactoMeteoroNaCasa(
  epicentro: HexCoordinates,
  casa: HexCoordinates,
): number {
  if (casa.q === epicentro.q && casa.r === epicentro.r) {
    return METEORO_QUEDA_F;
  }
  const vizinhos = getHexNeighbors(epicentro).filter(isInsideBoard);
  const idx = vizinhos.findIndex(v => v.q === casa.q && v.r === casa.r);
  return idx >= 0 ? atrasoInicioVizinhoMeteoro(idx) + METEORO_QUEDA_F : METEORO_QUEDA_F;
}

/** O traço de ataque de uma classe, com reserva para classe desconhecida. */
export function efeitoDeAtaque(classe: UnitClass | undefined): Desenho {
  return (classe && EFEITO_DE_ATAQUE[classe]) || EFEITO_PADRAO;
}

/** O efeito de uma carta, ou `null` se ela não desenha nada na casa. */
export function efeitoDeCarta(cardId: string): Desenho | null {
  return EFEITO_DE_CARTA[cardId] ?? null;
}
