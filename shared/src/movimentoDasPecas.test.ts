// ============================================================
//  movimentoDasPecas.test.ts
//
//  A FORMA do andar e do bater de cada peça, depois que o tabuleiro virou de
//  topo chato (Fase 7.10).
//
//  O giro da grade não mudou regra nenhuma no motor — `hexMath` é cúbico e não
//  sabe para que lado o hexágono aponta. Mas mudou o que a regra SIGNIFICA na
//  tela, e uma peça só dependia disso: o Lanceiro, cuja regra nomeava um eixo
//  pela letra. Quando a grade era de bico para cima, "r tem que mudar" queria
//  dizer "nunca anda de lado"; ao virar topo chato, a mesma letra virou duas
//  diagonais e a regra deixou de querer dizer qualquer coisa.
//
//  Daí esta suíte: ela trava a forma pela DIREÇÃO NA TELA, não pela letra do
//  eixo, para que o próximo giro de grade falhe aqui em vez de passar batido
//  e sair mudando peça sozinho.
//
//  Com a projeção de topo chato (`hexToPixel` em client/src/board/HexUtils.ts):
//
//    q travado  →  ↑↓  a COLUNA vertical
//    r travado  →  ↖↘  diagonal rasa
//    s travado  →  ↗↙  diagonal rasa
// ============================================================
import { describe, it, expect } from 'vitest';
import { makeState, makeUnit, hex } from './testUtils';
import { moveTo, attack, getValidMoveCoordinates, createInitialState } from './gameEngine';
import { getHexDistance, isInsideBoard, isDiagonal, isLine } from './hexMath';
import { UNIT_BEHAVIORS, ehColuna, ehDiagonalRasa } from './unitBehaviors';

const CENTRO = hex(0, 0);

/** Toda casa do tabuleiro, menos a do meio. */
const casas = () => {
  const out = [];
  for (let q = -3; q <= 3; q++) {
    for (let r = -3; r <= 3; r++) {
      const h = hex(q, r);
      if (isInsideBoard(h) && !(h.q === 0 && h.r === 0)) out.push(h);
    }
  }
  return out;
};

/**
 * Casa -> direção na TELA, pela projeção de topo chato.
 *
 * É a mesma conta de `hexToPixel`, repetida aqui de propósito: o `shared` não
 * importa do `client`, e o ponto do teste é justamente amarrar a regra à tela.
 * Se as duas contas divergirem, é porque alguém girou a grade — e é isso que
 * esta suíte existe para pegar.
 */
function direcao(h: { q: number; r: number }): string {
  const x = 1.5 * h.q;
  const y = Math.sqrt(3) * (h.r + h.q / 2);
  const ang = Math.round((Math.atan2(y, x) * 180) / Math.PI);
  const mapa: Record<number, string> = {
    [-90]: '↑', [90]: '↓',
    [-30]: '↗', [150]: '↙',
    [30]: '↘', [-150]: '↖',
    [0]: '→', [180]: '←',
    [-60]: '↗↗', [120]: '↙↙',
    [60]: '↘↘', [-120]: '↖↖',
  };
  return mapa[ang] ?? `?${ang}`;
}

/** As direções para as quais a peça pode ANDAR, a partir do centro. */
function direcoesDeMovimento(unitClass: string, over = {}): string[] {
  const u = makeUnit({ id: 'u', playerId: 'p1', unitClass: unitClass as never, position: CENTRO, ...over });
  const s = makeState([u]);
  return [...new Set(getValidMoveCoordinates(s, 'u').map(direcao))].sort();
}

/** As direções para as quais a peça pode ATACAR, a partir do centro. */
function direcoesDeAtaque(unitClass: string): string[] {
  const out = new Set<string>();
  for (const alvo of casas()) {
    const a = makeUnit({ id: 'a', playerId: 'p1', unitClass: unitClass as never, position: CENTRO, attack: 2 });
    const d = makeUnit({ id: 'd', playerId: 'p2', unitClass: 'Rei', position: alvo });
    const s = makeState([a, d]);
    try {
      UNIT_BEHAVIORS[a.unitClass].validateAttack(a, d, getHexDistance(CENTRO, alvo), 0, false, s);
      out.add(direcao(alvo));
    } catch { /* recusado: não é direção de ataque */ }
  }
  return [...out].sort();
}

// ══════════════════════════════════════════════
//  Lanceiro: o peão
// ══════════════════════════════════════════════

describe('Lanceiro: peão — coluna nos dois sentidos, diagonal só para a frente', () => {
  it('anda na coluna (↑↓) e nas duas diagonais da FRENTE', () => {
    // O p1 nasce embaixo e sobe: a frente dele é ↖ e ↗.
    expect(direcoesDeMovimento('Lanceiro')).toEqual(['↑', '↓', '↖', '↗'].sort());
    const s = makeState([makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Lanceiro', position: CENTRO })]);
    expect(getValidMoveCoordinates(s, 'u')).toHaveLength(4);
  });

  it('o p2 avança para o OUTRO lado: a frente dele é ↙ e ↘', () => {
    expect(direcoesDeMovimento('Lanceiro', { playerId: 'p2' })).toEqual(['↑', '↓', '↘', '↙'].sort());
  });

  it('a diagonal de TRÁS é recusada — é o que faz dele um peão', () => {
    const u = makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Lanceiro', position: CENTRO });
    const s = makeState([u]);
    // ↘ e ↙ são as diagonais de trás para o p1.
    expect(() => moveTo(s, 'u', hex(1, 0))).toThrow();
    expect(() => moveTo(s, 'u', hex(-1, 1))).toThrow();
    // ↖ e ↗ passam.
    expect(() => moveTo(s, 'u', hex(-1, 0))).not.toThrow();
    expect(() => moveTo(s, 'u', hex(1, -1))).not.toThrow();
  });

  it('a diagonal é SEMPRE de uma casa, mesmo com o Corcel', () => {
    const u = makeUnit({
      id: 'u', playerId: 'p1', unitClass: 'Lanceiro', position: CENTRO,
      equippedArtifacts: ['art_corcel'],
    });
    const s = makeState([u]);
    expect(() => moveTo(s, 'u', hex(0, -2))).not.toThrow();  // coluna: o Corcel estende
    expect(() => moveTo(s, 'u', hex(-2, 0))).toThrow();      // diagonal ↖ a 2: não
  });

  it('ANDAR E BATER SE SOBREPÕEM: avançar aproxima do que ele ameaça', () => {
    // Era isto que faltava na 7.10 — os dois eixos eram disjuntos, então
    // avançar nunca chegava mais perto de nada que a peça pudesse bater.
    const anda = new Set(direcoesDeMovimento('Lanceiro'));
    const bate = direcoesDeAtaque('Lanceiro');
    expect(bate.filter((d) => anda.has(d)).sort()).toEqual(['↖', '↗']);
  });

  it('bate nas QUATRO diagonais, e a até duas casas', () => {
    expect(direcoesDeAtaque('Lanceiro')).toEqual(['↖', '↗', '↘', '↙']);
  });

  it('e assim ele ALCANÇA o tabuleiro inteiro, não só a coluna em que nasceu', () => {
    const vistas = new Set([`${CENTRO.q},${CENTRO.r}`]);
    const fila = [CENTRO];
    while (fila.length) {
      const atual = fila.pop()!;
      const u = makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Lanceiro', position: atual });
      for (const d of getValidMoveCoordinates(makeState([u]), 'u')) {
        const k = `${d.q},${d.r}`;
        if (!vistas.has(k)) { vistas.add(k); fila.push(d); }
      }
    }
    expect(vistas.size).toBe(casas().length + 1); // +1: `casas()` exclui o centro
  });

  it('a trajetória do alcance 2 é bloqueada por corpo no meio', () => {
    const a = makeUnit({ id: 'a', playerId: 'p1', unitClass: 'Lanceiro', position: CENTRO, attack: 1 });
    const meio = makeUnit({ id: 'm', playerId: 'p1', position: hex(1, -1) });
    const alvo = makeUnit({ id: 'd', playerId: 'p2', position: hex(2, -2) });
    const s = makeState([a, meio, alvo]);
    expect(() => attack(s, 'a', 'd')).toThrow();
  });
});

// ══════════════════════════════════════════════
//  Arqueiro: o espelho do Lanceiro
// ══════════════════════════════════════════════

describe('Arqueiro: anda só nas diagonais', () => {
  it('anda nas QUATRO diagonais, e não na coluna', () => {
    expect(direcoesDeMovimento('Arqueiro')).toEqual(['↖', '↗', '↘', '↙']);
  });

  it('junto com o Lanceiro, as seis direções ficam cobertas', () => {
    // Já NÃO é mais uma partição. Na 7.10 os dois eram disjuntos — elegante no
    // papel, e foi o que prendeu o Lanceiro na coluna. Desde a 7.12 o Lanceiro
    // divide com o Arqueiro as duas diagonais da frente, e o que o teste cobra
    // é a COBERTURA: nenhuma das seis direções fica órfã.
    const lanceiro = direcoesDeMovimento('Lanceiro');
    const arqueiro = direcoesDeMovimento('Arqueiro');
    expect([...new Set([...lanceiro, ...arqueiro])].sort())
      .toEqual(['↑', '↓', '↖', '↗', '↘', '↙'].sort());
    // E só o Arqueiro anda para as diagonais de TRÁS.
    expect(arqueiro.filter((d) => !lanceiro.includes(d)).sort()).toEqual(['↘', '↙']);
  });

  it('o ataque NÃO mudou: alcance 3 em qualquer direção', () => {
    expect(direcoesDeAtaque('Arqueiro').length).toBeGreaterThan(6);
  });
});

// ══════════════════════════════════════════════
//  Cavaleiro: o L
// ══════════════════════════════════════════════

describe('Cavaleiro: marcha em linha reta, até 2 casas', () => {
  const cor = (h: { q: number; r: number }) => (((h.q - h.r) % 3) + 3) % 3;

  it('são as DOZE casas em linha reta a uma ou duas de distância', () => {
    const s = makeState([makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO })]);
    const destinos = getValidMoveCoordinates(s, 'u');
    expect(destinos).toHaveLength(12);
    for (const c of destinos) {
      expect(isLine(CENTRO, c)).toBe(true);
      expect(getHexDistance(CENTRO, c)).toBeLessThanOrEqual(2);
    }
    // Seis a uma casa, seis a duas: as seis direções, nas duas profundidades.
    const porDistancia = destinos.map((c) => getHexDistance(CENTRO, c)).sort();
    expect(porDistancia).toEqual([1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2]);
  });

  it('TROCA a cor do hexágono — é isto que o solta do terço do tabuleiro', () => {
    // O L CURTO da 7.10 (distância 2, fora de linha) conservava `(q−r) mod 3`
    // e prendia o Cavaleiro em 13 das 37 casas. Na linha reta nenhum passo
    // conserva: as seis direções mudam `(q−r)` em ±1 ou ±2, e dobrá-las
    // também não cai em zero.
    const s = makeState([makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO })]);
    for (const c of getValidMoveCoordinates(s, 'u')) expect(cor(c)).not.toBe(cor(CENTRO));
  });

  it('e alcança o tabuleiro INTEIRO', () => {
    const vistas = new Set([`${CENTRO.q},${CENTRO.r}`]);
    const fila = [CENTRO];
    while (fila.length) {
      const atual = fila.pop()!;
      const u = makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Cavaleiro', position: atual });
      for (const d of getValidMoveCoordinates(makeState([u]), 'u')) {
        const k = `${d.q},${d.r}`;
        if (!vistas.has(k)) { vistas.add(k); fila.push(d); }
      }
    }
    expect(vistas.size).toBe(casas().length + 1);
  });

  it('NÃO divide destino com o Salto do Assassino', () => {
    // As seis casas a distância 2 do Cavaleiro estão EM LINHA; as seis do
    // Salto são as diagonais, fora de linha. Mesma distância, conjuntos
    // disjuntos — e é a forma, não a distância, que separa as duas peças.
    const cav = makeState([makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO })]);
    const ass = makeState([makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Assassino', position: CENTRO })]);
    const chave = (cs: { q: number; r: number }[]) => new Set(cs.map(c => `${c.q},${c.r}`));
    const doCav = chave(getValidMoveCoordinates(cav, 'u'));
    const doAss = chave(getValidMoveCoordinates(ass, 'u', true));
    expect([...doCav].filter((k) => doAss.has(k))).toEqual([]);
  });

  it('NÃO anda mais o L, nem o curto nem o longo', () => {
    const s = makeState([makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO })]);
    // (1,1) é o L curto da 7.10 (distância 2, fora de linha);
    // (2,1) é o L longo da 7.12 (distância 3, fora de linha).
    expect(() => moveTo(s, 'u', hex(1, 1))).toThrow();
    expect(() => moveTo(s, 'u', hex(2, 1))).toThrow();
    // E a linha reta pára em 2: a terceira casa é da Investida, que custa o turno.
    expect(() => moveTo(s, 'u', hex(0, 3))).toThrow();
    expect(() => moveTo(s, 'u', hex(0, 2))).not.toThrow();
  });

  // O CAVALO NÃO PULA — e agora a prova é de uma casa só, porque a reta de
  // duas tem exatamente UM meio. Era este o preço do L: três caminhos
  // mínimos, e bastar um livre fazia a peça "contornar" sem se ver contornar.
  it('o Cavaleiro ANDA: a casa do meio tapada barra a marcha', () => {
    const cav = makeState([
      makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO }),
      makeUnit({ id: 'a', playerId: 'p2', position: hex(1, 0) }),
    ]);
    expect(() => moveTo(cav, 'u', hex(2, 0))).toThrow(/Path blocked/);
    // e a mesma peça não atrapalha a marcha em OUTRA direção
    expect(() => moveTo(cav, 'u', hex(0, 2))).not.toThrow();
  });

  it('o desvio ALIADO barra igual ao inimigo, e o Amuleto da Ilusão passa', () => {
    const bloqueio = [makeUnit({ id: 'a', playerId: 'p1', position: hex(1, 0) })];
    const comum = makeState([
      makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO }), ...bloqueio,
    ]);
    expect(() => moveTo(comum, 'u', hex(2, 0))).toThrow(/Path blocked/);

    const comAmuleto = makeState([
      makeUnit({
        id: 'u', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO,
        equippedArtifacts: ['art_amuleto'],
      }),
      ...bloqueio,
    ]);
    expect(() => moveTo(comAmuleto, 'u', hex(2, 0))).not.toThrow();
  });

  it('a Investida tem a MESMA forma, só mais longe — e é o que a distingue', () => {
    // Andar e investir deixaram de se distinguir pela FORMA (7.13): as duas
    // são a linha reta. O que a Investida entrega é a terceira casa, +2 de
    // dano e a chance de Atordoar — ao preço do turno inteiro.
    const s = makeState([makeUnit({ id: 'u', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO })]);
    s.players.p1.mana = 9;
    expect(() => moveTo(s, 'u', hex(0, 3))).toThrow();
    expect(() => moveTo(s, 'u', hex(0, 3), true)).not.toThrow();
  });
});

// ══════════════════════════════════════════════
//  A Investida é o turno inteiro
// ══════════════════════════════════════════════

describe('Investida: ou anda e ataca, ou investe', () => {
  const comMana = (s: ReturnType<typeof makeState>) => {
    s.players.p1.mana = 9;
    return s;
  };

  // Este é O caso: andar já estava barrado por `canMove`, mas a INVESTIDA
  // entra pelo caminho do ataque, que só olhava `canAttack` — e ele continua
  // verdadeiro depois de andar. Sem a checagem nova o Cavaleiro marchava as
  // duas casas e ainda investia três: alcance 5 numa rodada só.
  it('quem já marchou não investe mais', () => {
    const s = comMana(makeState([
      makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO, attack: 3 }),
      makeUnit({ id: 'd', playerId: 'p2', position: hex(1, -2), hp: 9, maxHp: 9 }),
    ]));
    const depois = moveTo(s, 'cav', hex(2, 0));
    expect(depois.boardUnits['cav'].canAttack).toBe(true);
    expect(() => attack(depois, 'cav', 'd', true)).toThrow(/whole turn|turno inteiro/);
    // e o ataque NORMAL continua valendo: o que acabou foi a Investida
    const vizinho = comMana(makeState([
      makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: hex(2, 1), attack: 3, canMove: false }),
      makeUnit({ id: 'd', playerId: 'p2', position: hex(1, 1), hp: 9, maxHp: 9 }),
    ]));
    expect(() => attack(vizinho, 'cav', 'd')).not.toThrow();
  });

  it('quem já atacou também não investe', () => {
    const s = comMana(makeState([
      makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO, attack: 3, canAttack: false }),
    ]));
    expect(() => moveTo(s, 'cav', hex(0, 3), true)).toThrow(/whole turn|turno inteiro/);
    // sem a Investida, a marcha de duas casas continua liberada
    expect(() => moveTo(s, 'cav', hex(2, 0))).not.toThrow();
  });

  it('a Investida consome o movimento E o ataque', () => {
    const s = comMana(makeState([makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO })]));
    const depois = moveTo(s, 'cav', hex(0, 3), true);
    expect(depois.boardUnits['cav'].canMove).toBe(false);
    expect(depois.boardUnits['cav'].canAttack).toBe(false);
  });

  it('a Investida que ATACA também consome o movimento', () => {
    const s = comMana(makeState([
      makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO, attack: 3 }),
      makeUnit({ id: 'd', playerId: 'p2', position: hex(0, 3), hp: 9, maxHp: 9 }),
    ]));
    const depois = attack(s, 'cav', 'd', true);
    expect(depois.boardUnits['cav'].canMove).toBe(false);
    expect(depois.boardUnits['cav'].canAttack).toBe(false);
  });

  it('quem ainda não fez nada investe normalmente', () => {
    const s = comMana(makeState([makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: CENTRO })]));
    expect(() => moveTo(s, 'cav', hex(0, 3), true)).not.toThrow();
  });
});

// ══════════════════════════════════════════════
//  O Salto do Assassino é o turno inteiro
// ══════════════════════════════════════════════

describe('Deslocamento Etéreo: ou anda e ataca, ou salta', () => {
  const comMana = (s: ReturnType<typeof makeState>) => {
    s.players.p1.mana = 9;
    return s;
  };
  const assassino = (over: Partial<Parameters<typeof makeUnit>[0]> = {}) =>
    makeUnit({ id: 'ass', playerId: 'p1', unitClass: 'Assassino', position: CENTRO, attack: 2, ...over });

  // O MESMO defeito da Investida, na outra peça que tem habilidade de andar E
  // bater. Sem a flag o Assassino encadeava: anda 1 casa, salta 2, bate com
  // +2 e AINDA se reposiciona — 3 casas de deslocamento e 4 de dano na mesma
  // rodada. A Investida faz estritamente menos e já custava o turno.
  it('quem já andou não salta mais', () => {
    const s = comMana(makeState([
      assassino(),
      makeUnit({ id: 'd', playerId: 'p2', position: hex(2, 1), hp: 9, maxHp: 9 }),
    ]));
    const depois = moveTo(s, 'ass', hex(1, 0));
    expect(depois.boardUnits['ass'].canAttack).toBe(true);
    expect(() => attack(depois, 'ass', 'd', true)).toThrow(/whole turn|turno inteiro/);
    // e a adaga normal continua valendo: o que acabou foi o Salto
    const vizinho = comMana(makeState([
      assassino({ position: hex(1, 0), canMove: false }),
      makeUnit({ id: 'd', playerId: 'p2', position: hex(1, 1), hp: 9, maxHp: 9 }),
    ]));
    expect(() => attack(vizinho, 'ass', 'd')).not.toThrow();
  });

  it('quem já atacou também não salta', () => {
    const s = comMana(makeState([assassino({ canAttack: false })]));
    expect(() => moveTo(s, 'ass', hex(1, 1), true)).toThrow(/whole turn|turno inteiro/);
    // sem o Salto, o passo de uma casa continua liberado
    expect(() => moveTo(s, 'ass', hex(1, 0))).not.toThrow();
  });

  it('o Salto consome o movimento E o ataque', () => {
    const s = comMana(makeState([assassino()]));
    const depois = moveTo(s, 'ass', hex(1, 1), true);
    expect(depois.boardUnits['ass'].canMove).toBe(false);
    expect(depois.boardUnits['ass'].canAttack).toBe(false);
  });

  it('o Salto que ATACA também consome o movimento', () => {
    const s = comMana(makeState([
      assassino(),
      makeUnit({ id: 'd', playerId: 'p2', position: hex(1, 1), hp: 9, maxHp: 9 }),
    ]));
    const depois = attack(s, 'ass', 'd', true);
    expect(depois.boardUnits['ass'].canMove).toBe(false);
    expect(depois.boardUnits['ass'].canAttack).toBe(false);
  });

  it('quem ainda não fez nada salta normalmente', () => {
    const s = comMana(makeState([assassino()]));
    expect(() => moveTo(s, 'ass', hex(1, 1), true)).not.toThrow();
  });
});

// ══════════════════════════════════════════════
//  §3.2: o realce obedece à regra inteira
// ══════════════════════════════════════════════

describe('helper e motor concordam, casa por casa', () => {
  for (const classe of ['Lanceiro', 'Arqueiro', 'Cavaleiro', 'Rei', 'Clerigo', 'Alquimista', 'Assassino']) {
    it(`${classe}: o que o realce acende é o que o motor aceita`, () => {
      const estorvo = makeUnit({ id: 'x', playerId: 'p2', position: hex(1, 0) });
      const peca = makeUnit({ id: 'u', playerId: 'p1', unitClass: classe as never, position: CENTRO });
      const s = makeState([peca, estorvo]);
      const oferecidas = getValidMoveCoordinates(s, 'u');
      for (const alvo of casas()) {
        if (alvo.q === 1 && alvo.r === 0) continue;
        const acende = oferecidas.some(c => c.q === alvo.q && c.r === alvo.r);
        let aceita = true;
        try { moveTo(s, 'u', alvo); } catch { aceita = false; }
        expect([classe, alvo.q, alvo.r, acende]).toEqual([classe, alvo.q, alvo.r, aceita]);
      }
    });
  }
});

// ============================================================
//  A FORMAÇÃO INICIAL: A CUNHA
//
//  O Rei atrás e um Lanceiro em cada diagonal DA FRENTE — a da esquerda e a da
//  direita —, com a casa da COLUNA vazia entre as duas. No topo chato cada
//  casa tem três vizinhas de um lado (↖ ↑ ↗, ou ↙ ↓ ↘ do outro): os Lanceiros
//  ficam nas de canto e a do meio fica livre.
//
//  E a cunha inteira mora UMA CASA PARA DENTRO da ponta (7.19), com a ponta
//  vazia às costas do Rei. A forma é a mesma de antes; o que mudou é que ela
//  deixou de ser um corredor — ver o teste das casas de invocação.
//
//  Mesma pergunta do resto desta suíte, aplicada a quem nasce onde: a forma se
//  diz pela DIREÇÃO NA TELA, não pela letra do eixo. Por isso o teste não
//  procura `↖`/`↗` literais — esses são do p1, e o p2 é o giro de 180°, onde a
//  mesma cunha lê `↙`/`↘`. O que vale para os dois é a FORMA: uma diagonal de
//  cada lado, a coluna livre no meio, apontando para dentro do tabuleiro.
// ============================================================
describe('a formação inicial: a cunha, com o Rei atrás e a coluna livre', () => {
  const inicial = () => {
    const estado = createInitialState();
    const de = (p: string) => Object.values(estado.boardUnits).filter((u) => u.playerId === p);
    const rei = (p: string) => de(p).find((u) => u.unitClass === 'Rei')!;
    const lanceiros = (p: string) => de(p).filter((u) => u.unitClass === 'Lanceiro');
    const vazia = (h: { q: number; r: number }) =>
      !Object.values(estado.boardUnits).some((u) => u.position.q === h.q && u.position.r === h.r);
    return { estado, de, rei, lanceiros, vazia };
  };

  it('o Rei nasce UMA CASA ANTES da ponta, com a ponta vazia às costas', () => {
    const { rei, vazia } = inicial();
    for (const p of ['p1', 'p2']) {
      const r = rei(p).position;
      // Coluna do meio (`q = 0`), mas NÃO no extremo: a 2 do centro, não a 3.
      // Até a 7.18 ele nascia a 3 — na ponta — e isso o afunilava (ver o teste
      // das casas de invocação, logo abaixo).
      expect(r.q).toBe(0);
      expect(getHexDistance(CENTRO, r)).toBe(2);

      // A PONTA continua existindo: é a vizinha da coluna que está mais LONGE
      // do centro do que ele. Ela nasce VAZIA — é o chão atrás do Rei.
      const atras = casas().filter(
        (h) =>
          getHexDistance(r, h) === 1 &&
          ehColuna(r, h) &&
          getHexDistance(CENTRO, h) > getHexDistance(CENTRO, r),
      );
      expect(atras).toHaveLength(1);
      expect(getHexDistance(CENTRO, atras[0])).toBe(3);
      expect(vazia(atras[0])).toBe(true);
      // E é a ponta MESMO, a casa que se sobressai: só três vizinhas.
      expect(casas().filter((h) => getHexDistance(atras[0], h) === 1)).toHaveLength(3);

      // Fora da ponta, o Rei tem as SEIS vizinhas dentro do tabuleiro.
      expect(casas().filter((h) => getHexDistance(r, h) === 1)).toHaveLength(6);
    }
  });

  it('cada lado abre com exatamente um Rei e dois Lanceiros', () => {
    const { de, rei, lanceiros } = inicial();
    for (const p of ['p1', 'p2']) {
      expect(de(p)).toHaveLength(3);
      expect(rei(p)).toBeTruthy();
      expect(lanceiros(p)).toHaveLength(2);
    }
  });

  it('os dois Lanceiros estão nas DIAGONAIS do Rei — um à esquerda, outro à direita', () => {
    const { rei, lanceiros } = inicial();
    for (const p of ['p1', 'p2']) {
      const r = rei(p).position;
      const lados = lanceiros(p).map((l) => {
        // Vizinho do Rei...
        expect(getHexDistance(r, l.position)).toBe(1);
        // ...numa diagonal rasa, e NÃO na coluna (que é por onde ele anda).
        expect(ehDiagonalRasa(r, l.position)).toBe(true);
        expect(ehColuna(r, l.position)).toBe(false);
        // `q` é a coluna, e no topo chato ela é o eixo horizontal da tela:
        // q menor é esquerda, q maior é direita.
        return Math.sign(l.position.q - r.q);
      });
      expect(lados.slice().sort()).toEqual([-1, 1]);
    }
  });

  it('a casa da COLUNA fica vazia no meio da cunha, e é vizinha dos dois Lanceiros', () => {
    const { rei, lanceiros, vazia } = inicial();
    for (const p of ['p1', 'p2']) {
      const r = rei(p).position;
      const [a, b] = lanceiros(p).map((l) => l.position);

      // Os dois Lanceiros estão a 2 um do outro: entre eles cabe uma casa.
      expect(getHexDistance(a, b)).toBe(2);

      // E ela é a da COLUNA do Rei, do lado do tabuleiro — a única vizinha
      // dele que é vizinha dos dois ao mesmo tempo.
      const meio = casas().filter(
        (h) =>
          getHexDistance(r, h) === 1 &&
          getHexDistance(a, h) === 1 &&
          getHexDistance(b, h) === 1,
      );
      expect(meio).toHaveLength(1);
      expect(ehColuna(r, meio[0])).toBe(true);
      expect(vazia(meio[0])).toBe(true);
      // Aponta para DENTRO: está mais perto do centro do que o Rei.
      expect(getHexDistance(CENTRO, meio[0])).toBeLessThan(getHexDistance(CENTRO, r));
    }
  });

  it('a cunha do p1 e a do p2 são a MESMA forma, girada 180°', () => {
    const { de } = inicial();
    for (const u of de('p1')) {
      const espelho = de('p2').find(
        (o) => o.position.q === -u.position.q && o.position.r === -u.position.r,
      );
      expect([u.unitClass, espelho?.unitClass]).toEqual([u.unitClass, u.unitClass]);
    }
    // E as direções vistas do Rei são opostas, par a par.
    const dirs = (p: string) => {
      const r = de(p).find((u) => u.unitClass === 'Rei')!.position;
      return de(p)
        .filter((u) => u.unitClass === 'Lanceiro')
        .map((l) => direcao({ q: l.position.q - r.q, r: l.position.r - r.r }))
        .sort();
    };
    expect(dirs('p1')).toEqual(['↖', '↗']);
    expect(dirs('p2')).toEqual(['↘', '↙']);
  });

  it('todas as seis peças caem dentro do tabuleiro, em casas distintas', () => {
    const { estado } = inicial();
    const todas = Object.values(estado.boardUnits);
    expect(todas).toHaveLength(6);
    for (const u of todas) expect(isInsideBoard(u.position)).toBe(true);
    expect(new Set(todas.map((u) => `${u.position.q},${u.position.r}`)).size).toBe(6);
  });

  it('o Rei abre com QUATRO casas de invocação, não com um corredor de uma', () => {
    const { rei, vazia } = inicial();
    for (const p of ['p1', 'p2']) {
      const r = rei(p).position;
      const livres = casas().filter((h) => getHexDistance(r, h) === 1 && vazia(h));

      // Seis vizinhas, dois Lanceiros: sobram QUATRO. Na ponta sobrava uma, e
      // uma casa só não é escolha — é corredor: toda partida abria igual, o
      // Rei não tinha para onde recuar, e bastava o adversário ocupar aquela
      // casa para ele abrir o turno sem poder invocar nada.
      expect(livres).toHaveLength(4);

      // Duas das quatro são da COLUNA, e são as que dizem a direção da cunha:
      // a da frente (por onde ela avança) e a ponta atrás (para onde ele
      // recua). As outras duas são as diagonais de trás.
      const naColuna = livres.filter((h) => ehColuna(r, h));
      expect(naColuna).toHaveLength(2);
      const perto = (h: { q: number; r: number; s: number }) =>
        getHexDistance(CENTRO, h) < getHexDistance(CENTRO, r);
      expect(naColuna.filter(perto)).toHaveLength(1);
      expect(naColuna.filter((h) => !perto(h))).toHaveLength(1);
    }
  });
});
