import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { coroaDaMarca, vazioDaMarca, faviconSvg, manifestoDaMarca, MARCA_VIEWBOX } from './marcaCaminhos';
import { ANGULOS, LATAO, PEDRA } from './tokens';

const AQUI = dirname(fileURLToPath(import.meta.url));
const PNG_ASSINATURA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function dimensoesDoPng(caminho: string): { largura: number; altura: number; bytes: number } {
  const buf = readFileSync(caminho);
  expect(buf.subarray(0, 8).equals(PNG_ASSINATURA)).toBe(true);
  return {
    largura: buf.readUInt32BE(16),
    altura: buf.readUInt32BE(20),
    bytes: buf.length,
  };
}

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
    const emDisco = readFileSync(resolve(AQUI, '../../public/favicon.svg'), 'utf8').replace(/\r\n/g, '\n');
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

  it('o manifest.webmanifest versionado bate com os tokens da marca', () => {
    const emDisco = readFileSync(resolve(AQUI, '../../public/manifest.webmanifest'), 'utf8').replace(/\r\n/g, '\n');
    const doCodigo = manifestoDaMarca(PEDRA[900]);
    // Se falhar, rode `npm run marca` — não edite o manifest à mão.
    expect(emDisco).toBe(doCodigo);
  });

  it('o index.html publica Open Graph, Twitter, manifest, apple-touch-icon e theme-color dos tokens', () => {
    const html = readFileSync(resolve(AQUI, '../../index.html'), 'utf8');
    expect(html).toContain(`<meta name="theme-color" content="${PEDRA[900]}" />`);
    expect(html).toContain('<meta property="og:title" content="Hexum" />');
    expect(html).toContain('<meta property="og:image" content="/og.png" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />');
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
  });

  it('og.png (1200×630) e apple-touch-icon.png (180×180) existem como PNGs válidos nas dimensões certas', () => {
    const og = dimensoesDoPng(resolve(AQUI, '../../public/og.png'));
    expect(og.largura).toBe(1200);
    expect(og.altura).toBe(630);
    expect(og.bytes).toBeGreaterThan(2000);

    const apple = dimensoesDoPng(resolve(AQUI, '../../public/apple-touch-icon.png'));
    expect(apple.largura).toBe(180);
    expect(apple.altura).toBe(180);
    expect(apple.bytes).toBeGreaterThan(500);
  });

  it('robots.txt bloqueia /status e libera a raiz', () => {
    const robots = readFileSync(resolve(AQUI, '../../public/robots.txt'), 'utf8');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Disallow: /status');
  });
});
