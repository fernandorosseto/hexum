/** @vitest-environment jsdom */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useGameStore } from './gameStore';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';
import { setRng, resetRng } from 'shared/src/rng';

/**
 * A COREOGRAFIA FICA LIGADA AQUI DE PROPÓSITO.
 *
 * O jogo está com `ANIMACOES_LIGADAS = false` enquanto a animação é
 * redesenhada (ver `art/motion.ts`), mas estes testes são a rede que impede a
 * volta do bug mais caro do projeto — a animação sendo dona do estado de jogo.
 * Apagá-los junto com a animação seria perder a rede exatamente quando ela vai
 * ser mais necessária: na hora de religar. Então o módulo entra mockado.
 */
vi.mock('../art/motion', async (original) => ({
  ...(await original<typeof import('../art/motion')>()),
  ANIMACOES_LIGADAS: true,
}));

/**
 * SEPARAÇÃO SIMULAÇÃO / APRESENTAÇÃO
 *
 * O contrato que estes testes trancam: quando um wrapper volta, o estado de
 * jogo JÁ É FINAL. A animação é desenho — pode ser cortada, atrasada ou
 * cancelada sem que nada de regra mude.
 *
 * Antes era o contrário: o wrapper guardava o estado final num `setTimeout` e
 * a animação o escrevia lá na frente. Enquanto a janela estava aberta o
 * tabuleiro mentia, e qualquer ação nova cancelava a escrita — o golpe
 * simplesmente não acontecia, com a ação do atacante já gasta. Era assim que
 * todo ataque da IA sumia.
 */
describe('separação simulação / apresentação', () => {
  // Fotografia do que é ESTADO DE JOGO. Nada daqui pode mudar depois que os
  // timers de animação disparam.
  const fotoDeJogo = () => {
    const s = useGameStore.getState();
    return JSON.stringify({
      boardUnits: s.boardUnits,
      players: s.players,
      currentPhase: s.currentPhase,
      currentTurnPlayerId: s.currentTurnPlayerId,
      winner: s.winner,
      winReason: s.winReason,
    });
  };

  const montaTabuleiro = (over: Parameters<typeof makeState>[1] = {}) => {
    const base = makeState([
      makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: hex(0, 0) }),
      makeUnit({ id: 'outro', playerId: 'p1', unitClass: 'Cavaleiro', position: hex(0, 2) }),
      makeUnit({ id: 'alvo', playerId: 'p2', unitClass: 'Lanceiro', hp: 1, maxHp: 5, position: hex(1, 0) }),
      makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(3, -3) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(-3, 3) }),
    ], over);
    useGameStore.setState({
      ...base, isPvP: false, myRole: null, isVsAI: false, sandboxMode: false,
      actionSeq: 0, isResolving: false, isAiThinking: false,
      isTimerRunning: false, clockSince: null, dyingUnits: {},
    });
  };

  beforeEach(() => {
    // Procs e ids sorteados deixariam o teste instável; o que se mede aqui é
    // QUANDO o estado muda, não o resultado do dado.
    setRng(() => 0.999);
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    vi.useFakeTimers();
    montaTabuleiro();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetRng();
  });

  describe('ataque', () => {
    it('a morte do alvo é final assim que o wrapper volta, sem esperar animação', () => {
      useGameStore.getState().attemptAttack('cav', 'alvo');

      // Nenhum timer rodou ainda.
      expect(useGameStore.getState().boardUnits['alvo']).toBeUndefined();
      expect(useGameStore.getState().isResolving).toBe(true);
    });

    it('o dano é final assim que o wrapper volta', () => {
      useGameStore.setState({
        boardUnits: {
          ...useGameStore.getState().boardUnits,
          alvo: makeUnit({ id: 'alvo', playerId: 'p2', unitClass: 'Lanceiro', hp: 9, maxHp: 9, position: hex(1, 0) }),
        },
      });

      useGameStore.getState().attemptAttack('cav', 'alvo');
      expect(useGameStore.getState().boardUnits['alvo'].hp).toBeLessThan(9);
    });

    it('os timers da animação não mexem em nada de jogo', () => {
      useGameStore.getState().attemptAttack('cav', 'alvo');
      const antes = fotoDeJogo();

      vi.runAllTimers();

      expect(fotoDeJogo()).toBe(antes);
      expect(useGameStore.getState().isResolving).toBe(false);
    });

    it('o corpo fica na camada de vista e some ao fim da animação', () => {
      useGameStore.getState().attemptAttack('cav', 'alvo');

      // O motor já tirou do tabuleiro; o desenho ainda tem o corpo, com a
      // vida zerada — é o que o tabuleiro mostrava antes, quando o morto
      // ficava em `boardUnits` com hp 0 até a animação acabar.
      expect(useGameStore.getState().boardUnits['alvo']).toBeUndefined();
      expect(useGameStore.getState().dyingUnits['alvo']?.position).toEqual(hex(1, 0));
      expect(useGameStore.getState().dyingUnits['alvo']?.hp).toBe(0);

      vi.runAllTimers();
      expect(useGameStore.getState().dyingUnits).toEqual({});
    });

    it('uma ação dentro da janela da animação não desfaz o ataque anterior', () => {
      // ESTE era o bug. `beginAction` invalida os callbacks da ação anterior:
      // com o estado final agendado no timer, a segunda ação apagava a
      // primeira e o ataque nunca chegava ao tabuleiro.
      useGameStore.getState().attemptAttack('cav', 'alvo');
      expect(useGameStore.getState().boardUnits['alvo']).toBeUndefined();

      useGameStore.setState({ isResolving: false });   // a UI só trava o clique humano
      // (0,2) -> (-1,0) é o L longo: três casas, fora de linha. O Cavaleiro
      // deixou de andar em linha reta na 7.10 e saiu do L curto na 7.12.
      useGameStore.getState().attemptMove('outro', hex(-1, 0));
      vi.runAllTimers();

      expect(useGameStore.getState().boardUnits['alvo']).toBeUndefined();
      expect(useGameStore.getState().boardUnits['outro'].position).toEqual(hex(-1, 0));
    });

    it('a vitória por morte do Rei também é imediata', () => {
      montaTabuleiro();
      useGameStore.setState({
        boardUnits: {
          ...useGameStore.getState().boardUnits,
          k2: makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', hp: 1, maxHp: 10, position: hex(1, 0) }),
          alvo: makeUnit({ id: 'alvo', playerId: 'p2', unitClass: 'Lanceiro', position: hex(-3, 3) }),
        },
      });

      useGameStore.getState().attemptAttack('cav', 'k2');

      expect(useGameStore.getState().currentPhase).toBe('GAME_OVER');
      expect(useGameStore.getState().winner).toBe('p1');

      const antes = fotoDeJogo();
      vi.runAllTimers();
      expect(fotoDeJogo()).toBe(antes);
    });
  });

  describe('feitiço', () => {
    const comRaio = () => {
      montaTabuleiro();
      const s = useGameStore.getState();
      useGameStore.setState({
        players: { ...s.players, p1: { ...s.players.p1, hand: ['spl_raio'], mana: 9 } },
        boardUnits: {
          ...s.boardUnits,
          alvo: makeUnit({ id: 'alvo', playerId: 'p2', unitClass: 'Lanceiro', hp: 6, maxHp: 6, position: hex(1, 0) }),
        },
      });
    };

    it('o efeito entra no estado antes da animação, não depois', () => {
      comRaio();
      useGameStore.getState().attemptPlayCard('spl_raio', hex(1, 0));

      // Raio causa 2 de dano no alvo. O tabuleiro já tem que refletir isso.
      expect(useGameStore.getState().boardUnits['alvo'].hp).toBe(4);
      expect(useGameStore.getState().players.p1.hand).not.toContain('spl_raio');
      expect(useGameStore.getState().isResolving).toBe(true);
    });

    it('os timers da animação do feitiço não mexem em nada de jogo', () => {
      comRaio();
      useGameStore.getState().attemptPlayCard('spl_raio', hex(1, 0));
      const antes = fotoDeJogo();

      vi.runAllTimers();

      expect(fotoDeJogo()).toBe(antes);
      expect(useGameStore.getState().isResolving).toBe(false);
      expect(useGameStore.getState().efeitoAtivo).toBeNull();
    });

    it('a morte pelo feitiço é imediata e o corpo fica só na camada de vista', () => {
      comRaio();
      useGameStore.setState({
        boardUnits: {
          ...useGameStore.getState().boardUnits,
          alvo: makeUnit({ id: 'alvo', playerId: 'p2', unitClass: 'Lanceiro', hp: 1, maxHp: 6, position: hex(1, 0) }),
        },
      });

      useGameStore.getState().attemptPlayCard('spl_raio', hex(1, 0));

      expect(useGameStore.getState().boardUnits['alvo']).toBeUndefined();
      expect(useGameStore.getState().dyingUnits['alvo']?.position).toEqual(hex(1, 0));
      expect(useGameStore.getState().dyingUnits['alvo']?.hp).toBe(0);

      vi.runAllTimers();
      expect(useGameStore.getState().dyingUnits).toEqual({});
    });
  });

  it('uma ação nova limpa o corpo da anterior, mesmo sem o timer disparar', () => {
    // Quem limpa `dyingUnits` é o `setTimeout` da animação, pelo `set`
    // protegido: numa ação superada ele nunca dispara. Sem a limpeza do
    // `beginAction`, o corpo ficaria na tela para sempre.
    useGameStore.getState().attemptAttack('cav', 'alvo');
    expect(useGameStore.getState().dyingUnits['alvo']).toBeDefined();

    useGameStore.setState({ isResolving: false });
    useGameStore.getState().attemptMove('outro', hex(0, 1));

    expect(useGameStore.getState().dyingUnits).toEqual({});
  });
});
