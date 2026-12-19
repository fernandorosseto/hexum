// ============================================================
//  firebase/paraFirestore.test.ts
//  O `undefined` que recusava a escrita INTEIRA.
// ============================================================

import { describe, it, expect } from 'vitest';
import { semIndefinidos } from './paraFirestore';

describe('semIndefinidos', () => {
  it('tira a chave indefinida — era o `winner` que derrubava toda jogada', () => {
    expect(semIndefinidos({ matchId: 'm_1', winner: undefined }))
      .toEqual({ matchId: 'm_1' });
    expect('winner' in semIndefinidos({ winner: undefined })).toBe(false);
  });

  it('NÃO confunde `null` com `undefined`: null é valor e o Firestore aceita', () => {
    const limpo = semIndefinidos({ winner: null, guestId: null });
    expect(limpo).toEqual({ winner: null, guestId: null });
    expect('winner' in limpo).toBe(true);
  });

  it('desce nos objetos aninhados — é lá que mora o GameState', () => {
    expect(semIndefinidos({
      players: { p1: { mana: 3, buff: undefined }, p2: { mana: 1 } },
    })).toEqual({ players: { p1: { mana: 3 }, p2: { mana: 1 } } });
  });

  it('desce nos arrays sem mudar o comprimento', () => {
    const r = semIndefinidos({ hand: [{ id: 'a', x: undefined }, { id: 'b' }] });
    expect(r).toEqual({ hand: [{ id: 'a' }, { id: 'b' }] });
    expect(r.hand).toHaveLength(2);
  });

  it('não mexe em primitivo nem em zero/vazio/falso', () => {
    expect(semIndefinidos(0)).toBe(0);
    expect(semIndefinidos('')).toBe('');
    expect(semIndefinidos(false)).toBe(false);
    expect(semIndefinidos(null)).toBe(null);
    expect(semIndefinidos({ hp: 0, nome: '', vivo: false }))
      .toEqual({ hp: 0, nome: '', vivo: false });
  });

  it('não altera a entrada', () => {
    const entrada = { a: 1, b: undefined };
    semIndefinidos(entrada);
    expect('b' in entrada).toBe(true);
  });

  it('um GameState com TODOS os opcionais indefinidos vira objeto publicável', () => {
    // O critério é o do Firestore: nenhum `undefined` em lugar nenhum, em
    // qualquer profundidade. Um só derruba o `updateDoc` inteiro.
    const estado = {
      matchId: 'm_1', turnNumber: 1,
      winner: undefined,
      lastActionVfx: undefined,
      players: {
        p1: { hand: ['a'], deck: [], mana: 1, efeitoAtivo: undefined },
      },
      boardUnits: { u1: { hp: 5, buffs: [{ tipo: 'x', turnos: undefined }] } },
    };
    const publicavel = semIndefinidos(estado);

    const temIndefinido = (v: unknown): boolean => {
      if (v === undefined) return true;
      if (v === null || typeof v !== 'object') return false;
      return Object.values(v as Record<string, unknown>).some(temIndefinido);
    };
    expect(temIndefinido(publicavel)).toBe(false);
    expect(temIndefinido(estado)).toBe(true);
  });
});
