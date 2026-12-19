import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { hexToPixel } from './HexUtils';
import { getHexDistance, getLineOfSight, isLine } from 'shared';
import { useGameStore } from '../store/gameStore';
import { UnitSprite } from './UnitSprite';
import { unidadesParaDesenhar } from './dyingLayer';
import { marchaDePeca, quedaDeCorpo } from '../art/motion';

/**
 * `validAttacks` e `validSpawns` saíram das props na 7.3. Eles só serviam para
 * decidir a cor do clarão de "é alvo" NA PEÇA, e esse clarão virou a mira no
 * tile — que o `HexGrid` desenha, porque alvo é propriedade da CASA.
 */
export const UnitLayer: React.FC = () => {
  const boardUnits = useGameStore(state => state.boardUnits);
  const selectedHex = useGameStore(state => state.selectedHex);
  const animatingUnits = useGameStore(state => state.animatingUnits);
  // A inclinação da peça durante o golpe de haste. Saía de `activeThrust`,
  // um dos quinze campos `active*`; hoje o efeito é um só e diz QUEM golpeia
  // (`autorId`) e com que traço (`desenho.variante`).
  const efeito = useGameStore(state => state.efeitoAtivo);
  const golpeDeHaste =
    efeito && efeito.desenho.tipo === 'corte' && efeito.desenho.variante === 'haste'
      ? efeito
      : null;
  const dyingUnits = useGameStore(state => state.dyingUnits);
  const impactosVisuais = useGameStore(state => state.impactosVisuais);
  // A MARCHA. O vfx do lance diz de onde a peça saiu, e é a única coisa que
  // falta: a posição de chegada já está em `boardUnits` (o estado é final
  // quando o wrapper volta, §4). Sem a origem não dá para andar casa por casa,
  // só para interpolar de ponta a ponta — que é exatamente o que lia como
  // salto no Cavaleiro, a peça que anda mais de uma casa.
  const vfx = useGameStore(state => state.lastActionVfx);
  const marcha = vfx?.type === 'MOVE' && vfx.sourcePos && vfx.targetPos
    ? vfx
    : null;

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
        const isThrusting = golpeDeHaste?.autorId === unit.id;
        let thrustOffset = { x: 0, y: 0 };
        let thrustDistance = 0;
        let thrustAngle = 0;

        if (isThrusting && golpeDeHaste) {
          const targetPx = hexToPixel(golpeDeHaste.alvos[0]);
          const dx = targetPx.x - x;
          const dy = targetPx.y - y;
          thrustOffset = { x: dx * 0.05, y: dy * 0.05 };
          thrustDistance = Math.hypot(dx, dy);
          thrustAngle = Math.atan2(dy, dx) * (180 / Math.PI);
        }

        // Anda casa por casa só quem acabou de andar MAIS de uma, e em linha
        // reta — o percurso de `getLineOfSight` só é o caminho de verdade
        // quando a direção é uma das seis. Qualquer outro lance cai na mola
        // de sempre.
        const euMarcho =
          marcha && marcha.sourceId === unit.id && !dyingUnits[unit.id]
            && isLine(marcha.sourcePos!, marcha.targetPos!)
            && getHexDistance(marcha.sourcePos!, marcha.targetPos!) > 1
            && marcha.targetPos!.q === unit.position.q
            && marcha.targetPos!.r === unit.position.r
            ? marchaDePeca(getLineOfSight(marcha.sourcePos!, marcha.targetPos!).map(hexToPixel))
            : null;

        // O corpo só começa a tombar quando o golpe ou feitiço realmente toca a peça.
        const impactoDaPeca = impactosVisuais?.[unit.id];
        const caindo = Boolean(dyingUnits[unit.id]) && !(impactoDaPeca && !impactoDaPeca.atingido);

        return (
          <motion.g 
            key={`unit-group-${unit.id}`} 
            // A PEÇA, legível de fora: casa, dono e classe no próprio nó. É o
            // que deixa um roteiro de navegador ler o tabuleiro e clicar uma
            // peça nomeada, e o navegador é o árbitro (§4). Não desenha nada.
            data-casa={`${unit.position.q},${unit.position.r}`}
            data-dono={unit.playerId}
            data-classe={unit.unitClass}
            // O CORPO também se diz no nó: o motor já tirou o morto do
            // tabuleiro e isto aqui é a camada de vista segurando-o até a
            // queda acabar. Sem a marca, um roteiro não distingue peça de
            // cadáver — e a 7.7 precisa justamente medir a queda.
            data-corpo={dyingUnits[unit.id] ? '1' : undefined}
            initial={false}
            animate={euMarcho && !isThrusting ? {
              x: euMarcho.x,
              y: euMarcho.y,
            } : { 
              x: x + thrustOffset.x, 
              y: y + thrustOffset.y 
            }}
            transition={isThrusting ? {
              duration: 0.15,
              repeat: 1,
              repeatType: "reverse",
              ease: "easeOut"
            } : euMarcho ? euMarcho.transition
              : { type: 'spring', stiffness: 300, damping: 30 }}
            className="pointer-events-none"
          >
            {/*
              A QUEDA mora numa camada de dentro, não na de fora: a de fora
              carrega a POSIÇÃO da peça (`x`/`y`, e a estocada), e escrever
              `scale`/`rotate` ali brigaria com ela. Aqui o corpo tomba e
              afunda, e quem o segura na tela até o fim é `dyingUnits`.
              Sem isto o morto ficava de pé, inteiro, e sumia de um quadro
              para o outro — medido em quadro congelado no navegador.
            */}
            <motion.g
              // A TROCA DE `key` É O QUE FAZ A QUEDA EXISTIR. Este grupo já
              // está montado desde que a peça era viva, e o `initial` do
              // framer-motion só vale na MONTAGEM: sem remontar, ele escreve
              // o alvo direto no nó (no SVG, `opacity="0"` como ATRIBUTO) e o
              // corpo some no primeiro quadro, com o tombo rodando invisível.
              // Medido em quadro congelado no navegador — o atributo estava lá.
              key={caindo ? 'corpo' : 'vivo'}
              {...(caindo ? quedaDeCorpo : {})}
            >
              <UnitSprite 
                unit={unit} 
                isSelected={isSelected} 
                animation={isThrusting ? 'attacking' : animatingUnits[unit.id]}
                thrustTarget={isThrusting ? golpeDeHaste!.alvos[0] : undefined}
                thrustDistance={isThrusting ? thrustDistance : undefined}
                thrustAngle={isThrusting ? thrustAngle : undefined}
              />
            </motion.g>
          </motion.g>
        );
      })}
    </g>
  );
};
