import { describe, it, expect, vi } from 'vitest';
import { beginAction, type GuardedSet } from './actionGuard';

interface FakeStore {
  actionSeq: number;
  dyingUnits: Record<string, unknown>;
  foo?: number;
  revertido?: boolean;
}

function fakeStore(seq = 0) {
  const state: FakeStore = { actionSeq: seq, dyingUnits: {} };
  const set = vi.fn<GuardedSet<FakeStore>>(partial => {
    Object.assign(state, typeof partial === 'function' ? partial(state) : partial);
  });
  return { state, set, get: () => state };
}

describe('beginAction', () => {
  it('aplica as escritas enquanto for a ação corrente', () => {
    const store = fakeStore();
    const action = beginAction(store.set, store.get);
    action.set({ foo: 1 });
    expect(store.state).toMatchObject({ foo: 1 });
  });

  it('descarta escritas atrasadas depois que outra ação começa', () => {
    const store = fakeStore();
    const first = beginAction(store.set, store.get);
    beginAction(store.set, store.get); // uma segunda ação assume

    first.set({ revertido: true });

    expect(store.state).not.toHaveProperty('revertido');
    expect(first.isCurrent()).toBe(false);
  });
});

describe('limpeza da camada de corpos', () => {
  it('toda ação nova começa sem corpo na tela', () => {
    // Quem limpa `dyingUnits` é o `setTimeout` da animação, pelo `set`
    // PROTEGIDO: numa ação superada ele não dispara. Sem esta limpeza, o
    // corpo da ação anterior ficaria na tela para sempre.
    const store = fakeStore();
    store.state.dyingUnits = { morto: { id: 'morto' } };

    beginAction(store.set, store.get);

    expect(store.state.dyingUnits).toEqual({});
  });
});
