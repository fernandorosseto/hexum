import type { DeckRecipe } from './deckRecipe';
import type { HexCoordinates } from './hexMath';

export type CardType = 'Unit' | 'Spell' | 'Artifact';
export type UnitClass = 'Rei' | 'Clerigo' | 'Cavaleiro' | 'Lanceiro' | 'Arqueiro' | 'Alquimista' | 'Assassino' | 'Mago' | 'Estrutura';

export interface Card {
  id: string;
  name: string;
  type: CardType;
  manaCost: number;
}

export interface UnitCard extends Card {
  type: 'Unit';
  unitClass: UnitClass;
  baseHp: number;
  baseAttack: number;
}

// ══════════════════════════════════════════════
//  Passivos de artefato
// ══════════════════════════════════════════════

/**
 * EIXOS numéricos que um artefato soma. Somáveis entre artefatos.
 *
 * Isto existe porque "dar +1 de alcance" não era mecânica do jogo: era o texto
 * `art_arco` escrito em dois lugares (`attack()` e `getValidAttackTargets`), e
 * o Anel do Arquimago em cinco. Eram 17 `includes('art_…')` em 4 arquivos.
 * Artefato novo que dê +1 de alcance agora preenche este campo e pronto — e,
 * acima de tudo, motor e helper de UI passam a ler do MESMO lugar, que é a
 * regra de ouro §3.2 garantida por construção em vez de por lembrança.
 */
export interface ArtifactModifiers {
  /** Casas a mais de alcance de ataque. */
  attackRange?: number;
  /** Casas a mais de movimento. */
  moveRange?: number;
  /** Casas a mais de alcance de cura e conversão. */
  healRange?: number;
  /** Pontos a mais por cura. */
  healPower?: number;
  /** Casas a mais no raio da explosão do Alquimista. */
  splashRadius?: number;
  /** Casas a mais no raio da aura de medo do Rei. */
  fearRadius?: number;
  /** Dano REAL a mais por golpe (fura escudo, por design — GDD §6). */
  trueDamage?: number;
}

/**
 * Efeitos que NÃO são eixo numérico. Cada um é um comportamento próprio no
 * motor, então a lista só cresce quando a mecânica for nova de verdade — e aí
 * é bom que cresça aqui, declarada, e não como mais um `includes` escondido.
 */
export interface ArtifactFlags {
  /** Envenena o alvo a cada golpe. */
  poisonsOnHit?: boolean;
  /** Limpa efeitos negativos no início do turno. */
  cleansesAtTurnStart?: boolean;
  /** Não pode ser convertida pelo Clérigo. */
  immuneToConversion?: boolean;
  /** Atravessa unidades no movimento (ilusão). */
  ignoresBlockedPath?: boolean;
}

/**
 * Um passivo de artefato, opcionalmente restrito a certas classes.
 *
 * A restrição é por passivo, e não por artefato, porque um artefato pode ter
 * efeitos com alcances diferentes: o Anel do Arquimago dá alcance de ataque
 * SÓ a Alquimista e Clérigo, mas dá alcance de cura a quem cura.
 */
export interface ArtifactPassive {
  mods?: ArtifactModifiers;
  flags?: ArtifactFlags;
  /** Classes a que este passivo se aplica. Ausente = todas. */
  classes?: UnitClass[];
}

export interface Buff {
  type: 'poison' | 'burn' | 'stun' | 'shield' | 'taunt' | 'fury' | 'immune_ranged' | 'bleed' | 'fear' | 'invulnerable' | 'rooted';
  duration: number; // turnos sobrando
  value?: number;
}

export interface Unit {
  id: string; // unique instance in match
  playerId: string;
  cardId: string;
  unitClass: UnitClass;
  hp: number;
  maxHp: number;
  attack: number;
  position: HexCoordinates;
  buffs: Buff[];
  roundsInField: number; // Quantas rodadas sobreviveu (para o scaling de 1% + 1%/rodada)
  summoningSickness: boolean;
  canMove: boolean;
  canAttack: boolean;
  abilityCooldown: number; // Turnos até que a habilidade especial possa ser usada novamente
  equippedArtifacts?: string[]; // IDs dos artefatos equipados (ex: 'art_escudo')
}


export type Phase = 'DRAW_PHASE' | 'MAIN_PHASE' | 'END_PHASE' | 'GAME_OVER';

/** Motivo do fim da partida. */
export type WinReason = 'king' | 'deckout' | 'surrender' | 'timeout' | 'abandon';

export interface PlayerState {
  id: string;
  mana: number;
  maxMana: number;
  canOfferCard: boolean; // Se já descartou por mana este turno
  hand: string[];
  deck: string[];
  graveyard: string[];
  /**
   * Relógio de xadrez: milissegundos restantes deste jogador na partida
   * inteira (não por turno). Só corre no próprio turno; zerou, perde.
   */
  timeRemainingMs: number;
  /**
   * A receita do baralho deste jogador. PÚBLICA: é o que o adversário sabe
   * legitimamente do deck dele, e é dela que a eval tira o valor de uma carta
   * oculta. Opcional porque partida salva antes da receita existir não a tem —
   * quem lê cai no `DEFAULT_RECIPE`.
   */
  deckRecipe?: DeckRecipe;
}

export const buffLabels: Record<string, {label: Record<'en' | 'pt', string>, color: string}> = {
  poison: { label: { en: '🐍 Poison', pt: '🐍 Veneno' }, color: 'bg-green-900/80 text-green-300 border-green-700/50' },
  burn:   { label: { en: '🔥 Burn', pt: '🔥 Queimadura' }, color: 'bg-orange-900/80 text-orange-300 border-orange-700/50' },
  stun:   { label: { en: '💫 Stunned', pt: '💫 Atordoado' }, color: 'bg-yellow-900/80 text-yellow-300 border-yellow-700/50' },
  shield: { label: { en: '🛡️ Shield', pt: '🛡️ Escudo' }, color: 'bg-cyan-900/80 text-cyan-300 border-cyan-700/50' },
  fury:   { label: { en: '⚔️ Fury', pt: '⚔️ Fúria' }, color: 'bg-red-900/80 text-red-300 border-red-700/50' },
  taunt:  { label: { en: '🚩 Taunt', pt: '🚩 Provocar' }, color: 'bg-amber-900/80 text-amber-300 border-amber-700/50' },
  immune_ranged: { label: { en: '☁️ Protection', pt: '☁️ Proteção' }, color: 'bg-slate-800/80 text-slate-300 border-slate-600/50' },
  bleed: { label: { en: '🩸 Bleed', pt: '🩸 Sangramento' }, color: 'bg-red-950/80 text-red-300 border-red-700/50' },
  fear: { label: { en: '💀 Fear', pt: '💀 Medo' }, color: 'bg-purple-900/80 text-purple-300 border-purple-700/50' },
  invulnerable: { label: { en: '✨ Invulnerable', pt: '✨ Invulnerável' }, color: 'bg-yellow-900/80 text-yellow-200 border-yellow-600/50' },
  rooted: { label: { en: '🌿 Rooted', pt: '🌿 Enraizado' }, color: 'bg-emerald-900/80 text-emerald-300 border-emerald-700/50' },
};

export interface GameState {
  matchId: string;
  turnNumber: number;
  currentPhase: Phase;
  currentTurnPlayerId: string;
  language?: 'en' | 'pt';

  sandboxMode?: boolean;
  /**
   * Contador de unidades já criadas nesta partida. Fonte dos ids de invocação —
   * ver `nextUnitId` em `unitIds.ts` para o porquê de ele morar no estado.
   * Opcional porque partidas salvas antes dele não o têm.
   */
  unitSeq?: number;
  winner?: string; // Player que ganhou
  /** Por que a partida acabou — usado pela tela de fim de jogo. */
  winReason?: WinReason;
  players: Record<string, PlayerState>;
  boardUnits: Record<string, Unit>; // O Id da Unidade aponta pro objeto dela
  combatLogs?: string[]; // Trilha de log detalhada gerada no último combate
  lastActionVfx?: {
    type: 'ATTACK' | 'SPELL' | 'MOVE' | 'HEAL' | 'SPECIAL';
    sourceId?: string;
    sourcePos?: HexCoordinates;
    targetId?: string;
    targetPos?: HexCoordinates;
    abilityId?: string;
    timestamp: number;
  };
}
