import React from 'react';
import { motion } from 'framer-motion';
import type { UnitClass } from 'shared';
import { ANIMACOES_LIGADAS, DURACAO, SUAVIZACAO, tempo } from '../art/motion';
import { PEDRA } from '../art/tokens';
import { caminhoDoAroEntalhado } from '../art/aro';
import { EstruturaGlyph, UnitGlyph } from '../art/UnitGlyph';

/**
 * O LAMPEJO: o clarão branco ("hit flash") na própria peça no instante do dano.
 *
 * Acromático (`PEDRA[50]` com contorno e silhueta invertida em `PEDRA[900]`):
 * sem inventar cor nem invadir o vermelho do p2, e sem deixar a peça "sumir"
 * sobre o tabuleiro claro (que também usa `PEDRA[50]`). O flash segura o
 * negativo nítido na abertura do impacto e sai seco, evitando o estágio
 * intermediário lavado ("rosa pastel") sobre peças do p2.
 *
 * Cobre tanto medalhas (lisa no p1 e entalhada no p2) quanto estruturas
 * (Muralha), sempre em sincronia com o recuo (`animate-baque`), abaixo dos
 * badges de ATK/HP.
 */
export type LampejoProps =
  | {
      forma: 'medalha';
      raio: number;
      espessura: number;
      entalhado?: boolean;
      unitClass: UnitClass;
      glifoLado: number;
    }
  | {
      forma: 'estrutura';
      x: number;
      y: number;
      size: number;
    };

export const Lampejo: React.FC<LampejoProps> = (props) => {
  if (!ANIMACOES_LIGADAS) return null;

  return (
    <motion.g
      className="pointer-events-none"
      data-efeito="lampejo"
      data-variante={props.forma}
      initial={{ opacity: 1 }}
      animate={{ opacity: [1, 1, 0] }}
      transition={{
        duration: tempo(DURACAO.impacto * 0.78),
        ease: SUAVIZACAO.golpe,
        times: [0, 0.45, 1],
      }}
    >
      {props.forma === 'medalha' ? (
        <>
          {props.entalhado ? (
            <path
              d={caminhoDoAroEntalhado(props.raio)}
              fill={PEDRA[50]}
              stroke={PEDRA[900]}
              strokeWidth={props.espessura}
              strokeLinejoin="round"
            />
          ) : (
            <circle
              cx="0"
              cy="0"
              r={props.raio}
              fill={PEDRA[50]}
              stroke={PEDRA[900]}
              strokeWidth={props.espessura}
            />
          )}
          {/* Silhueta invertida em pedra escura: a classe continua legível no pico do clarão. */}
          <g
            transform={`translate(${-props.glifoLado / 2}, ${-props.glifoLado / 2})`}
            color={PEDRA[900]}
          >
            <UnitGlyph unitClass={props.unitClass} size={props.glifoLado} />
          </g>
        </>
      ) : (
        <>
          {/* Contorno escuro sob a muralha clara para não se fundir ao tile claro. */}
          <g
            transform={`translate(${props.x - props.size * 0.02}, ${props.y - props.size * 0.02}) scale(1.04)`}
            color={PEDRA[900]}
          >
            <EstruturaGlyph size={props.size} />
          </g>
          <g transform={`translate(${props.x}, ${props.y})`} color={PEDRA[50]}>
            <EstruturaGlyph size={props.size} />
          </g>
        </>
      )}
    </motion.g>
  );
};
