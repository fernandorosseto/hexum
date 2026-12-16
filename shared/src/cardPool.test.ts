import { describe, it, expect } from 'vitest';
import { CARD_POOL, HERO_POOL, findCard, cardsOfType, getCardName, getCardDescription } from './cardPool';
import { SPELL_REGISTRY } from './spellHandlers';
import { ARTIFACT_REGISTRY } from './artifactHandlers';
import { UNIT_STATS, getUnitCard, getHeroName, ARTIFACTS, SPELLS, SPELL_NAMES, ARTIFACT_DESCRIPTIONS } from './cardLibrary';
import { DECK_HEROES } from './gameEngine';

/**
 * O catálogo é o contrato de quem for adicionar carta.
 *
 * Uma carta morava em quatro lugares — lista, nome, descrição, handler — e
 * nada ligava os quatro. Dava para registrar um feitiço sem tradução, ou
 * deixar um nome órfão de comportamento, e só o jogo aberto denunciava. Para
 * um jogo que pretende crescer em cartas, esse é o gargalo errado.
 *
 * Estes testes são o que torna "adicionar carta" uma operação segura: cada um
 * falha com o nome do que está faltando.
 */
describe('catálogo de cartas', () => {
  it('toda carta está completa', () => {
    for (const c of CARD_POOL) {
      expect(c.id, 'id vazio').toMatch(/^(spl|art)_[a-z]+$/);
      expect(c.manaCost, c.id).toBeGreaterThanOrEqual(0);
      expect(c.set, c.id).not.toBe('');
      for (const lang of ['en', 'pt'] as const) {
        expect(c.name[lang].trim(), `${c.id}: nome ${lang}`).not.toBe('');
        expect(c.description[lang].trim(), `${c.id}: descrição ${lang}`).not.toBe('');
      }
    }
  });

  it('o prefixo do id combina com o tipo', () => {
    // `playCard` decide o caminho pelo prefixo: `spl_` que fosse artefato
    // entraria no ramo errado do reducer.
    for (const c of CARD_POOL) {
      expect(c.id.startsWith(c.type === 'Spell' ? 'spl_' : 'art_'), c.id).toBe(true);
    }
  });

  it('não existe id repetido', () => {
    const ids = CARD_POOL.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('toda carta tem comportamento registrado', () => {
    const semHandler = CARD_POOL.filter(c =>
      c.type === 'Spell' ? !SPELL_REGISTRY[c.id] : !ARTIFACT_REGISTRY[c.id]);
    expect(semHandler.map(c => c.id)).toEqual([]);
  });

  it('não existe comportamento órfão de carta', () => {
    const orfaos = [
      ...Object.keys(SPELL_REGISTRY),
      ...Object.keys(ARTIFACT_REGISTRY),
    ].filter(id => !findCard(id));
    expect(orfaos).toEqual([]);
  });

  it('as listas antigas continuam batendo com o catálogo', () => {
    // `ARTIFACTS`, `SPELLS` e os dicionários passaram a ser derivados. Se a
    // derivação quebrar, quem consome a forma antiga quebra junto e calado.
    expect(SPELLS.map(c => c.id)).toEqual(cardsOfType('Spell').map(c => c.id));
    expect(ARTIFACTS.map(c => c.id)).toEqual(cardsOfType('Artifact').map(c => c.id));
    for (const c of cardsOfType('Spell')) expect(SPELL_NAMES[c.id]).toEqual(c.name);
    for (const c of cardsOfType('Artifact')) expect(ARTIFACT_DESCRIPTIONS[c.id]).toEqual(c.description);
  });

  it('busca por id devolve nome e descrição no idioma pedido', () => {
    const algum = CARD_POOL[0];
    expect(getCardName(algum.id, 'pt')).toBe(algum.name.pt);
    expect(getCardDescription(algum.id, 'en')).toBe(algum.description.en);
    // id que não é carta não explode
    expect(getCardName('unit_rei')).toBe('unit_rei');
    expect(getCardDescription('nada')).toBe('');
  });
});

describe('catálogo de heróis', () => {
  it('todo herói aponta para uma classe que existe', () => {
    for (const h of HERO_POOL) {
      expect(UNIT_STATS[h.unitId], `${h.id} -> ${h.unitId}`).toBeDefined();
    }
  });

  it('todo herói tem nome nos dois idiomas, e não é id cru', () => {
    for (const h of HERO_POOL) {
      expect(h.name.en.trim(), h.id).not.toBe('');
      expect(h.name.pt.trim(), h.id).not.toBe('');
      expect(h.name.en, h.id).not.toContain('hero_');
    }
  });

  it('todo herói do baralho inicial está no catálogo', () => {
    // Herói fora do catálogo cai no fallback `unit_rei` e vira um Rei extra
    // no tabuleiro, calado.
    const fora = [...new Set(DECK_HEROES)].filter(id => !HERO_POOL.some(h => h.id === id));
    expect(fora).toEqual([]);
  });

  it('o herói continua jogando com as regras da sua classe', () => {
    const elcid = getUnitCard('hero_elcid');
    expect(elcid.unitClass).toBe('Lanceiro');
    expect(elcid.baseHp).toBe(UNIT_STATS.unit_lanceiro.hp);
  });

  it('o nome próprio existe, mesmo que a tela ainda não use', () => {
    expect(getHeroName('hero_elcid', 'pt')).toBe('El Cid');
    expect(getHeroName('unit_rei')).toBeUndefined();
  });
});
