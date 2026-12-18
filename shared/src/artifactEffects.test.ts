import { describe, it, expect, afterEach } from 'vitest';
import { artifactMods, artifactHas } from './artifactEffects';
import { CARD_POOL, findCard, cardsOfType } from './cardPool';
import { ARTIFACT_REGISTRY } from './artifactHandlers';
import { attack, heal, convert, moveTo, endTurn, getFearStatus, getValidMoveCoordinates } from './gameEngine';
import { getValidAttackTargets } from './getValidAttackTargets';
import { maxMoveDistFor } from './unitBehaviors';
import { makeState, makeUnit, hex } from './testUtils';
import type { Unit } from './types';

/**
 * O efeito do artefato é DADO da carta, não `includes('art_…')` espalhado.
 *
 * Eram 17 ocorrências em 4 arquivos, e "dar +1 de alcance" não era mecânica do
 * jogo: era o texto `art_arco` escrito em `attack()` e, de novo, em
 * `getValidAttackTargets`. Manter os dois iguais dependia de alguém lembrar —
 * que é exatamente o descolamento da regra de ouro §3.2.
 */

describe('cada artefato continua fazendo o que fazia', () => {
  it('Arco Élfico: +1 de alcance de ataque, para qualquer classe', () => {
    const semArco = makeUnit({ id: 'a', unitClass: 'Arqueiro' });
    const comArco = makeUnit({ id: 'b', unitClass: 'Arqueiro', equippedArtifacts: ['art_arco'] });

    expect(artifactMods(semArco).attackRange).toBe(0);
    expect(artifactMods(comArco).attackRange).toBe(1);
  });

  it('Anel do Arquimago: alcance de ataque SÓ para Alquimista e Clérigo', () => {
    const anel = ['art_anel'];
    expect(artifactMods(makeUnit({ id: 'a', unitClass: 'Alquimista', equippedArtifacts: anel })).attackRange).toBe(1);
    expect(artifactMods(makeUnit({ id: 'b', unitClass: 'Clerigo', equippedArtifacts: anel })).attackRange).toBe(1);
    // Um Lanceiro de anel não ganha alcance — era o `&& unitClass === …` do motor.
    expect(artifactMods(makeUnit({ id: 'c', unitClass: 'Lanceiro', equippedArtifacts: anel })).attackRange).toBe(0);
    // Mas o alcance de cura vale para quem cura, sem restrição de classe.
    expect(artifactMods(makeUnit({ id: 'd', unitClass: 'Clerigo', equippedArtifacts: anel })).healRange).toBe(1);
  });

  it('Arco e Anel SOMAM, como já somavam em attack()', () => {
    const duplo = makeUnit({ id: 'a', unitClass: 'Alquimista', equippedArtifacts: ['art_arco', 'art_anel'] });
    expect(artifactMods(duplo).attackRange).toBe(2);
  });

  it('Corcel de Guerra: +1 de movimento, e Cavaleiro imune a conversão', () => {
    const cavaleiro = makeUnit({ id: 'a', unitClass: 'Cavaleiro', equippedArtifacts: ['art_corcel'] });
    const lanceiro = makeUnit({ id: 'b', unitClass: 'Lanceiro', equippedArtifacts: ['art_corcel'] });

    expect(maxMoveDistFor(cavaleiro, 2)).toBe(3);
    expect(maxMoveDistFor(lanceiro, 1)).toBe(2);
    // A imunidade é do CAVALEIRO, não do corcel: era `includes && unitClass`.
    expect(artifactHas(cavaleiro, 'immuneToConversion')).toBe(true);
    expect(artifactHas(lanceiro, 'immuneToConversion')).toBe(false);
  });

  it('Tomo Sagrado: +1 de cura e limpeza no início do turno', () => {
    const clerigo = makeUnit({ id: 'a', unitClass: 'Clerigo', equippedArtifacts: ['art_tomo'] });
    expect(artifactMods(clerigo).healPower).toBe(1);
    expect(artifactHas(clerigo, 'cleansesAtTurnStart')).toBe(true);
  });

  it('Coroa do Regente: raio 2 de medo em vez de 1', () => {
    const comCoroa = makeState([
      makeUnit({ id: 'meu', playerId: 'p1', position: hex(2, 0) }),
      makeUnit({ id: 'rei2', playerId: 'p2', unitClass: 'Rei', position: hex(0, 0), equippedArtifacts: ['art_coroa'] })
    ]);
    const semCoroa = makeState([
      makeUnit({ id: 'meu', playerId: 'p1', position: hex(2, 0) }),
      makeUnit({ id: 'rei2', playerId: 'p2', unitClass: 'Rei', position: hex(0, 0) })
    ]);

    expect(getFearStatus(comCoroa.boardUnits.meu, comCoroa).radius).toBe(2);
    expect(getFearStatus(semCoroa.boardUnits.meu, semCoroa).radius).toBe(1);
  });

  it('Adagas Envenenadas: +1 de dano real e veneno', () => {
    const comAdagas = makeUnit({ id: 'a', equippedArtifacts: ['art_adagas'] });
    expect(artifactMods(comAdagas).trueDamage).toBe(1);
    expect(artifactHas(comAdagas, 'poisonsOnHit')).toBe(true);
  });

  it('Amuleto da Ilusão: o Lanceiro atravessa unidade no movimento', () => {
    const comAmuleto = makeUnit({ id: 'a', unitClass: 'Lanceiro', equippedArtifacts: ['art_amuleto'] });
    expect(artifactHas(comAmuleto, 'ignoresBlockedPath')).toBe(true);
    expect(artifactHas(makeUnit({ id: 'b', unitClass: 'Lanceiro' }), 'ignoresBlockedPath')).toBe(false);
  });
});

describe('os efeitos valem NO MOTOR, não só na tabela', () => {
  it('o Arco faz o Arqueiro acertar a 4 casas — o alcance base é 3', () => {
    const cenario = (arts: string[]) => makeState([
      makeUnit({ id: 'arq', playerId: 'p1', unitClass: 'Arqueiro', position: hex(-1, 0), equippedArtifacts: arts }),
      makeUnit({ id: 'alvo', playerId: 'p2', unitClass: 'Lanceiro', position: hex(3, 0), hp: 9, maxHp: 9 })
    ]);

    expect(() => attack(cenario([]), 'arq', 'alvo')).toThrow();
    const depois = attack(cenario(['art_arco']), 'arq', 'alvo');
    expect(depois.boardUnits.alvo.hp).toBeLessThan(9);
  });

  it('o Tomo cura 3 em vez de 2', () => {
    const cenario = (arts: string[]) => makeState([
      makeUnit({ id: 'cle', playerId: 'p1', unitClass: 'Clerigo', position: hex(0, 0), equippedArtifacts: arts }),
      makeUnit({ id: 'ferido', playerId: 'p1', position: hex(1, 0), hp: 1, maxHp: 9 })
    ]);

    expect(heal(cenario([]), 'cle', 'ferido').boardUnits.ferido.hp).toBe(3);
    expect(heal(cenario(['art_tomo']), 'cle', 'ferido').boardUnits.ferido.hp).toBe(4);
  });

  it('o Anel estica a cura para 2 casas', () => {
    const cenario = (arts: string[]) => makeState([
      makeUnit({ id: 'cle', playerId: 'p1', unitClass: 'Clerigo', position: hex(0, 0), equippedArtifacts: arts }),
      makeUnit({ id: 'ferido', playerId: 'p1', position: hex(2, 0), hp: 1, maxHp: 9 })
    ]);

    expect(() => heal(cenario([]), 'cle', 'ferido')).toThrow();
    expect(heal(cenario(['art_anel']), 'cle', 'ferido').boardUnits.ferido.hp).toBe(3);
  });

  it('o Corcel protege o Cavaleiro da conversão', () => {
    const cenario = (arts: string[]) => makeState([
      makeUnit({ id: 'cle', playerId: 'p1', unitClass: 'Clerigo', position: hex(0, 0) }),
      makeUnit({ id: 'cav', playerId: 'p2', unitClass: 'Cavaleiro', position: hex(1, 0), equippedArtifacts: arts })
    ]);

    expect(() => convert(cenario([]), 'cle', 'cav')).not.toThrow();
    expect(() => convert(cenario(['art_corcel']), 'cle', 'cav')).toThrow();
  });

  // O Cavaleiro ficou DE FORA do Corcel no movimento, e isso é consequência de
  // o L ser uma FORMA e não uma distância: `maxMoveDist` não tem onde entrar
  // numa regra que diz "exatamente 2, na diagonal". Antes o Corcel lhe dava a
  // terceira casa em linha reta; hoje a linha reta é a Investida, que tem
  // alcance próprio (3) e não lê o artefato. Para o Cavaleiro o Corcel segue
  // valendo pela outra metade da carta: imunidade a conversão. Está aberto —
  // se for para o Corcel voltar a mexer nele, o lugar é o alcance da Investida.
  it('o Corcel estende a MARCHA do Cavaleiro: ele voltou a andar por distância', () => {
    const cenario = (arts: string[]) => makeState([
      makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: hex(0, 0), equippedArtifacts: arts })
    ]);
    // Desde a 7.13 o Cavaleiro marcha em linha reta, e isso É andar por
    // distância — então o Corcel tem onde entrar, ao contrário do L, que
    // dizia "exatamente 3, fora de linha" e não deixava a casa extra caber.
    // (3,0) é a terceira casa da reta: só com Corcel.
    expect(() => moveTo(cenario([]), 'cav', hex(3, 0))).toThrow();
    expect(() => moveTo(cenario(['art_corcel']), 'cav', hex(3, 0))).not.toThrow();
    // Mas ele estende o EIXO, não abre forma nova: o L segue proibido nas
    // duas distâncias, com Corcel e tudo.
    expect(() => moveTo(cenario(['art_corcel']), 'cav', hex(1, 1))).toThrow();
    expect(() => moveTo(cenario(['art_corcel']), 'cav', hex(2, 1))).toThrow();
    // E a marcha de duas casas vale sem Corcel nenhum.
    expect(() => moveTo(cenario([]), 'cav', hex(2, 0))).not.toThrow();
  });

  it('o Corcel dá a segunda casa a quem anda por DISTÂNCIA', () => {
    // O Arqueiro agora só anda na diagonal, então o Corcel o estende ao longo
    // dessa mesma diagonal — não abre direção nova.
    const cenario = (arts: string[]) => makeState([
      makeUnit({ id: 'arq', playerId: 'p1', unitClass: 'Arqueiro', position: hex(0, 0), equippedArtifacts: arts })
    ]);
    expect(() => moveTo(cenario([]), 'arq', hex(2, -2))).toThrow();
    expect(() => moveTo(cenario(['art_corcel']), 'arq', hex(2, -2))).not.toThrow();
    // a coluna continua proibida, com Corcel e tudo
    expect(() => moveTo(cenario(['art_corcel']), 'arq', hex(0, 1))).toThrow();
  });

  it('o Tomo limpa veneno na virada do turno', () => {
    const envenenado = (arts: string[]) => makeState([
      makeUnit({
        id: 'u', playerId: 'p1', position: hex(0, 0), equippedArtifacts: arts,
        hp: 9, maxHp: 9, buffs: [{ type: 'poison', duration: 3, value: 1 }]
      }),
      makeUnit({ id: 'rei1', playerId: 'p1', unitClass: 'Rei', position: hex(1, 0) }),
      makeUnit({ id: 'rei2', playerId: 'p2', unitClass: 'Rei', position: hex(3, 0) })
    ]);

    const temVeneno = (s: ReturnType<typeof envenenado>) =>
      s.boardUnits.u.buffs.some(b => b.type === 'poison');

    expect(temVeneno(endTurn(envenenado([])))).toBe(true);
    expect(temVeneno(endTurn(envenenado(['art_tomo'])))).toBe(false);
  });
});

describe('motor e helper de UI leem a MESMA fonte', () => {
  it('o alcance que o realce mostra é o que o ataque aceita', () => {
    for (const arts of [[], ['art_arco'], ['art_anel'], ['art_arco', 'art_anel']]) {
      const state = makeState([
        makeUnit({ id: 'alq', playerId: 'p1', unitClass: 'Alquimista', position: hex(0, 0), equippedArtifacts: arts }),
        makeUnit({ id: 'alvo', playerId: 'p2', unitClass: 'Lanceiro', position: hex(3, 0), hp: 9, maxHp: 9 })
      ]);

      const realcado = getValidAttackTargets(state, 'alq', false)
        .some(p => p.q === 3 && p.r === 0);
      let aceito = true;
      try { attack(state, 'alq', 'alvo'); } catch { aceito = false; }

      expect(realcado, `artefatos: ${arts.join('+') || 'nenhum'}`).toBe(aceito);
    }
  });
});

describe('artefato novo é DADO, não edição do motor', () => {
  const inventados: string[] = [];
  afterEach(() => {
    for (const id of inventados.splice(0)) {
      const i = CARD_POOL.findIndex(c => c.id === id);
      if (i >= 0) CARD_POOL.splice(i, 1);
      delete ARTIFACT_REGISTRY[id];
    }
  });

  it('um artefato que o motor nunca viu concede +2 de alcance', () => {
    const id = 'art_inedito_mira';
    CARD_POOL.push({
      id, type: 'Artifact', manaCost: 2, targeting: 'ally', set: 'teste',
      name: { en: id, pt: id }, description: { en: '', pt: '' },
      passives: [{ mods: { attackRange: 2 } }]
    });
    ARTIFACT_REGISTRY[id] = { onEquip() { /* só passivo */ } };
    inventados.push(id);

    const state = makeState([
      makeUnit({ id: 'arq', playerId: 'p1', unitClass: 'Arqueiro', position: hex(0, 0), equippedArtifacts: [id] }),
      makeUnit({ id: 'alvo', playerId: 'p2', unitClass: 'Lanceiro', position: hex(3, 0), hp: 9, maxHp: 9 })
    ]);

    // Nenhuma linha de gameEngine.ts ou getValidAttackTargets.ts cita este id.
    expect(artifactMods(state.boardUnits.arq).attackRange).toBe(2);
    expect(attack(state, 'arq', 'alvo').boardUnits.alvo.hp).toBeLessThan(9);
    expect(getValidAttackTargets(state, 'arq', false).some(p => p.q === 3 && p.r === 0)).toBe(true);
  });
});

describe('nenhum artefato é decorativo', () => {
  /**
   * Artefato sem `onEquip` que mude algo E sem `passives` não faz NADA. Era
   * fácil de produzir: seis dos dez apontavam para um handler vazio
   * (`PassiveOnly`) e o efeito morava espalhado pelo motor, de modo que a
   * carta, isolada, era inerte.
   */
  it.each(cardsOfType('Artifact').map(c => c.id))('%s tem efeito declarado', (id) => {
    const antes = makeUnit({ id: 'u', unitClass: 'Cavaleiro' });
    const depois: Unit = JSON.parse(JSON.stringify(antes));
    ARTIFACT_REGISTRY[id]?.onEquip(depois);

    const mudouAoEquipar = JSON.stringify(antes) !== JSON.stringify(depois);
    const temPassivo = (findCard(id)?.passives?.length ?? 0) > 0;

    expect(mudouAoEquipar || temPassivo, `${id} não faz nada`).toBe(true);
  });

  it('todo artefato tem handler registrado', () => {
    const semHandler = cardsOfType('Artifact').map(c => c.id).filter(id => !ARTIFACT_REGISTRY[id]);
    expect(semHandler).toEqual([]);
  });
});

describe('realce de movimento bate com o que o motor aceita', () => {
  /**
   * O bloqueio de caminho do Lanceiro vivia SÓ em `validateMove`. Com o Corcel
   * (movimento 2) e uma unidade no meio, a UI acendia a casa e o motor recusava
   * o clique depois — do lado de quem joga, o clique não fazia nada. É a mesma
   * forma do realce fora do tabuleiro, que também fazia a IA gerar jogada
   * ilegal e gastar vaga no corte de `ROOT_BREADTH`.
   */
  const comBloqueio = (arts: string[]) => makeState([
    makeUnit({ id: 'lan', playerId: 'p1', unitClass: 'Lanceiro', position: hex(0, -2), equippedArtifacts: arts }),
    makeUnit({ id: 'bloq', playerId: 'p2', unitClass: 'Lanceiro', position: hex(0, -1) })
  ]);

  const concordam = (state: ReturnType<typeof comBloqueio>, destino: { q: number; r: number }) => {
    const realcado = getValidMoveCoordinates(state, 'lan', false)
      .some(p => p.q === destino.q && p.r === destino.r);
    let aceito = true;
    try { moveTo(state, 'lan', hex(destino.q, destino.r)); } catch { aceito = false; }
    return { realcado, aceito };
  };

  it('caminho bloqueado: a casa NÃO acende, e o motor recusa', () => {
    const { realcado, aceito } = concordam(comBloqueio(['art_corcel']), { q: 0, r: 0 });
    expect(realcado).toBe(false);
    expect(aceito).toBe(false);
  });

  it('com o Amuleto da Ilusão o Lanceiro passa — e a casa acende', () => {
    const { realcado, aceito } = concordam(comBloqueio(['art_corcel', 'art_amuleto']), { q: 0, r: 0 });
    expect(realcado).toBe(true);
    expect(aceito).toBe(true);
  });

  it('caminho livre continua valendo: a correção não tirou movimento legítimo', () => {
    const livre = makeState([
      makeUnit({ id: 'lan', playerId: 'p1', unitClass: 'Lanceiro', position: hex(0, -2), equippedArtifacts: ['art_corcel'] })
    ]);
    const realcado = getValidMoveCoordinates(livre, 'lan', false).some(p => p.q === 0 && p.r === 0);
    expect(realcado).toBe(true);
    expect(() => moveTo(livre, 'lan', hex(0, 0))).not.toThrow();
  });
});
