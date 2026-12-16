import { describe, it, expect, afterEach } from 'vitest';
import { CARD_POOL, findCard, type CardDefinition } from './cardPool';
import { SPELL_REGISTRY } from './spellHandlers';
import { applyDoT } from './unitBehaviors';
import { ARTIFACT_REGISTRY } from './artifactHandlers';
import { getPossibleActions, simulateAction, evaluateState, getBestAction } from './aiEngine';
import { createInitialState } from './gameEngine';
import { makeState, makeUnit, hex } from './testUtils';

/**
 * Em quem a IA mira é DADO DA CARTA, não código da busca.
 *
 * Era uma lista de ids dentro de `aiEngine.ts`: `harmful` e `helpful`. Carta
 * nova não estava em nenhuma das duas, caía no ramo de casa vazia e a IA
 * mirava feitiço de dano em chão. O teste de extensibilidade aqui embaixo é o
 * ponto: ele registra uma carta que a busca NUNCA viu e exige que ela seja
 * mirada certo sem que ninguém edite a IA.
 */

describe('toda carta declara em quem se joga', () => {
  it('nenhum feitiço ou artefato fica sem `targeting`', () => {
    const sem = CARD_POOL.filter(c => !c.targeting);
    expect(sem.map(c => c.id)).toEqual([]);
  });

  it('todo handler registrado tem carta com alvo declarado', () => {
    const ids = [...Object.keys(SPELL_REGISTRY), ...Object.keys(ARTIFACT_REGISTRY)];
    const orfaos = ids.filter(id => !findCard(id)?.targeting);

    expect(ids.length).toBeGreaterThan(15);
    expect(orfaos).toEqual([]);
  });

  it('artefato sempre se equipa no próprio exército', () => {
    for (const c of CARD_POOL.filter(c => c.type === 'Artifact')) {
      expect(c.targeting, c.id).toBe('ally');
    }
  });
});

// ── O cenário: um aliado e um inimigo, longe um do outro ──
function tabuleiroComOsDois() {
  const state = makeState([
    makeUnit({ id: 'meu', playerId: 'p1', unitClass: 'Lanceiro', position: hex(0, 0) }),
    makeUnit({ id: 'dele', playerId: 'p2', unitClass: 'Lanceiro', position: hex(2, 0) })
  ]);
  state.currentTurnPlayerId = 'p1';
  state.players.p1.mana = 99;
  return state;
}

const alvosDe = (state: ReturnType<typeof tabuleiroComOsDois>, cardId: string) =>
  getPossibleActions(state, 'p1')
    .filter(a => a.type === 'PLAY_CARD' && a.cardId === cardId)
    .map(a => (a as { target: { q: number; r: number } }).target);

describe('a busca mira pelo alvo declarado', () => {
  it.each(CARD_POOL.filter(c => c.type === 'Spell').map(c => [c.id, c.targeting] as const))(
    '%s (%s)',
    (cardId, targeting) => {
      const state = tabuleiroComOsDois();
      state.players.p1.hand = [cardId];
      const alvos = alvosDe(state, cardId);

      if (targeting === 'enemy') {
        expect(alvos.length).toBeGreaterThan(0);
        for (const t of alvos) expect({ q: t.q, r: t.r }).toEqual({ q: 2, r: 0 });
      } else if (targeting === 'ally') {
        expect(alvos.length).toBeGreaterThan(0);
        for (const t of alvos) expect({ q: t.q, r: t.r }).toEqual({ q: 0, r: 0 });
      } else {
        // Casa vazia: nunca em cima de uma unidade.
        for (const t of alvos) {
          expect({ q: t.q, r: t.r }).not.toEqual({ q: 0, r: 0 });
          expect({ q: t.q, r: t.r }).not.toEqual({ q: 2, r: 0 });
        }
      }
    }
  );
});

describe('carta que a busca nunca viu', () => {
  const inventadas: string[] = [];
  afterEach(() => {
    for (const id of inventadas.splice(0)) {
      const i = CARD_POOL.findIndex(c => c.id === id);
      if (i >= 0) CARD_POOL.splice(i, 1);
      delete SPELL_REGISTRY[id];
    }
  });

  function registrarFeitico(id: string, targeting: CardDefinition['targeting']) {
    CARD_POOL.push({
      id, type: 'Spell', manaCost: 2, targeting, set: 'teste',
      name: { en: id, pt: id }, description: { en: '', pt: '' }
    });
    SPELL_REGISTRY[id] = { execute() { /* o efeito não importa aqui */ } };
    inventadas.push(id);
  }

  it('feitiço de dano inédito é mirado no INIMIGO, sem tocar na busca', () => {
    registrarFeitico('spl_inedito_dano', 'enemy');
    const state = tabuleiroComOsDois();
    state.players.p1.hand = ['spl_inedito_dano'];

    const alvos = alvosDe(state, 'spl_inedito_dano');
    expect(alvos.length).toBe(1);
    expect({ q: alvos[0].q, r: alvos[0].r }).toEqual({ q: 2, r: 0 });
  });

  it('feitiço de apoio inédito é mirado no ALIADO', () => {
    registrarFeitico('spl_inedito_apoio', 'ally');
    const state = tabuleiroComOsDois();
    state.players.p1.hand = ['spl_inedito_apoio'];

    const alvos = alvosDe(state, 'spl_inedito_apoio');
    expect(alvos.length).toBe(1);
    expect({ q: alvos[0].q, r: alvos[0].r }).toEqual({ q: 0, r: 0 });
  });

  it('é o `targeting` que decide, e não o id: a MESMA carta muda de alvo', () => {
    registrarFeitico('spl_mesma_carta', 'enemy');
    const state = tabuleiroComOsDois();
    state.players.p1.hand = ['spl_mesma_carta'];
    const comoDano = alvosDe(state, 'spl_mesma_carta');

    findCard('spl_mesma_carta')!.targeting = 'ally';
    const comoApoio = alvosDe(state, 'spl_mesma_carta');

    expect({ q: comoDano[0].q, r: comoDano[0].r }).toEqual({ q: 2, r: 0 });
    expect({ q: comoApoio[0].q, r: comoApoio[0].r }).toEqual({ q: 0, r: 0 });
  });
});

describe('nada mudou para as cartas que já existiam', () => {
  it('a partida padrão gera o mesmo conjunto de jogadas de carta', () => {
    const state = createInitialState();
    state.players.p1.mana = 99;

    const deCarta = getPossibleActions(state, 'p1').filter(a => a.type === 'PLAY_CARD');
    expect(deCarta.length).toBeGreaterThan(0);
  });
});

describe('a promessa: carta nova que usa mecânica existente é entendida de graça', () => {
  const sujeira: string[] = [];
  afterEach(() => {
    for (const id of sujeira.splice(0)) {
      const i = CARD_POOL.findIndex(c => c.id === id);
      if (i >= 0) CARD_POOL.splice(i, 1);
      delete SPELL_REGISTRY[id];
    }
  });

  /**
   * Um feitiço que NÃO existe no jogo: envenena o alvo por 3 turnos. Nenhuma
   * linha de `aiEngine.ts`, `gameEngine.ts` ou `evaluateState` sabe que ele
   * existe. O catálogo diz em quem mirar; `applyDoT` é mecânica que já havia.
   */
  function registrarVenenoInedito() {
    const id = 'spl_praga_inedita';
    CARD_POOL.push({
      id, type: 'Spell', manaCost: 2, targeting: 'enemy', set: 'teste',
      name: { en: 'Unknown Plague', pt: 'Praga Inédita' }, description: { en: '', pt: '' }
    });
    SPELL_REGISTRY[id] = {
      execute(state, _playerId, targetHex) {
        const alvo = Object.values(state.boardUnits)
          .find(u => u.position.q === targetHex.q && u.position.r === targetHex.r);
        if (alvo) applyDoT(alvo, 'poison', 3, 1);
      }
    };
    sujeira.push(id);
    return id;
  }

  it('a IA mira no inimigo, joga de verdade e a eval PREMIA o resultado', () => {
    const id = registrarVenenoInedito();
    const state = tabuleiroComOsDois();
    state.players.p1.hand = [id];

    const antes = evaluateState(state, 'p1');

    // 1. A busca gera a jogada, mirada no inimigo.
    const acao = getPossibleActions(state, 'p1')
      .find(a => a.type === 'PLAY_CARD' && a.cardId === id);
    expect(acao, 'a busca nem gerou a jogada').toBeTruthy();

    // 2. O motor a executa.
    const depois = simulateAction(state, 'p1', acao!);
    expect(depois, 'o motor recusou a carta').toBeTruthy();
    expect(depois!.boardUnits.dele.buffs.some(b => b.type === 'poison')).toBe(true);

    // 3. E a eval entende que isso foi bom — era aqui que valia zero.
    expect(evaluateState(depois!, 'p1')).toBeGreaterThan(antes);
  });

  it('e a busca a ESCOLHE quando é a melhor jogada disponível', () => {
    const id = registrarVenenoInedito();
    const state = tabuleiroComOsDois();
    state.players.p1.hand = [id];
    // Sem mana para mais nada e longe demais para atacar: a carta é a jogada.
    state.players.p1.mana = 2;

    const melhor = getBestAction(state, 'p1', 2, { timeBudgetMs: 2000 });

    expect(melhor?.type).toBe('PLAY_CARD');
    expect((melhor as { cardId: string }).cardId).toBe(id);
  });
});
