import type { HexCoordinates, Unit } from 'shared';
// Import só de tipo: não cria ciclo em runtime.
import type { GameStore } from './gameStore';
import { ANIMACOES_LIGADAS, DURACAO, dur } from '../art/motion';
import { efeitoDeAtaque, type Desenho } from '../art/efeitoMap';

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

/**
 * O EFEITO EM CURSO. **UM**, e não quinze.
 *
 * Eram quinze campos `active*` no store — `activeProjectile`, `activeThrust`,
 * `activeCleave`, `activeOverheadSlash`, `activeShadowSlash`,
 * `activeArcaneExplosion`, `activeMeteor`, `activeTransfusion`,
 * `activeAuraRunica`, `activeDivineBlessing`, `activeFuryPulse`,
 * `activeMistImpact`, `activeWindTrail`, `activeEarthRoots`,
 * `activeWallFormation` — e cada um aparecia em CINCO lugares: a declaração
 * do tipo, o inicializador, uma lista de limpeza escrita à mão dentro de
 * `attemptPlayCard`, um seletor e um ramo de JSX na `CamadaDeEfeitos`.
 * Esquecer um na lista de limpeza deixava o efeito preso na tela para sempre,
 * e o compilador não tinha como reclamar.
 *
 * Eles nunca foram quinze estados: é sempre UM efeito por vez, e o que mudava
 * entre eles era o DESENHO — que agora é dado (`art/efeitoMap.ts`).
 *
 * O que fica de fora daqui, de propósito: `animatingUnits` (o baque e o raio
 * são de quem APANHA, e podem ser vários ao mesmo tempo — o meteoro atinge
 * sete casas), `dyingUnits` (o corpo, que é camada de vista) e o véu de
 * névoa, que não é efeito mas ESTADO EM CURSO: fica enquanto o buff durar.
 */
export interface EfeitoAtivo {
  /** O que desenhar — a decisão vem dos mapas, não de um `if`. */
  desenho: Desenho;
  /** De onde parte: corte, projétil e o elo da transfusão. */
  de?: HexCoordinates;
  /** Onde chega. A Muralha são sete casas; todo o resto, uma. */
  alvos: HexCoordinates[];
  /** O dono, para o efeito sair no esmalte de quem o fez. */
  playerId?: string;
  /** Quem desferiu: a peça se inclina durante o golpe de haste. */
  autorId?: string;
  /** Duração total da conjuração quando difere de `DURACAO.feitico` (ex.: ataque do Alquimista). */
  duracaoMs?: number;
}

/**
 * Estado de VISTA de uma peça recebendo dano (como `dyingUnits`, nunca entra em
 * `GameState` nem no `persist`): carrega o valor do dano flutuante (`-N`), o HP
 * anterior para o badge trocar no instante do impacto em vez de antes do corte,
 * e a casa de origem para o recuo empurrar na direção contrária ao golpe.
 */
export interface ImpactoVisual {
  dano: number;
  hpAntes: number;
  de?: HexCoordinates;
  atingido: boolean;
}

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
  if (msg) get().addLog(msg, quem.playerId);
  set({ animatingUnits: {}, dyingUnits: {}, impactosVisuais: {}, efeitoAtivo: null });
};

/**
 * A COREOGRAFIA DO GOLPE, e um só caminho para chegar a ela.
 *
 * Eram sete agendadores (`scheduleProjectileAnimation`,
 * `scheduleThrustAnimation`, `scheduleMageAttack`, `scheduleAssassinAttack`,
 * `scheduleHeavyMelee`, `scheduleCleaveAttack`, `scheduleMeleeAnimation`) que
 * diferiam APENAS no campo de store que ligavam e desligavam — dois deles,
 * `scheduleCleaveAttack` e `scheduleMeleeAnimation`, eram byte a byte o mesmo
 * código. E quem escolhia entre eles era uma cadeia de oito `if` sobre
 * `unitClass`, escrita duas vezes (jogada local e repetição do PvP).
 *
 * Agora a escolha é dado (`art/efeitoMap.ts`) e a coreografia é uma: golpe,
 * baque, e o corpo caindo por cima do que vier depois. O tempo vem do
 * orçamento (`art/motion.ts`, `Design_Visual.md` §9).
 */
export const agendarAtaque = (
  set: AnimationSet,
  get: AnimationGet,
  attacker: AnimationActor,
  target: AnimationActor,
  animations: Record<string, AnimationType>,
  attackMsg: string,
  /** De onde o traço parte. O Cavaleiro avança antes de golpear, e o corte
   *  tem que sair do lugar de ONDE ele partiu — a posição final já está no
   *  estado quando chegamos aqui, porque a animação não move ninguém. */
  de: HexCoordinates = attacker.position,
  impacto?: { dano: number; hpAntes: number },
) => {
  if (!ANIMACOES_LIGADAS) return semCoreografia(set, get, attacker, attackMsg);

  const desenho = efeitoDeAtaque(attacker.unitClass);
  // Quando um ataque usa `Conjuracao` (Alquimista/Mago), a queda toca o chão em
  // 55% da duração: com `1.45 * DURACAO.golpe` (174ms) o toque cai em ~96ms —
  // exatamente junto do impacto (`0.8 * DURACAO.golpe`) — e a onda termina sem
  // cortar no meio do ar.
  const duracaoDoEfeito = desenho.tipo === 'conjuracao' ? DURACAO.golpe * 1.45 : DURACAO.golpe;

  const impactoInicial: Record<string, ImpactoVisual> = impacto
    ? { [target.id]: { dano: impacto.dano, hpAntes: impacto.hpAntes, de, atingido: false } }
    : { [target.id]: { dano: 0, hpAntes: 0, de, atingido: false } };

  set({
    efeitoAtivo: {
      desenho,
      de,
      alvos: [target.position],
      playerId: attacker.playerId,
      autorId: attacker.id,
      ...(desenho.tipo === 'conjuracao' ? { duracaoMs: duracaoDoEfeito } : {}),
    },
    impactosVisuais: impactoInicial,
  });

  // Sobreposição curta (~20% antes de o corte apagar por completo) para eliminar
  // o quadro vazio entre a lâmina e o impacto (Lampejo + Baque + recuo + -N).
  setTimeout(() => {
    set({
      animatingUnits: animations,
      impactosVisuais: {
        [target.id]: { ...impactoInicial[target.id], atingido: true },
      },
    });
    if (attackMsg) get().addLog(attackMsg, attacker.playerId);
    setTimeout(() => set({ animatingUnits: {} }), dur(DURACAO.impacto));
    setTimeout(() => set({ dyingUnits: {}, impactosVisuais: {} }), dur(DURACAO.morte));
  }, dur(DURACAO.golpe * 0.8));

  setTimeout(() => set({ efeitoAtivo: null }), dur(duracaoDoEfeito));
};

/**
 * O EFEITO DE UMA CARTA na casa.
 *
 * Mais simples que o golpe porque não tem as duas metades: a conjuração chega
 * e floresce no mesmo lugar, sem um "de" e um "para" separados no tempo. Quem
 * marca as peças atingidas (o raio, o meteoro) continua sendo `animatingUnits`,
 * que o chamador liga junto — podem ser várias ao mesmo tempo.
 */
export const agendarEfeitoDeCarta = (
  set: AnimationSet,
  desenho: Desenho,
  alvos: HexCoordinates[],
  extras: {
    de?: HexCoordinates;
    playerId?: string;
    marcadas?: Record<string, AnimationType>;
    impactos?: Record<string, ImpactoVisual>;
    /** Atraso padrão (em ms base) até o feitiço tocar o alvo e disparar o dano visual. */
    atrasoDeImpactoMs?: number;
    /** Atraso individual por peça (ex.: Chuva de Meteoros atingindo cada casa em tempos distintos). */
    atrasosPorPecaMs?: Record<string, number>;
    /** Duração total da apresentação visual (padrão: `DURACAO.feitico`). */
    duracaoMs?: number;
  } = {},
) => {
  if (!ANIMACOES_LIGADAS) {
    set({ efeitoAtivo: null, animatingUnits: {}, dyingUnits: {}, impactosVisuais: {} });
    return;
  }

  const marcadas = extras.marcadas ?? {};
  const impactos = extras.impactos ?? {};
  const atrasosPorPeca = extras.atrasosPorPecaMs;
  const idsAfetados = Array.from(new Set([...Object.keys(marcadas), ...Object.keys(impactos)]));
  const atrasoPadrao = extras.atrasoDeImpactoMs ?? 0;
  const duracaoVisual = extras.duracaoMs ?? DURACAO.feitico;
  const efeitoBase: EfeitoAtivo = {
    desenho,
    alvos,
    de: extras.de,
    playerId: extras.playerId,
    ...(extras.duracaoMs ? { duracaoMs: extras.duracaoMs } : {}),
  };

  let maiorAtraso = atrasoPadrao;
  const temAtraso = idsAfetados.some(id => (atrasosPorPeca?.[id] ?? atrasoPadrao) > 0);

  if (temAtraso && idsAfetados.length > 0) {
    // Fase 1: o feitiço começa a chegar. Cada peça segura seu HP visual anterior
    // e espera o próprio instante de toque antes de piscar, recuar ou tombar.
    const pendentes: Record<string, ImpactoVisual> = {};
    for (const [id, imp] of Object.entries(impactos)) {
      pendentes[id] = { ...imp, atingido: false };
    }
    set({
      efeitoAtivo: efeitoBase,
      animatingUnits: {},
      impactosVisuais: pendentes,
    });

    // Agrupa peças que compartilham o mesmo atraso (ex.: Cadeia de Relâmpagos)
    // ou agenda individualmente (ex.: Chuva de Meteoros, uma casa por vez).
    const porAtraso = new Map<number, string[]>();
    for (const id of idsAfetados) {
      const atraso = atrasosPorPeca?.[id] ?? atrasoPadrao;
      if (atraso > maiorAtraso) maiorAtraso = atraso;
      const lista = porAtraso.get(atraso);
      if (lista) lista.push(id);
      else porAtraso.set(atraso, [id]);
    }

    // Fase 2: no instante exato em que o efeito toca cada peça (ou grupo),
    // dispara Lampejo, Baque, recuo, `-N`, troca de HP e queda de morte só nela.
    for (const [atraso, ids] of porAtraso.entries()) {
      setTimeout(() => {
        set((s) => {
          const proxAnim = { ...s.animatingUnits };
          const proxImp = { ...s.impactosVisuais };
          for (const id of ids) {
            if (marcadas[id]) proxAnim[id] = marcadas[id];
            if (impactos[id]) proxImp[id] = { ...impactos[id], atingido: true };
          }
          return { animatingUnits: proxAnim, impactosVisuais: proxImp };
        });

        const idsMarcados = ids.filter(id => marcadas[id]);
        if (idsMarcados.length > 0) {
          setTimeout(() => {
            set((s) => {
              const proxAnim = { ...s.animatingUnits };
              for (const id of idsMarcados) delete proxAnim[id];
              return { animatingUnits: proxAnim };
            });
          }, dur(DURACAO.impacto));
        }
      }, dur(atraso));
    }
  } else {
    set({
      efeitoAtivo: efeitoBase,
      ...(Object.keys(marcadas).length > 0 ? { animatingUnits: marcadas } : {}),
      ...(Object.keys(impactos).length > 0 ? { impactosVisuais: impactos } : {}),
    });
  }

  setTimeout(() => set({ efeitoAtivo: null }), dur(duracaoVisual));
  setTimeout(
    () => set({ animatingUnits: {}, dyingUnits: {}, impactosVisuais: {} }),
    dur(Math.max(duracaoVisual, maiorAtraso + DURACAO.morte)),
  );
};
