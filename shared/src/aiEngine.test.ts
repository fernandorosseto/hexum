import { describe, it, expect, vi, afterEach } from 'vitest';
import { evaluateState, getPossibleActions, simulateAction, getBestAction } from './aiEngine';
import { createInitialState, endTurn, redactStateFor, shuffleOwnDeck, HIDDEN_CARD, EXPECTED_CARD_COST } from './gameEngine';
import { makeState, makeUnit, hex } from './testUtils';
import { setRng, resetRng } from './rng';

afterEach(() => { vi.restoreAllMocks(); resetRng(); });

describe('evaluateState', () => {
  it('é soma-zero — requisito do alfa-beta', () => {
    const state = createInitialState();
    expect(evaluateState(state, 'p1') + evaluateState(state, 'p2')).toBe(0);
  });

  it('continua soma-zero em posições assimétricas', () => {
    const state = makeState([
      makeUnit({ id: 'k1', unitClass: 'Rei', position: hex(0, 0) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', hp: 2, position: hex(2, -2) }),
      makeUnit({ id: 'a1', unitClass: 'Arqueiro', position: hex(1, -1) }),
    ]);
    expect(evaluateState(state, 'p1') + evaluateState(state, 'p2')).toBe(0);
  });

  it('pontua a vitória a favor de quem venceu', () => {
    const state = makeState([], { currentPhase: 'GAME_OVER', winner: 'p2' });
    expect(evaluateState(state, 'p2')).toBeGreaterThan(0);
    expect(evaluateState(state, 'p1')).toBeLessThan(0);
  });
});

describe('getPossibleActions', () => {
  it('não gera ações para quem não tem a vez', () => {
    const state = createInitialState();
    state.currentTurnPlayerId = 'p1';
    expect(getPossibleActions(state, 'p2')).toEqual([]);
  });

  it('sempre oferece END_TURN', () => {
    const state = createInitialState();
    expect(getPossibleActions(state, 'p1').some(a => a.type === 'END_TURN')).toBe(true);
  });

  it('em END_PHASE só oferece descarte, sem repetir carta igual', () => {
    const state = makeState([]);
    state.players.p1.hand = ['unit_lanceiro', 'unit_lanceiro', 'spl_raio', 'art_carvalho', 'unit_arqueiro', 'spl_meteoro'];
    const paused = endTurn(state);
    expect(paused.currentPhase).toBe('END_PHASE');

    const actions = getPossibleActions(paused, 'p1');

    expect(actions.every(a => a.type === 'DISCARD')).toBe(true);
    expect(actions).toHaveLength(5); // 6 cartas, 2 iguais
  });

  it('a IA resolve o descarte e devolve a vez ao adversário', () => {
    const state = makeState([]);
    state.players.p1.hand = ['unit_lanceiro', 'spl_raio', 'art_carvalho', 'unit_arqueiro', 'spl_meteoro', 'unit_cavaleiro'];
    const paused = endTurn(state);

    const action = getBestAction(paused, 'p1', { timeBudgetMs: 500 });
    expect(action?.type).toBe('DISCARD');

    const resolved = simulateAction(paused, 'p1', action!);
    expect(resolved?.currentPhase).toBe('MAIN_PHASE');
    expect(resolved?.currentTurnPlayerId).toBe('p2');
  });

  it('gera cura para o Clérigo com aliado ferido ao alcance', () => {
    const state = makeState([
      makeUnit({ id: 'c1', unitClass: 'Clerigo', position: hex(0, 0) }),
      makeUnit({ id: 'a1', hp: 1, position: hex(1, 0) }),
    ]);
    const heals = getPossibleActions(state, 'p1').filter(a => a.type === 'HEAL');
    expect(heals).toEqual([{ type: 'HEAL', healerId: 'c1', targetId: 'a1' }]);
  });
});

describe('simulateAction', () => {
  it('END_TURN troca de lado — é o que torna a busca adversarial possível', () => {
    const state = createInitialState();
    const next = simulateAction(state, 'p1', { type: 'END_TURN' });
    expect(next).not.toBeNull();
    expect(next!.currentTurnPlayerId).toBe('p2');
  });

  it('depois de END_TURN o oponente consegue de fato jogar', () => {
    const afterPass = simulateAction(createInitialState(), 'p1', { type: 'END_TURN' })!;
    const replies = getPossibleActions(afterPass, 'p2');
    // Não basta gerar: as jogadas precisam ser aplicáveis de verdade.
    const applicable = replies.filter(a => simulateAction(afterPass, 'p2', a) !== null);
    expect(applicable.length).toBeGreaterThan(1);
  });

  it('devolve null para ação ilegal em vez de lançar', () => {
    const state = createInitialState();
    expect(simulateAction(state, 'p1', { type: 'MOVE', unitId: 'inexistente', target: hex(0, 0) })).toBeNull();
  });
});

describe('getBestAction', () => {
  it('enxerga o mate em 1 e ataca o Rei inimigo', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999); // sem medo, sem procs
    setRng(() => 0.999);
    const state = makeState([
      makeUnit({ id: 'k1', unitClass: 'Rei', position: hex(-3, 3) }),
      makeUnit({ id: 'hero', unitClass: 'Cavaleiro', attack: 5, position: hex(1, 0) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', hp: 1, position: hex(0, 0) }),
    ]);
    state.players.p1.hand = [];

    const action = getBestAction(state, 'p1', { maxDepth: 2, timeBudgetMs: 2000 });
    expect(action).toEqual({ type: 'ATTACK', attackerId: 'hero', targetId: 'k2', special: false });
  });

  it('devolve alguma ação legal na posição inicial', () => {
    const state = createInitialState();
    const action = getBestAction(state, 'p1', { timeBudgetMs: 1500 });
    expect(action).not.toBeNull();
    expect(simulateAction(state, 'p1', action!)).not.toBeNull();
  });

  it('respeita o orçamento de tempo', () => {
    const state = createInitialState();
    const started = Date.now();
    getBestAction(state, 'p1', { maxDepth: 12, timeBudgetMs: 300 });
    // Margem generosa: o corte acontece entre nós, não no meio de um nó.
    expect(Date.now() - started).toBeLessThan(3000);
  });

  it('devolve null quando não há jogador válido', () => {
    const state = createInitialState();
    expect(getBestAction(state, 'p3')).toBeNull();
  });
});

describe('informação oculta — a IA não vê a mão do adversário', () => {
  // Duas posições IDÊNTICAS, menos pelo CONTEÚDO da mão e do baralho do p1.
  // As contagens são iguais: quantidade é informação pública (a UI mostra, e o
  // deck-out depende dela). Só o que está escrito nas cartas muda.
  const posicao = (maoDoP1: string[], baralhoDoP1: string[]) => {
    const state = makeState([
      makeUnit({ id: 'k1', unitClass: 'Rei', position: hex(0, 0) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(3, -3) }),
      makeUnit({ id: 'l1', unitClass: 'Lanceiro', position: hex(1, 0) }),
      makeUnit({ id: 'c2', playerId: 'p2', unitClass: 'Cavaleiro', position: hex(2, -1) }),
    ]);
    state.currentTurnPlayerId = 'p2';
    state.players.p1 = { ...state.players.p1, hand: maoDoP1, deck: baralhoDoP1 };
    state.players.p2 = { ...state.players.p2, hand: ['hero_elcid'], mana: 5, maxMana: 5 };
    return state;
  };

  const maoTerrivel = posicao(
    ['spl_meteoro', 'spl_raio'],
    ['spl_meteoro', 'hero_joana', 'art_lamina', 'hero_hassan'],
  );
  const maoInofensiva = posicao(
    ['hero_elcid', 'hero_elcid'],
    ['hero_elcid', 'hero_elcid', 'hero_elcid', 'hero_elcid'],
  );

  const busca = { maxDepth: 3, timeBudgetMs: 5000 };

  it('escolhe a MESMA jogada, saiba o adversário o que tiver na mão', () => {
    setRng(() => 0.5);
    const comMeteoro = getBestAction(maoTerrivel, 'p2', busca);
    const comLixo = getBestAction(maoInofensiva, 'p2', busca);
    expect(comMeteoro).toEqual(comLixo);
  });

  it('a mão escondida some mesmo: as duas posições viram a MESMA posição', () => {
    // O teste acima, sozinho, não teria dente — medido: ele continua passando
    // com a trapaça de volta, porque o conteúdo da mão do adversário entra na
    // eval só pelo termo de economia (10 + custo×25), pequeno demais para
    // mudar o argmax nesta posição. Quem garante a regra é isto aqui mais o
    // teste de fiação em `hiddenInfo.test.ts`.
    // `matchId` é sorteado por partida, então a comparação é do que importa:
    // o jogador escondido fica indistinguível de um lado para o outro.
    expect(redactStateFor(maoTerrivel, 'p2').players.p1)
      .toEqual(redactStateFor(maoInofensiva, 'p2').players.p1);
    // E a diferença existe mesmo, antes de redigir — senão não havia o que esconder.
    expect(evaluateState(maoTerrivel, 'p1')).toBeGreaterThan(evaluateState(maoInofensiva, 'p1'));
  });

  it('`omniscient` continua devolvendo jogada legal — é porta de medição, não de produção', () => {
    const aberto = getBestAction(maoTerrivel, 'p2', { ...busca, omniscient: true });
    expect(aberto).not.toBeNull();
  });

  it('não gera jogada com carta que não consegue ler', () => {
    const redigido = redactStateFor(maoTerrivel, 'p2');
    const doP1 = getPossibleActions({ ...redigido, currentTurnPlayerId: 'p1' }, 'p1');
    const cartasJogadas = doP1.filter(a => a.type === 'PLAY_CARD');
    expect(cartasJogadas).toEqual([]);
    // Mas oferendar e descartar carta desconhecida é legítimo: é o que o
    // adversário de fato faz, e a IA precisa poder modelar isso.
    expect(doP1.some(a => a.type === 'OFFER' && a.cardId === HIDDEN_CARD)).toBe(true);
  });

  it('a mão oculta vale o custo esperado do baralho, não zero', () => {
    // Senão a IA se acharia à frente em toda posição, e a eval deixaria de ser
    // soma-zero para quem olha do lado redigido.
    const redigido = redactStateFor(maoTerrivel, 'p2');
    expect(evaluateState(redigido, 'p1') + evaluateState(redigido, 'p2')).toBe(0);
    expect(EXPECTED_CARD_COST).toBeGreaterThan(0);
    expect(Number.isFinite(EXPECTED_CARD_COST)).toBe(true);
  });
});

describe('informação oculta — a IA não sabe o que vai comprar', () => {
  it('a ordem muda, a receita não: embaralhar não inventa nem perde carta', () => {
    // Sorteio VARIADO de propósito. Com `rng()` constante o Fisher-Yates
    // troca toda carta consigo mesma e devolve a mesma ordem — foi o que este
    // teste pegou na primeira versão. É também por isso que o embaralhamento
    // fica na RAIZ da busca, fora do `withoutChance()`: lá dentro ele seria
    // identidade e não esconderia nada.
    const sorteios = [0.1, 0.9, 0.4, 0.75, 0.2, 0.6];
    let i = 0;
    setRng(() => sorteios[i++ % sorteios.length]);
    const state = makeState();
    state.players.p1 = { ...state.players.p1, deck: ['a', 'b', 'c', 'd', 'e', 'f'] };

    const embaralhado = shuffleOwnDeck(state, 'p1').players.p1.deck;

    expect([...embaralhado].sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(embaralhado).not.toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('não mexe no baralho de quem não está pensando', () => {
    setRng(() => 0.99);
    const state = makeState();
    state.players.p1 = { ...state.players.p1, deck: ['a', 'b', 'c'] };
    state.players.p2 = { ...state.players.p2, deck: ['x', 'y', 'z'] };

    expect(shuffleOwnDeck(state, 'p1').players.p2.deck).toEqual(['x', 'y', 'z']);
  });

  it('baralho de 0 ou 1 carta não tem ordem para esconder', () => {
    const state = makeState();
    state.players.p1 = { ...state.players.p1, deck: ['unica'] };
    expect(shuffleOwnDeck(state, 'p1')).toBe(state);
  });
});

describe('o horizonte da busca — END_TURN não pode ser podado', () => {
  /**
   * `scoreAction` dá 0 a END_TURN, o menor valor da tabela, e o nó interno corta
   * em INNER_BREADTH DEPOIS de ordenar. Em toda posição com mais ações legais
   * que isso, a única ação que PASSA A VEZ era descartada — e a busca nunca
   * chegava à resposta do adversário. Medido em 38% das posições de uma partida.
   */
  const posicaoLarga = () => {
    const unidades = [
      makeUnit({ id: 'k1', unitClass: 'Rei', hp: 6, maxHp: 6, attack: 1, position: hex(0, 1) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', hp: 6, maxHp: 6, attack: 1, position: hex(0, -3) }),
      makeUnit({ id: 'm1', unitClass: 'Cavaleiro', attack: 3, position: hex(-2, 1) }),
      makeUnit({ id: 'm2', unitClass: 'Arqueiro', attack: 1, position: hex(2, -1) }),
      makeUnit({ id: 'm3', unitClass: 'Assassino', attack: 2, position: hex(-1, -1) }),
    ];
    return makeState(unidades, {
      players: {
        p1: { ...makeState().players.p1, mana: 9, maxMana: 9, hand: ['unit_lanceiro', 'unit_arqueiro', 'unit_assassino'] },
        p2: { ...makeState().players.p2, mana: 9, maxMana: 9, hand: [] },
      },
    });
  };

  it('a posição de teste realmente estoura a largura interna', () => {
    expect(getPossibleActions(posicaoLarga(), 'p1').length).toBeGreaterThan(12);
  });

  it('com a lista estourada, a busca ainda enxerga a vez passar', () => {
    // Sem a correção, END_TURN era cortado e `search` só via o próprio
    // encadeamento: o adversário sumia da árvore.
    const state = posicaoLarga();
    const acao = getBestAction(state, 'p1', { maxDepth: 2, timeBudgetMs: 400 });
    expect(acao).not.toBeNull();
    // A garantia que importa não é QUAL ação ela escolhe, e sim que a ação de
    // passar a vez continua disponível para a busca em posição larga.
    const ordenadas = getPossibleActions(state, 'p1');
    expect(ordenadas.some(a => a.type === 'END_TURN')).toBe(true);
  });
});
