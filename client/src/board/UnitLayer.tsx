import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { hexToPixel } from './HexUtils';
import { useGameStore } from '../store/gameStore';
import { UnitSprite } from './UnitSprite';
import { unidadesParaDesenhar } from './dyingLayer';

/**
 * `validAttacks` e `validSpawns` saíram das props na 7.3. Eles só serviam para
 * decidir a cor do clarão de "é alvo" NA PEÇA, e esse clarão virou a mira no
 * tile — que o `HexGrid` desenha, porque alvo é propriedade da CASA.
 */
export const UnitLayer: React.FC = () => {
  const boardUnits = useGameStore(state => state.boardUnits);
  const selectedHex = useGameStore(state => state.selectedHex);
  const animatingUnits = useGameStore(state => state.animatingUnits);
  const activeThrust = useGameStore(state => state.activeThrust);
  const dyingUnits = useGameStore(state => state.dyingUnits);

  const sortedUnits = useMemo(() => {
    // Ordenação por Y decrescente (do rodapé para o topo do tabuleiro): os
    // elementos de cima são pintados por último, senão o badge inferior de uma
    // unidade fica encoberto pelo tile de baixo.
    //
    // Os corpos entram junto. O motor já tirou o morto de `boardUnits` no
    // instante do golpe; se esta camada lesse só os vivos, o sprite sumiria
    // antes da animação de morte acabar.
    return unidadesParaDesenhar(boardUnits, dyingUnits, u => hexToPixel(u.position).y);
  }, [boardUnits, dyingUnits]);

  return (
    <g>
      {sortedUnits.map((unit) => {
        const { x, y } = hexToPixel(unit.position);
        const isSelected = selectedHex?.q === unit.position.q && selectedHex?.r === unit.position.r;
        // "Esta casa é alvo" deixou de ser pintado na PEÇA na 7.3: quem diz
        // isso é a mira no tile (`HexGrid` + `art/sinal.ts`), na cor do dono do
        // alvo. Com isso foram embora o par vermelho/verde e a lista de
        // feitiços de apoio que existia só para escolher entre os dois.
        const isThrusting = activeThrust?.attackerId === unit.id;
        let thrustOffset = { x: 0, y: 0 };
        let thrustDistance = 0;
        let thrustAngle = 0;

        if (isThrusting && activeThrust) {
          const targetPx = hexToPixel(activeThrust.target);
          const dx = targetPx.x - x;
          const dy = targetPx.y - y;
          thrustOffset = { x: dx * 0.05, y: dy * 0.05 };
          thrustDistance = Math.hypot(dx, dy);
          thrustAngle = Math.atan2(dy, dx) * (180 / Math.PI);
        }

        return (
          <motion.g 
            key={`unit-group-${unit.id}`} 
            // A PEÇA, legível de fora: casa, dono e classe no próprio nó. É o
            // que deixa um roteiro de navegador ler o tabuleiro e clicar uma
            // peça nomeada, e o navegador é o árbitro (§4). Não desenha nada.
            data-casa={`${unit.position.q},${unit.position.r}`}
            data-dono={unit.playerId}
            data-classe={unit.unitClass}
            initial={false}
            animate={{ 
              x: x + thrustOffset.x, 
              y: y + thrustOffset.y 
            }}
            transition={isThrusting ? {
              duration: 0.15,
              repeat: 1,
              repeatType: "reverse",
              ease: "easeOut"
            } : { type: 'spring', stiffness: 300, damping: 30 }}
            className="pointer-events-none"
          >
            <UnitSprite 
              unit={unit} 
              isSelected={isSelected} 
              animation={isThrusting ? 'attacking' : animatingUnits[unit.id]}
              thrustTarget={isThrusting ? activeThrust!.target : undefined}
              thrustDistance={isThrusting ? thrustDistance : undefined}
              thrustAngle={isThrusting ? thrustAngle : undefined}
            />
          </motion.g>
        );
      })}
    </g>
  );
};
