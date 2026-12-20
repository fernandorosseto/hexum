/** @vitest-environment jsdom */
import { describe, it, expect } from 'vitest';
import { aplicarIdioma } from './tema';

describe('aplicarIdioma', () => {
  it('sincroniza document.documentElement.lang entre pt-BR e en', () => {
    aplicarIdioma('pt');
    expect(document.documentElement.lang).toBe('pt-BR');

    aplicarIdioma('en');
    expect(document.documentElement.lang).toBe('en');
  });
});
