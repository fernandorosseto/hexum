// ============================================================
//  art/Icone.tsx
//  Os ícones do CHROME: menu, tutorial, barra de botões.
//
//  Não confundir com os três conjuntos que já existiam, porque cada um tem o
//  seu papel e o seu lugar:
//
//  - `UnitGlyph.tsx` — a PEÇA. É arte de jogo, e recolore pelo dono.
//  - `CardGlyph.tsx` — a carta de feitiço e de artefato.
//  - `Marca.tsx`     — ⚔ e ♥, que são DADO DE REGRA.
//  - `Icone.tsx`     — isto. Navegação e interface: nada aqui é regra.
//
//  Existem porque o menu, o tutorial e os botões flutuantes vinham com emoji
//  (⚔️ 🛠️ 👥 🃏 📖 📩 ⏱️ ⌨️ 👑 💎 📜 🇧🇷). Emoji é fonte de terceiro: sai
//  colorido numa fonte e chapado em outra, muda de largura por plataforma e
//  não obedece ao tema (§4, "emoji é fonte de terceiro"). Em texto corrido de
//  menu ainda é aceitável; como SINALIZAÇÃO, não.
//
//  Regras, as mesmas do resto de `art/`: grade de 24, `currentColor`, traço de
//  2, nada de cor cravada, nada de gradiente.
// ============================================================
import React from 'react';

export interface IconeProps {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
}

const Casca: React.FC<IconeProps & { nome: string; children: React.ReactNode }> = ({
  size = 20, className = '', style, title, nome, children,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={style}
    role={title ? 'img' : undefined}
    aria-hidden={title ? undefined : true}
    data-icone={nome}
  >
    {title && <title>{title}</title>}
    {children}
  </svg>
);

/** Oficina — o modo Sandbox. */
export const IconeOficina: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="oficina">
    <path d="M14.7 6.3a4 4 0 0 1-5 5L5 16v3h3l4.7-4.7a4 4 0 0 0 5-5l-2.3 2.3-2-2z" />
  </Casca>
);

/** Dupla — partida contra amigo. */
export const IconeDupla: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="dupla">
    <circle cx="9" cy="9" r="3.2" />
    <circle cx="16.5" cy="10.5" r="2.4" />
    <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 15.5a4.5 4.5 0 0 1 4.5 3.5" />
  </Casca>
);

/** Baralho — o construtor. */
export const IconeBaralho: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="baralho">
    <path d="M8.5 7.5h10v13h-10z" />
    <path d="M5.5 5.5h2v12" />
  </Casca>
);

/** Livro — como jogar. */
export const IconeLivro: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="livro">
    <path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z" />
  </Casca>
);

/** Carta (correspondência) — o link de feedback. */
export const IconeCarta: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="carta">
    <path d="M3 6.5h18v11H3z" />
    <path d="m3.5 7 8.5 6.5L20.5 7" />
  </Casca>
);

/** Porta — sair da conta. */
export const IconeSair: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="sair">
    <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h6a2 2 0 012 2v1" />
  </Casca>
);

/** Teclado — a lista de atalhos. */
export const IconeTeclado: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="teclado">
    <path d="M2.5 6h19v12h-19z" />
    <path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8" />
  </Casca>
);

/** Relógio — o tempo de partida. */
export const IconeRelogio: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="relogio">
    <circle cx="12" cy="12.5" r="8" />
    <path d="M12 8v4.5l3 2" />
  </Casca>
);

/** Hexágono — a mana, que é o recurso do jogo. */
export const IconeMana: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="mana">
    <path d="M12 3.5 19.4 7.75v8.5L12 20.5 4.6 16.25v-8.5z" />
  </Casca>
);

/** Pergaminho — a mão e as cartas. */
export const IconePergaminho: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="pergaminho">
    <path d="M6 4h12v16H6z" />
    <path d="M9.5 8.5h5M9.5 12h5M9.5 15.5h3" />
  </Casca>
);

/**
 * Confere e Recusa — os dois sinais de estado da página `/status`.
 *
 * São FORMA, não cor: um V e um X sobrevivem a `grayscale(1)` e a quem não
 * separa verde de vermelho, que é a regra do projeto para todo sinal. A cor
 * vem junto por cima, mas não é ela que carrega a informação.
 */
export const IconeConfere: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="confere">
    <path d="M4 12.5 9.5 18 20 6" />
  </Casca>
);

export const IconeRecusa: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="recusa">
    <path d="M6 6 18 18M18 6 6 18" />
  </Casca>
);

/** Alerta — erro de formulário. É a FORMA que diz "algo deu errado". */
export const IconeAlerta: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="alerta">
    <path d="M12 4 21 19.5H3z" />
    <path d="M12 10v4M12 17h.01" />
  </Casca>
);

/** Copiar — o código da sala. */
export const IconeCopiar: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="copiar">
    <path d="M9 9h11v11H9z" />
    <path d="M5 15H4V4h11v1" />
  </Casca>
);

/** Voltar. */
export const IconeVoltar: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="voltar">
    <path d="M15 19l-7-7 7-7" />
  </Casca>
);

/** Torre — criar sala. */
export const IconeTorre: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="torre">
    <path d="M5 20V7l2.5 1.5V5l2.5 1.5V4h4v2.5L16.5 5v3.5L19 7v13z" />
  </Casca>
);

/** Porta — entrar em sala. */
export const IconePorta: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="porta">
    <path d="M14 4H6v16h8" />
    <path d="M11 12h9m0 0-3-3m3 3-3 3" />
  </Casca>
);

/** Escudo — criar conta. Chrome, não regra: o escudo DE JOGO é `BuffGlyph`. */
export const IconeEscudo: React.FC<IconeProps> = (p) => (
  <Casca {...p} nome="escudo">
    <path d="M12 3.5 19.5 6v6.5c0 4-3.2 6.8-7.5 8-4.3-1.2-7.5-4-7.5-8V6z" />
  </Casca>
);
