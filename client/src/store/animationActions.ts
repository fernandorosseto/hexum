import type { HexCoordinates, Unit } from 'shared';
// Import só de tipo: não cria ciclo em runtime.
import type { GameStore } from './gameStore';
import { ANIMACOES_LIGADAS, DURACAO } from '../art/motion';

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
/**
 * O corte largo. O `color: 'gold' | 'cyan'` saiu na 7.7: era o Rei dourado e
 * o Clérigo ciano, duas tintas que não existem nos tokens. O corte sai no
 * ESMALTE de quem golpeia, como tudo o mais que fala de dono.
 */
export interface CleaveAnimation { source: HexCoordinates; target: HexCoordinates; }
export interface OverheadSlashAnimationData { source: HexCoordinates; target: HexCoordinates; }
/**
 * O corte do Assassino precisa da casa de ORIGEM, como todos os outros: é a
 * direção que decide a rotação do traço. Sem ela o desenho saía sempre na
 * horizontal, apontando para o leste, qualquer que fosse o lado do golpe.
 */
export interface ShadowSlashAnimation { source: HexCoordinates; target: HexCoordinates; }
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
/**
 * UMA COREOGRAFIA SÓ, e seis maneiras de abri-la.
 *
 * Os seis agendadores eram seis cadeias de `setTimeout` escritas à mão, cada
 * uma com os seus números: 600+500 no projétil, 400+700+500 na investida,
 * 100+300+500 no corte. Ninguém tinha decidido isso — e somado nas ~8 ações
 * de um turno da IA dava os 12–16s de parede que fizeram a animação ser
 * desligada por uma fase inteira.
 *
 * Agora o tempo vem do orçamento (`art/motion.ts`, `Design_Visual.md` §9):
 * golpe, baque, e o corpo caindo por cima do que vier depois.
 */
const coreografia = (
  set: AnimationSet,
  get: AnimationGet,
  attacker: AnimationActor,
  animations: Record<string, AnimationType>,
  attackMsg: string,
  abrir: () => void,
  fechar: () => void,
) => {
  if (!ANIMACOES_LIGADAS) return semCoreografia(set, get, attacker, attackMsg);
  abrir();
  setTimeout(() => {
    fechar();
    // O BAQUE: a peça recua e o anel abre na casa. O log entra aqui, junto do
    // impacto — é o momento em que o jogador vê o que aconteceu.
    set({ animatingUnits: animations });
    get().addLog(attackMsg, attacker.playerId);
    setTimeout(() => set({ animatingUnits: {} }), DURACAO.impacto);
    // O corpo cai DEPOIS, e por fora da janela de clique: morte é desenho, e
    // o motor já tirou o morto do tabuleiro no instante do golpe.
    //
    // O prazo é `morte`, não `impacto + morte`: a queda começa aqui, junto do
    // baque, e dura `morte`. Somando os dois o corpo já tinha terminado de
    // tombar e o nó ficava mais 130ms na tela, invisível — medido em quadro
    // congelado, com o corpo em `opacity: 0` e a casa ainda ocupada no
    // desenho (o realce dela fica apagado enquanto houver corpo).
    setTimeout(() => set({ dyingUnits: {} }), DURACAO.morte);
  }, DURACAO.golpe);
};

export const scheduleProjectileAnimation = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  coreografia(set, get, attacker, animations, attackMsg,
    () => set({ activeProjectile: { id: `proj_${attacker.id}`, source: attacker.position, target: target.position, type: 'arrow', playerId: attacker.playerId } }),
    () => set({ activeProjectile: null }));
};

export const scheduleThrustAnimation = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  coreografia(set, get, attacker, animations, attackMsg,
    () => set({ activeThrust: { attackerId: attacker.id, target: target.position } }),
    () => set({ activeThrust: null }));
};

export const scheduleMageAttack = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  coreografia(set, get, attacker, animations, attackMsg,
    () => set({ activeArcaneExplosion: { epicenter: target.position } }),
    () => set({ activeArcaneExplosion: null }));
};

export const scheduleAssassinAttack = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  coreografia(set, get, attacker, animations, attackMsg,
    () => set({ activeShadowSlash: { source: attacker.position, target: target.position } }),
    () => set({ activeShadowSlash: null }));
};

/**
 * O Cavaleiro avança antes de golpear. A posição final já está no estado
 * quando chegamos aqui, então `fromPos` existe só para o corte sair do lugar
 * de onde ele partiu — a animação não move ninguém.
 */
export const scheduleHeavyMelee = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string, fromPos: HexCoordinates) => {
  coreografia(set, get, attacker, animations, attackMsg,
    () => set({ activeOverheadSlash: { source: fromPos, target: target.position } }),
    () => set({ activeOverheadSlash: null }));
};

export const scheduleCleaveAttack = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  coreografia(set, get, attacker, animations, attackMsg,
    () => set({ activeCleave: { source: attacker.position, target: target.position } }),
    () => set({ activeCleave: null }));
};

export const scheduleMeleeAnimation = (set: AnimationSet, get: AnimationGet, attacker: AnimationActor, target: AnimationActor, animations: Record<string, AnimationType>, attackMsg: string) => {
  coreografia(set, get, attacker, animations, attackMsg,
    () => set({ activeCleave: { source: attacker.position, target: target.position } }),
    () => set({ activeCleave: null }));
};

/** Agendador genérico para o efeito visual de uma carta de magia. */
export const scheduleSpellCardAnimation = (
  set: AnimationSet,
  stateKey: string,
  target: HexCoordinates | HexCoordinates[],
  duration: number = DURACAO.feitico,
) => {
  if (!ANIMACOES_LIGADAS) { set({ dyingUnits: {} }); return; }
  set({ [stateKey]: target });
  setTimeout(() => set({ [stateKey]: null, dyingUnits: {} }), duration);
};
