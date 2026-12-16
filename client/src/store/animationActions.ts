import type { HexCoordinates, Unit } from 'shared';
// Import só de tipo: não cria ciclo em runtime.
import type { GameStore } from './gameStore';
import { ANIMACOES_LIGADAS } from '../art/motion';

export type AnimationType = 'attacking' | 'damaged' | 'healing' | 'lightning';

// ── Contrato mínimo com o store ─────────────────────────────
// Tipar estruturalmente evita importar o gameStore aqui (que já importa este
// módulo) e mantém os agendadores independentes da store inteira.

export type AnimationSet = (
  partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>),
) => void;

export type AnimationGet = () => GameStore;

/** Quem participa da animação. Nem sempre é uma Unit completa (VFX remoto). */
export interface AnimationActor {
  id: string;
  position: HexCoordinates;
  playerId: string;
  unitClass?: Unit['unitClass'];
}

export interface TransfusionAnimation { source: HexCoordinates; target: HexCoordinates; }
export interface ProjectileAnimation { id: string; source: HexCoordinates; target: HexCoordinates; type: 'arrow' | 'bolt'; playerId: string; }
export interface ThrustAnimation { attackerId: string; target: HexCoordinates; }

// Novas Animações Especiais
export interface CleaveAnimation { source: HexCoordinates; target: HexCoordinates; color: 'gold' | 'cyan'; }
export interface OverheadSlashAnimationData { source: HexCoordinates; target: HexCoordinates; }
export interface ShadowSlashAnimation { target: HexCoordinates; }
export interface ArcaneExplosionAnimation { epicenter: HexCoordinates; }

// Animações de Cartas de Magia
export type SimpleSpellAnimation = HexCoordinates;
export type WallSpellAnimation = HexCoordinates[];

/**
 * SEPARAÇÃO SIMULAÇÃO / APRESENTAÇÃO
 *
 * Estes agendadores são APRESENTAÇÃO PURA: não escrevem nada do estado de
 * jogo. Quem aplica o resultado é o wrapper, na hora, antes de chamar aqui.
 *
 * Antes era o contrário — a animação recebia o estado final e o escrevia lá na
 * frente, dentro de um `setTimeout`. Isso fazia o tabuleiro ficar mentindo
 * durante a janela da animação e, pior, permitia que uma ação posterior
 * cancelasse a escrita e o efeito sumisse: era assim que todo ataque da IA
 * desaparecia. Nada aqui pode voltar a tocar `boardUnits`, `players`,
 * `currentPhase` ou `winner`.
 *
 * O morto continua aparecendo na tela por `dyingUnits`, que é estado de VISTA:
 * o motor já o removeu do tabuleiro, o desenho é que segura o corpo até o fim
 * da animação.
 *
 * COM `ANIMACOES_LIGADAS` EM `false` cada agendador cai em `semCoreografia`:
 * o desfecho visual (log + soltar o corpo) acontece na hora, sem `setTimeout`.
 * Nenhuma regra passa por aqui, então não há o que perder — ver `art/motion.ts`.
 */

/** Desfecho imediato: diz o que aconteceu e solta o corpo. */
const semCoreografia = (set: AnimationSet, get: AnimationGet, quem: AnimationActor, msg: string) => {
  get().addLog(msg, quem.playerId);
  set({ animatingUnits: {}, dyingUnits: {} });
};
export const scheduleProjectileAnimation = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  if (!ANIMACOES_LIGADAS) return semCoreografia(set, get, attacker, attackMsg);
  const projectileId = `proj_${Math.random().toString(36).substr(2, 5)}`;
  set({ activeProjectile: { id: projectileId, source: attacker.position, target: target.position, type: 'arrow', playerId: attacker.playerId } });
  setTimeout(() => {
    set({ activeProjectile: null, animatingUnits: animations });
    get().addLog(attackMsg, attacker.playerId);
    setTimeout(() => set({ animatingUnits: {}, dyingUnits: {} }), 500);
  }, 600);
};

export const scheduleThrustAnimation = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  if (!ANIMACOES_LIGADAS) return semCoreografia(set, get, attacker, attackMsg);
  set({ activeThrust: { attackerId: attacker.id, target: target.position } });
  setTimeout(() => {
    set({ animatingUnits: animations });
    get().addLog(attackMsg, attacker.playerId);
    setTimeout(() => set({ activeThrust: null }), 350);
    setTimeout(() => set({ animatingUnits: {}, dyingUnits: {} }), 500);
  }, 250);
};

export const scheduleMageAttack = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  if (!ANIMACOES_LIGADAS) return semCoreografia(set, get, attacker, attackMsg);
  set({ animatingUnits: { [attacker.id]: 'attacking' } });
  setTimeout(() => {
    set({ activeArcaneExplosion: { epicenter: target.position } });
    setTimeout(() => {
      set({ activeArcaneExplosion: null, animatingUnits: animations });
      get().addLog(attackMsg, attacker.playerId);
      setTimeout(() => set({ animatingUnits: {}, dyingUnits: {} }), 500);
    }, 550); // tempo que a magia explode visualmente
  }, 200); // 200ms animando a pulse magic
};

export const scheduleAssassinAttack = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  if (!ANIMACOES_LIGADAS) return semCoreografia(set, get, attacker, attackMsg);
  set({ animatingUnits: { [attacker.id]: 'attacking' } });
  setTimeout(() => {
    set({ activeShadowSlash: { target: target.position } });
    setTimeout(() => {
      set({ activeShadowSlash: null, animatingUnits: animations });
      get().addLog(attackMsg, attacker.playerId);
      setTimeout(() => set({ animatingUnits: {}, dyingUnits: {} }), 500);
    }, 450); // delay do Shadow Slash finishing
  }, 100);
};

/**
 * O Cavaleiro avança antes de golpear. A posição final já está no estado
 * quando chegamos aqui, então `fromPos` existe só para o corte sair do lugar
 * de onde ele partiu — a animação não move ninguém.
 */
export const scheduleHeavyMelee = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string, fromPos: HexCoordinates, didMove: boolean) => {
  if (!ANIMACOES_LIGADAS) return semCoreografia(set, get, attacker, attackMsg);
  const espera = didMove ? 400 : 200;
  set({ animatingUnits: { [attacker.id]: 'attacking' } });
  setTimeout(() => {
    set({ activeOverheadSlash: { source: fromPos, target: target.position } });
    setTimeout(() => {
      set({ activeOverheadSlash: null, animatingUnits: animations });
      get().addLog(attackMsg, attacker.playerId);
      setTimeout(() => set({ animatingUnits: {}, dyingUnits: {} }), 500);
    }, 700);
  }, espera);
};

export const scheduleCleaveAttack = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string, color: 'gold' | 'cyan') => {
  if (!ANIMACOES_LIGADAS) return semCoreografia(set, get, attacker, attackMsg);
  set({ animatingUnits: { [attacker.id]: 'attacking' } });
  setTimeout(() => {
    set({ activeCleave: { source: attacker.position, target: target.position, color } });
    setTimeout(() => {
      set({ activeCleave: null, animatingUnits: animations });
      get().addLog(attackMsg, attacker.playerId);
      setTimeout(() => set({ animatingUnits: {}, dyingUnits: {} }), 500);
    }, 300);
  }, 100);
};

export const scheduleMeleeAnimation = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  if (!ANIMACOES_LIGADAS) return semCoreografia(set, get, attacker, attackMsg);
  set({ animatingUnits: { [attacker.id]: 'attacking' } });
  setTimeout(() => {
    set({ animatingUnits: animations });
    get().addLog(attackMsg, attacker.playerId);
    setTimeout(() => set({ animatingUnits: {}, dyingUnits: {} }), 500);
  }, 200);
};

/** Agendador genérico para o efeito visual de uma carta de magia. */
export const scheduleSpellCardAnimation = (
  set: AnimationSet,
  stateKey: string,
  target: HexCoordinates | HexCoordinates[],
  duration: number = 800,
) => {
  if (!ANIMACOES_LIGADAS) { set({ dyingUnits: {} }); return; }
  set({ [stateKey]: target });
  setTimeout(() => set({ [stateKey]: null, dyingUnits: {} }), duration);
};
