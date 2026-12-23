import { UnitCard, Card } from './types';
import { cardsOfType, toCard, heroUnitId, findHero, type CardDefinition } from './cardPool';

export const UNIT_DESCRIPTIONS: Record<string, { en: string, pt: string }> = {
  'Rei': {
    en: 'Aura of Fear — Adjacent enemies have a chance to miss their attacks. Chance increases by +1% per round in the field.',
    pt: 'Aura de Medo — Inimigos adjacentes têm chance de errar seus ataques. A chance aumenta em +1% por turno no campo.'
  },
  'Cavaleiro': {
    en: 'Marches in a straight line, up to 2 hexes. Does not jump — it walks, hex by hex.\nIron Charge (3 Mana) — Charges in a straight line and attacks with +2 Damage. Chance to Stun. Takes the whole turn: either move and attack, or charge. (Cooldown: 2 Cycles)',
    pt: 'Marcha em linha reta, até 2 hexágonos. Não pula — anda, casa por casa.\nInvestida de Ferro (3 Mana) — Avança em linha reta e ataca com +2 de Dano. Chance de Atordoar. Custa o turno inteiro: ou anda e ataca, ou investe. (Recarga: 2 Ciclos)'
  },
  'Lanceiro': {
    en: 'Moves 1 hex up or down the column, or 1 hex forward on a diagonal; attacks along the 4 diagonals, up to 2 hexes.\nPhalanx Impact — On hit, has a chance to push the target 1 hex back in the same direction.',
    pt: 'Anda 1 hexágono na coluna, ou 1 na diagonal para a frente; ataca nas 4 diagonais, até 2 hexágonos.\nImpacto de Falange — Ao atingir, tem chance de empurrar o alvo 1 hexágono para trás na mesma direção.'
  },
  'Arqueiro': {
    en: 'Moves 1 hex, diagonally only.\nPrecision Shot — Ranged attack (range 3). Chance to Stun the target.',
    pt: 'Anda 1 hexágono, só na diagonal.\nTiro Preciso — Ataque à distância (alcance 3). Chance de Atordoar o alvo.'
  },
  'Assassino': {
    en: 'Lethal Touch — Every attack applies Bleed (1 dmg/turn, 2 turns).\nEthereal Shift (3 Mana) — Leaps 2 hexes and attacks with +2 Bonus Damage. Takes the whole turn: either move and attack, or leap. (Cooldown: 2 Cycles)',
    pt: 'Toque Letal — Todo ataque aplica Sangramento (1 dano/turno, 2 turnos).\nDeslocamento Etéreo (3 Mana) — Salta 2 hexágonos e ataca com +2 de Dano Bônus. Custa o turno inteiro: ou anda e ataca, ou salta. (Recarga: 2 Ciclos)'
  },
  'Alquimista': {
    en: 'Arcane Cataclysm — AoE Damage on target and adjacent hexes (radius 1). Chance to apply Burn (1 dmg/turn, 2 turns).',
    pt: 'Cataclismo Arcano — Dano em área no alvo e hexágonos adjacentes (raio 1). Chance de aplicar Queimadura (1 dano/turno, 2 turnos).'
  },
  'Clerigo': {
    en: 'Prayer of Hope — Restores 2 HP to an adjacent ally. Chance to grant Holy Shield.\nCall of Faith — Attempts to convert an adjacent enemy (chance scales per round).',
    pt: 'Prece de Esperança — Restaura 2 de HP para um aliado adjacente. Chance de conceder Escudo Sagrado.\nChamado da Fé — Tenta converter um inimigo adjacente (chance escala por turno).'
  }
};

export const UNIT_STATS: Record<string, { class: string, name: { en: string, pt: string }, hp: number, attack: number, mana: number }> = {
  'unit_rei': { class: 'Rei', name: { en: 'King', pt: 'Rei' }, hp: 6, attack: 1, mana: 0 },
  'unit_cavaleiro': { class: 'Cavaleiro', name: { en: 'Knight', pt: 'Cavaleiro' }, hp: 5, attack: 3, mana: 4 },
  'unit_lanceiro': { class: 'Lanceiro', name: { en: 'Lancer', pt: 'Lanceiro' }, hp: 4, attack: 1, mana: 1 },
  'unit_arqueiro': { class: 'Arqueiro', name: { en: 'Archer', pt: 'Arqueiro' }, hp: 2, attack: 1, mana: 1 },
  'unit_assassino': { class: 'Assassino', name: { en: 'Assassin', pt: 'Assassino' }, hp: 3, attack: 2, mana: 2 },
  'unit_alquimista': { class: 'Alquimista', name: { en: 'Alchemist', pt: 'Alquimista' }, hp: 3, attack: 1, mana: 3 },
  'unit_clerigo': { class: 'Clerigo', name: { en: 'Cleric', pt: 'Clérigo' }, hp: 4, attack: 0, mana: 3 }
};

// ══════════════════════════════════════════════
//  Cartas: tudo derivado de CARD_POOL
// ══════════════════════════════════════════════
//
// Estas seis listas eram escritas à mão, lado a lado, e nada as ligava: dava
// para ter nome sem descrição, ou custo divergindo entre a lista e a UI. Agora
// a fonte é uma só (`cardPool.ts`) e isto aqui é só a forma antiga dela, para
// não quebrar quem já consumia. Carta nova entra NO CATÁLOGO, e só lá.

const paraDicionario = (campo: 'name' | 'description', tipo: CardDefinition['type']) =>
  Object.fromEntries(cardsOfType(tipo).map(c => [c.id, c[campo]])) as Record<string, { en: string; pt: string }>;

export const ARTIFACTS: Card[] = cardsOfType('Artifact').map(toCard);
export const SPELLS: Card[] = cardsOfType('Spell').map(toCard);

export const ARTIFACT_NAMES = paraDicionario('name', 'Artifact');
export const SPELL_NAMES = paraDicionario('name', 'Spell');
export const ARTIFACT_DESCRIPTIONS = paraDicionario('description', 'Artifact');
export const SPELL_DESCRIPTIONS = paraDicionario('description', 'Spell');

/**
 * Versão tolerante de getUnitCard: devolve undefined em vez de lançar quando o id
 * não é de unidade. Use sempre que o id puder ser de feitiço/artefato.
 */
export function tryGetUnitCard(idOrClass: string, lang: 'en' | 'pt' = 'en'): UnitCard | undefined {
  try {
    return getUnitCard(idOrClass, lang);
  } catch {
    return undefined;
  }
}

/**
 * Nome da classe no idioma pedido ("Lanceiro" -> "Lancer").
 * Os logs usavam `unit.unitClass` cru, que é sempre o identificador interno em
 * português e destoava no modo inglês.
 */
export function getClassDisplayName(unitClass: string, lang: 'en' | 'pt' = 'en'): string {
  return tryGetUnitCard(unitClass, lang)?.name ?? unitClass;
}

export function getUnitCard(idOrClass: string, lang: 'en' | 'pt' = 'en'): UnitCard {
  // Retro-compatibilidade se a chamada vier pela classe crua (ex: "Cavaleiro" na Forja/UI)
  const rawClassFallback: Record<string, string> = {
    'Rei': 'unit_rei',
    'Cavaleiro': 'unit_cavaleiro',
    'Lanceiro': 'unit_lanceiro',
    'Arqueiro': 'unit_arqueiro',
    'Assassino': 'unit_assassino',
    'Mago': 'unit_alquimista',
    'Alquimista': 'unit_alquimista',
    'Clerigo': 'unit_clerigo'
  };

  if (rawClassFallback[idOrClass]) {
    idOrClass = rawClassFallback[idOrClass];
  }

  // Herói usa as regras e os stats da sua classe. O mapa morava aqui dentro,
  // escrito à mão; hoje é dado em `cardPool.ts` (HERO_POOL), para que herói
  // novo seja uma linha de conteúdo e não uma edição no meio desta função.
  if (idOrClass.startsWith('hero_')) {
    idOrClass = heroUnitId(idOrClass) ?? 'unit_rei';
  }

  const unit = UNIT_STATS[idOrClass];
  if (!unit) {
    throw new Error(`Unidade não encontrada: ${idOrClass}`);
  }

  return {
    id: idOrClass,
    name: lang === 'pt' ? unit.name.pt : unit.name.en,
    type: 'Unit',
    unitClass: unit.class as any,
    baseHp: unit.hp,
    baseAttack: unit.attack,
    manaCost: unit.mana
  };
}

/**
 * Nome próprio do herói ("El Cid"), e não o da classe ("Lanceiro").
 *
 * Ainda não é usado pela tela — o log e as cartas mostram a classe, como
 * sempre mostraram. Existe para que a expansão possa dar identidade ao herói
 * sem precisar primeiro desenterrar o mapa de dentro de `getUnitCard`.
 */
export function getHeroName(id: string, lang: 'en' | 'pt' = 'en'): string | undefined {
  return findHero(id)?.name[lang];
}
