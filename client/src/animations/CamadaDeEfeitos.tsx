import React from 'react';
import { AnimatePresence } from 'framer-motion';
import type { Unit } from 'shared';
import { useGameStore } from '../store/gameStore';
import { Baque } from './Baque';
import { Corte } from './Corte';
import { Projetil } from './Projetil';
import { Conjuracao } from './Conjuracao';
import { VeuDeNevoa } from './VeuDeNevoa';

/**
 * A CAMADA DE EFEITOS: tudo o que acontece POR CIMA do tabuleiro, num lugar só.
 *
 * Eram quinze ramificações dentro do `HexMap`, cada uma com o seu componente e
 * o seu import — e o `HexMap` é o arquivo do CLIQUE, que é onde a regra de
 * interação mora. Efeito é desenho e não tem nada que morar lá.
 *
 * Nada aqui escreve estado de jogo. Esta camada LÊ `animatingUnits`,
 * `dyingUnits` e os campos `active*` do store, que os agendadores de
 * `store/animationActions.ts` ligam e desligam — a separação
 * simulação/apresentação do CLAUDE.md §4, vista do lado do desenho.
 *
 * Também não recebe clique: a camada inteira é `pointer-events-none`, e isso
 * não é detalhe — painel que atravessa o tabuleiro com clique ligado foi o bug
 * que comeu a fileira do Rei do p1 (§4, "painel fixo come clique").
 */
export const CamadaDeEfeitos: React.FC = () => {
  const boardUnits = useGameStore(s => s.boardUnits);
  const dyingUnits = useGameStore(s => s.dyingUnits);
  const animatingUnits = useGameStore(s => s.animatingUnits);
  const currentTurnPlayerId = useGameStore(s => s.currentTurnPlayerId);

  const activeProjectile = useGameStore(s => s.activeProjectile);
  const activeThrust = useGameStore(s => s.activeThrust);
  const activeCleave = useGameStore(s => s.activeCleave);
  const activeOverheadSlash = useGameStore(s => s.activeOverheadSlash);
  const activeShadowSlash = useGameStore(s => s.activeShadowSlash);
  const activeArcaneExplosion = useGameStore(s => s.activeArcaneExplosion);
  const activeMeteor = useGameStore(s => s.activeMeteor);
  const activeTransfusion = useGameStore(s => s.activeTransfusion);
  const activeAuraRunica = useGameStore(s => s.activeAuraRunica);
  const activeDivineBlessing = useGameStore(s => s.activeDivineBlessing);
  const activeFuryPulse = useGameStore(s => s.activeFuryPulse);
  const activeMistImpact = useGameStore(s => s.activeMistImpact);
  const activeWindTrail = useGameStore(s => s.activeWindTrail);
  const activeEarthRoots = useGameStore(s => s.activeEarthRoots);
  const activeWallFormation = useGameStore(s => s.activeWallFormation);

  /** Vivos e corpos: o alvo de um golpe pode já ter morrido quando o efeito toca. */
  const peca = (id: string): Unit | undefined => boardUnits[id] ?? dyingUnits[id];

  const atacante = activeThrust ? peca(activeThrust.attackerId) : undefined;

  return (
    <AnimatePresence>
      {/* ESTADO EM CURSO — não tem duração, fica enquanto o buff durar. */}
      {Object.values(boardUnits)
        .filter(u => u.buffs.some(b => b.type === 'immune_ranged'))
        .map(u => <VeuDeNevoa key={`nevoa-${u.id}`} unit={u} />)}

      {/* O BAQUE, e o raio que cai na peça: saem de `animatingUnits`. */}
      {Object.entries(animatingUnits).map(([id, tipo]) => {
        const alvo = peca(id);
        if (!alvo) return null;
        if (tipo === 'damaged') return <Baque key={`baque-${id}`} alvo={alvo.position} />;
        if (tipo === 'lightning') return <Conjuracao key={`raio-${id}`} variante="raio" alvo={alvo.position} />;
        return null;
      })}

      {/* OS GOLPES — um componente, quatro traços. */}
      {activeProjectile && (
        <Projetil
          key="projetil"
          de={activeProjectile.source}
          para={activeProjectile.target}
          playerId={activeProjectile.playerId}
        />
      )}
      {activeThrust && atacante && (
        <Corte key="haste" de={atacante.position} para={activeThrust.target} variante="haste" playerId={atacante.playerId} />
      )}
      {activeCleave && (
        <Corte key="lamina" de={activeCleave.source} para={activeCleave.target} variante="lamina" playerId={currentTurnPlayerId} />
      )}
      {activeOverheadSlash && (
        <Corte key="pesado" de={activeOverheadSlash.source} para={activeOverheadSlash.target} variante="pesado" playerId={currentTurnPlayerId} />
      )}
      {activeShadowSlash && (
        <Corte key="adaga" de={activeShadowSlash.source} para={activeShadowSlash.target} variante="adaga" playerId={currentTurnPlayerId} />
      )}

      {/* AS CONJURAÇÕES — cinco direções de onde a coisa vem. */}
      {activeArcaneExplosion && <Conjuracao key="cataclismo" variante="queda" alvo={activeArcaneExplosion.epicenter} />}
      {activeMeteor && <Conjuracao key="meteoro" variante="queda" alvo={activeMeteor} />}
      {activeTransfusion && (
        <Conjuracao key="transfusao" variante="elo" alvo={activeTransfusion.target} origem={activeTransfusion.source} />
      )}
      {activeAuraRunica && <Conjuracao key="aura" variante="bencao" alvo={activeAuraRunica} />}
      {activeDivineBlessing && <Conjuracao key="bencao" variante="bencao" alvo={activeDivineBlessing} />}
      {activeFuryPulse && <Conjuracao key="furia" variante="bencao" alvo={activeFuryPulse} />}
      {activeMistImpact && <Conjuracao key="nevoa" variante="bencao" alvo={activeMistImpact} />}
      {activeWindTrail && <Conjuracao key="passos" variante="bencao" alvo={activeWindTrail} />}
      {activeEarthRoots && <Conjuracao key="raizes" variante="broto" alvo={activeEarthRoots} />}
      {activeWallFormation?.map((hex, i) => (
        <Conjuracao key={`muralha-${hex.q},${hex.r}-${i}`} variante="broto" alvo={hex} />
      ))}
    </AnimatePresence>
  );
};
