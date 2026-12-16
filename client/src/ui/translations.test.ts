import { describe, it, expect } from 'vitest';
import { translations } from './translations';

/**
 * O typecheck já impede chave de `en` sem par em `pt` (é assim que
 * `Dicionario` é definido). O que ele NÃO pega é o par existir e estar vazio,
 * ou ser a frase em inglês copiada — i18n que apodrece em silêncio.
 */
describe('dicionário da interface', () => {
  const chaves = Object.keys(translations.en) as (keyof typeof translations.en)[];

  it('tem as mesmas chaves nos dois idiomas', () => {
    expect(Object.keys(translations.pt).sort()).toEqual(chaves.slice().sort());
  });

  it('nenhuma tradução está vazia', () => {
    for (const k of chaves) {
      expect(translations.en[k].trim(), k).not.toBe('');
      expect(translations.pt[k].trim(), k).not.toBe('');
    }
  });

  it('as frases longas foram de fato traduzidas, não copiadas', () => {
    // Palavra solta ('Feedback', 'PASS') pode ser igual nos dois idiomas de
    // propósito. Frase com espaço, não: igual significa que ninguém traduziu.
    // Exceção explícita, não regra frouxa: nome próprio não se traduz.
    const iguaisDePropósito: string[] = ['copyright'];

    const copiadas = chaves.filter(k => {
      if (iguaisDePropósito.includes(k)) return false;
      const ingles = translations.en[k];
      return ingles.includes(' ') && ingles.length > 12 && translations.pt[k] === ingles;
    });
    expect(copiadas).toEqual([]);
  });

  it('os campos interpolados sobrevivem à tradução', () => {
    const campos = (t: string) => (t.match(/\{(\w+)\}/g) ?? []).sort().join(',');
    for (const k of chaves) {
      expect(campos(translations.pt[k]), k).toBe(campos(translations.en[k]));
    }
  });
});
