import React from 'react';
import { AnimatePresence } from 'framer-motion';
import type { Unit } from 'shared';
import { useGameStore } from '../store/gameStore';
import { Baque } from './Baque';
import { DanoFlutuante } from './DanoFlutuante';
import { Corte } from './Corte';
import { Projetil } from './Projetil';
import { Conjuracao } from './Conjuracao';
import { VeuDeNevoa } from './VeuDeNevoa';

/**
 * A CAMADA DE EFEITOS: tudo o que acontece POR CIMA do tabuleiro, num lugar só.
 *
 * Eram quinze ramificações dentro do `HexMap`, cada uma com o seu componente e
 * o seu import — e o `HexMap` é o arquivo do CLIQUE, que é onde a regra de
 * interação mora. Efeito é desenho e não tem nada que morar lá.
 *
 * Nada aqui escreve estado de jogo. Esta camada LÊ `animatingUnits`,
 * `dyingUnits` e os campos `active*` do store, que os agendadores de
 * `store/animationActions.ts` ligam e desligam — a separação
 * simulação/apresentação do CLAUDE.md §4, vista do lado do desenho.
 *
 * Também não recebe clique: a camada inteira é `pointer-events-none`, e isso
 * não é detalhe — painel que atravessa o tabuleiro com clique ligado foi o bug
 * que comeu a fileira do Rei do p1 (§4, "painel fixo come clique").
 */
export const CamadaDeEfeitos: React.FC = () => {
  const boardUnits = useGameStore(s => s.boardUnits);
  const dyingUnits = useGameStore(s => s.dyingUnits);
  const animatingUnits = useGameStore(s => s.animatingUnits);
  const impactosVisuais = useGameStore(s => s.impactosVisuais);
  const currentTurnPlayerId = useGameStore(s => s.currentTurnPlayerId);

  // UM campo, e não quinze. Eram quinze seletores aqui e quinze ramos de JSX
  // lá embaixo, para um efeito de cada vez — e cinco deles desenhavam
  // exatamente o mesmo `Conjuracao variante="bencao"`. Ver `EfeitoAtivo` em
  // `store/animationActions.ts`.
  const efeito = useGameStore(s => s.efeitoAtivo);
  // Desestruturado porque dentro de um `.map` o TypeScript perde o
  // estreitamento de `efeito?.desenho.tipo === 'conjuracao'`.
  const desenho = efeito?.desenho;

  /** Vivos e corpos: o alvo de um golpe pode já ter morrido quando o efeito toca. */
  const peca = (id: string): Unit | undefined => boardUnits[id] ?? dyingUnits[id];

  return (
    <AnimatePresence>
      {/* ESTADO EM CURSO — não tem duração, fica enquanto o buff durar. */}
      {Object.values(boardUnits)
        .filter(u => u.buffs.some(b => b.type === 'immune_ranged'))
        .map(u => <VeuDeNevoa key={`nevoa-${u.id}`} unit={u} />)}

      {/* O BAQUE, e o raio que cai na peça: saem de `animatingUnits`. */}
      {Object.entries(animatingUnits).map(([id, tipo]) => {
        const alvo = peca(id);
        if (!alvo) return null;
        if (tipo === 'damaged') return <Baque key={`baque-${id}`} alvo={alvo.position} />;
        if (tipo === 'lightning') return <Conjuracao key={`raio-${id}`} variante="raio" alvo={alvo.position} />;
        return null;
      })}

      {/* DANO FLUTUANTE (`-N`): sobe acima da peça no instante exato do impacto. */}
      {Object.entries(impactosVisuais).map(([id, impacto]) => {
        if (!impacto.atingido || impacto.dano <= 0) return null;
        const alvo = peca(id);
        if (!alvo) return null;
        return <DanoFlutuante key={`dano-${id}-${impacto.dano}`} alvo={alvo.position} dano={impacto.dano} />;
      })}

      {/* O EFEITO EM CURSO — três primitivas, e o mapa diz qual. */}
      {efeito && desenho?.tipo === 'projetil' && efeito.de && (
        <Projetil
          key="efeito-projetil"
          de={efeito.de}
          para={efeito.alvos[0]}
          playerId={efeito.playerId ?? currentTurnPlayerId}
        />
      )}
      {efeito && desenho?.tipo === 'corte' && efeito.de && (
        <Corte
          key={`efeito-corte-${desenho.variante}`}
          de={efeito.de}
          para={efeito.alvos[0]}
          variante={desenho.variante}
          playerId={efeito.playerId ?? currentTurnPlayerId}
        />
      )}
      {efeito && desenho?.tipo === 'conjuracao' && efeito.alvos.map((hex, i) => (
        // A Muralha é a única com várias casas, e por isso `alvos` é lista:
        // antes ela tinha um campo de store só dela (`activeWallFormation`,
        // `HexCoordinates[]`) enquanto as outras oito tinham um campo cada.
        <Conjuracao
          key={`efeito-conjuracao-${hex.q},${hex.r}-${i}`}
          variante={desenho.variante}
          alvo={hex}
          origem={efeito.de}
          duracaoMs={efeito.duracaoMs}
        />
      ))}

    </AnimatePresence>
  );
};
