// ============================================================
//  relatoDePartida.test.ts
//
//  Os três relatos de uma partida real, virados teste:
//
//  1. "não estou conseguindo colocar o arqueiro na casa adjacente ao rei"
//  2. "o cavalo conseguiu atravessar uma unidade, provavelmente na investida"
//  3. "meu clérigo estava na frente do meu arqueiro e não consegui atacar o
//      cavalo que tava depois do lanceiro"
//
//  O 2 era bug de motor (e de helper, nos dois lados). O 1 era realce
//  mentiroso: a casa acendia sem o jogador ter mana para a carta. O 3 NÃO se
//  reproduz — a flecha sai em arco de propósito (§4) — e os testes abaixo
//  existem para que continue assim.
// ============================================================
import { describe, it, expect } from 'vitest';
import { makeState, makeUnit, hex } from './testUtils';
import {
  attack, moveTo, playCard, getValidSpawnCoordinates, getValidMoveCoordinates,
} from './gameEngine';
import { getValidAttackTargets } from './getValidAttackTargets';
import { isInsideBoard, getHexDistance, getLineOfSight } from './hexMath';

const casas = () => {
  const out = [];
  for (let q = -3; q <= 3; q++) {
    for (let r = -3; r <= 3; r++) {
      const h = hex(q, r);
      if (isInsideBoard(h)) out.push(h);
    }
  }
  return out;
};

const cavaleiro = (over = {}) => makeUnit({
  id: 'cav', unitClass: 'Cavaleiro', cardId: 'unit_cavaleiro',
  playerId: 'p1', position: hex(0, 2), hp: 5, maxHp: 5, attack: 3, ...over,
});

// ══════════════════════════════════════════════
//  1. O CAVALO NÃO PULA
// ══════════════════════════════════════════════

describe('Cavaleiro: o L que ANDA, e por isso pode ser barrado', () => {
  // O Cavaleiro está em (0,2). O L longo leva a (-1,0) — distância 3, fora de
  // linha —, e os TRÊS caminhos mínimos passam por
  //   (0,1)→(0,0)    (0,1)→(-1,1)    (-1,2)→(-1,1)
  // então (0,1) e (-1,1) juntos matam os três, e (0,1) sozinho deixa o
  // terceiro. Num hexágono o L longo sempre tem três caminhos; é isso que
  // separa o Cavaleiro do Assassino, que transpõe — e desde a 7.12 os dois
  // nem alcançam mais as mesmas casas.
  it('não chega ao L com os TRÊS caminhos ocupados', () => {
    const a = makeUnit({ id: 'a', playerId: 'p2', position: hex(0, 1) });
    const b = makeUnit({ id: 'b', playerId: 'p2', position: hex(-1, 1) });
    const s = makeState([cavaleiro(), a, b]);
    expect(() => moveTo(s, 'cav', hex(-1, 0))).toThrow(/Path blocked/);
  });

  it('CONTORNA enquanto sobrar um caminho', () => {
    const a = makeUnit({ id: 'a', playerId: 'p2', position: hex(0, 1) });
    const s = makeState([cavaleiro(), a]);
    const depois = moveTo(s, 'cav', hex(-1, 0));
    expect(depois.boardUnits['cav'].position).toMatchObject({ q: -1, r: 0 });
  });

  it('o desvio aliado barra igual ao inimigo', () => {
    const a = makeUnit({ id: 'a', playerId: 'p1', position: hex(0, 1) });
    const b = makeUnit({ id: 'b', playerId: 'p1', position: hex(-1, 1) });
    const s = makeState([cavaleiro(), a, b]);
    expect(() => moveTo(s, 'cav', hex(-1, 0))).toThrow(/Path blocked/);
  });

  it('o L vale quando o caminho está livre', () => {
    const s = makeState([cavaleiro()]);
    const depois = moveTo(s, 'cav', hex(-1, 0));
    expect(depois.boardUnits['cav'].position).toMatchObject({ q: -1, r: 0 });
  });

  it('não anda mais em LINHA RETA: a reta virou a Investida', () => {
    const s = makeState([cavaleiro()]);
    expect(() => moveTo(s, 'cav', hex(0, 1))).toThrow(/L/);
    expect(() => moveTo(s, 'cav', hex(0, 0))).toThrow(/L/);
  });

  it('o Amuleto da Ilusão continua passando por dentro', () => {
    const a = makeUnit({ id: 'a', playerId: 'p2', position: hex(0, 1) });
    const b = makeUnit({ id: 'b', playerId: 'p2', position: hex(-1, 1) });
    const s = makeState([cavaleiro({ equippedArtifacts: ['art_amuleto'] }), a, b]);
    const depois = moveTo(s, 'cav', hex(-1, 0));
    expect(depois.boardUnits['cav'].position).toMatchObject({ q: -1, r: 0 });
  });

  // §3.2: a regra tem que existir nos DOIS lados, senão a casa acende e o
  // clique é recusado depois — e a IA gera jogada ilegal.
  it('o helper de realce não oferece o L com os três caminhos ocupados', () => {
    const a = makeUnit({ id: 'a', playerId: 'p2', position: hex(0, 1) });
    const b = makeUnit({ id: 'b', playerId: 'p2', position: hex(-1, 1) });
    const s = makeState([cavaleiro(), a, b]);
    const casasOferecidas = getValidMoveCoordinates(s, 'cav');
    expect(casasOferecidas.some(c => c.q === -1 && c.r === 0)).toBe(false);
    // e um L de caminho livre continua oferecido
    expect(casasOferecidas.some(c => c.q === 1 && c.r === -1)).toBe(true);
  });

  it('helper e motor concordam em toda casa do tabuleiro', () => {
    const meio = makeUnit({ id: 'meio', playerId: 'p2', position: hex(0, 1) });
    const s = makeState([cavaleiro(), meio]);
    const oferecidas = getValidMoveCoordinates(s, 'cav');
    for (const alvo of casas()) {
      if (alvo.q === 0 && alvo.r === 2) continue;
      const oferecida = oferecidas.some(c => c.q === alvo.q && c.r === alvo.r);
      let aceita = true;
      try { moveTo(s, 'cav', alvo); } catch { aceita = false; }
      expect([alvo.q, alvo.r, oferecida]).toEqual([alvo.q, alvo.r, aceita]);
    }
  });
});

describe('Cavaleiro: a Investida de Ferro', () => {
  const alvoLonge = () => makeUnit({
    id: 'alvo', unitClass: 'Lanceiro', playerId: 'p2', position: hex(0, -1), hp: 9, maxHp: 9,
  });

  it('não investe por cima de uma peça no caminho', () => {
    const meio = makeUnit({ id: 'meio', playerId: 'p2', position: hex(0, 1) });
    const s = makeState([cavaleiro(), meio, alvoLonge()]);
    expect(() => attack(s, 'cav', 'alvo', true)).toThrow(/Path blocked/);
    expect(getValidAttackTargets(s, 'cav', true)
      .some(p => p.q === 0 && p.r === -1)).toBe(false);
  });

  it('investe quando a linha está limpa, e pousa antes do alvo', () => {
    const s = makeState([cavaleiro(), alvoLonge()]);
    const depois = attack(s, 'cav', 'alvo', true);
    expect(depois.boardUnits['cav'].position).toMatchObject({ q: 0, r: 0 });
    expect(depois.boardUnits['alvo'].hp).toBe(9 - (3 + 2));
  });

  it('a casa de chegada ocupada continua tendo recusa própria', () => {
    const pouso = makeUnit({ id: 'pouso', playerId: 'p2', position: hex(0, 0) });
    const s = makeState([cavaleiro(), pouso, alvoLonge()]);
    expect(() => attack(s, 'cav', 'alvo', true)).toThrow(/landing spot is occupied/);
  });

  it('o movimento especial de investida também respeita o caminho', () => {
    const meio = makeUnit({ id: 'meio', playerId: 'p2', position: hex(0, 1) });
    const s = makeState([cavaleiro(), meio]);
    expect(() => moveTo(s, 'cav', hex(0, -1), true)).toThrow(/Path blocked/);
    expect(getValidMoveCoordinates(s, 'cav', true)
      .some(c => c.q === 0 && c.r === -1)).toBe(false);
  });
});

// ══════════════════════════════════════════════
//  2. INVOCAR AO LADO DO REI
// ══════════════════════════════════════════════

describe('Invocação adjacente ao Rei', () => {
  const comRei = (mana: number, mao: string[]) => {
    const rei = makeUnit({ id: 'rei', unitClass: 'Rei', cardId: 'unit_rei', playerId: 'p1', position: hex(0, 3) });
    const base = makeState([rei]);
    return {
      ...base,
      players: { ...base.players, p1: { ...base.players.p1, mana, hand: mao } },
    };
  };

  it('coloca o Arqueiro na casa vizinha do Rei', () => {
    const s = comRei(3, ['unit_arqueiro']);
    const depois = playCard(s, 'p1', 'unit_arqueiro', hex(0, 2));
    const novo = Object.values(depois.boardUnits).find(u => u.unitClass === 'Arqueiro');
    expect(novo).toBeDefined();
    expect(novo!.position).toMatchObject({ q: 0, r: 2 });
  });

  it('recusa a casa que não é vizinha do Rei', () => {
    const s = comRei(3, ['unit_arqueiro']);
    expect(() => playCard(s, 'p1', 'unit_arqueiro', hex(0, 0))).toThrow(/adjacent to your King/i);
  });

  // Era isto que fazia "colocar o arqueiro não funciona": a casa acendia, o
  // clique caía em `not_enough_mana` e, sem olhar o log, nada acontecia.
  it('sem mana para a carta, nenhuma casa acende', () => {
    const s = comRei(0, ['unit_alquimista']);
    expect(getValidSpawnCoordinates(s, 'p1', 'unit_alquimista')).toEqual([]);
    expect(() => playCard(s, 'p1', 'unit_alquimista', hex(0, 2))).toThrow(/Not enough mana/);
  });

  it('com mana, as casas livres ao redor do Rei acendem — e só elas', () => {
    const s = comRei(3, ['unit_arqueiro']);
    const acesas = getValidSpawnCoordinates(s, 'p1', 'unit_arqueiro');
    expect(acesas.length).toBeGreaterThan(0);
    for (const c of acesas) {
      expect(getHexDistance(hex(0, 3), c)).toBe(1);
      expect(isInsideBoard(c)).toBe(true);
      expect(() => playCard(s, 'p1', 'unit_arqueiro', c)).not.toThrow();
    }
  });

  it('casa vizinha ocupada não acende e não aceita', () => {
    const s0 = comRei(3, ['unit_arqueiro']);
    const vizinho = makeUnit({ id: 'ocupa', playerId: 'p1', position: hex(0, 2) });
    const s = { ...s0, boardUnits: { ...s0.boardUnits, ocupa: vizinho } };
    expect(getValidSpawnCoordinates(s, 'p1', 'unit_arqueiro')
      .some(c => c.q === 0 && c.r === 2)).toBe(false);
    expect(() => playCard(s, 'p1', 'unit_arqueiro', hex(0, 2))).toThrow();
  });
});

// ══════════════════════════════════════════════
//  3. A FLECHA SAI EM ARCO
// ══════════════════════════════════════════════

describe('Arqueiro: a flecha passa por cima de tropa', () => {
  it('atira no Cavaleiro com o próprio Clérigo na frente', () => {
    const arq = makeUnit({ id: 'arq', unitClass: 'Arqueiro', cardId: 'unit_arqueiro', playerId: 'p1', position: hex(0, 2), attack: 1 });
    const clerigo = makeUnit({ id: 'cle', unitClass: 'Clerigo', cardId: 'unit_clerigo', playerId: 'p1', position: hex(0, 1) });
    const lanceiro = makeUnit({ id: 'lan', unitClass: 'Lanceiro', playerId: 'p2', position: hex(0, 0) });
    const cavalo = makeUnit({ id: 'cav', unitClass: 'Cavaleiro', playerId: 'p2', position: hex(0, -1), hp: 5, maxHp: 5 });
    const s = makeState([arq, clerigo, lanceiro, cavalo]);

    expect(getValidAttackTargets(s, 'arq')
      .some(p => p.q === 0 && p.r === -1)).toBe(true);
    const depois = attack(s, 'arq', 'cav');
    expect(depois.boardUnits['cav'].hp).toBe(4);
  });

  it('só a Muralha detém a flecha', () => {
    const arq = makeUnit({ id: 'arq', unitClass: 'Arqueiro', cardId: 'unit_arqueiro', playerId: 'p1', position: hex(0, 2), attack: 1 });
    const muralha = makeUnit({ id: 'mur', unitClass: 'Estrutura', cardId: 'spl_muralha', playerId: 'p2', position: hex(0, 1) });
    const alvo = makeUnit({ id: 'alvo', unitClass: 'Cavaleiro', playerId: 'p2', position: hex(0, 0), hp: 5, maxHp: 5 });
    const s = makeState([arq, muralha, alvo]);
    expect(() => attack(s, 'arq', 'alvo')).toThrow(/Trajectory blocked/);
  });

  it('em qualquer geometria até alcance 3, com um corpo na primeira casa', () => {
    const falhas: string[] = [];
    for (const alvoPos of casas()) {
      const d = getHexDistance(hex(0, 0), alvoPos);
      if (d < 2 || d > 3) continue;
      const meio = getLineOfSight(hex(0, 0), alvoPos)[1];
      const arq = makeUnit({ id: 'arq', unitClass: 'Arqueiro', cardId: 'unit_arqueiro', playerId: 'p1', position: hex(0, 0), attack: 1 });
      const aliado = makeUnit({ id: 'ali', unitClass: 'Clerigo', cardId: 'unit_clerigo', playerId: 'p1', position: meio });
      const alvo = makeUnit({ id: 'alvo', unitClass: 'Cavaleiro', playerId: 'p2', position: alvoPos, hp: 9, maxHp: 9 });
      const s = makeState([arq, aliado, alvo]);
      const realcado = getValidAttackTargets(s, 'arq')
        .some(p => p.q === alvoPos.q && p.r === alvoPos.r);
      let erro: string | null = null;
      try { attack(s, 'arq', 'alvo'); } catch (e) { erro = (e as Error).message; }
      if (erro || !realcado) falhas.push(`d=${d} alvo=${alvoPos.q},${alvoPos.r} realce=${realcado} erro=${erro}`);
    }
    expect(falhas).toEqual([]);
  });

  it('fora de alcance 3 a recusa é de ALCANCE, não de trajetória', () => {
    const arq = makeUnit({ id: 'arq', unitClass: 'Arqueiro', cardId: 'unit_arqueiro', playerId: 'p1', position: hex(0, 3), attack: 1 });
    const alvo = makeUnit({ id: 'alvo', unitClass: 'Cavaleiro', playerId: 'p2', position: hex(0, -1), hp: 5, maxHp: 5 });
    const s = makeState([arq, alvo]);
    expect(getHexDistance(arq.position, alvo.position)).toBe(4);
    expect(() => attack(s, 'arq', 'alvo')).toThrow(/range 3/i);
  });
});
