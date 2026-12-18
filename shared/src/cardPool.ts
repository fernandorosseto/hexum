import type { ArtifactPassive, Card } from './types';

/**
 * CATÁLOGO DE CARTAS — uma entrada por carta, e só uma.
 *
 * Antes uma carta morava em quatro lugares: a lista (`ARTIFACTS`/`SPELLS`,
 * com id, tipo e custo), o nome traduzido (`*_NAMES`), a descrição traduzida
 * (`*_DESCRIPTIONS`) e o comportamento (`*_REGISTRY`, em outro arquivo).
 * Nada ligava os quatro: dava para registrar um feitiço sem nome em português,
 * ou deixar um nome órfão de handler, e só o jogo aberto denunciava.
 *
 * Para um jogo que pretende crescer em CARTAS, esse era o gargalo errado: o
 * custo de uma carta nova não pode ser "lembrar de quatro arquivos". Aqui a
 * carta é um dado só. `cardLibrary` deriva as listas antigas deste catálogo,
 * então nada que já consumia `SPELLS` ou `ARTIFACT_NAMES` precisou mudar, e
 * `cardPool.test.ts` recusa carta incompleta, id repetido, handler órfão e
 * carta sem comportamento.
 *
 * `set` existe para a expansão: a receita do baralho pode passar a filtrar por
 * coleção sem que nada aqui mude de forma.
 */
/**
 * Em quem a carta é jogada. É o que a BUSCA lê para saber onde apontar.
 *
 * Antes isso vivia em duas listas de ids cravadas dentro de `aiEngine.ts`
 * (`harmful` e `helpful`). Carta que não estivesse em nenhuma das duas caía no
 * ramo de casa vazia — então um feitiço de dano novo seria mirado em chão, e a
 * IA nunca o jogaria direito. Declarar aqui é o que faz carta nova funcionar
 * para a IA sem editar a IA.
 */
export type CardTargeting =
  /** Unidade inimiga (dano, debuff). */
  | 'enemy'
  /** Unidade própria (cura, buff, equipar artefato). */
  | 'ally'
  /** Casa vazia (invocar, construir). */
  | 'empty';

export interface CardDefinition {
  id: string;
  type: 'Spell' | 'Artifact';
  manaCost: number;
  /** Em quem se joga. Ver `CardTargeting`. */
  targeting: CardTargeting;
  /**
   * Só artefato: o que ele soma a quem o equipa, enquanto estiver equipado.
   *
   * Efeito INSTANTÂNEO ao equipar (ganhar HP, receber um buff) continua no
   * `onEquip` do `ARTIFACT_REGISTRY` — este campo é o que vale continuamente e
   * que o motor precisa consultar a cada ataque, movimento e cura.
   */
  passives?: ArtifactPassive[];
  /** Coleção a que a carta pertence. Tudo que existe hoje é `base`. */
  set: string;
  name: { en: string; pt: string };
  description: { en: string; pt: string };
}

export const CARD_POOL: CardDefinition[] = [
  {
    id: 'art_carvalho',
    type: 'Artifact',
    targeting: 'ally',
    manaCost: 2,
    set: 'base',
    name: { en: 'Oak Shield', pt: 'Escudo de Carvalho' },
    description: { en: 'Grants +1 Max HP and a permanent Shield that absorbs 3 damage on the next attack, 2 damage on the second, and 1 damage on the third.', pt: 'Concede +1 de HP Máximo e um Escudo permanente que absorve 3 de dano no próximo ataque, 2 no segundo e 1 no terceiro.' },
  },
  {
    id: 'art_lamina',
    type: 'Artifact',
    targeting: 'ally',
    manaCost: 3,
    set: 'base',
    name: { en: 'Executioner Blade', pt: 'Lâmina do Carrasco' },
    description: { en: 'Increases Attack by +2.', pt: 'Aumenta o Ataque em +2.' },
  },
  {
    id: 'art_arco',
    type: 'Artifact',
    targeting: 'ally',
    passives: [{ mods: { attackRange: 1 } }],
    manaCost: 2,
    set: 'base',
    name: { en: 'Elven Longbow', pt: 'Arco Longo Élfico' },
    description: { en: 'Increases attack range by +1.', pt: 'Aumenta o alcance do ataque em +1.' },
  },
  {
    id: 'art_adagas',
    type: 'Artifact',
    targeting: 'ally',
    passives: [{ mods: { trueDamage: 1 }, flags: { poisonsOnHit: true } }],
    manaCost: 2,
    set: 'base',
    name: { en: 'Poisoned Daggers', pt: 'Adagas Envenenadas' },
    description: { en: 'Attacks deal +1 true damage and apply Poison.', pt: 'Ataques causam +1 de dano real e aplicam Veneno.' },
  },
  {
    id: 'art_anel',
    type: 'Artifact',
    targeting: 'ally',
    passives: [
      // Alcance de ataque só para quem ataca à distância por magia.
      { mods: { attackRange: 1 }, classes: ['Alquimista', 'Clerigo'] },
      // Alcance de cura/conversão e raio do Cataclismo valem para quem os tem.
      { mods: { healRange: 1, splashRadius: 1 } }
    ],
    manaCost: 3,
    set: 'base',
    name: { en: 'Archmage Ring', pt: 'Anel do Arquimago' },
    description: { en: 'Increases spell/heal range and the Mage blast radius.', pt: 'Aumenta o alcance de feitiços/curas e o raio de explosão do Alquimista.' },
  },
  {
    id: 'art_corcel',
    type: 'Artifact',
    targeting: 'ally',
    passives: [
      { mods: { moveRange: 1 } },
      { flags: { immuneToConversion: true }, classes: ['Cavaleiro'] }
    ],
    manaCost: 2,
    set: 'base',
    name: { en: 'War Steed', pt: 'Corcel de Guerra' },
    description: { en: 'Allows moving 2 hexes (not the Knight, whose L is a shape, not a range). Knights gain immunity to conversion.', pt: 'Permite mover 2 hexágonos (menos o Cavaleiro, cujo L é forma e não alcance). Cavaleiros ganham imunidade a conversão.' },
  },
  {
    id: 'art_coroa',
    type: 'Artifact',
    targeting: 'ally',
    passives: [{ mods: { fearRadius: 1 } }],
    manaCost: 3,
    set: 'base',
    name: { en: 'Regent Crown', pt: 'Coroa do Regente' },
    description: { en: 'Grants +3 Max HP and doubles the King Aura of Fear radius.', pt: 'Concede +3 de HP Máximo e dobra o raio da Aura de Medo do Rei.' },
  },
  {
    id: 'art_tomo',
    type: 'Artifact',
    targeting: 'ally',
    passives: [{ mods: { healPower: 1 }, flags: { cleansesAtTurnStart: true } }],
    manaCost: 1,
    set: 'base',
    name: { en: 'Holy Tome', pt: 'Tomo Sagrado' },
    description: { en: 'Increases healing by +1 and removes negative effects at the start of the turn.', pt: 'Aumenta a cura em +1 e remove efeitos negativos no início do turno.' },
  },
  {
    id: 'art_amuleto',
    type: 'Artifact',
    targeting: 'ally',
    passives: [{ flags: { ignoresBlockedPath: true } }],
    manaCost: 2,
    set: 'base',
    name: { en: 'Amulet of Illusion', pt: 'Amuleto da Ilusão' },
    description: { en: 'The unit becomes invulnerable to damage. Attacking removes this effect.', pt: 'A unidade fica invulnerável a danos. Atacar remove este efeito.' },
  },
  {
    id: 'art_estandarte',
    type: 'Artifact',
    targeting: 'ally',
    manaCost: 3,
    set: 'base',
    name: { en: 'Banner of Courage', pt: 'Estandarte da Coragem' },
    description: { en: 'The unit gains Taunt, forcing nearby enemies (2 hexes) to attack it.', pt: 'A unidade ganha Provocar, forçando inimigos próximos (2 hexágonos) a atacá-la.' },
  },
  {
    id: 'spl_aurarunica',
    type: 'Spell',
    targeting: 'ally',
    manaCost: 2,
    set: 'base',
    name: { en: 'Runic Aura', pt: 'Aura Rúnica' },
    description: { en: 'Grants +2 Max HP and a shield that protects against the next incoming attack.', pt: 'Concede +2 de HP Máximo e um escudo que protege contra o próximo ataque recebido.' },
  },
  {
    id: 'spl_raio',
    type: 'Spell',
    targeting: 'enemy',
    manaCost: 3,
    set: 'base',
    name: { en: 'Chain Lightning', pt: 'Cadeia de Relâmpagos' },
    description: { en: 'Deals 2 damage to a target and 1 damage to an adjacent enemy.', pt: 'Causa 2 de dano a um alvo e 1 de dano a um inimigo adjacente.' },
  },
  {
    id: 'spl_transfusao',
    type: 'Spell',
    targeting: 'enemy',
    manaCost: 2,
    set: 'base',
    name: { en: 'Shadow Transfusion', pt: 'Transfusão Sombria' },
    description: { en: 'Drains 2 HP from a unit to heal 2 HP of your King.', pt: 'Drena 2 de HP de uma unidade para curar 2 de HP do seu Rei.' },
  },
  {
    id: 'spl_nevoa',
    type: 'Spell',
    targeting: 'ally',
    manaCost: 2,
    set: 'base',
    name: { en: 'Thick Fog', pt: 'Névoa Espessa' },
    description: { en: 'Makes an ally immune to ranged attacks for 1 turn.', pt: 'Torna um aliado imune a ataques à distância por 1 turno.' },
  },
  {
    id: 'spl_muralha',
    type: 'Spell',
    targeting: 'empty',
    manaCost: 2,
    set: 'base',
    name: { en: 'Ice Wall', pt: 'Muralha de Gelo' },
    description: { en: 'Summons up to 3 ice barriers with 6 HP each in empty hexes (center + adjacent).', pt: 'Invoca até 3 barreiras de gelo com 6 de HP cada em hexágonos vazios (centro + adjacentes).' },
  },
  {
    id: 'spl_passos',
    type: 'Spell',
    targeting: 'ally',
    manaCost: 1,
    set: 'base',
    name: { en: 'Wind Steps', pt: 'Passos de Vento' },
    description: { en: 'Allows a unit to act again (resets movement/attack).', pt: 'Permite que uma unidade aja novamente (reinicia movimento/ataque).' },
  },
  {
    id: 'spl_meteoro',
    type: 'Spell',
    targeting: 'enemy',
    manaCost: 4,
    set: 'base',
    name: { en: 'Meteor Shower', pt: 'Chuva de Meteoros' },
    description: { en: 'Deals 2 damage to the center and 1 damage to all adjacent hexes.', pt: 'Causa 2 de dano no centro e 1 de dano a todos os hexágonos adjacentes.' },
  },
  {
    id: 'spl_bencao',
    type: 'Spell',
    targeting: 'ally',
    manaCost: 3,
    set: 'base',
    name: { en: 'Divine Blessing', pt: 'Bênção Divina' },
    description: { en: 'Heals 3 HP and removes all negative effects from an ally.', pt: 'Cura 3 de HP e remove todos os efeitos negativos de um aliado.' },
  },
  {
    id: 'spl_raizes',
    type: 'Spell',
    targeting: 'enemy',
    manaCost: 2,
    set: 'base',
    name: { en: 'Earth Roots', pt: 'Raízes da Terra' },
    description: { en: 'Roots an enemy unit for 1 turn (prevents movement and impact abilities).', pt: 'Enraíza uma unidade inimiga por 1 turno (impede movimento e habilidades de impacto).' },
  },
  {
    id: 'spl_furia',
    type: 'Spell',
    targeting: 'ally',
    manaCost: 1,
    set: 'base',
    name: { en: 'Battle Fury', pt: 'Fúria de Batalha' },
    description: { en: 'The unit gains +2 Attack, but loses 1 HP when attacking.', pt: 'A unidade ganha +2 de Ataque, mas perde 1 de HP ao atacar.' },
  },
  {
    id: 'spl_reforcos',
    type: 'Spell',
    targeting: 'empty',
    manaCost: 3,
    set: 'base',
    name: { en: 'Call for Reinforcements', pt: 'Chamado dos Reforços' },
    description: { en: 'Adds 2 Lancer cards to your deck and hand.', pt: 'Adiciona 2 cartas de Lanceiro ao seu baralho e mão.' },
  },
];

/** Busca por id. `undefined` para id que não é de carta (unidade, herói). */
export function findCard(id: string): CardDefinition | undefined {
  return CARD_POOL.find(c => c.id === id);
}

/** As cartas de um tipo, na ordem do catálogo. */
export function cardsOfType(type: CardDefinition['type']): CardDefinition[] {
  return CARD_POOL.filter(c => c.type === type);
}

/** Forma antiga (`Card`), para quem já consumia `SPELLS`/`ARTIFACTS`. */
export function toCard(def: CardDefinition): Card {
  return { id: def.id, name: def.name.en, type: def.type, manaCost: def.manaCost };
}

/** Nome da carta no idioma pedido; cai no id se não for carta conhecida. */
export function getCardName(id: string, lang: 'en' | 'pt' = 'en'): string {
  return findCard(id)?.name[lang] ?? id;
}

/** Descrição da carta no idioma pedido. */
export function getCardDescription(id: string, lang: 'en' | 'pt' = 'en'): string {
  return findCard(id)?.description[lang] ?? '';
}

// ══════════════════════════════════════════════
//  Heróis
// ══════════════════════════════════════════════
//
// O baralho é feito de ids `hero_*`, mas o herói nunca teve identidade: o mapa
// de herói→classe vivia escondido dentro de `getUnitCard`, e `hero_elcid`
// aparecia na tela como "Lancer". É meio sistema de conteúdo já construído e
// nunca usado — e é exatamente o gancho de uma expansão de cartas.
//
// Aqui ele vira dado. A tradução para a classe continua igual (nada muda no
// que a tela mostra hoje), mas o nome próprio passa a existir e o custo de um
// herói novo passa a ser uma linha, não uma edição no meio de uma função.
export interface HeroDefinition {
  id: string;
  /** Classe cujas regras e stats o herói usa. */
  unitId: string;
  set: string;
  name: { en: string; pt: string };
}

export const HERO_POOL: HeroDefinition[] = [
  { id: 'hero_balduino',   unitId: 'unit_rei',        set: 'base', name: { en: 'Baldwin',      pt: 'Balduíno' } },
  { id: 'hero_leonidas',   unitId: 'unit_rei',        set: 'base', name: { en: 'Leonidas',     pt: 'Leônidas' } },
  { id: 'hero_joana',      unitId: 'unit_cavaleiro',  set: 'base', name: { en: 'Joan',         pt: 'Joana' } },
  { id: 'hero_marshall',   unitId: 'unit_cavaleiro',  set: 'base', name: { en: 'Marshall',     pt: 'Marshall' } },
  { id: 'hero_elcid',      unitId: 'unit_lanceiro',   set: 'base', name: { en: 'El Cid',       pt: 'El Cid' } },
  { id: 'hero_landsknecht',unitId: 'unit_lanceiro',   set: 'base', name: { en: 'Landsknecht',  pt: 'Lansquenê' } },
  { id: 'hero_robin',      unitId: 'unit_arqueiro',   set: 'base', name: { en: 'Robin',        pt: 'Robin' } },
  { id: 'hero_nasu',       unitId: 'unit_arqueiro',   set: 'base', name: { en: 'Nasu',         pt: 'Nasu' } },
  { id: 'hero_hassan',     unitId: 'unit_assassino',  set: 'base', name: { en: 'Hassan',       pt: 'Hassan' } },
  { id: 'hero_hanzo',      unitId: 'unit_assassino',  set: 'base', name: { en: 'Hanzo',        pt: 'Hanzo' } },
  { id: 'hero_bacon',      unitId: 'unit_alquimista', set: 'base', name: { en: 'Bacon',        pt: 'Bacon' } },
  { id: 'hero_simiao',     unitId: 'unit_alquimista', set: 'base', name: { en: 'Simeon',       pt: 'Simião' } },
  { id: 'hero_richelieu',  unitId: 'unit_clerigo',    set: 'base', name: { en: 'Richelieu',    pt: 'Richelieu' } },
  { id: 'hero_urbano',     unitId: 'unit_clerigo',    set: 'base', name: { en: 'Urban',        pt: 'Urbano' } },
];

export function findHero(id: string): HeroDefinition | undefined {
  return HERO_POOL.find(h => h.id === id);
}

/** Classe que o herói usa. `undefined` quando o id não é de herói. */
export function heroUnitId(id: string): string | undefined {
  return findHero(id)?.unitId;
}
