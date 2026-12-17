import React, { useCallback, useMemo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  getValidMoveCoordinates, 
  getValidSpawnCoordinates, 
  getValidAttackTargets, 
  getLineOfSight, 
} from 'shared';
import type { GameState, HexCoordinates, Unit } from 'shared';
import { useGameStore } from '../store/gameStore';
import { useZoomPan } from '../hooks/useZoomPan';
import { HexGrid } from './HexGrid';
import { definirOrientacao, orientacaoDoTabuleiro, orientacaoParaCaixa, type Orientacao } from './HexUtils';
import { UnitLayer } from './UnitLayer';
import { SvgDefs, CamadaDeEfeitos } from '../animations';
import { useKeyboardControls } from '../hooks/useKeyboardControls';

export const HexMap: React.FC = () => {
  const { springScale, handlers } = useZoomPan();

  const boardUnits = useGameStore(state => state.boardUnits);
  const selectedHex = useGameStore(state => state.selectedHex);
  const setSelectedHex = useGameStore(state => state.setSelectedHex);
  const setTargetHex = useGameStore(state => state.setTargetHex);
  const setSelectedCard = useGameStore(state => state.setSelectedCard);
  const currentTurnPlayerId = useGameStore(state => state.currentTurnPlayerId);
  
  const attemptPlayCard = useGameStore(state => state.attemptPlayCard);
  const attemptMove = useGameStore(state => state.attemptMove);
  const attemptAttack = useGameStore(state => state.attemptAttack);
  const attemptHeal = useGameStore(state => state.attemptHeal);
  
  const selectedCard = useGameStore(state => state.selectedCard);
  const selectedAbility = useGameStore(state => state.selectedAbility);
  const sandboxMode = useGameStore(state => state.sandboxMode);
  const isInspectMode = useGameStore(state => state.isInspectMode);
  const isPvP = useGameStore(state => state.isPvP);
  const myRole = useGameStore(state => state.myRole);

  const [dragConstraints, setDragConstraints] = useState({ left: -400, right: 400, top: -400, bottom: 400 });

  /**
   * A ORIENTAÇÃO da grade sai da FORMA da caixa, medida — não de um ponto de
   * corte por largura de tela. `orientacaoParaCaixa` compara as duas
   * projeções e devolve a que rende a casa maior ali: em pé no celular
   * (estreito e alto), deitada no desktop (onde falta altura e sobra
   * largura). Um ponto de corte erraria o tablet em pé e a janela estreita.
   *
   * Quem mede é só este componente, e ele re-renderiza a própria subárvore —
   * que é onde vive todo mundo que projeta casa: tabuleiro, peças e efeitos.
   */
  const caixaRef = useRef<HTMLDivElement>(null);
  const [orientacao, setOrientacao] = useState<Orientacao>(orientacaoDoTabuleiro);

  useLayoutEffect(() => {
    const el = caixaRef.current;
    if (!el) return;
    const medir = (largura: number, altura: number) => {
      const nova = orientacaoParaCaixa(largura, altura);
      if (nova === orientacaoDoTabuleiro()) return;
      // A troca é SÍNCRONA no módulo e só depois vira estado: quem lê
      // `hexToPixel` fora de componente (os efeitos) já encontra a nova.
      definirOrientacao(nova);
      setOrientacao(nova);
    };
    medir(el.clientWidth, el.clientHeight);
    if (typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(([entrada]) => {
      const { width, height } = entrada.contentRect;
      medir(width, height);
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    const updateConstraints = () => {
      if (typeof window !== 'undefined') {
        if (window.innerWidth < 768) {
          // Mobile: constraints maiores para permitir exploração do board
          setDragConstraints({ left: -180, right: 180, top: -250, bottom: 250 });
        } else {
          setDragConstraints({ left: -400, right: 400, top: -400, bottom: 400 });
        }
      }
    };
    updateConstraints();
    window.addEventListener('resize', updateConstraints);
    return () => window.removeEventListener('resize', updateConstraints);
  }, []);

  const getUnitAt = useCallback(
    (q: number, r: number) => Object.values(boardUnits).find(u => u.position.q === q && u.position.r === r),
    [boardUnits],
  );

  /**
   * Estado usado só para calcular os realces. Parte do estado REAL do store —
   * antes era um objeto solto com três campos e um `as any`, sem `players` nem
   * `sandboxMode`, então qualquer regra que lesse esses campos falhava calada.
   */
  const buildPreviewState = useCallback((unit: Unit, relaxed: Partial<Unit>): GameState => {
    const base = useGameStore.getState();
    return {
      ...base,
      boardUnits: { ...boardUnits, [unit.id]: { ...unit, ...relaxed } },
      currentTurnPlayerId: unit.playerId,
      currentPhase: 'MAIN_PHASE',
    };
  }, [boardUnits]);

  const validMoves = useMemo(() => {
    if (!selectedHex) return [];
    const unit = getUnitAt(selectedHex.q, selectedHex.r);
    if (!unit) return [];
    if (!sandboxMode && unit.playerId !== currentTurnPlayerId) return [];
    const relaxed = sandboxMode ? { canMove: true, summoningSickness: false } : {};
    return getValidMoveCoordinates(buildPreviewState(unit, relaxed), unit.id, !!selectedAbility);
  }, [selectedHex, currentTurnPlayerId, sandboxMode, selectedAbility, getUnitAt, buildPreviewState]);

  const validAttacks = useMemo(() => {
    if (!selectedHex) return [];
    const unit = getUnitAt(selectedHex.q, selectedHex.r);
    if (!unit) return [];
    if (!sandboxMode && unit.playerId !== currentTurnPlayerId) return [];
    const relaxed = sandboxMode ? { canAttack: true, summoningSickness: false } : {};
    return getValidAttackTargets(buildPreviewState(unit, relaxed), unit.id, !!selectedAbility);
  }, [selectedHex, currentTurnPlayerId, sandboxMode, selectedAbility, getUnitAt, buildPreviewState]);

  const validSpawns = useMemo(() => {
    if (!selectedCard) return [];
    // `boardUnits` vem da assinatura do componente, não de `getState()`: é o
    // tabuleiro que está na tela, e entrar na lista de dependências é o que
    // faz o realce ser recalculado. Antes o cálculo era congelado no instante
    // em que a carta era escolhida e passava a mentir assim que uma unidade
    // nascia, andava ou morria.
    return getValidSpawnCoordinates(
      { ...useGameStore.getState(), boardUnits },
      currentTurnPlayerId,
      selectedCard,
    );
  }, [selectedCard, currentTurnPlayerId, boardUnits]);

  const chargePathHexes = useMemo(() => {
    if ((selectedAbility !== 'choque' && selectedAbility !== 'salto') || !selectedHex) return [];
    const paths: HexCoordinates[] = [];
    validAttacks.forEach(targetPos => {
      const line = getLineOfSight(selectedHex, targetPos);
      for (let i = 1; i < line.length - 1; i++) {
        paths.push(line[i]);
      }
    });
    return paths;
  }, [selectedAbility, selectedHex, validAttacks]);

  // Teclado: o cursor anda e o Enter chama ESTE mesmo handler. Nenhuma regra
  // de jogo mora no atalho — ver `useKeyboardControls`.
  useKeyboardControls((hex) => handleHexClick(hex));

  const handleHexClick = (hex: HexCoordinates) => {
    // O mouse leva o cursor junto, para que trocar de mão não teletransporte
    // o foco do teclado de volta para onde ele estava.
    useGameStore.getState().setCursorHex(hex);

    // Se o modo de inspeção estiver ativo, ignoramos a lógica de combate/movimento
    // e apenas selecionamos o hexágono para ver suas informações.
    if (isInspectMode) {
      setSelectedHex(hex);
      return;
    }

    // Enquanto uma animação está aplicando o estado final, um clique aqui seria
    // calculado sobre o tabuleiro antigo e depois sobrescrito pelo timer.
    if (useGameStore.getState().isResolving) return;

    // No PvP, você só pode interagir no seu turno (a menos que seja inspeção)
    const isMyTurn = isPvP ? (currentTurnPlayerId === myRole) : (currentTurnPlayerId === 'p1');
    if (isPvP && !isMyTurn) return;

    if (selectedCard) {
      // A tentativa vai ao motor de qualquer jeito: quem diz o motivo da
      // recusa é ele, e clique sem resposta é a §3.5.
      attemptPlayCard(selectedCard, hex);
      // Mas se a carta não tem NENHUMA casa válida — sem mana, fora de
      // alcance —, insistir nela só repete a recusa. Aí ela é largada, e o
      // próximo toque volta a valer como seleção de peça. Com casa válida na
      // mesa a carta CONTINUA escolhida, que é o que deixa errar o alvo sem
      // ter de pegá-la de novo.
      if (validSpawns.length === 0) setSelectedCard(null);
      return;
    }
    const clickedUnit = getUnitAt(hex.q, hex.r);
    const selectedUnit = selectedHex ? getUnitAt(selectedHex.q, selectedHex.r) : null;

    if (!selectedHex) {
      if (clickedUnit || sandboxMode) {
        // No PvP, você só pode selecionar suas próprias unidades para agir
        if (isPvP && clickedUnit && clickedUnit.playerId !== myRole) {
          // Permite apenas "ver" a unidade, mas não selecioná-la para movimento (limpamos a seleção se não for sua)
          setSelectedHex(hex);
          return;
        }
        setSelectedHex(hex);
      }
      return;
    }

    if (selectedHex.q === hex.q && selectedHex.r === hex.r) {
      setSelectedHex(null);
      return;
    }

    if (clickedUnit && clickedUnit.playerId === selectedUnit?.playerId) {
      if (selectedUnit?.unitClass === 'Clerigo' && clickedUnit.id !== selectedUnit.id) {
        attemptHeal(selectedUnit.id, clickedUnit.id);
      } else {
        setSelectedHex(hex);
      }
      return;
    }

    if (selectedUnit) {
      if (clickedUnit) {
        if (clickedUnit.playerId !== selectedUnit.playerId) attemptAttack(selectedUnit.id, clickedUnit.id);
      } else {
        if (!selectedAbility || selectedAbility === 'salto') attemptMove(selectedUnit.id, hex);
      }
    } else if (sandboxMode) {
      setSelectedHex(hex);
    }
  };

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-transparent overflow-hidden select-none font-[Inter]">
      {/* A reserva de baixo é a ALTURA DA MÃO (156px, a mesma conta de
          `ALTURA_DA_MAO` no App), não um `pb-24` solto: com 96px o tabuleiro
          ficava centrado numa caixa alta demais e descia 45px abaixo do centro
          óptico entre o HUD e a mão — medido, 143px de vão em cima contra 98
          embaixo. Daí a impressão de espaço desperdiçado no alto. */}
      <motion.div 
        ref={caixaRef}
        className="absolute inset-0 flex items-center justify-center p-2 md:p-20 pt-14 md:pt-20 pb-[156px] md:pb-44 cursor-grab active:cursor-grabbing touch-none select-none"
        {...handlers}
        style={{ scale: springScale }}
        drag
        dragElastic={0.2}
        dragConstraints={dragConstraints}
        // Tocar FORA das casas desfaz a escolha — a carta inclusive. Era só
        // `selectedHex`, e no celular isso era uma armadilha: com uma carta
        // escolhida a mão se esconde (para o tabuleiro aparecer), então não
        // havia onde tocar para largar a carta, e todo toque no tabuleiro
        // virava uma tentativa de invocação recusada. Relatado jogando: "não
        // consigo desselecionar o cavalo e selecionar outra peça".
        onClick={() => { setSelectedHex(null); setTargetHex(null); setSelectedCard(null); }}
      >
        {/* O viewBox acompanha a ORIENTAÇÃO, não o tamanho da tela: deitado
            para a grade deitada, em pé para a grade em pé. Um viewBox na
            forma errada faz o `preserveAspectRatio` ajustar pelo lado que
            não limita, e o ganho da virada se perde inteiro. A margem é
            folga para o realce e a mira, que passam um pouco da casa. */}
        <svg viewBox={orientacao === 'topoChato' ? "-670 -750 1340 1500" : "-700 -650 1400 1300"} className="w-full h-full overflow-visible pointer-events-none">
          <SvgDefs />

          <HexGrid 
            orientacao={orientacao}
            validMoves={validMoves}
            validAttacks={validAttacks}
            validSpawns={validSpawns}
            chargePathHexes={chargePathHexes}
            handleHexClick={handleHexClick}
          />

          <UnitLayer />

          {/*
            TUDO O QUE ACONTECE POR CIMA DO TABULEIRO mora em
            `animations/CamadaDeEfeitos`. Eram quinze ramificações aqui
            dentro, cada uma com o seu componente: o arquivo do CLIQUE
            carregando o desenho de dezoito efeitos.
          */}
          <CamadaDeEfeitos />
        </svg>
      </motion.div>
    </div>
  );
};
