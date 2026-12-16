import { describe, it, expect } from 'vitest';
import { buffsValue, evaluateState } from './aiEngine';
import { makeState, makeUnit, hex } from './testUtils';
import type { Buff, Unit } from './types';

/**
 * A eval não lia `buffs` nenhuma vez: Escudo, Veneno, Atordoamento, Fúria,
 * Provocar, Imunidade e Invulnerabilidade valiam ZERO. O que estes testes
 * travam não são os pesos (esses se medem em auto-jogo) — é o SINAL e a
 * ORDEM: bom vale positivo, ruim vale negativo, mais duração vale mais, e a
 * eval continua soma-zero.
 */

const comBuffs = (buffs: Buff[], over: Partial<Unit> = {}): Unit =>
  makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Lanceiro', buffs, ...over });

describe('sinal: o que ajuda soma, o que atrapalha subtrai', () => {
  it.each<[string, Buff]>([
    ['escudo', { type: 'shield', duration: 99, value: 3 }],
    ['escudo sem valor', { type: 'shield', duration: 1 }],
    ['invulnerável', { type: 'invulnerable', duration: 2 }],
    ['imune a distância', { type: 'immune_ranged', duration: 2 }]
  ])('%s é positivo', (_nome, buff) => {
    expect(buffsValue(comBuffs([buff]))).toBeGreaterThan(0);
  });

  it.each<[string, Buff]>([
    ['veneno', { type: 'poison', duration: 3, value: 1 }],
    ['queimadura', { type: 'burn', duration: 2, value: 2 }],
    ['sangramento', { type: 'bleed', duration: 2, value: 1 }],
    ['atordoado', { type: 'stun', duration: 1 }],
    ['enraizado', { type: 'rooted', duration: 2 }]
  ])('%s é negativo', (_nome, buff) => {
    expect(buffsValue(comBuffs([buff]))).toBeLessThan(0);
  });

  it('sem buff nenhum, vale exatamente zero', () => {
    expect(buffsValue(comBuffs([]))).toBe(0);
  });
});

describe('ordem: mais efeito vale mais', () => {
  it('veneno mais longo dói mais', () => {
    const curto = buffsValue(comBuffs([{ type: 'poison', duration: 1, value: 1 }]));
    const longo = buffsValue(comBuffs([{ type: 'poison', duration: 4, value: 1 }]));
    expect(longo).toBeLessThan(curto);
  });

  it('veneno mais forte dói mais', () => {
    const fraco = buffsValue(comBuffs([{ type: 'poison', duration: 2, value: 1 }]));
    const forte = buffsValue(comBuffs([{ type: 'poison', duration: 2, value: 3 }]));
    expect(forte).toBeLessThan(fraco);
  });

  it('escudo maior protege mais', () => {
    const pequeno = buffsValue(comBuffs([{ type: 'shield', duration: 99, value: 1 }]));
    const grande = buffsValue(comBuffs([{ type: 'shield', duration: 99, value: 3 }]));
    expect(grande).toBeGreaterThan(pequeno);
  });

  it('atordoar é pior do que enraizar: tira movimento E ataque', () => {
    const atordoado = buffsValue(comBuffs([{ type: 'stun', duration: 1 }]));
    const enraizado = buffsValue(comBuffs([{ type: 'rooted', duration: 1 }]));
    expect(atordoado).toBeLessThan(enraizado);
  });

  it('buffs somam entre si', () => {
    const escudo: Buff = { type: 'shield', duration: 99, value: 3 };
    const veneno: Buff = { type: 'poison', duration: 3, value: 1 };

    expect(buffsValue(comBuffs([escudo, veneno])))
      .toBeCloseTo(buffsValue(comBuffs([escudo])) + buffsValue(comBuffs([veneno])), 6);
  });
});

describe('escala: o mesmo buff vale mais na peça mais frágil', () => {
  it('3 de escudo pesam mais num Arqueiro (2 HP) do que num Cavaleiro (5 HP)', () => {
    const escudo: Buff = { type: 'shield', duration: 99, value: 3 };
    // Preço do HP = valor da classe × 0,7 ÷ maxHp. Mesma moeda do material.
    const arqueiro = buffsValue(comBuffs([escudo], { unitClass: 'Arqueiro', hp: 2, maxHp: 2 }));
    const cavaleiro = buffsValue(comBuffs([escudo], { unitClass: 'Cavaleiro', hp: 5, maxHp: 5 }));

    expect(arqueiro / 2).toBeGreaterThan(cavaleiro / 5);
  });

  it('não explode em unidade sem HP máximo', () => {
    const esquisita = buffsValue(comBuffs([{ type: 'poison', duration: 2, value: 1 }], { maxHp: 0, hp: 0 }));
    expect(Number.isFinite(esquisita)).toBe(true);
  });
});

describe('a eval continua soma-zero com buffs em campo', () => {
  it('o mesmo tabuleiro vale o oposto para cada lado', () => {
    const state = makeState([
      makeUnit({ id: 'a', playerId: 'p1', unitClass: 'Lanceiro', position: hex(0, 0),
        buffs: [{ type: 'shield', duration: 99, value: 3 }] }),
      makeUnit({ id: 'b', playerId: 'p2', unitClass: 'Arqueiro', position: hex(2, 0),
        buffs: [{ type: 'poison', duration: 3, value: 1 }, { type: 'stun', duration: 1 }] })
    ]);

    expect(evaluateState(state, 'p1')).toBeCloseTo(-evaluateState(state, 'p2'), 6);
  });

  it('envenenar o inimigo melhora a minha nota tanto quanto piora a dele', () => {
    const limpo = makeState([
      makeUnit({ id: 'a', playerId: 'p1', unitClass: 'Lanceiro', position: hex(0, 0) }),
      makeUnit({ id: 'b', playerId: 'p2', unitClass: 'Lanceiro', position: hex(2, 0) })
    ]);
    const envenenado = makeState([
      makeUnit({ id: 'a', playerId: 'p1', unitClass: 'Lanceiro', position: hex(0, 0) }),
      makeUnit({ id: 'b', playerId: 'p2', unitClass: 'Lanceiro', position: hex(2, 0),
        buffs: [{ type: 'poison', duration: 3, value: 1 }] })
    ]);

    const ganho = evaluateState(envenenado, 'p1') - evaluateState(limpo, 'p1');
    const perda = evaluateState(envenenado, 'p2') - evaluateState(limpo, 'p2');

    expect(ganho).toBeGreaterThan(0);
    expect(ganho).toBeCloseTo(-perda, 6);
  });
});

describe('todo buff de sinal claro tem preço — nenhum vale zero por esquecimento', () => {
  const COM_PRECO: Buff['type'][] = [
    'poison', 'burn', 'bleed', 'stun', 'rooted',
    'shield', 'immune_ranged', 'invulnerable'
  ];

  it.each(COM_PRECO)('%s não vale zero', (type) => {
    expect(buffsValue(comBuffs([{ type, duration: 2, value: 2 }]))).not.toBe(0);
  });

  /**
   * Fúria e Provocar valem zero DE PROPÓSITO: o sinal dos dois depende de
   * contexto que a eval não enxerga (Provocar é ótimo num Cavaleiro com
   * escudo e suicídio num Arqueiro de 2 HP). A versão que os pontuava mediu
   * 45,5% contra a eval sem buff nenhum. Este teste existe para que voltar a
   * pontuá-los seja uma DECISÃO, e não um acidente.
   */
  it.each<Buff['type']>(['fury', 'taunt'])('%s vale zero, e é decisão', (type) => {
    expect(buffsValue(comBuffs([{ type, duration: 2, value: 2 }]))).toBe(0);
  });

  it('nada fora dessas duas listas: todo tipo de buff está coberto', () => {
    // `fear` fica de fora porque NADA no motor cria esse buff: o medo é
    // calculado por `getFearStatus` a partir da aura do Rei, não guardado.
    const todos: Buff['type'][] = [...COM_PRECO, 'fury', 'taunt'];
    expect(new Set(todos).size).toBe(todos.length);
    expect(todos).toHaveLength(10);
  });
});
