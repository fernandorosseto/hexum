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
  // Escreve TODAS as chaves do tema, sejam quais forem. Era uma linha por
  // chave aqui e outra no mapa `VARIAVEL` abaixo — duas listas para manter
  // em sincronia, e chave nova esquecida em uma delas é componente
  // transparente ao trocar de tema, que é exatamente o que a §3.2 do
  // CLAUDE.md existe para impedir.
  for (const chave of Object.keys(tema) as Array<keyof Tema>) {
    raiz.setProperty(nomeDaVariavel(chave), tema[chave]);
  }

  // E O CORTE, para o `.cortado` do CSS. Escrito daqui, das MESMAS contas de
  // `corteCss` — senão a perna do clip-path do painel e a do tile do tabuleiro
  // seriam dois números que alguém precisa lembrar de manter iguais. Os
  // valores no `:root` do `index.css` são só reserva, para antes do script.
  raiz.setProperty('--corte-perna', `${PERNA_DO_CORTE}px`);
  raiz.setProperty('--corte-altura', `${(PERNA_DO_CORTE * CORTE_TAN).toFixed(2)}px`);
}

/**
 * Sincroniza `<html lang>` com o idioma ativo do jogo.
 *
 * O `index.html` permanece com `lang="en"` (o idioma-fonte do dicionário), e
 * este ponto único ajusta o documento em tempo de execução tanto no arranque
 * quanto ao trocar o idioma no menu (Plano D4).
 */
export function aplicarIdioma(idioma: 'en' | 'pt', doc: Document = document): void {
  doc.documentElement.lang = idioma === 'pt' ? 'pt-BR' : 'en';
}

/** A perna horizontal padrão do corte, em px. */
export const PERNA_DO_CORTE = 16;

/**
 * Chave do tema → nome da variável CSS. `faceAlta` vira `--tema-face-alta`.
 * Uma conta, não uma segunda lista: ver o comentário em `aplicarTema`.
 */
function nomeDaVariavel(chave: keyof Tema): string {
  return `--tema-${String(chave).replace(/[A-Z]/g, (letra) => `-${letra.toLowerCase()}`)}`;
}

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
  return `var(${nomeDaVariavel(chave)}, ${TEMAS[nome][chave]})`;
}
