import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { coroaDaMarca, vazioDaMarca, faviconSvg, MARCA_VIEWBOX } from './marcaCaminhos';
import { ANGULOS, LATAO, PEDRA } from './tokens';

const AQUI = dirname(fileURLToPath(import.meta.url));

/**
 * A MARCA NÃO PODE EXISTIR EM DOIS LUGARES.
 *
 * O favicon é um arquivo solto em `public/` — não importa componente, então a
 * tentação é redesenhar a coroa lá dentro. Seria a §3.2 do `CLAUDE.md` em
 * forma de desenho: a mesma coisa definida duas vezes, divergindo na primeira
 * vez que alguém mexer num lado só. `npm run marca` gera o arquivo a partir de
 * `art/marcaCaminhos.ts`, e este teste cobra que o versionado seja o gerado.
 */
describe('a marca', () => {
  it('o favicon versionado é exatamente o que o código gera', () => {
    const emDisco = readFileSync(resolve(AQUI, '../../public/favicon.svg'), 'utf8');
    const doCodigo = faviconSvg(PEDRA[800], LATAO);
    // Se este teste falhar, rode `npm run marca` — não edite o SVG à mão.
    expect(emDisco).toBe(doCodigo);
  });

  it('o favicon não é mais o raio roxo que veio do template', () => {
    const emDisco = readFileSync(resolve(AQUI, '../../public/favicon.svg'), 'utf8');
    expect(emDisco).toContain('<title>Hexum</title>');
    expect(emDisco.toLowerCase()).not.toContain('#863bff');
    // e é pequeno: o antigo tinha 9,5 kB de máscara, filtro e gradiente
    expect(emDisco.length).toBeLessThan(1200);
  });

  it('toda aresta da coroa está na família do hexágono', () => {
    // 0°, 30°, 60°, 90°, 120° e 150° — os mesmos `ANGULOS` dos tokens. O
    // desenho sai de `dy = dx·√3` justamente para não haver como sair da
    // família por acidente, e aqui isso é cobrado.
    const pontos = coroaDaMarca()
      .replace(/[MLZ]/g, ' ')
      .trim()
      .split(/\s+/)
      .map((par) => par.split(',').map(Number) as [number, number]);

    const permitidos = new Set<number>(ANGULOS as readonly number[]);
    for (let i = 0; i < pontos.length; i++) {
      const [x1, y1] = pontos[i];
      const [x2, y2] = pontos[(i + 1) % pontos.length];
      const graus = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      // A direção não importa, só o ângulo da reta: 210° é a mesma reta que 30°.
      const normalizado = Math.round(((graus % 180) + 180) % 180);
      expect([`${i}: ${normalizado}°`, permitidos.has(normalizado)]).toEqual([`${i}: ${normalizado}°`, true]);
    }
  });

  it('a caixa é quadrada e centrada na origem', () => {
    expect(MARCA_VIEWBOX).toBe('-50 -50 100 100');
  });

  it('o desenho cabe no campo, com folga', () => {
    const numeros = `${coroaDaMarca()} ${vazioDaMarca()}`
      .replace(/[MLZ]/g, ' ')
      .trim()
      .split(/\s+/)
      .map((par) => par.split(',').map(Number) as [number, number]);
    for (const [x, y] of numeros) {
      expect([`${x},${y}`, Math.abs(x) < 40 && Math.abs(y) < 40]).toEqual([`${x},${y}`, true]);
    }
  });
});
