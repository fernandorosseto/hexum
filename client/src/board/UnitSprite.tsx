import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Buff, Unit, HexCoordinates } from 'shared';
import { getFearStatus } from 'shared';
import { useGameStore } from '../store/gameStore';
import { UnitGlyph } from '../art/UnitGlyph';
import { ANIMACOES_LIGADAS, entradaDePeca } from '../art/motion';
import { esmalteDe, PEDRA, sombraDePeca } from '../art/tokens';
import { AroEntalhado } from '../art/AroEntalhado';
import { aroEhEntalhado } from '../art/aro';
import { temaAtual, varTema } from '../art/tema';
import { HEX_SIZE, hexToPixel } from './HexUtils';
import { StructureSprite, UnitBadges, UnitBuffs, ShieldAura, UnitEquipment } from '../units';
import { Lampejo } from '../animations/Lampejo';

/**
 * Vetor de recuo em pixels: empurra a peça 14px na direção contrária à origem
 * do golpe. Sem origem (feitiço vindo de cima), dá um tranco vertical curto.
 */
function estiloDeRecuo(origem: HexCoordinates | undefined, destino: HexCoordinates): React.CSSProperties | undefined {
  if (!origem) return { '--recuo-x': '0px', '--recuo-y': '10px' } as React.CSSProperties;
  const de = hexToPixel(origem);
  const para = hexToPixel(destino);
  const dx = para.x - de.x;
  const dy = para.y - de.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return { '--recuo-x': '0px', '--recuo-y': '10px' } as React.CSSProperties;
  const amplitude = HEX_SIZE * (14 / 90);
  return {
    '--recuo-x': `${((dx / dist) * amplitude).toFixed(1)}px`,
    '--recuo-y': `${((dy / dist) * amplitude).toFixed(1)}px`,
  } as React.CSSProperties;
}

interface Props {
  unit: Unit;
  isSelected?: boolean;
  animation?: 'attacking' | 'damaged' | 'healing' | 'lightning';
  /** Reservados para a animação de investida do Lanceiro (ainda não usados aqui). */
  thrustTarget?: HexCoordinates;
  thrustDistance?: number;
  thrustAngle?: number;
}

/**
 * `isTargetable` e `targetColor` SAÍRAM na 7.3, e não por limpeza: eram o
 * clarão vermelho de "pode atacar" e o verde de "pode apoiar", desenhados na
 * peça. Vermelho já era a cor do p2, então o mesmo matiz significava "perigo"
 * e "de quem é" ao mesmo tempo, e o par vermelho/verde é exatamente o que o
 * daltonismo mais comum apaga. Quem diz "esta casa é alvo" agora é a MIRA no
 * tile (`art/sinal.ts`): forma, na cor do DONO do alvo.
 */
export const UnitSprite: React.FC<Props> = ({ 
  unit, isSelected, animation
}) => {
  const gameState = useGameStore(state => state);
  const impacto = gameState.impactosVisuais?.[unit.id];
  const fearInfo = getFearStatus(unit, gameState);

  const displayBuffs: Buff[] = [...unit.buffs];
  if (fearInfo.inRange) {
    displayBuffs.push({ type: 'fear', duration: 0 });
  }

  const sofrendoDano = animation === 'damaged' || animation === 'lightning';
  // Segura o HP antigo no badge até o instante em que o golpe/feitiço toca a
  // peça — inclusive em golpes letais (em que `dyingUnits` já entra com `hp: 0`
  // no store), evitando que o coração zere antes de o raio/corte encostar.
  // A guarda `impacto.hpAntes > 0` (em vez de `unit.hp > 0`) protege o PvP
  // remoto (`triggerRemoteVfx`), onde `hpAntes` vem como 0 por já chegarmos com
  // o snapshot final e uma peça viva não deve piscar 0 durante o golpe.
  const hpExibido = impacto && !impacto.atingido && impacto.hpAntes > 0 ? impacto.hpAntes : unit.hp;
  const recuoStyle = sofrendoDano && ANIMACOES_LIGADAS ? estiloDeRecuo(impacto?.de, unit.position) : undefined;

  if (unit.unitClass === 'Estrutura') {
    return (
      <StructureSprite 
        unit={unit} 
        isSelected={isSelected} 
        animClass={sofrendoDano && ANIMACOES_LIGADAS ? 'animate-baque' : ''}
        danificado={sofrendoDano}
        hpExibido={hpExibido}
        recuoStyle={recuoStyle}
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
  // O ARO DIZ DE QUEM É A PEÇA, e diz por FORMA: liso no p1, entalhado no p2.
  // Sem isto o dono existia só no matiz do esmalte — em escala de cinza as
  // duas peças eram idênticas. Mesma regra do tabuleiro (CLAUDE.md §4), agora
  // na peça. Ver `art/aro.ts`.
  const entalhado = aroEhEntalhado(unit.playerId);
  const activeGradient = isP1 ? 'url(#unit-p1-bg)' : 'url(#unit-p2-bg)';
  const exhaustedGradient = 'url(#unit-exhausted-bg)';
  const activeStroke = esmalte.claro;
  const exhaustedStroke = PEDRA[400];
  const auraColor = esmalte.escuro;

  // A peça está APOIADA no tabuleiro: sombra curta, para baixo e para a
  // direita, na mesma luz do alto à esquerda que dá o gradiente do tile. É a
  // consistência da luz que lê como "polido" — ver `SOMBRA_PECA` nos tokens.
  const sombraApoio = sombraDePeca();
  // Só a seleção acende, e acende em LATÃO. Os clarões vermelho e verde de
  // "atacável" / "alvo de apoio" saíram: quem diz isso agora é a MIRA no tile
  // (`art/sinal.ts`), e ela diz na cor do dono — vermelho tinha virado "perigo"
  // e "do p2" ao mesmo tempo.
  // O latão do destaque vem do TEMA: `LATAO.claro` sobre o tile claro dá
  // contraste 1,55 e a seleção some em escala de cinza. Ver `art/tokens.ts`.
  const groupFilter = isSelected
    ? `${sombraApoio} drop-shadow(0px 0px 18px ${temaAtual().destaque}99)`
    : sombraApoio;

  // O QUE A PEÇA FAZ, e só isso: ela recua ao ser atingida e avança ao
  // golpear. O ANEL de impacto, o corte e o raio são da camada de efeitos
  // (`animations/CamadaDeEfeitos`) — desenho que acontece na CASA, não na
  // peça. O clarão vermelho de dano saiu junto com os outros: vermelho é o
  // esmalte do p2, e dano em vermelho fazia o mesmo matiz dizer "perigo" e
  // "de quem é" (CLAUDE.md §4, "sinal é forma, não cor").
  let animClass = '';
  if (ANIMACOES_LIGADAS) {
    if (animation === 'damaged' || animation === 'lightning') animClass = 'animate-baque';
    else if (animation === 'attacking') animClass = 'animate-golpe';
    else if (animation === 'healing') animClass = 'animate-cura';
  }

  // Tamanhos e escalas proporcionais baseados no HEX_SIZE do mapa
  const rBase = HEX_SIZE * (70 / 90);
  const rAura = HEX_SIZE * (74 / 90);
  const rSelected = HEX_SIZE * (76 / 90);

  // O glifo ocupa ~62% do diâmetro da medalha: sobra anel de esmalte em volta,
  // que é o que diz de quem é a peça. Encher o círculo mata essa leitura.
  const glifoLado = rBase * 1.24;
  const glifoOffset = -glifoLado / 2;

  // Até três estados no anel. O enjoo entra como mais um: ele é estado da
  // peça como qualquer outro, e desde a 7.3 não tem mais cor própria no tile.
  const marcadores: Buff[] = [
    ...(hasSickness ? [{ type: 'summoningSickness', duration: 0 } as unknown as Buff] : []),
    ...displayBuffs,
  ].slice(0, 3);
  const artefatos = (unit.equippedArtifacts || []).slice(0, 1);

  return (
    <motion.g 
      {...entradaDePeca}
      data-unit-id={unit.id}
      className="pointer-events-none"
      style={{ filter: groupFilter }}
    >
      {/* Corpo da peça: recua/avança sem embaçar os badges de ATK/HP abaixo. */}
      <g className={animClass} style={recuoStyle}>
      {/* Aura de Identificação (Time) */}
      <circle 
        cx="0" cy="0" r={rAura}
        fill={auraColor}
        opacity={isMovementSpent ? 0.2 : 0.4}
        filter="blur(8px)"
        className={!isMovementSpent && ANIMACOES_LIGADAS ? 'animate-pulse' : ''}
      />

      {/* Anel de Seleção — latão, e só ele. */}
      {isSelected && (
        <circle cx="0" cy="0" r={rSelected} fill="none" stroke={varTema('destaque')} strokeWidth={HEX_SIZE * 6 / 90} />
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

      {/* Os DENTES do aro do p2, sobre o aro liso que os dois jogadores têm. */}
      {entalhado && (
        <AroEntalhado
          raio={rBase}
          cor={isMovementSpent ? exhaustedStroke : activeStroke}
          espessura={HEX_SIZE * 6 / 90}
          opacity={isMovementSpent ? 0.55 : 1}
        />
      )}

      {/* Escudo Protetor (Aura Branca) */}
      <AnimatePresence>
        {hasShield && <ShieldAura key="shield-aura" />}
      </AnimatePresence>

      {/*
        Enjoo de invocação. Era um banho índigo sobre a medalha mais um ícone
        girando — ou seja, uma SEXTA cor de sinal, e a única pista de que a
        peça ainda não pode agir vinha do matiz. Agora é um véu ACROMÁTICO (a
        peça "ainda não acordou") e o estado desenha no anel, com os outros.
      */}
      {hasSickness && (
        <circle cx="0" cy="0" r={rBase} fill={PEDRA[900]} opacity={0.42} />
      )}

      {/* Lampejo branco com silhueta invertida no instante do dano. */}
      {sofrendoDano && (
        <Lampejo
          forma="medalha"
          raio={rBase}
          espessura={HEX_SIZE * 6 / 90}
          entalhado={entalhado}
          unitClass={unit.unitClass}
          glifoLado={glifoLado}
        />
      )}
      </g>

      {/*
        O ANEL DE MARCADORES. É aqui que o estado mora desde a 7.3 — saiu do
        tile, onde era aura colorida. Por isso o anel passou a mostrar até
        TRÊS estados em vez de um: com a cor do tile fora, quem não couber
        aqui some da tela.
      */}
      <UnitBuffs 
        buffs={marcadores} 
        totalCount={marcadores.length + artefatos.length} 
        startIndex={0} 
      />

      <UnitEquipment 
        artifacts={artefatos} 
        totalCount={marcadores.length + artefatos.length} 
        startIndex={marcadores.length} 
      />



      {/* Badges de Atributo (ATK / HP) — ficam fora do recuo para não embaçar o texto. */}
      <UnitBadges unit={{ ...unit, hp: hpExibido }} isAttackSpent={isAttackSpent} />

    </motion.g>
  );
};
