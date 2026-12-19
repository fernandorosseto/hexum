// ============================================================
//  firebase/diagnosticoPvp.test.ts
//  A tela só pode dizer o motivo se o motivo existir como DADO.
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  disponibilidadeDoPvp,
  motivoDaFalha,
  CHAVE_DO_MOTIVO,
  ERRO_SEM_FIREBASE,
  type FalhaPvp,
} from './diagnosticoPvp';
import { translations } from '../ui/translations';

describe('disponibilidadeDoPvp: a pergunta respondida ANTES do clique', () => {
  it('sem credenciais do Firebase não há servidor para hospedar a sala', () => {
    expect(disponibilidadeDoPvp(false, false)).toBe('sem-configuracao');
    // Nem com sessão: sem configuração não existe sessão de verdade.
    expect(disponibilidadeDoPvp(false, true)).toBe('sem-configuracao');
  });

  it('configurado mas sem sessão real é o CONVIDADO LOCAL: o servidor recusa tudo', () => {
    expect(disponibilidadeDoPvp(true, false)).toBe('sessao-local');
  });

  it('configurado e com sessão real: dá para jogar', () => {
    expect(disponibilidadeDoPvp(true, true)).toBe('ok');
  });
});

describe('motivoDaFalha: a classificação de uma chamada que JÁ falhou', () => {
  it('lê o código do FirebaseError', () => {
    expect(motivoDaFalha({ code: 'permission-denied' })).toBe('permissao');
    expect(motivoDaFalha({ code: 'unauthenticated' })).toBe('permissao');
    expect(motivoDaFalha({ code: 'unavailable' })).toBe('rede');
    expect(motivoDaFalha({ code: 'deadline-exceeded' })).toBe('rede');
  });

  it('reconhece pelo TEXTO a falta de Firebase — esse erro não tem código', () => {
    expect(motivoDaFalha(new Error(ERRO_SEM_FIREBASE))).toBe('sem-configuracao');
  });

  it('erro de rede do navegador também não tem código', () => {
    expect(motivoDaFalha(new TypeError('Failed to fetch'))).toBe('rede');
    expect(motivoDaFalha(new Error('NetworkError when attempting to fetch'))).toBe('rede');
  });

  it('o que não dá para classificar vira desconhecido, e o texto manda ao console', () => {
    expect(motivoDaFalha(new Error('qualquer outra coisa'))).toBe('desconhecido');
    expect(motivoDaFalha(undefined)).toBe('desconhecido');
    expect(motivoDaFalha('string solta')).toBe('desconhecido');
  });

  it('NUNCA devolve ok: uma exceção não é sucesso', () => {
    const amostras: unknown[] = [
      { code: 'permission-denied' }, new Error(ERRO_SEM_FIREBASE),
      new TypeError('Failed to fetch'), new Error('???'), null,
    ];
    for (const erro of amostras) expect(motivoDaFalha(erro)).not.toBe('ok');
  });
});

describe('CHAVE_DO_MOTIVO: todo motivo tem frase, nos dois idiomas', () => {
  const motivos: FalhaPvp[] = [
    'sem-configuracao', 'sessao-local', 'permissao', 'rede', 'desconhecido',
  ];

  it('cobre todos os motivos de falha', () => {
    expect(Object.keys(CHAVE_DO_MOTIVO).sort()).toEqual([...motivos].sort());
  });

  it('cada chave existe em en e em pt, e não está vazia', () => {
    for (const motivo of motivos) {
      const chave = CHAVE_DO_MOTIVO[motivo];
      expect(translations.en[chave], `en.${chave}`).toBeTruthy();
      expect(translations.pt[chave], `pt.${chave}`).toBeTruthy();
    }
  });

  it('cada motivo tem frase PRÓPRIA — dizer o mesmo cinco vezes é não dizer', () => {
    const frases = motivos.map(m => translations.pt[CHAVE_DO_MOTIVO[m]]);
    expect(new Set(frases).size).toBe(motivos.length);
  });
});
