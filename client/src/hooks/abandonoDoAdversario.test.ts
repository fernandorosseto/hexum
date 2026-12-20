// ============================================================
//  hooks/abandonoDoAdversario.test.ts
//  Testa a regra pura de detecção de abandono no PvP.
// ============================================================
import { describe, it, expect } from 'vitest';
import { RITMO } from '../art/motion';
import { situacaoDoAdversario } from './abandonoDoAdversario';

describe('situacaoDoAdversario', () => {
  it('sinal explícito de saída ganha de qualquer tempo e de qualquer turno', () => {
    expect(situacaoDoAdversario({
      saiuSinalizado: true,
      msDesdeAUltimaNoticia: 0,
      ehMinhaVez: false,
      partidaAcabou: false,
    })).toBe('saiu');

    expect(situacaoDoAdversario({
      saiuSinalizado: true,
      msDesdeAUltimaNoticia: 0,
      ehMinhaVez: true,
      partidaAcabou: false,
    })).toBe('saiu');
  });

  it('quando é a minha vez (sem sinal de saída), devolve sempre presente por mais que eu demore', () => {
    expect(situacaoDoAdversario({
      saiuSinalizado: false,
      msDesdeAUltimaNoticia: RITMO.abandonoConfirmado * 10,
      ehMinhaVez: true,
      partidaAcabou: false,
    })).toBe('presente');
  });

  it('quando a partida já acabou, devolve sempre presente mesmo com sinal de saída', () => {
    expect(situacaoDoAdversario({
      saiuSinalizado: true,
      msDesdeAUltimaNoticia: RITMO.abandonoConfirmado * 10,
      ehMinhaVez: false,
      partidaAcabou: true,
    })).toBe('presente');
  });

  it('abaixo de abandonoSuspeito devolve presente', () => {
    expect(situacaoDoAdversario({
      saiuSinalizado: false,
      msDesdeAUltimaNoticia: RITMO.abandonoSuspeito - 1,
      ehMinhaVez: false,
      partidaAcabou: false,
    })).toBe('presente');
  });

  it('entre abandonoSuspeito e abandonoConfirmado devolve suspeito (avisa sem oferecer encerrar)', () => {
    expect(situacaoDoAdversario({
      saiuSinalizado: false,
      msDesdeAUltimaNoticia: RITMO.abandonoSuspeito,
      ehMinhaVez: false,
      partidaAcabou: false,
    })).toBe('suspeito');

    expect(situacaoDoAdversario({
      saiuSinalizado: false,
      msDesdeAUltimaNoticia: RITMO.abandonoConfirmado - 1,
      ehMinhaVez: false,
      partidaAcabou: false,
    })).toBe('suspeito');
  });

  it('a partir de abandonoConfirmado devolve confirmado (oferece encerrar)', () => {
    expect(situacaoDoAdversario({
      saiuSinalizado: false,
      msDesdeAUltimaNoticia: RITMO.abandonoConfirmado,
      ehMinhaVez: false,
      partidaAcabou: false,
    })).toBe('confirmado');
  });
});
