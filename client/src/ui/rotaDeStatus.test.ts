// ============================================================
//  ui/rotaDeStatus.test.ts
//  `/status` tem que abrir o diagnóstico, e NADA MAIS pode abri-lo.
//
//  O `vercel.json` reescreve `/(.*)` para `/index.html`, então todo caminho
//  errado também chega aqui. Um predicado frouxo trocaria o jogo pelo
//  diagnóstico em qualquer URL digitada torto — e o jogo é o que a pessoa veio
//  ver.
// ============================================================
import { describe, it, expect } from 'vitest';
import { ehRotaDeStatus } from './rotaDeStatus';

describe('a rota /status', () => {
  it('abre no caminho, com e sem barra no fim', () => {
    // As duas chegam: quem digita escreve `/status`, e quem copia um link às
    // vezes leva a barra junto.
    expect(ehRotaDeStatus('/status')).toBe(true);
    expect(ehRotaDeStatus('/status/')).toBe(true);
  });

  it('ignora a caixa, porque o caminho vem do navegador', () => {
    expect(ehRotaDeStatus('/STATUS')).toBe(true);
    expect(ehRotaDeStatus('/Status/')).toBe(true);
  });

  it('não abre na raiz nem em nenhuma outra tela', () => {
    expect(ehRotaDeStatus('/')).toBe(false);
    expect(ehRotaDeStatus('')).toBe(false);
    expect(ehRotaDeStatus('/jogo')).toBe(false);
  });

  it('não abre em caminho que apenas CONTÉM "status"', () => {
    // O erro clássico de usar `includes`: estes são caminhos de jogo, e
    // qualquer um deles trocaria o tabuleiro por uma tela de diagnóstico.
    expect(ehRotaDeStatus('/status-da-sala')).toBe(false);
    expect(ehRotaDeStatus('/meu/status')).toBe(false);
    expect(ehRotaDeStatus('/statuses')).toBe(false);
    expect(ehRotaDeStatus('/status/extra')).toBe(false);
  });
});
