import React, { useMemo, useState } from 'react';
import { generateHexMap, hexToPixel, HEX_SIZE, GIRO_DO_TABULEIRO } from './HexUtils';
import { BOARD_RADIUS, HexCoordinates } from 'shared';
import { useGameStore } from '../store/gameStore';
import { unidadeDesenhadaEm } from './dyingLayer';
import { ANIMACOES_LIGADAS, PULSO, segundos } from '../art/motion';
import { CHANFRO_TILE, pontosHexagonoChanfrado } from '../art/tokens';
import { varTema } from '../art/tema';
import { pontosSelecao, TRACEJADO_INVOCACAO } from '../art/sinal';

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
const PONTOS_TILE = pontosHexagonoChanfrado(HEX_SIZE, CHANFRO_TILE, GIRO_DO_TABULEIRO);
/** A casa selecionada: o MESMO tile, com o corte aberto. Ver `art/sinal.ts`. */
const PONTOS_SELECAO = pontosSelecao(HEX_SIZE, CHANFRO_TILE, GIRO_DO_TABULEIRO);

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

  /** O que esta casa oferece. Calculado uma vez e lido pelas duas camadas. */
  const estadoDa = (hex: HexCoordinates) => {
    const { unit, ehCorpo } = desenhadaEm(hex.q, hex.r);
    // Com um corpo em cima, a casa não acende. Para o motor ela já está
    // livre — e está mesmo, o clique continua valendo —, mas acender por
    // baixo de um cadáver faz o realce parecer bug. Some junto com ele.
    return {
      unit,
      isSelected: selectedHex?.q === hex.q && selectedHex?.r === hex.r,
      // Cursor de teclado. Desenhado POR CIMA do realce em vez de substituí-lo:
      // quem joga no teclado precisa ver ao mesmo tempo onde está o cursor e
      // o que a casa oferece (movimento, ataque, invocação).
      sobCursor: cursorHex?.q === hex.q && cursorHex?.r === hex.r,
      isMoveTarget: !ehCorpo
        && (((!selectedAbility || selectedAbility === 'salto') && validMoves.some(mv => mv.q === hex.q && mv.r === hex.r))
            || chargePathHexes.some(mv => mv.q === hex.q && mv.r === hex.r)),
      isAttackTarget: !ehCorpo && validAttacks.some(at => at.q === hex.q && at.r === hex.r),
      isSpawnTarget: !ehCorpo && validSpawns.some(mv => mv.q === hex.q && mv.r === hex.r),
      isHovered: hoveredHex?.q === hex.q && hoveredHex?.r === hex.r,
    };
  };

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

      {/*
        CAMADA 1 — A SUPERFÍCIE. Só as faces, e todas antes de qualquer
        realce. É o que permite a camada 2 existir: enquanto face e sinal
        desenhavam juntos por casa, o realce de uma casa era pintado por cima
        pelo TILE da casa seguinte, e metade da mira sumia.
      */}
      {hexes.map((hex) => {
        const { x, y } = hexToPixel(hex);
        const { isHovered } = estadoDa(hex);
        return (
          <g
            key={`face-${hex.q}-${hex.r}`}
            // A casa em coordenada cúbica, no próprio nó: é por ela que o
            // roteiro de navegador clica uma casa nomeada, e o navegador é o
            // árbitro do projeto (§4). Não desenha nada.
            data-casa={`${hex.q},${hex.r}`}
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
          </g>
        );
      })}

      {/*
        CAMADA 2 — O SINAL. Nove cores viraram LATÃO + FORMA; ver `art/sinal.ts`
        e `Design_Visual.md` §7. Vem inteira por cima das 37 faces, nunca no
        lugar delas: casa realçada não perde a superfície.

        ESTADO — veneno, queimadura, atordoamento, invulnerabilidade, enjoo —
        NÃO está aqui. Eram cinco auras coloridas no tile, e eram elas que
        faziam o tabuleiro ter nove cores de sinal ao mesmo tempo. Estado é da
        PEÇA, não da casa: desenha no anel de marcadores dela, com glifo
        próprio (`art/BuffGlyph.tsx`). Antes da 7.3 esse anel desenhava a letra
        "b" para todos os onze estados, e era por isso que a informação
        precisava estar na cor do tile.
      */}
      <g className="pointer-events-none">
        {hexes.map((hex) => {
          const { x, y } = hexToPixel(hex);
          const { unit, isSelected, sobCursor, isMoveTarget, isAttackTarget, isSpawnTarget } = estadoDa(hex);
          const temSinal = isSelected || sobCursor || isAttackTarget
            || (isMoveTarget && !unit) || isSpawnTarget;
          if (!temSinal) return null;

          // Que sinal esta casa está mostrando, legível de fora. É o que deixa
          // o roteiro de navegador conferir REALCE contra o que o motor
          // aceita, que é a divergência da §3.2 vista de perto.
          const realce = [
            isSelected && 'selecao',
            isMoveTarget && !unit && 'movimento',
            isAttackTarget && 'alvo',
            isSpawnTarget && 'invocacao',
          ].filter(Boolean).join(' ');

          return (
            <g
              key={`sinal-${hex.q}-${hex.r}`}
              data-casa={`${hex.q},${hex.r}`}
              data-realce={realce}
              transform={`translate(${x}, ${y})`}
            >
              {/* SELEÇÃO: aro de latão, e o corte da casa se abre. */}
              {isSelected && (
                <polygon
                  points={PONTOS_SELECAO}
                  fill={varTema('destaque')}
                  fillOpacity={0.2}
                  stroke={varTema('destaque')}
                  strokeWidth={7}
                />
              )}

              {/* ALCANCE DE MOVIMENTO: acromático. Aresta acesa e ponto
                  central. Nada de verde — o par verde/vermelho era justamente
                  o que o daltonismo mais comum apaga. */}
              {isMoveTarget && !unit && !isSelected && (
                <>
                  <polygon
                    points={PONTOS_TILE}
                    fill={varTema('texto')}
                    fillOpacity={0.09}
                    stroke={varTema('texto')}
                    strokeOpacity={0.75}
                    strokeWidth={4}
                  />
                  <circle r={11} fill={varTema('texto')} fillOpacity={0.5}>
                    {/* SMIL não obedece a regra de CSS que zera animação. */}
                    {ANIMACOES_LIGADAS && (
                      <animate attributeName="r" values="8;12;8"
                        dur={segundos(PULSO.movimento)} repeatCount="indefinite" />
                    )}
                  </circle>
                </>
              )}

              {/* INVOCAÇÃO: aresta TRACEJADA — "ainda não é seu". */}
              {isSpawnTarget && !unit && !isSelected && (
                <polygon
                  points={PONTOS_TILE}
                  fill="none"
                  stroke={varTema('destaque')}
                  strokeWidth={4}
                  strokeDasharray={TRACEJADO_INVOCACAO}
                />
              )}

              {/* ALVO: a MIRA subiu de camada na 7.14 e é desenhada por
                  `board/CamadaDeMira.tsx`, acima das peças. Aqui ficou só o
                  `data-realce="alvo"` do `<g>` — a leitura de estado continua
                  morando num lugar só, e o desenho foi para onde se vê. A
                  medalha da peça cobria os quatro traços, e alvo é sempre
                  casa ocupada: o sinal existia no DOM e não chegava ao olho. */}

              {/* CURSOR DE TECLADO: aro tracejado fino, por cima de tudo. */}
              {sobCursor && (
                <polygon
                  points={PONTOS_TILE}
                  fill="none"
                  stroke={varTema('destaque')}
                  strokeWidth={4}
                  strokeDasharray="6 7"
                />
              )}
            </g>
          );
        })}
      </g>
    </g>
  );
};
