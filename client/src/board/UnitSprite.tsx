import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Buff, Unit, HexCoordinates } from 'shared';
import { getFearStatus } from 'shared';
import { useGameStore } from '../store/gameStore';
import { UnitGlyph } from '../art/UnitGlyph';
import { ANIMACOES_LIGADAS, entradaDePeca } from '../art/motion';
import { esmalteDe, PEDRA, sombraDePeca } from '../art/tokens';
import { HEX_SIZE } from './HexUtils';
import { BuffIcon } from '../assets/icons/VectorIcons';
import { LightningAnimation } from '../animations';
import { StructureSprite, UnitBadges, UnitBuffs, ShieldAura, UnitEquipment } from '../units';

interface Props {
  unit: Unit;
  isSelected?: boolean;
  isTargetable?: boolean;
  targetColor?: 'red' | 'green';
  animation?: 'attacking' | 'damaged' | 'healing' | 'lightning';
  /** Reservados para a animação de investida do Lanceiro (ainda não usados aqui). */
  thrustTarget?: HexCoordinates;
  thrustDistance?: number;
  thrustAngle?: number;
}

export const UnitSprite: React.FC<Props> = ({ 
  unit, isSelected, isTargetable, targetColor, animation
}) => {
  const gameState = useGameStore(state => state);
  const fearInfo = getFearStatus(unit, gameState);

  const displayBuffs: Buff[] = [...unit.buffs];
  if (fearInfo.inRange) {
    displayBuffs.push({ type: 'fear', duration: 0 });
  }

  if (unit.unitClass === 'Estrutura') {
    return (
      <StructureSprite 
        unit={unit} 
        isSelected={isSelected} 
        isTargetable={isTargetable} 
        targetColor={targetColor} 
        animClass={animation === 'damaged' ? 'animate-shake animate-damage-flash' : ''} 
      />
    );
  }

  const isP1 = unit.playerId === 'p1';
  const isCurrentTurn = unit.playerId === gameState.currentTurnPlayerId;
  const isMovementSpent = isCurrentTurn && !unit.canMove && !unit.summoningSickness;
  const isAttackSpent = isCurrentTurn && !unit.canAttack && !unit.summoningSickness;
  const hasSickness = unit.summoningSickness;
  const hasShield = unit.buffs.some(b => b.type === 'shield');

  // Cores: SAEM DOS TOKENS (`art/tokens.ts`). Antes cada arquivo escolhia a
  // sua — ciano/rosa aqui, verde/roxo no `--p1-hex` do CSS —, e o jogo
  // identificava dono com dois pares de cor ao mesmo tempo.
  const esmalte = esmalteDe(unit.playerId);
  const activeGradient = isP1 ? 'url(#unit-p1-bg)' : 'url(#unit-p2-bg)';
  const exhaustedGradient = 'url(#unit-exhausted-bg)';
  const activeStroke = esmalte.claro;
  const exhaustedStroke = PEDRA[400];
  const auraColor = esmalte.escuro;

  // A peça está APOIADA no tabuleiro: sombra curta, para baixo e para a
  // direita, na mesma luz do alto à esquerda que dá o gradiente do tile. É a
  // consistência da luz que lê como "polido" — ver `SOMBRA_PECA` nos tokens.
  const sombraApoio = sombraDePeca();
  let groupFilter = sombraApoio;
  if (isSelected) groupFilter = `${sombraApoio} drop-shadow(0px 0px 20px rgba(250,204,21,0.6))`;
  else if (isTargetable) groupFilter = targetColor === 'green' ? `${sombraApoio} drop-shadow(0px 0px 16px rgba(34,197,94,0.7))` : `${sombraApoio} drop-shadow(0px 0px 16px rgba(239,68,68,0.7))`;

  let animClass = '';
  if (ANIMACOES_LIGADAS) {
    if (animation === 'damaged') animClass = 'animate-shake animate-damage-flash';
    else if (animation === 'attacking') animClass = 'animate-attack-pulse';
    else if (animation === 'healing') animClass = 'animate-heal-glow';
    else if (animation === 'lightning') animClass = 'animate-lightning';
  }

  // Tamanhos e escalas proporcionais baseados no HEX_SIZE do mapa
  const rBase = HEX_SIZE * (70 / 90);
  const rAura = HEX_SIZE * (74 / 90);
  const rSelected = HEX_SIZE * (76 / 90);
  const rPing = HEX_SIZE * (78 / 90);

  // O glifo ocupa ~62% do diâmetro da medalha: sobra anel de esmalte em volta,
  // que é o que diz de quem é a peça. Encher o círculo mata essa leitura.
  const glifoLado = rBase * 1.24;
  const glifoOffset = -glifoLado / 2;

  const sicknessInnerR = HEX_SIZE * (24 / 90);

  return (
    <motion.g 
      {...entradaDePeca}
      data-unit-id={unit.id}
      className={`pointer-events-none ${animClass}`}
      style={{ filter: groupFilter }}
    >
      {/* Aura de Identificação (Time) */}
      <circle 
        cx="0" cy="0" r={rAura}
        fill={auraColor}
        opacity={isMovementSpent ? 0.2 : 0.4}
        filter="blur(8px)"
        className={!isMovementSpent && ANIMACOES_LIGADAS ? 'animate-pulse' : ''}
      />

      {/* Anel pulsante de alvo atacável */}
      {isTargetable && (
        <circle 
          cx="0" cy="0" r={rPing}
          fill="none"
          stroke={targetColor === 'green' ? 'rgba(34,197,94,0.6)' : 'rgba(239,68,68,0.6)'}
          strokeWidth={HEX_SIZE * 4 / 90}
          className={ANIMACOES_LIGADAS ? 'animate-ping' : ''}
        />
      )}

      {/* Anel de Seleção */}
      {isSelected && (
        <circle cx="0" cy="0" r={rSelected} fill="none" stroke="#facc15" strokeWidth={HEX_SIZE * 6 / 90} />
      )}
      {isTargetable && !isSelected && (
        <circle cx="0" cy="0" r={rSelected} fill="none" stroke={targetColor === 'green' ? '#22c55e' : '#ef4444'} strokeWidth={HEX_SIZE * 6 / 90} />
      )}

      {/* Fundo Exausto */}
      <circle 
        cx="0" cy="0" r={rBase}
        fill={exhaustedGradient}
        stroke={exhaustedStroke}
        strokeWidth={HEX_SIZE * 6 / 90}
        opacity={isMovementSpent ? 1 : 0}
        style={{ transition: 'opacity 1s ease-in-out' }}
      />

      {/* Fundo Ativo */}
      <circle 
        cx="0" cy="0" r={rBase}
        fill={activeGradient}
        stroke={activeStroke}
        strokeWidth={HEX_SIZE * 6 / 90}
        opacity={isMovementSpent ? 0 : 1}
        style={{ 
          transition: 'opacity 1s ease-in-out',
          filter: 'saturate(1.2) brightness(1.1)' 
        }}
      />

      {/*
        GLIFO DA UNIDADE. Era um PNG de ~300 kB por classe; virou caminho
        vetorial que pesa nada, escala sem borrar e é RECOLORIDO por quem o
        usa — é por isso que a mesma peça serve aos dois jogadores sem segunda
        arte. A arte definitiva troca o desenho em `art/UnitGlyph.tsx` e mais
        nada neste arquivo. Ver `Design_Visual.md`.
      */}
      <g
        transform={`translate(${glifoOffset}, ${glifoOffset})`}
        color={isMovementSpent ? PEDRA[400] : PEDRA[50]}
        opacity={isMovementSpent ? 0.55 : 1}
      >
        <UnitGlyph unitClass={unit.unitClass} size={glifoLado} />
      </g>

      {/* Escudo Protetor (Aura Branca) */}
      <AnimatePresence>
        {hasShield && <ShieldAura key="shield-aura" />}
      </AnimatePresence>

      {/* Indicador de Summoning Sickness (Enjoo de Invocação) */}
      {hasSickness && (
        <g>
          <circle cx="0" cy="0" r={rBase} fill="rgba(49, 46, 129, 0.4)" />
          <circle cx="0" cy="0" r={sicknessInnerR} fill="rgba(15, 23, 42, 0.85)" stroke="rgba(56, 189, 248, 0.4)" strokeWidth={HEX_SIZE * 2 / 90} className={ANIMACOES_LIGADAS ? 'animate-pulse' : ''} />
          <svg 
            x={-sicknessInnerR * 0.65} 
            y={-sicknessInnerR * 0.65} 
            width={sicknessInnerR * 1.3} 
            height={sicknessInnerR * 1.3} 
            overflow="visible"
            className={ANIMACOES_LIGADAS ? 'animate-spin' : ''}
            style={ANIMACOES_LIGADAS ? { animationDuration: '6s' } : undefined}
          >
            <BuffIcon id="summoningSickness" size={sicknessInnerR * 1.3} />
          </svg>
        </g>
      )}

      {/* Indicadores de Status (Buffs e Artefatos) margeando a borda - Exibindo no máximo 1 de cada categoria */}
      <UnitBuffs 
        buffs={displayBuffs.slice(0, 1)} 
        totalCount={(displayBuffs.length > 0 ? 1 : 0) + ((unit.equippedArtifacts && unit.equippedArtifacts.length > 0) ? 1 : 0)} 
        startIndex={0} 
      />

      <UnitEquipment 
        artifacts={(unit.equippedArtifacts || []).slice(0, 1)} 
        totalCount={(displayBuffs.length > 0 ? 1 : 0) + ((unit.equippedArtifacts && unit.equippedArtifacts.length > 0) ? 1 : 0)} 
        startIndex={displayBuffs.length > 0 ? 1 : 0} 
      />



      {/* Badges de Atributo (ATK / HP) */}
      <UnitBadges unit={unit} isAttackSpent={isAttackSpent} />

      {/* Efeito de Raio (Overlay) */}
      <AnimatePresence>
        {ANIMACOES_LIGADAS && animation === 'lightning' && <LightningAnimation />}
      </AnimatePresence>

    </motion.g>
  );
};
