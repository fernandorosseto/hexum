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

describe('nenhum texto de interface escapa do dicionário', () => {
  // Achado duas vezes na mão: "Aguardando jogadas..." e "Carregando..." em
  // português com a UI em inglês, mais quatro `title`/`aria-label`/`placeholder`.
  // Repare que nenhum deles tinha acento — procurar por acento não pega.
  //
  // Estes passam, e por quê:
  const PERMITIDOS = new Set([
    'Feedback Beta', // marca; igual nos dois idiomas
  ]);

  // `import.meta.glob` do Vite em vez de `fs`: o tsconfig do cliente não
  // carrega os tipos de Node, e o teste roda no mesmo ambiente do app.
  const fontes = import.meta.glob('../**/*.tsx', {
    query: '?raw', import: 'default', eager: true
  }) as Record<string, string>;

  const arquivos = Object.keys(fontes).filter(f => !f.includes('.test.'));

  it('encontrou os arquivos de interface', () => {
    expect(arquivos.length).toBeGreaterThan(5);
  });

  it.each(arquivos)('%s', (arquivo) => {
    const fonte = fontes[arquivo];
    const achados: string[] = [];

    // Texto solto entre tags: >Alguma Coisa<
    for (const m of fonte.matchAll(/>\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’.!?,-]*(?:\s+[A-Za-zÀ-ÿ'’.!?,-]+)+)\s*</g)) {
      achados.push(m[1].trim());
    }
    // Atributos que o usuário lê
    for (const m of fonte.matchAll(/(?:placeholder|title|aria-label)="([^"]+)"/g)) {
      achados.push(m[1].trim());
    }

    const crus = achados.filter(texto => /\s/.test(texto) && !PERMITIDOS.has(texto));
    expect(crus, `texto fixo na fonte em vez de vir de translations.ts: ${crus.join(' | ')}`)
      .toEqual([]);
  });
});
