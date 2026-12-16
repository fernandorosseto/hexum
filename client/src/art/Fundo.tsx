/**
 * O FUNDO.
 *
 * Saiu a fotografia (`background.jpg`). Entra: gradiente chapado da pedra,
 * vinheta, e uma trama hexagonal de baixíssimo contraste (≤4% de luminância),
 * PARADA. Ver `Design_Visual.md` §8.
 *
 * Os três motivos, nesta ordem: a foto não contrastava com o tabuleiro, tinha
 * detalhe demais competindo com a peça, e cada tela carregava a sua cópia. O
 * peso era o menor dos três — a foto tinha 99 kB, não é por aí que o ganho
 * vem; o ganho é o tabuleiro passar a ser a única coisa com detalhe na tela.
 *
 * As cores saem das variáveis `--tema-*`, escritas por `art/tema.ts`. Nenhum
 * valor literal aqui: trocar o tema troca este fundo junto, de graça.
 */
import React, { useId } from 'react';
import { pontosHexagono, TEMAS } from './tokens';
import type { NomeDeTema } from './tema';

interface Props {
  /**
   * Lado do hexágono da trama. Pequeno de propósito: na escala do tabuleiro a
   * trama lia como um SEGUNDO tabuleiro atrás do primeiro, em vez de textura.
   */
  escala?: number;
  /**
   * Força um tema, em vez de seguir o do documento. Os menus pedem `escuro`
   * porque ainda são escuros — a 7.6 os alinha ao tema e esta prop sai.
   */
  tema?: NomeDeTema;
  className?: string;
}

export const Fundo: React.FC<Props> = ({ escala = 16, tema, className = '' }) => {
  const id = useId();
  const padraoId = `trama-${id.replace(/:/g, '')}`;
  // Sem `tema`, lê as variáveis do documento; com `tema`, crava os valores
  // daquele tema — que saem do MESMO objeto de tokens, então não há segunda
  // paleta, só uma leitura diferente da mesma.
  const t = tema ? TEMAS[tema] : null;
  const cor = (chave: 'fundoDe' | 'fundoPara' | 'vinheta' | 'trama') =>
    t ? t[chave] : `var(--tema-${chave === 'fundoDe' ? 'fundo-de' : chave === 'fundoPara' ? 'fundo-para' : chave})`;

  // Um hexágono de bico para cima repete num retângulo de √3·s por 3·s. O
  // desenho nos quatro cantos mais o do centro faz as arestas casarem com a
  // cópia vizinha, então a trama não tem costura.
  const largura = Math.sqrt(3) * escala;
  const altura = 3 * escala;
  const pontos = pontosHexagono(escala);
  const centros: Array<[number, number]> = [
    [0, 0], [largura, 0], [0, altura], [largura, altura],
    [largura / 2, altura / 2],
  ];

  return (
    <div aria-hidden className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {/* 1. O gradiente da pedra. Uma fonte de luz, do alto à esquerda. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            `linear-gradient(145deg, ${cor('fundoDe')} 0%, ${cor('fundoPara')} 100%)`,
        }}
      />

      {/* 2. A trama. Vetor, parada, e fraca o bastante para não ser "textura". */}
      <svg className="absolute inset-0 w-full h-full" aria-hidden>
        <defs>
          <pattern
            id={padraoId}
            width={largura}
            height={altura}
            patternUnits="userSpaceOnUse"
          >
            {centros.map(([cx, cy], i) => (
              <polygon
                key={i}
                points={pontos}
                transform={`translate(${cx}, ${cy})`}
                fill="none"
                stroke={cor('trama')}
                strokeWidth={1.5}
              />
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${padraoId})`} />
      </svg>

      {/* 3. A vinheta. É ela que empurra o olho para o centro do tabuleiro. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            `radial-gradient(ellipse at 50% 45%, transparent 35%, ${cor('vinheta')} 100%)`,
        }}
      />
    </div>
  );
};
