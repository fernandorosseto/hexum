import React from 'react';
import { motion } from 'framer-motion';
import type { Unit } from 'shared';
import { HEX_SIZE } from '../board/HexUtils';
import { EstruturaGlyph } from '../art/UnitGlyph';
import { entradaDePeca } from '../art/motion';
import { esmalteDe, PEDRA, sombraDePeca } from '../art/tokens';
import { MarcaVida } from '../art/Marca';
import { temaAtual } from '../art/tema';
import { AroEntalhado } from '../art/AroEntalhado';
import { aroEhEntalhado } from '../art/aro';
import { Lampejo } from '../animations/Lampejo';

interface Props {
  unit: Unit;
  isSelected?: boolean;
  animClass?: string;
  danificado?: boolean;
  hpExibido?: number;
  recuoStyle?: React.CSSProperties;
}

export const StructureSprite: React.FC<Props> = ({ unit, isSelected, animClass, danificado, hpExibido, recuoStyle }) => {
  
  // Tamanho proporcional baseado no HEX_SIZE do mapa
  const size = HEX_SIZE * 2.2;
  const x = -size / 2;
  // Shift ligeiramente para cima para dar o efeito 3D de elevação a partir da base do hexágono
  const y = -size * 0.58; 

  const esmalte = esmalteDe(unit.playerId);
  // A Muralha não tem medalha — o glifo é desenhado direto, em tamanho de
  // casa. Sem aro, o dono dela voltava a ser só matiz. Então ela ganha um
  // PLINTO: o disco em que a peça se apoia, liso no p1 e com os mesmos seis
  // dentes no p2. Achatado em Y porque é visto de viés, como a sombra.
  const entalhado = aroEhEntalhado(unit.playerId);
  const raioDoPlinto = HEX_SIZE * 0.68;
  const espessuraDoPlinto = HEX_SIZE * 0.055;

  // Mesma regra do `UnitSprite`: só a SELEÇÃO acende, e acende em latão. O
  // clarão verde/vermelho de "é alvo" saiu — quem diz isso é a mira no tile
  // (`art/sinal.ts`), na cor do dono do alvo.
  const filterGlow = isSelected
    ? `${sombraDePeca()} drop-shadow(0px 0px 18px ${temaAtual().destaque}99)`
    : sombraDePeca();

  return (
    <motion.g 
      {...entradaDePeca}
      data-unit-id={unit.id}
      className="pointer-events-none"
      style={{ filter: filterGlow }}
    >
      {/* Sombra de projeção suave no chão do tabuleiro */}
      <ellipse 
        cx="0" 
        cy={HEX_SIZE * 0.25} 
        rx={HEX_SIZE * 0.7} 
        ry={HEX_SIZE * 0.35} 
        fill={PEDRA[900]}
        fillOpacity={0.45}
        filter="blur(8px)" 
      />

      <g transform={`translate(0, ${HEX_SIZE * 0.25}) scale(1, 0.34)`}>
        {entalhado ? (
          <AroEntalhado raio={raioDoPlinto} cor={esmalte.claro} espessura={espessuraDoPlinto / 0.34} />
        ) : (
          <circle
            cx="0" cy="0" r={raioDoPlinto}
            fill="none" stroke={esmalte.claro} strokeWidth={espessuraDoPlinto / 0.34}
            data-aro="liso"
          />
        )}
      </g>

      {/*
        A Muralha era um PNG de 6,4 MB — sozinho, um terço do `dist/`. Virou
        glifo vetorial, recolorido pelo esmalte do dono. Ver `Design_Visual.md`.
      */}
      <g className={animClass || ''} style={recuoStyle}>
        <g transform={`translate(${x}, ${y})`} color={esmalte.claro}>
          <EstruturaGlyph size={size} />
        </g>

        {/* Lampejo branco no instante do dano (acima do glifo, abaixo do HP). */}
        {danificado && <Lampejo forma="estrutura" x={x} y={y} size={size} />}
      </g>

      {/* HP da Muralha, no rodapé. A marca é desenho (`art/Marca.tsx`), não o
          emoji ♥, que sai colorido numa fonte e preto em outra. */}
      <g transform={`translate(${-HEX_SIZE * 0.22}, ${HEX_SIZE * 0.28})`} style={{ color: PEDRA[50] }}>
        <MarcaVida size={HEX_SIZE * 0.22} />
      </g>
      <text
        x={HEX_SIZE * 0.08}
        y={HEX_SIZE * 0.45}
        fontSize={HEX_SIZE * 0.23}
        fontWeight="900"
        textAnchor="middle"
        fill={PEDRA[50]}
      >
        {hpExibido ?? unit.hp}
      </text>
    </motion.g>
  );
};
