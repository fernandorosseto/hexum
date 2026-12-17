/**
 * O TEMA, aplicado.
 *
 * Mesmo padrão de `motion.ts`: um interruptor só, escrito no `<html>` antes do
 * primeiro render. `data-tema` dá o gancho para o CSS e as variáveis
 * `--tema-*` levam os valores de `tokens.ts` para dentro de folha de estilo e
 * de classe utilitária, que não conseguem importar TypeScript.
 *
 * Trocar de tema é trocar estes valores. Não existe segunda folha de estilo,
 * e nenhum componente pergunta "estou no escuro?" para escolher cor.
 */
import { CORTE_TAN, TEMAS, TEMA_PADRAO, type Tema } from './tokens';

export type NomeDeTema = 'claro' | 'escuro';

/** O tema em vigor. O claro é o padrão — ver `Design_Visual.md` §3. */
export const TEMA: NomeDeTema = TEMA_PADRAO;

export function temaAtual(nome: NomeDeTema = TEMA): Tema {
  return TEMAS[nome];
}

/** Escreve o tema no documento. Chamado uma vez, antes do primeiro render. */
export function aplicarTema(nome: NomeDeTema = TEMA, doc: Document = document): void {
  const tema = TEMAS[nome];
  doc.documentElement.dataset.tema = nome;
  const raiz = doc.documentElement.style;
  raiz.setProperty('--tema-destaque', tema.destaque);
  raiz.setProperty('--tema-fundo-de', tema.fundoDe);
  raiz.setProperty('--tema-fundo-para', tema.fundoPara);
  raiz.setProperty('--tema-vinheta', tema.vinheta);
  raiz.setProperty('--tema-trama', tema.trama);
  raiz.setProperty('--tema-face-alta', tema.faceAlta);
  raiz.setProperty('--tema-face-baixa', tema.faceBaixa);
  raiz.setProperty('--tema-aresta', tema.aresta);
  raiz.setProperty('--tema-aro', tema.aro);
  raiz.setProperty('--tema-texto', tema.texto);
  raiz.setProperty('--tema-texto-fraco', tema.textoFraco);

  // E O CORTE, para o `.cortado` do CSS. Escrito daqui, das MESMAS contas de
  // `corteCss` — senão a perna do clip-path do painel e a do tile do tabuleiro
  // seriam dois números que alguém precisa lembrar de manter iguais. Os
  // valores no `:root` do `index.css` são só reserva, para antes do script.
  raiz.setProperty('--corte-perna', `${PERNA_DO_CORTE}px`);
  raiz.setProperty('--corte-altura', `${(PERNA_DO_CORTE * CORTE_TAN).toFixed(2)}px`);
}

/** A perna horizontal padrão do corte, em px. */
export const PERNA_DO_CORTE = 16;

/** Nomes das chaves de tema, para `varTema`. */
const VARIAVEL: Record<keyof Tema, string> = {
  destaque: '--tema-destaque',
  fundoDe: '--tema-fundo-de',
  fundoPara: '--tema-fundo-para',
  vinheta: '--tema-vinheta',
  trama: '--tema-trama',
  faceAlta: '--tema-face-alta',
  faceBaixa: '--tema-face-baixa',
  aresta: '--tema-aresta',
  aro: '--tema-aro',
  texto: '--tema-texto',
  textoFraco: '--tema-texto-fraco',
};

/**
 * Uma chave de tema como valor de CSS, COM reserva.
 *
 * `var(--tema-face-alta, #F2F5F8)`. A reserva sai do mesmo objeto de tokens,
 * então não é um segundo valor para manter em sincronia — é o primeiro, lido
 * de novo. Ela existe porque SVG renderizado fora do navegador (jsdom, nos
 * testes) não tem as variáveis escritas por `aplicarTema`, e sem reserva o
 * desenho sairia transparente.
 */
export function varTema(chave: keyof Tema, nome: NomeDeTema = TEMA): string {
  return `var(${VARIAVEL[chave]}, ${TEMAS[nome][chave]})`;
}
