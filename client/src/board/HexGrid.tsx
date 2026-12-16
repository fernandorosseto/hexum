import React, { useMemo, useState } from 'react';
import { generateHexMap, hexToPixel, HEX_SIZE } from './HexUtils';
import { BOARD_RADIUS, HexCoordinates } from 'shared';
import { useGameStore } from '../store/gameStore';
import { unidadeDesenhadaEm } from './dyingLayer';
import { ANIMACOES_LIGADAS } from '../art/motion';
import { CHANFRO_TILE, pontosHexagonoChanfrado } from '../art/tokens';
import { varTema } from '../art/tema';

interface HexGridProps {
  validMoves: HexCoordinates[];
  validAttacks: HexCoordinates[];
  validSpawns: HexCoordinates[];
  chargePathHexes: HexCoordinates[];
  handleHexClick: (hex: HexCoordinates) => void;
}

/**
 * O TILE, com O CORTE.
 *
 * Os seis cantos do hexágono cortados a 30° — a mesma geometria de
 * `corteCss`, que corta painel e carta. É o que amarra o tabuleiro ao resto da
 * UI: um print do tabuleiro e um print de um painel são reconhecíveis como o
 * mesmo jogo. Calculado uma vez, porque `HEX_SIZE` é constante.
 *
 * Ver `Design_Visual.md` §7 e `art/tokens.ts`.
 */
const PONTOS_TILE = pontosHexagonoChanfrado(HEX_SIZE, CHANFRO_TILE);

export const HexGrid: React.FC<HexGridProps> = ({ 
  validMoves, validAttacks, validSpawns, chargePathHexes, handleHexClick 
}) => {
  const hexes = useMemo(() => generateHexMap(BOARD_RADIUS), []);
  const [hoveredHex, setHoveredHex] = useState<HexCoordinates | null>(null);

  const selectedHex = useGameStore(state => state.selectedHex);
  const selectedAbility = useGameStore(state => state.selectedAbility);
  const boardUnits = useGameStore(state => state.boardUnits);
  const dyingUnits = useGameStore(state => state.dyingUnits);
  const cursorHex = useGameStore(state => state.cursorHex);

  // Camada de desenho: ver `dyingLayer.ts`.
  const desenhadaEm = (q: number, r: number) => unidadeDesenhadaEm(q, r, boardUnits, dyingUnits);

  return (
    <g className="pointer-events-auto">
      {/*
        A SOMBRA DO TABULEIRO, desenhada sobre a silhueta real das 37 casas e
        deslocada para baixo e para a direita — a mesma fonte de luz, do alto à
        esquerda, que dá o gradiente do tile e a sombra da peça. Sem ela o
        tabuleiro flutua sobre o fundo; com ela ele está apoiado.
      */}
      <g filter="url(#tabuleiro-sombra)" className="pointer-events-none" aria-hidden>
        {hexes.map((hex) => {
          const { x, y } = hexToPixel(hex);
          return (
            <polygon
              key={`sombra-${hex.q}-${hex.r}`}
              points={PONTOS_TILE}
              transform={`translate(${x + 10}, ${y + 14})`}
              fill={varTema('aro')}
              opacity={0.3}
            />
          );
        })}
      </g>

      {hexes.map((hex) => {
        const { x, y } = hexToPixel(hex);
        const isSelected = selectedHex?.q === hex.q && selectedHex?.r === hex.r;
        // Cursor de teclado. Desenhado POR CIMA do realce em vez de substituí-lo:
        // quem joga no teclado precisa ver ao mesmo tempo onde está o cursor e
        // o que a casa oferece (movimento, ataque, invocação).
        const sobCursor = cursorHex?.q === hex.q && cursorHex?.r === hex.r;
        const { unit, ehCorpo } = desenhadaEm(hex.q, hex.r);
        // Com um corpo em cima, a casa não acende. Para o motor ela já está
        // livre — e está mesmo, o clique continua valendo —, mas acender por
        // baixo de um cadáver faz o realce parecer bug. Some junto com ele.
        const isMoveTarget = !ehCorpo
          && (((!selectedAbility || selectedAbility === 'salto') && validMoves.some(mv => mv.q === hex.q && mv.r === hex.r))
              || chargePathHexes.some(mv => mv.q === hex.q && mv.r === hex.r));
        const isAttackTarget = !ehCorpo && validAttacks.some(at => at.q === hex.q && at.r === hex.r);
        const isSpawnTarget = !ehCorpo && validSpawns.some(mv => mv.q === hex.q && mv.r === hex.r);
        const isHovered = hoveredHex?.q === hex.q && hoveredHex?.r === hex.r;

        const hasPoison = unit?.buffs.some(b => b.type === 'poison');
        const hasBurn = unit?.buffs.some(b => b.type === 'burn');
        const hasStun = unit?.buffs.some(b => b.type === 'stun');
        const hasInvulnerable = unit?.buffs.some(b => b.type === 'invulnerable');
        const hasSickness = unit?.summoningSickness;

        return (
          <g 
            key={`hex-${hex.q}-${hex.r}`}
            transform={`translate(${x}, ${y})`}
            onMouseEnter={() => setHoveredHex(hex)}
            onMouseLeave={() => setHoveredHex(null)}
            onClick={(e) => { e.stopPropagation(); handleHexClick(hex); }}
            className="cursor-pointer"
          >
            {/*
              A FACE DO TILE. Superfície, não arte: gradiente de faixa estreita
              com a luz vindo do alto à esquerda, e a aresta num tom de pedra.
              Nenhuma cor literal — tudo sai de `--tema-*`, então o tema escuro
              é troca de valor, não um segundo caminho de código.
            */}
            <polygon
              points={PONTOS_TILE}
              fill={isHovered ? 'url(#tile-face-hover)' : 'url(#tile-face)'}
              stroke={varTema('aresta')}
              strokeOpacity={isHovered ? 0.85 : 0.45}
              strokeWidth={2}
              className="transition-all duration-150"
            />

            {/* O realce de SINAL vai por cima da face, nunca no lugar dela. */}
            {(isSelected || isAttackTarget || (isMoveTarget && !unit) || isSpawnTarget) && (
              <polygon
                points={PONTOS_TILE}
                className={`pointer-events-none transition-all duration-150 ${
                  isSelected ? 'stroke-yellow-400 fill-yellow-200/30 stroke-[4.5px]' :
                  isAttackTarget ? 'stroke-red-500 fill-red-500/20 stroke-[3.5px]' :
                  isMoveTarget && !unit ? 'stroke-emerald-500 fill-emerald-500/20 stroke-[3px]' :
                  'stroke-cyan-500 fill-cyan-500/20 stroke-[3px]'
                }`}
              />
            )}

            {sobCursor && (
              <polygon
                points={PONTOS_TILE}
                className="fill-none stroke-white stroke-[5px] pointer-events-none animate-pulse"
                style={{ filter: 'drop-shadow(0 0 10px rgba(255,255,255,0.8))' }}
              />
            )}

            {/* Efeitos Visuais Premium sobre o Tile (Auras Temáticas) */}
            {hasPoison && (
              <polygon
                points={PONTOS_TILE}
                className="fill-green-500/5 stroke-green-400/30 stroke-[2.5px] animate-pulse pointer-events-none"
                style={{ filter: 'drop-shadow(0 0 6px rgba(74,222,128,0.45))' }}
              />
            )}
            {hasBurn && (
              <polygon
                points={PONTOS_TILE}
                className="fill-red-500/5 stroke-orange-500/35 stroke-[2.5px] animate-pulse pointer-events-none"
                style={{ filter: 'drop-shadow(0 0 6px rgba(249,115,22,0.45))' }}
              />
            )}
            {hasStun && (
              <polygon
                points={PONTOS_TILE}
                className="fill-cyan-500/5 stroke-cyan-400/25 stroke-[2.5px] pointer-events-none"
                style={{ filter: 'drop-shadow(0 0 6px rgba(6,182,212,0.35))' }}
              />
            )}
            {hasInvulnerable && (
              <polygon
                points={PONTOS_TILE}
                className="fill-yellow-500/5 stroke-yellow-400/40 stroke-[3px] animate-pulse pointer-events-none"
                style={{ filter: 'drop-shadow(0 0 8px rgba(253,224,71,0.5))' }}
              />
            )}
            {hasSickness && (
              <polygon
                points={PONTOS_TILE}
                className="fill-blue-950/10 stroke-blue-500/15 stroke-[1.5px] pointer-events-none"
              />
            )}
            {isMoveTarget && !unit && (
              <circle r="7" className="fill-emerald-400/60 pointer-events-none">
                {/* SMIL não obedece a regra de CSS que zera animação: sai daqui. */}
                {ANIMACOES_LIGADAS && <animate attributeName="r" values="5;8;5" dur="3s" repeatCount="indefinite" />}
              </circle>
            )}
            {isSpawnTarget && !unit && (
              <circle r="8" className="fill-cyan-400/40 stroke-cyan-300/60 stroke-1 pointer-events-none">
                {ANIMACOES_LIGADAS && <animate attributeName="opacity" values="0.3;0.8;0.3" dur="1.5s" repeatCount="indefinite" />}
              </circle>
            )}
          </g>
        );
      })}
    </g>
  );
};
