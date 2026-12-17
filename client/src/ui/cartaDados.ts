// ============================================================
//  ui/cartaDados.ts
//  Id de carta → o que uma carta mostra. UMA vez.
//
//  Até a 7.5 esta leitura existia TRÊS vezes, cada uma com um pedaço do
//  conjunto: `HandUI.getCardDetails` sabia custo e stats mas não a regra;
//  `CardDetailsUI` sabia a regra mas montava o seu próprio objeto; o
//  `DeckBuilder` montava o terceiro, e indexava `UNIT_DESCRIPTIONS` por
//  `unitId` quando o mapa é por CLASSE — a dica de herói vinha vazia desde
//  que a tela existe, e ninguém viu porque era a terceira cópia.
//
//  É a forma exata do bug da §3.2 do CLAUDE.md: a mesma pergunta respondida
//  em mais de um lugar diverge em silêncio. A regra de jogo continua em
//  `shared/`; o que mora aqui é só a tradução de id para texto de tela.
// ============================================================
import {
  getUnitCard, getHeroName, UNIT_DESCRIPTIONS,
  ARTIFACTS, SPELLS, ARTIFACT_NAMES, SPELL_NAMES,
  ARTIFACT_DESCRIPTIONS, SPELL_DESCRIPTIONS,
} from 'shared';

export type TipoDeCarta = 'unidade' | 'artefato' | 'feitico';
export type Idioma = 'en' | 'pt';

export interface DadosDaCarta {
  id: string;
  tipo: TipoDeCarta;
  /** O que vai no alto da carta: nome próprio do herói, ou o da carta. */
  nome: string;
  /** A classe, quando o nome é de herói — a janela desenha o glifo dela. */
  classe?: string;
  custo: number;
  /** A regra, como o motor a descreve. Pode vir vazia. */
  regra: string;
  /** Só unidade. No tabuleiro são os valores ATUAIS; na mão, os de base. */
  ataque?: number;
  vida?: number;
}

/**
 * A carta, normalizada. Devolve `null` para id que não é carta — e `null` é
 * informação: `getUnitCard` LANÇA para `art_*`/`spl_*` (§3.4), então quem
 * chamar sem passar por aqui tem que lembrar do try/catch.
 */
export function dadosDaCarta(cardId: string, idioma: Idioma): DadosDaCarta | null {
  if (cardId.startsWith('unit_') || cardId.startsWith('hero_')) {
    return dadosDaUnidade(cardId, idioma);
  }

  const artefato = ARTIFACTS.find(a => a.id === cardId);
  if (artefato) {
    return {
      id: cardId,
      tipo: 'artefato',
      nome: ARTIFACT_NAMES[artefato.id]?.[idioma] ?? artefato.name,
      custo: artefato.manaCost,
      regra: ARTIFACT_DESCRIPTIONS[artefato.id]?.[idioma] ?? '',
    };
  }

  const feitico = SPELLS.find(s => s.id === cardId);
  if (feitico) {
    return {
      id: cardId,
      tipo: 'feitico',
      nome: SPELL_NAMES[feitico.id]?.[idioma] ?? feitico.name,
      custo: feitico.manaCost,
      regra: SPELL_DESCRIPTIONS[feitico.id]?.[idioma] ?? '',
    };
  }

  return null;
}

/**
 * A UNIDADE, pelo id da carta que a gerou.
 *
 * Separada de `dadosDaCarta` por causa da Muralha: a peça dela nasce com
 * `cardId: 'spl_muralha'`, que é o id de um FEITIÇO. Quem olha uma peça no
 * tabuleiro quer a unidade, nunca a carta que a invocou — resolver por prefixo
 * aqui mostraria "feitiço, custo 2, sem vida" para uma parede em campo.
 * `getUnitCard` lança para id que não é de unidade (§3.4), e o `null` é a
 * resposta certa: a peça não tem carta a mostrar.
 */
export function dadosDaUnidade(cardId: string, idioma: Idioma): DadosDaCarta | null {
  let carta;
  try {
    carta = getUnitCard(cardId, idioma);
  } catch {
    return null;
  }
  return {
    id: cardId,
    tipo: 'unidade',
    nome: getHeroName(cardId, idioma) ?? carta.name,
    classe: carta.unitClass,
    custo: carta.manaCost,
    // Indexado pela CLASSE, que é como o mapa é escrito. Era aqui que o
    // construtor de baralho perdia a descrição: indexava por `unitId`.
    regra: UNIT_DESCRIPTIONS[carta.unitClass]?.[idioma] ?? '',
    ataque: carta.baseAttack,
    vida: carta.baseHp,
  };
}

/** O rótulo da FAIXA. É ele que diz o tipo — não a cor do fundo. */
export function rotuloDoTipo(
  tipo: TipoDeCarta,
  t: { unit: string; artifact: string; spell: string },
): string {
  return tipo === 'unidade' ? t.unit : tipo === 'artefato' ? t.artifact : t.spell;
}
