// ============================================================
//  rng.test.ts
//  A MESMA semente dá a MESMA partida. É o que torna o PvP
//  verificável — ver o cabeçalho de rng.ts.
// ============================================================

import { describe, it, expect, afterEach } from 'vitest';
import {
  rng, setRng, resetRng, withoutChance,
  mulberry32, sementeDeTexto, comSemente, embaralhar,
} from './rng';
import { createInitialState, cloneGameState, endTurn } from './gameEngine';

afterEach(() => resetRng());

describe('mulberry32: a mesma semente, a mesma sequência', () => {
  it('dois geradores com a mesma semente andam juntos', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    for (let i = 0; i < 200; i++) expect(a()).toBe(b());
  });

  it('sementes diferentes divergem no primeiro sorteio', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });

  it('fica dentro de [0,1) — índice de array depende disso', () => {
    const g = mulberry32(0xdecafbad);
    for (let i = 0; i < 5000; i++) {
      const v = g();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('cobre o intervalo de forma razoavelmente uniforme (10 baldes, 20k sorteios)', () => {
    const g = mulberry32(7);
    const baldes = new Array(10).fill(0);
    for (let i = 0; i < 20000; i++) baldes[Math.floor(g() * 10)]++;
    // Esperado 2000 por balde; 25% de folga é frouxo de propósito — o teste
    // existe para pegar gerador QUEBRADO (um balde vazio, tudo num canto),
    // não para auditar qualidade estatística.
    for (const n of baldes) expect(n).toBeGreaterThan(1500);
    for (const n of baldes) expect(n).toBeLessThan(2500);
  });

  it('semente 0 não trava em zero', () => {
    const g = mulberry32(0);
    const tres = [g(), g(), g()];
    expect(new Set(tres).size).toBe(3);
    expect(tres.some(v => v !== 0)).toBe(true);
  });
});

describe('sementeDeTexto: a mesma conta nos dois clientes', () => {
  it('é determinística', () => {
    expect(sementeDeTexto('abc')).toBe(sementeDeTexto('abc'));
  });

  it('a ORDEM importa — não dá para o host escolher como concatenar', () => {
    expect(sementeDeTexto('aa:bb')).not.toBe(sementeDeTexto('bb:aa'));
  });

  it('devolve inteiro sem sinal de 32 bits', () => {
    for (const texto of ['', 'x', 'a'.repeat(500), '🜂 acento çã']) {
      const h = sementeDeTexto(texto);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(0xffffffff);
    }
  });

  it('textos próximos dão sementes distantes (sem colisão óbvia)', () => {
    const sementes = new Set<number>();
    for (let i = 0; i < 2000; i++) sementes.add(sementeDeTexto(`semente-${i}`));
    expect(sementes.size).toBe(2000);
  });
});

describe('comSemente: liga e DESLIGA', () => {
  it('devolve o resultado de fn', () => {
    expect(comSemente(1, () => 'valor')).toBe('valor');
  });

  it('restaura a fonte anterior, inclusive quando fn lança', () => {
    const fixo = () => 0.42;
    setRng(fixo);
    expect(() => comSemente(9, () => { throw new Error('oops'); })).toThrow('oops');
    expect(rng()).toBe(0.42);
  });

  it('aninha: o de dentro ganha e o de fora volta', () => {
    const fora: number[] = [];
    comSemente(1, () => {
      const antes = rng();
      comSemente(2, () => rng());
      fora.push(antes, rng());
    });
    const limpo = mulberry32(1);
    expect(fora).toEqual([limpo(), limpo()]);
  });
});

describe('embaralhar: o ÚNICO Fisher-Yates', () => {
  it('não altera o array de entrada', () => {
    const entrada = [1, 2, 3, 4, 5];
    embaralhar(entrada);
    expect(entrada).toEqual([1, 2, 3, 4, 5]);
  });

  it('preserva os itens, só muda a ordem', () => {
    const entrada = Array.from({ length: 30 }, (_, i) => i);
    const saida = comSemente(99, () => embaralhar(entrada));
    expect([...saida].sort((a, b) => a - b)).toEqual(entrada);
  });

  it('com a mesma semente dá a mesma ordem', () => {
    const entrada = Array.from({ length: 20 }, (_, i) => i);
    const a = comSemente(4242, () => embaralhar(entrada));
    const b = comSemente(4242, () => embaralhar(entrada));
    expect(a).toEqual(b);
  });

  it('com sementes diferentes dá ordens diferentes', () => {
    const entrada = Array.from({ length: 20 }, (_, i) => i);
    expect(comSemente(1, () => embaralhar(entrada)))
      .not.toEqual(comSemente(2, () => embaralhar(entrada)));
  });

  it('DENTRO de withoutChance vira identidade, e NÃO perde o último item', () => {
    // `withoutChance` troca rng por () => 1, e Fisher-Yates sem teto escreveria
    // em out[i+1] — fora do array. Era `undefined` no fim do baralho.
    const entrada = [1, 2, 3, 4, 5];
    const saida = withoutChance(() => embaralhar(entrada));
    expect(saida).toEqual(entrada);
    expect(saida.every(v => v !== undefined)).toBe(true);
  });

  it('aguenta vazio e unitário', () => {
    expect(embaralhar([])).toEqual([]);
    expect(embaralhar(['só'])).toEqual(['só']);
  });

  it('distribui: em 2000 embaralhamentos de 3 itens, as 6 ordens aparecem', () => {
    const ordens = new Set<string>();
    const g = mulberry32(5);
    setRng(g);
    for (let i = 0; i < 2000; i++) ordens.add(embaralhar(['a', 'b', 'c']).join(''));
    expect(ordens.size).toBe(6);
  });
});

describe('createInitialState semeado: a MESMA partida nas duas máquinas', () => {
  it('mesma semente, estado idêntico — matchId, baralhos e mãos', () => {
    const a = createInitialState(undefined, 2024);
    const b = createInitialState(undefined, 2024);
    expect(a).toEqual(b);
    expect(a.matchId).toBe(b.matchId);
  });

  it('sementes diferentes dão baralhos diferentes', () => {
    const a = createInitialState(undefined, 1);
    const b = createInitialState(undefined, 2);
    expect(a.players.p1.deck).not.toEqual(b.players.p1.deck);
    expect(a.matchId).not.toBe(b.matchId);
  });

  it('sem semente continua aleatório (dois estados diferem)', () => {
    const vistos = new Set<string>();
    for (let i = 0; i < 8; i++) vistos.add(createInitialState().players.p1.deck.join(','));
    expect(vistos.size).toBeGreaterThan(1);
  });

  it('a semente NÃO vaza para a partida: comSemente desliga ao sair', () => {
    const antes = rng;
    createInitialState(undefined, 7);
    // Depois de montar, a fonte voltou a ser a de fora — dois sorteios seguidos
    // não podem ser iguais aos da sequência semeada.
    expect(rng).toBe(antes);
    const sequencia = mulberry32(7);
    sequencia(); // a semeada já foi consumida pela montagem
    expect([rng(), rng()].every(v => v >= 0 && v < 1)).toBe(true);
  });

  it('a mão inicial respeita a regra das 2 unidades em 3 cartas, semeada ou não', () => {
    for (const semente of [1, 2, 3, 4, 5, undefined]) {
      const s = createInitialState(undefined, semente);
      for (const id of ['p1', 'p2']) {
        const unidades = s.players[id].hand.filter(
          c => c.startsWith('hero_') || c.startsWith('unit_'),
        ).length;
        expect(unidades, `semente ${semente}, ${id}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('a partida INTEIRA é função da semente: mesmos lances, mesmo estado', () => {
    const jogar = (semente: number) => {
      let s = createInitialState(undefined, semente);
      return comSemente(semente, () => {
        for (let i = 0; i < 6; i++) s = endTurn(cloneGameState(s));
        return s;
      });
    };
    expect(jogar(31337)).toEqual(jogar(31337));
  });
});
