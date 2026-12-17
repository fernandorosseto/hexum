import { describe, it, expect } from 'vitest';
import { hexNaDirecao, proximaUnidadeAtiva } from './keyboardNav';
import { hexToPixel, projetar } from './HexUtils';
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

  // A navegação tem que valer nas DUAS orientações: o tabuleiro escolhe a
  // sua pela forma da tela (`orientacaoParaCaixa`), e qual par de setas tem
  // dois candidatos muda junto. Por isso o desempate olha o eixo
  // perpendicular, e não a orientação.
  const ORIENTACOES = [
    { nome: 'topoChato', alinhadas: ['cima', 'baixo'], ambiguas: ['esquerda', 'direita'] },
    { nome: 'bicoParaCima', alinhadas: ['esquerda', 'direita'], ambiguas: ['cima', 'baixo'] },
  ] as const;

  for (const { nome, alinhadas, ambiguas } of ORIENTACOES) {
    const px = (h: ReturnType<typeof hex>) => projetar(h, nome);
    const vai = (de: ReturnType<typeof hex>, dir: Parameters<typeof hexNaDirecao>[1], ancora?: number) =>
      hexNaDirecao(de, dir, TABULEIRO, px, ancora);

    it(`${nome}: na direção alinhada a seta vai ao vizinho em linha reta`, () => {
      for (const dir of alinhadas) {
        const alvo = vai(hex(0, 0), dir)!;
        const p = px(alvo);
        // Em linha reta de verdade: o eixo perpendicular não se move.
        const desvio = dir === 'cima' || dir === 'baixo' ? p.x : p.y;
        expect(Math.abs(desvio)).toBeLessThan(0.001);
        expect(Math.max(Math.abs(alvo.q), Math.abs(alvo.r), Math.abs(alvo.q + alvo.r))).toBe(1);
      }
    });

    it(`${nome}: na direção ambígua pega um VIZINHO, e sempre o mesmo`, () => {
      for (const dir of ambiguas) {
        const alvo = vai(hex(0, 0), dir)!;
        // Vizinho de verdade, não salto para a casa alinhada duas adiante.
        expect(Math.max(Math.abs(alvo.q), Math.abs(alvo.r), Math.abs(alvo.q + alvo.r))).toBe(1);
        // E a escolha não depende da ordem em que o mapa foi gerado: os dois
        // candidatos empatam, e o desempate é por coordenada.
        expect(vai(hex(0, 0), dir)).toEqual(alvo);
      }
    });

    it(`${nome}: com a âncora guardada, o cursor não escorrega na diagonal`, () => {
      // Sem ela, cada tecla pegava sempre o mesmo lado do empate e o cursor
      // subia (ou descia) na diagonal até a borda.
      for (const dir of ambiguas) {
        const vertical = dir === 'cima' || dir === 'baixo';
        const origem = hex(0, 0);
        const ancora = vertical ? px(origem).x : px(origem).y;
        let cursor = origem;
        for (let i = 0; i < 3; i++) {
          const proximo = vai(cursor, dir, ancora);
          if (!proximo) break;
          cursor = proximo;
          const p = px(cursor);
          const desvio = Math.abs((vertical ? p.x : p.y) - ancora);
          // Nunca se afasta mais de meia casa da linha de onde partiu.
          expect(desvio).toBeLessThanOrEqual(Math.sqrt(3) / 2 * 120 + 0.001);
        }
      }
    });

    it(`${nome}: ir e voltar devolve o cursor à casa de origem`, () => {
      for (const [ida, volta] of [['cima', 'baixo'], ['esquerda', 'direita']] as const) {
        const origem = hex(0, 0);
        const vertical = ida === 'cima';
        const ancora = vertical ? px(origem).x : px(origem).y;
        const foi = hexNaDirecao(origem, ida, TABULEIRO, px, ancora)!;
        expect(hexNaDirecao(foi, volta, TABULEIRO, px, ancora)).toEqual(origem);
      }
    });
  }

  it('na borda, a seta que sairia do tabuleiro não leva a lugar nenhum', () => {
    // (3,0) é o hexágono mais à direita de todos: não há vizinho adiante.
    expect(anda(hex(3, 0), 'direita')).toBeNull();
    expect(anda(hex(-3, 0), 'esquerda')).toBeNull();
  });

  it('o cursor anda de VIZINHO em vizinho, nunca pulando casa', () => {
    // De topo chato, a casa alinhada à direita de (0,0) é (2,-1), duas
    // colunas adiante. Deixar a seta ir até lá seria um salto.
    const aoLado = anda(hex(0, 0), 'direita')!;
    expect(Math.abs(aoLado.q)).toBe(1);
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
