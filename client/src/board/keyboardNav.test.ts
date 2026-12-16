import { describe, it, expect } from 'vitest';
import { hexNaDirecao, proximaUnidadeAtiva } from './keyboardNav';
import { hexToPixel } from './HexUtils';
import { generateHexMap } from './HexUtils';
import { makeUnit, hex } from 'shared/src/testUtils';
import type { Unit } from 'shared';

const TABULEIRO = generateHexMap(3);
const anda = (de: ReturnType<typeof hex>, dir: Parameters<typeof hexNaDirecao>[1]) =>
  hexNaDirecao(de, dir, TABULEIRO, hexToPixel);

describe('cursor por direção de TELA', () => {
  it('cada seta leva para o lado certo, a partir do centro', () => {
    const centro = hex(0, 0);
    const p = (h: ReturnType<typeof hex> | null) => h && hexToPixel(h);

    expect(p(anda(centro, 'direita'))!.x).toBeGreaterThan(0);
    expect(p(anda(centro, 'esquerda'))!.x).toBeLessThan(0);
    expect(p(anda(centro, 'baixo'))!.y).toBeGreaterThan(0);
    expect(p(anda(centro, 'cima'))!.y).toBeLessThan(0);
  });

  it('para a esquerda e para a direita anda exatamente um vizinho', () => {
    // Numa grade de bico pontudo esses dois são vizinhos de verdade.
    expect(anda(hex(0, 0), 'direita')).toEqual(hex(1, 0));
    expect(anda(hex(0, 0), 'esquerda')).toEqual(hex(-1, 0));
  });

  it('na borda, a seta que sairia do tabuleiro não leva a lugar nenhum', () => {
    // (3,0) é o hexágono mais à direita de todos: não há vizinho adiante.
    expect(anda(hex(3, 0), 'direita')).toBeNull();
    expect(anda(hex(-3, 0), 'esquerda')).toBeNull();
  });

  it('o cursor anda de VIZINHO em vizinho, nunca pulando casa', () => {
    // Numa grade de bico pontudo o hexágono exatamente acima de (0,0) é
    // (1,-2), duas fileiras acima. Deixar a seta ir até lá parecia um salto.
    const acima = anda(hex(0, 0), 'cima')!;
    expect(Math.abs(acima.r)).toBe(1);
  });

  it('subir e descer de volta devolve o cursor à casa de origem', () => {
    // Sem a coluna preferida, cada tecla escorregava na diagonal e o cursor
    // nunca voltava — o mesmo motivo pelo qual um editor de texto guarda a
    // coluna ao navegar por linhas de tamanhos diferentes.
    const origem = hex(0, 0);
    const coluna = hexToPixel(origem).x;
    const acima = hexNaDirecao(origem, 'cima', TABULEIRO, hexToPixel, coluna)!;
    const voltou = hexNaDirecao(acima, 'baixo', TABULEIRO, hexToPixel, coluna);
    expect(voltou).toEqual(origem);
  });

  it('nunca devolve casa fora do tabuleiro', () => {
    for (const h of TABULEIRO) {
      for (const dir of ['cima', 'baixo', 'esquerda', 'direita'] as const) {
        const alvo = anda(h, dir);
        if (alvo) expect(TABULEIRO.some(t => t.q === alvo.q && t.r === alvo.r)).toBe(true);
      }
    }
  });
});

describe('ciclo pelas unidades que ainda podem agir', () => {
  const ordem = (u: Unit) => hexToPixel(u.position).y * 1000 + hexToPixel(u.position).x;
  const monta = (us: Unit[]) => Object.fromEntries(us.map(u => [u.id, u]));

  const a = makeUnit({ id: 'a', playerId: 'p1', position: hex(0, -2) });
  const b = makeUnit({ id: 'b', playerId: 'p1', position: hex(0, 0) });
  const c = makeUnit({ id: 'c', playerId: 'p1', position: hex(0, 2) });

  it('sem nada selecionado, começa pela primeira', () => {
    expect(proximaUnidadeAtiva(monta([a, b, c]), 'p1', null, ordem)?.id).toBe('a');
  });

  it('avança e dá a volta no fim', () => {
    const us = monta([a, b, c]);
    expect(proximaUnidadeAtiva(us, 'p1', 'a', ordem)?.id).toBe('b');
    expect(proximaUnidadeAtiva(us, 'p1', 'c', ordem)?.id).toBe('a');
  });

  it('anda para trás com Shift', () => {
    expect(proximaUnidadeAtiva(monta([a, b, c]), 'p1', 'a', ordem, -1)?.id).toBe('c');
  });

  it('pula quem já gastou movimento E ataque — é a pergunta que o atalho responde', () => {
    const gasta = { ...b, canMove: false, canAttack: false };
    expect(proximaUnidadeAtiva(monta([a, gasta, c]), 'p1', 'a', ordem)?.id).toBe('c');
  });

  it('não entrega unidade do adversário nem estrutura', () => {
    const inimigo = makeUnit({ id: 'inimigo', playerId: 'p2', position: hex(1, 0) });
    const muralha = makeUnit({ id: 'muro', playerId: 'p1', unitClass: 'Estrutura', position: hex(-1, 0) });
    const us = monta([a, inimigo, muralha]);
    expect(proximaUnidadeAtiva(us, 'p1', null, ordem)?.id).toBe('a');
    expect(proximaUnidadeAtiva(us, 'p1', 'a', ordem)?.id).toBe('a'); // só ela
  });

  it('sem ninguém disponível devolve null, em vez de travar', () => {
    const parados = monta([{ ...a, canMove: false, canAttack: false }]);
    expect(proximaUnidadeAtiva(parados, 'p1', null, ordem)).toBeNull();
  });
});
