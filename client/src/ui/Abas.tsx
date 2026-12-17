// ============================================================
//  ui/Abas.tsx
//  A barra segmentada: dificuldade, criar/entrar, entrar/registrar.
//
//  Era a MESMA barra escrita três vezes, em três telas, com três cores
//  diferentes: âmbar no seletor de dificuldade, índigo no lobby, âmbar de
//  novo no login — e `rounded-xl`/`rounded-lg` em todas. É a forma exata da
//  §3.2 do CLAUDE.md (a mesma regra em dois lugares diverge), só que em
//  aparência. Aqui a seleção é LATÃO, e há um lugar só para mudar isso.
// ============================================================
import React from 'react';
import { corteCss, LATAO, TIPO, ESPACO } from '../art/tokens';
import { varTema } from '../art/tema';

export interface Aba<T extends string> {
  id: T;
  rotulo: string;
  icone?: React.ReactNode;
}

export interface AbasProps<T extends string> {
  opcoes: Aba<T>[];
  valor: T;
  aoTrocar: (id: T) => void;
  /** Rótulo acessível do grupo. */
  nome: string;
  className?: string;
  style?: React.CSSProperties;
}

export function Abas<T extends string>({
  opcoes, valor, aoTrocar, nome, className = '', style,
}: AbasProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={nome}
      className={className}
      style={{
        display: 'flex', gap: 2, padding: 2,
        clipPath: corteCss(8),
        background: varTema('molduraAlta'),
        ...style,
      }}
    >
      {opcoes.map(opcao => {
        const ativo = opcao.id === valor;
        return (
          <button
            key={opcao.id}
            role="radio"
            aria-checked={ativo}
            onClick={() => aoTrocar(opcao.id)}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
              gap: ESPACO.sm, padding: `${ESPACO.sm}px ${ESPACO.xs}px`,
              clipPath: corteCss(6),
              border: 'none', cursor: 'pointer',
              background: ativo ? LATAO.base : 'transparent',
              color: ativo ? varTema('moldura') : varTema('molduraTextoFraco'),
              fontFamily: TIPO.familia.texto, fontSize: TIPO.micro - 1,
              fontWeight: TIPO.peso.display, textTransform: 'uppercase',
              letterSpacing: TIPO.rastreio.largo,
              transition: 'background 150ms ease, color 150ms ease',
            }}
          >
            {opcao.icone}
            {opcao.rotulo}
          </button>
        );
      })}
    </div>
  );
}
