// ============================================================
//  ui/Painel.tsx
//  O painel. Um retângulo cortado a 30°, e nada mais.
//
//  Antes da 7.6 cada tela montava o seu: `bg-slate-900/95 backdrop-blur-xl
//  border border-white/10 rounded-2xl shadow-2xl` aqui, `bg-black/40
//  border-white/5 rounded-xl` ali, `bg-[#0a0d12] rounded-3xl` acolá — catorze
//  arquivos, ~550 cores literais, e nenhum deles cortado em 30°, que é a
//  assinatura geométrica do jogo. Painel novo nasce daqui.
// ============================================================
import React from 'react';
import { corteCss, ELEVACAO, type CantosCortados } from '../art/tokens';
import { varTema } from '../art/tema';

/**
 * `claro` é superfície de LEITURA, da família do tabuleiro e da carta.
 * `moldura` é CHROME: o que segura o tabuleiro — HUD, menu, diálogo.
 * `vazado` é moldura sem preenchimento: só a aresta, para agrupar sem pesar.
 */
export type TomDePainel = 'claro' | 'moldura' | 'vazado';

export interface PainelProps {
  tom?: TomDePainel;
  /** A perna do corte, em px. Painel pequeno pede corte pequeno. */
  perna?: number;
  cantos?: CantosCortados;
  elevacao?: keyof typeof ELEVACAO;
  /**
   * Faz as DUAS camadas ocuparem a altura do contêiner. Necessário porque a
   * aresta é uma camada de fora: sem isto, `h-full` no conteúdo mede uma
   * caixa de altura automática e colapsa (foi o que aconteceu na janela do
   * Simulador, que tem altura arrastável).
   */
  alturaCheia?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

export const Painel: React.FC<PainelProps> = ({
  tom = 'moldura', perna = 12, cantos = 'todos', elevacao = 'media', alturaCheia = false,
  className = '', style, children,
}) => {
  const corte = corteCss(perna, cantos);
  const face =
    tom === 'claro' ? varTema('faceAlta')
      : tom === 'vazado' ? 'transparent'
        : varTema('moldura');
  const aresta = tom === 'claro' ? varTema('aresta') : varTema('molduraAresta');
  const texto = tom === 'claro' ? varTema('texto') : varTema('molduraTexto');

  return (
    // DUAS camadas, e não `border`: `clip-path` corta a borda do CSS fora
    // junto com o canto, então a aresta tem que ser desenho — a de baixo
    // aparece como a moldura de 1px que sobra em volta da de cima.
    <div style={{
      clipPath: corte, background: aresta, padding: 1,
      boxShadow: ELEVACAO[elevacao],
      height: alturaCheia ? '100%' : undefined,
      boxSizing: 'border-box',
    }}>
      <div
        className={className}
        style={{
          clipPath: corte, background: face, color: texto,
          height: alturaCheia ? '100%' : undefined,
          ...style,
        }}
      >
        {children}
      </div>
    </div>
  );
};
