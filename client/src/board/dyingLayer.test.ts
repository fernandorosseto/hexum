import { describe, it, expect } from 'vitest';
import { makeUnit, hex } from 'shared/src/testUtils';
import type { Unit } from 'shared';
import { unidadeDesenhadaEm, unidadesParaDesenhar } from './dyingLayer';

describe('camada de corpos (desenho)', () => {
  const vivo = makeUnit({ id: 'vivo', position: hex(1, 0) });
  const morto = makeUnit({ id: 'morto', playerId: 'p2', position: hex(2, -1) });

  it('casa vazia não desenha nada e não é corpo', () => {
    const r = unidadeDesenhadaEm(0, 0, { vivo }, { morto });
    expect(r.unit).toBeUndefined();
    expect(r.ehCorpo).toBe(false);
  });

  it('desenha a unidade viva, que não apaga realce', () => {
    const r = unidadeDesenhadaEm(1, 0, { vivo }, { morto });
    expect(r.unit?.id).toBe('vivo');
    expect(r.ehCorpo).toBe(false);
  });

  it('desenha o corpo e marca a casa como ocupada por cadáver', () => {
    const r = unidadeDesenhadaEm(2, -1, { vivo }, { morto });
    expect(r.unit?.id).toBe('morto');
    expect(r.ehCorpo).toBe(true);
  });

  it('quem está vivo na casa ganha do corpo que caiu nela', () => {
    // O Cavaleiro e o Assassino avançam para a casa do alvo abatido: por um
    // instante os dois estão na mesma coordenada, um em cada camada.
    const avancou = makeUnit({ id: 'cav', position: hex(2, -1) });
    const r = unidadeDesenhadaEm(2, -1, { cav: avancou }, { morto });
    expect(r.unit?.id).toBe('cav');
    expect(r.ehCorpo).toBe(false);
  });
});

describe('ordem de pintura com corpos', () => {
  // `alturaDe` injetado: o teste não precisa da geometria do hexágono, só da
  // ordem que ela produz.
  const altura = (u: Unit) => u.position.r * 100 + u.position.q * 10;

  it('o corpo continua na lista de desenho — era o bug', () => {
    // `UnitLayer` lia só `boardUnits`, então o sprite sumia no instante do
    // golpe enquanto o corte e o clarão de dano ainda tocavam.
    const vivo = makeUnit({ id: 'vivo', position: hex(0, 0) });
    const morto = makeUnit({ id: 'morto', playerId: 'p2', hp: 0, position: hex(1, 0) });

    const desenhadas = unidadesParaDesenhar({ vivo }, { morto }, altura);

    expect(desenhadas.map(u => u.id).sort()).toEqual(['morto', 'vivo']);
  });

  it('na mesma casa, o vivo é pintado por cima do corpo', () => {
    // O Cavaleiro e o Assassino avançam para a casa do alvo abatido.
    const atacante = makeUnit({ id: 'cav', position: hex(1, 0) });
    const morto = makeUnit({ id: 'morto', playerId: 'p2', hp: 0, position: hex(1, 0) });

    const desenhadas = unidadesParaDesenhar({ cav: atacante }, { morto }, altura);

    expect(desenhadas.map(u => u.id)).toEqual(['morto', 'cav']);
  });

  it('id que voltou a existir no tabuleiro não é desenhado duas vezes', () => {
    const vivo = makeUnit({ id: 'mesma', position: hex(0, 0) });
    const fantasma = makeUnit({ id: 'mesma', hp: 0, position: hex(2, 0) });

    const desenhadas = unidadesParaDesenhar({ mesma: vivo }, { mesma: fantasma }, altura);

    expect(desenhadas).toEqual([vivo]);
  });

  it('sem corpo nenhum, a ordem dos vivos é a de antes: do fundo para a frente', () => {
    const frente = makeUnit({ id: 'frente', position: hex(0, 2) });
    const fundo = makeUnit({ id: 'fundo', position: hex(0, -2) });

    const desenhadas = unidadesParaDesenhar({ frente, fundo }, {}, altura);

    expect(desenhadas.map(u => u.id)).toEqual(['frente', 'fundo']);
  });
});
