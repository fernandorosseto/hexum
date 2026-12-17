// ============================================================
//  ui/superficie.test.ts
//  A rede da 7.6: nenhum componente de interface nomeia cor.
//
//  `art/superficie.test.tsx` já cobria `art/`. Esta cobre `ui/` e o `App`,
//  que eram os ~550 literais restantes — cinco famílias de cor do Tailwind
//  (índigo, esmeralda, âmbar, roxo, ardósia) convivendo com o esmalte do
//  tabuleiro e com o latão. A varredura é o que impede a sexta.
//
//  A 7.7 trouxe `animations/` para dentro da rede, que era a exceção
//  declarada da 7.6: eram ~110 literais em dezoito arquivos — laranja e
//  amarelo de explosão, ciano de gelo, dois vermelhos de sangue, verde de
//  cura, azul de raio. Com os efeitos redesenhados em latão e esmalte, a
//  exceção deixou de ter motivo. O `@keyframes` de combate entra junto: o
//  clarão vermelho de dano morava no CSS, fora do alcance de qualquer
//  varredura de TSX.
// ============================================================
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

/**
 * As cores do Tailwind que não existem no jogo. `bg-black/40` entra aqui
 * junto: véu é `VEU`, nos tokens.
 */
const PALETA = [
  'slate', 'gray', 'zinc', 'neutral', 'stone', 'red', 'orange', 'amber',
  'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue',
  'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'white', 'black',
].join('|');

const PROPRIEDADE = [
  'bg', 'text', 'border', 'from', 'via', 'to', 'shadow', 'ring', 'fill',
  'stroke', 'placeholder', 'divide', 'outline', 'decoration', 'accent',
].join('|');

const LITERAL = new RegExp(
  '#[0-9a-fA-F]{3,8}\\b'
  + '|\\brgba?\\('
  + `|\\b(?:${PROPRIEDADE})-(?:${PALETA})(?:-\\d{2,3})?(?:\\/\\d{1,3})?\\b`,
  'g',
);

/**
 * A ÚNICA isenção, e ela é de princípio: marca de terceiro se reproduz nas
 * cores da marca. Recolorir o logotipo do Google para o latão do jogo seria o
 * erro oposto ao que esta varredura existe para impedir.
 */
const ISENTOS: Record<string, string[]> = {
  './LoginPage.tsx': ['#4285F4', '#34A853', '#FBBC05', '#EA4335'],
};

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Tira comentário de bloco e de linha: citar a doença não reprova a cura. */
function semComentarios(fonte: string): string {
  return fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

describe('a interface pinta pelos tokens', () => {
  it('nenhum componente de `ui/`, de `animations/` nem o `App` crava cor', () => {
    const modulos = {
      ...import.meta.glob('./*.tsx', { query: '?raw', import: 'default', eager: true }),
      ...import.meta.glob('../App.tsx', { query: '?raw', import: 'default', eager: true }),
      ...import.meta.glob('../animations/*.tsx', { query: '?raw', import: 'default', eager: true }),
    };
    const ofensores: string[] = [];
    for (const [caminho, fonte] of Object.entries(modulos)) {
      if (caminho.includes('.test.')) continue;
      const achados = [...semComentarios(fonte as string).matchAll(LITERAL)]
        .map(m => m[0])
        .filter(achado => !(ISENTOS[caminho] ?? []).includes(achado));
      if (achados.length) ofensores.push(`${caminho}: ${achados.join(', ')}`);
    }
    expect(ofensores).toEqual([]);
  });

  it('a varredura de fato encontra a cor que o jogo não tem', () => {
    // Sem isto, um regex quebrado faria a suíte passar para sempre.
    const amostra = 'className="bg-indigo-600 text-emerald-400" style={{ color: "#0b622f" }}';
    expect([...amostra.matchAll(LITERAL)].map(m => m[0]))
      .toEqual(['bg-indigo-600', 'text-emerald-400', '#0b622f']);
  });

  it('a isenção do logotipo do Google é a única que existe', () => {
    expect(Object.keys(ISENTOS)).toEqual(['./LoginPage.tsx']);
  });

  it('o que a peça faz no CSS também não nomeia cor', () => {
    // O clarão VERMELHO de dano morava num `@keyframes`, fora do alcance de
    // qualquer varredura de TSX — e vermelho é o esmalte do p2. Hoje o bloco
    // tem três movimentos e nenhuma cor; a cor da peça vem do esmalte dela, e
    // a duração vem de `--tempo-*`, escrito por `art/motion.ts`.
    // Lido do DISCO: `?raw` numa folha de estilo devolve o que o Vite já
    // processou, e o que interessa aqui é o arquivo como está escrito.
    const css = readFileSync(resolve(__dirname, '../index.css'), 'utf8');
    const inicio = css.indexOf('@keyframes baque');
    const fim = css.indexOf('CHAVE GERAL DE ANIMAÇÃO');
    expect([inicio >= 0, fim > inicio]).toEqual([true, true]);
    expect([...css.slice(inicio, fim).matchAll(LITERAL)].map(m => m[0])).toEqual([]);
  });
});
