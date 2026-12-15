import { describe, it, expect } from 'vitest';
import { makeUnit, hex } from 'shared/src/testUtils';
import { unidadeDesenhadaEm } from './dyingLayer';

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
