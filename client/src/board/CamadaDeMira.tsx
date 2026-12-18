import React from 'react';
import type { HexCoordinates } from 'shared';
import { useGameStore } from '../store/gameStore';
import { unidadeDesenhadaEm } from './dyingLayer';
import { ANIMACOES_LIGADAS, OPACIDADE_DA_MIRA, PULSO, segundos } from '../art/motion';
import { CHANFRO_TILE, esmalteDe } from '../art/tokens';
import { varTema } from '../art/tema';
import { tracosDaMira } from '../art/sinal';
import { GIRO_DO_TABULEIRO, HEX_SIZE, hexToPixel } from './HexUtils';

/**
 * A MIRA DO ALVO, numa camada SÓ DELA, acima das peças.
 *
 * Por que não está no `HexGrid` com os outros realces: alvo é a única coisa
 * que o tabuleiro diz sobre uma casa que está sempre OCUPADA — é o inimigo
 * que se pode acertar. Desenhada junto do tile, a medalha da peça (que o
 * `UnitLayer` pinta depois) cobria a mira inteira, e sobrava um fiapo num
 * canto. O sinal existia no DOM, passava nos testes e não chegava ao olho.
 *
 * Então ela sobe de camada e volta para a BORDA da casa (`tracosDaMira` com
 * `AFASTAR` > 1): a medalha é redonda, os cantos do hexágono são justamente
 * o que ela não ocupa. E numa camada própria o tile da casa vizinha não tem
 * mais como pintar por cima — que era o problema da primeira versão.
 *
 * Fica ABAIXO da `CamadaDeEfeitos`: golpe, projétil e conjuração continuam
 * sendo a coisa mais à frente da tela.
 *
 * Quem diz `data-realce="alvo"` continua sendo o `HexGrid`, um lugar só: esta
 * camada é desenho puro, sem atributo de estado e sem clique.
 */
interface Props {
  validAttacks: HexCoordinates[];
  validSpawns: HexCoordinates[];
}

/** Os quatro traços, na borda da casa. Calculado uma vez. */
const MIRA = tracosDaMira(HEX_SIZE, CHANFRO_TILE, GIRO_DO_TABULEIRO);

export const CamadaDeMira: React.FC<Props> = ({ validAttacks, validSpawns }) => {
  const boardUnits = useGameStore(state => state.boardUnits);
  const dyingUnits = useGameStore(state => state.dyingUnits);

  // Casa de carta que caiu sobre peça (feitiço de apoio, artefato) ganha a
  // mesma mira: a pergunta que o jogador faz é a mesma — "nesta eu posso?".
  const alvos = [
    ...validAttacks,
    ...validSpawns.filter(h => unidadeDesenhadaEm(h.q, h.r, boardUnits, dyingUnits).unit),
  ];

  return (
    <g className="pointer-events-none">
      {alvos.map((hex) => {
        const { unit, ehCorpo } = unidadeDesenhadaEm(hex.q, hex.r, boardUnits, dyingUnits);
        // Corpo não é alvo: o motor já tirou o morto do tabuleiro, e acender
        // uma mira sobre o cadáver faz o realce parecer defeito.
        if (ehCorpo) return null;
        const { x, y } = hexToPixel(hex);
        return (
          <g key={`mira-${hex.q}-${hex.r}`} transform={`translate(${x}, ${y})`}>
            {MIRA.map((t, i) => (
              <line
                key={i}
                x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2}
                // A cor continua sendo a do DONO do alvo: hostilidade é a
                // FORMA (os quatro traços), e o matiz segue dizendo uma coisa
                // só. Ver `art/sinal.ts` e `Design_Visual.md` §7.
                stroke={unit ? esmalteDe(unit.playerId).base : varTema('destaque')}
                strokeWidth={11}
                strokeLinecap="round"
                opacity={OPACIDADE_DA_MIRA.topo}
              >
                {/* A RESPIRAÇÃO. SMIL, porque a regra de CSS que zera animação
                    não o alcança — daí o guarda explícito, igual ao ponto do
                    alcance de movimento. E ela esmaece até 0,55, nunca até
                    zero: são várias casas ao mesmo tempo, e um sinal que some
                    metade do tempo some justo quando se olha para ele. */}
                {ANIMACOES_LIGADAS && (
                  <animate
                    attributeName="opacity"
                    values={`${OPACIDADE_DA_MIRA.topo};${OPACIDADE_DA_MIRA.fundo};${OPACIDADE_DA_MIRA.topo}`}
                    dur={segundos(PULSO.mira)}
                    repeatCount="indefinite"
                  />
                )}
              </line>
            ))}
          </g>
        );
      })}
    </g>
  );
};
