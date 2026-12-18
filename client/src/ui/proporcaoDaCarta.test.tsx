/** @vitest-environment jsdom */
import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Carta } from './Carta';
import { MEDIDAS, larguraDaCarta, type TamanhoDeCarta } from './cartaMedidas';
import { dadosDaCarta } from './cartaDados';
import { translations } from './translations';
import { PROPORCAO_DA_CARTA, LATAO, TEMAS } from '../art/tokens';

/**
 * A CARTA TEM UMA PROPORÇÃO, E É UMA SÓ.
 *
 * `MEDIDAS` declarava só a LARGURA e deixava a altura cair do conteúdo, então
 * a mesma carta tinha quatro proporções na mesma build — medido no navegador:
 *
 *   mão                  92×131 → 1,42
 *   detalhe             232×296 → 1,28
 *   construtor, celular 175×201 → 1,15
 *   construtor, desktop 242×201 → 0,83   ← uma carta DEITADA
 *
 * A última ninguém tinha escolhido: o construtor mandava `esticar` dentro de
 * uma grade de colunas fixas, a largura virava a da coluna e a altura
 * continuava vindo do conteúdo. Depois da correção, 1,399–1,418 em todo
 * lugar e em toda tela.
 *
 * jsdom não faz layout, então o que se testa aqui é o CONTRATO — o piso que o
 * componente escreve e a largura que a grade lê. A proporção de verdade se
 * mede no navegador, e está registrada em `Armadilhas.md`.
 */

const t = translations.pt;
const TAMANHOS: TamanhoDeCarta[] = ['pequena', 'media', 'grande'];
const dados = dadosDaCarta('unit_arqueiro', 'pt')!;

const raiz = (c: HTMLElement) => c.querySelector('[data-carta]') as HTMLElement;

describe('toda carta nasce com o piso da proporção', () => {
  it.each(TAMANHOS)('%s: a altura mínima é largura × 1,4', (tamanho) => {
    const { container } = render(<Carta dados={dados} rotulos={t} tamanho={tamanho} />);
    const esperado = Math.round(MEDIDAS[tamanho].largura * PROPORCAO_DA_CARTA);
    expect(raiz(container).style.minHeight).toBe(`${esperado}px`);
  });

  it('esticada NÃO tem piso: ali quem manda na largura é o contêiner', () => {
    const { container } = render(<Carta dados={dados} rotulos={t} tamanho="media" esticar />);
    expect(raiz(container).style.minHeight).toBe('');
    expect(raiz(container).style.width).toBe('100%');
  });

  it('o piso só empurra se as camadas crescerem — senão vira tira de borda', () => {
    const { container } = render(<Carta dados={dados} rotulos={t} tamanho="media" />);
    const r = raiz(container);
    expect(r.style.display).toBe('flex');
    const borda = r.firstElementChild as HTMLElement;
    const face = borda.firstElementChild as HTMLElement;
    // jsdom normaliza `flex: 1` para a forma longa.
    expect(borda.style.flex).toBe('1 1 0%');
    expect(face.style.flex).toBe('1 1 0%');
  });

  it('a largura de desenho é legível de fora, para a grade se medir por ela', () => {
    for (const tamanho of TAMANHOS) {
      expect(larguraDaCarta(tamanho)).toBe(MEDIDAS[tamanho].largura);
    }
  });
});

describe('o selo de cópias não é latão — latão é recurso, e cópia não é', () => {
  it('veste a paleta do chrome, não a do custo de mana', () => {
    const { container } = render(
      <Carta dados={dados} rotulos={t} tamanho="media" copias={2} />,
    );
    const selo = [...container.querySelectorAll('span')].find(n => n.textContent === '×2')!;
    expect(selo).toBeTruthy();
    // Os dois selos eram da MESMA tinta: hexágono de latão à esquerda (mana) e
    // quadrado de latão à direita (cópias). A 22px a forma não separa sozinha.
    expect(selo.style.background).toContain('moldura');
    expect(selo.style.background).not.toContain(LATAO.base);
  });

  it('e é CLARO: o selo mora fora da carta, então separa da PÁGINA', () => {
    const { container } = render(
      <Carta dados={dados} rotulos={t} tamanho="media" copias={2} />,
    );
    const selo = [...container.querySelectorAll('span')].find(n => n.textContent === '×2')!;
    // `top:-6, right:-6` põe quase todo o selo FORA da carta, sobre a página
    // — que é `moldura`. Escuro sobre escuro ele some, e foi o que aconteceu
    // com `molduraAlta`: PEDRA[800] sobre PEDRA[900], sete pontos de luz.
    expect(selo.style.background).toContain('moldura-texto-fraco');
    for (const nome of ['claro', 'escuro'] as const) {
      const tema = TEMAS[nome];
      expect(luz(tema.molduraTextoFraco) - luz(tema.moldura)).toBeGreaterThan(40);
    }
  });

  it('o custo CONTINUA latão: mana é recurso, e recurso é latão (§4)', () => {
    const { container } = render(<Carta dados={dados} rotulos={t} tamanho="media" />);
    const hexagono = container.querySelector('svg polygon') as SVGElement;
    expect(hexagono.getAttribute('fill')).toBe(LATAO.base);
  });
});

/** Luminância relativa de um `#RRGGBB`, em 0–255. Só para medir separação. */
function luz(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
