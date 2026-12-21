import type { GameState, Unit, Buff } from './types';
import { getHexDistance, getHexNeighbors, isInsideBoard, BOARD_RADIUS, type HexCoordinates } from './hexMath';
import {
  moveTo, attack, playCard, offerCard, heal, endTurn, discardCard,
  getValidSpawnCoordinates, getValidMoveCoordinates, getCardManaCost,
  redactStateFor, shuffleOwnDeck, HIDDEN_CARD, expectedCardCostFor,
} from './gameEngine';
import { getValidAttackTargets } from './getValidAttackTargets';
import { withoutChance } from './rng';
import { findCard } from './cardPool';
import { artifactMods } from './artifactEffects';
import { UNIT_STATS } from './cardLibrary';

export type AIAction =
  | { type: 'MOVE'; unitId: string; target: HexCoordinates }
  | { type: 'ATTACK'; attackerId: string; targetId: string; special: boolean }
  | { type: 'PLAY_CARD'; cardId: string; target: HexCoordinates }
  | { type: 'OFFER'; cardId: string }
  | { type: 'HEAL'; healerId: string; targetId: string }
  | { type: 'DISCARD'; cardId: string }
  | { type: 'END_TURN' };

export interface SearchOptions {
  /** Profundidade máxima em PLIES DE AÇÃO (não de turno). */
  maxDepth?: number;
  /** Orçamento de tempo em ms. A busca devolve o melhor resultado já obtido. */
  timeBudgetMs?: number;
  /**
   * Deixa a busca enxergar o que um jogador não enxergaria: a mão e o baralho
   * do adversário, e a ordem real do próprio baralho.
   *
   * O padrão é `false`: a IA planeja sobre `redactStateFor` + `shuffleOwnDeck`,
   * igual a um jogador. Existe só para MEDIR o que a informação oculta custa em
   * força — nunca ligue isto numa partida de verdade.
   */
  omniscient?: boolean;
}

const WIN_SCORE = 500_000;
const DEFAULT_MAX_DEPTH = 3;
const DEFAULT_TIME_BUDGET_MS = 1200;
const ROOT_BREADTH = 24;
const INNER_BREADTH = 12;

function otherPlayer(playerId: string): string {
  return playerId === 'p1' ? 'p2' : 'p1';
}

/** Remove repetidos preservando a ordem (mãos costumam ter cartas iguais). */
function dedupe(values: string[]): string[] {
  return [...new Set(values)];
}

// ══════════════════════════════════════════════
//  Avaliação (SOMA-ZERO)
// ══════════════════════════════════════════════

/**
 * Nota do tabuleiro do ponto de vista de `playerId`.
 *
 * Precisa ser estritamente soma-zero — `evaluateState(s, a) === -evaluateState(s, b)` —
 * senão a poda alfa-beta compara notas de escalas diferentes e a busca perde o sentido.
 */
export function evaluateState(state: GameState, playerId: string): number {
  const opponentId = otherPlayer(playerId);
  if (state.currentPhase === 'GAME_OVER') {
    if (!state.winner) return 0;
    return state.winner === playerId ? WIN_SCORE : -WIN_SCORE;
  }
  const occupied = occupiedKeys(state);
  return calculateSideValue(state, playerId, opponentId, occupied)
       - calculateSideValue(state, opponentId, playerId, occupied);
}

const CLASS_WEIGHTS: Record<string, number> = {
  Rei: 500_000, Alquimista: 1500, Assassino: 1400, Cavaleiro: 1300,
  Clerigo: 1100, Arqueiro: 1000, Lanceiro: 800, Estrutura: 400,
};

/**
 * Pesos posicionais. Todos deliberadamente ABAIXO do valor de um Lanceiro (800):
 * a posição orienta a busca, o material decide a partida.
 *
 * A versão anterior dava +10.000 por encostar no rei inimigo — 12,5× uma peça
 * inteira — e pontuava posição com `(10 - dKing) * 200`, um DEGRAU sobre a
 * distância inteira. O resultado eram duas patologias medidas em auto-jogo:
 * a IA trocava material de graça para correr ao rei, e metade das jogadas
 * recebia nota idêntica (mediana do vão entre 1ª e 2ª opção = 0), porque
 * qualquer movimento que preservasse a distância valia exatamente o mesmo.
 */
const KING_DAMAGE_WEIGHT = 6000; // dano já aplicado no rei: progresso real rumo à vitória
const KING_PRESSURE = 220;       // gradiente de aproximação até a distância de ataque
const MOBILITY_WEIGHT = 25;      // liberdade de movimento — desempata posições equidistantes
const THREAT_WEIGHT = 320;       // inimigo rondando o meu rei
const ADVANCE_WEIGHT = 12;       // avanço territorial

/** Chave de ocupação. Em coordenada cúbica, (q,r) já determina s. */
// ══════════════════════════════════════════════
//  Valor dos buffs
// ══════════════════════════════════════════════

/**
 * O que um buff vale, e POR QUE a eval precisava disto.
 *
 * `calculateSideValue` não lia `buffs` nenhuma vez. Escudo, Veneno,
 * Atordoamento, Enraizamento, Fúria, Provocar, Imunidade a distância e
 * Invulnerabilidade valiam EXATAMENTE ZERO. A busca só enxergava a
 * consequência deles quando virava HP perdido alguns plies à frente — e nunca
 * quando ela mesma poderia causá-los. A IA não joga o que não pontua.
 *
 * Isso importa muito além dos buffs atuais: buff é o único sistema de
 * MECÂNICA NOMEADA que o jogo tem (como palavra-chave de Magic). Carta nova
 * que conceda um buff que já existe passa a ser entendida pela IA de graça;
 * sem este termo, nenhuma era.
 *
 * Os pesos NÃO são chutados: cada buff é precificado no que ele faz
 * mecanicamente, em HP da própria unidade, e a eval já sabe quanto vale 1 HP
 * (`baseVal * 0.7 / maxHp`, a mesma fração que ela usa no termo de material).
 * Tempo perdido e dano a mais são precificados como fração do valor da peça.
 */

/** Dano de um golpe médio, da tabela de unidades — não um número escolhido. */
const TYPICAL_HIT = (() => {
  const ataques = Object.values(UNIT_STATS).map(u => u.attack).filter(a => a > 0);
  return ataques.reduce((a, b) => a + b, 0) / ataques.length;
})();

/** Quanto do valor da peça a eval já atribui ao HP (ver o termo de material). */
const HP_SHARE = 0.7;

/**
 * Multiplicador do termo inteiro. **0,25 é resultado de medição, não de gosto.**
 *
 * Em peso cheio este termo DERRUBA a IA. Três duelos de 200 partidas,
 * profundidade 3, lado alternado, árbitro único, contra a mesma eval sem
 * nenhum termo de buff:
 *
 *   peso cheio, escudo somando a cadeia de decaimento ... 45,5% (IC95 38,6–52,4)
 *   peso cheio, escudo corrigido, fúria/provocar a zero . 43,0% (IC95 36,1–49,9)
 *   peso 0,25, o mesmo termo ........................... 50,5% (IC95 43,6–57,4)
 *
 * O segundo intervalo não inclui 50: é piora de verdade. Em peso cheio um
 * veneno de 3 turnos vale 336 numa peça de 800, e a IA passa a EVITAR
 * interagir com unidade com buff — não termina a peça envenenada ("já está
 * morrendo") e não ataca a peça com escudo, que é justamente como se tira o
 * escudo. Some-se que ordenação aqui é CORRETUDE e não velocidade (`search`
 * corta em `INNER_BREADTH` DEPOIS de ordenar): um termo grande reembaralha
 * quais jogadas sobrevivem ao corte.
 *
 * A 0,25 o termo é neutro em força e faz o que foi pedido dele: carta nova que
 * conceda um buff existente passa a ser entendida pela eval. Subir isto exige
 * medir de novo.
 */
const BUFF_SCALE: number = 0.25;

/**
 * Quanto do valor da peça se perde por turno sem poder agir.
 *
 * Atordoar tira movimento E ataque; enraizar tira só o movimento. Abaixo do
 * valor de um Lanceiro inteiro, como todos os pesos posicionais: perder um
 * turno é caro, perder a peça é pior.
 */
const STUN_COST = 0.35;
const ROOT_COST = 0.15;

/**
 * Fúria e Provocar valem ZERO, e isso é uma decisão, não um esquecimento.
 *
 * O SINAL dos dois depende de contexto que esta eval não enxerga. Fúria dá +2
 * de ataque e cobra 1 HP por golpe, e devolve o bônus ao expirar: é boa numa
 * peça que vai golpear agora, ruim numa que vai apanhar. Provocar obriga o
 * inimigo a atacar ESTA peça: excelente num Cavaleiro com escudo, suicídio num
 * Arqueiro de 2 HP. Um peso fixo positivo erra metade das vezes, e a primeira
 * versão, que os pontuava, mediu pior (45,5%).
 *
 * Pontuá-los direito exige um termo que compare a peça com o que a ameaça —
 * trabalho de verdade, e que só se justifica medido.
 */
const FURY_GAIN = 0;
const TAUNT_GAIN = 0;

/**
 * Valor de um buff em HP da unidade. Positivo = bom para quem o carrega.
 * Devolve `null` para buff que não se mede em HP (ver `buffValueAsFraction`).
 */
function buffHpDelta(buff: Buff): number | null {
  switch (buff.type) {
    // Dano garantido no futuro: uma vez por turno, enquanto durar.
    case 'poison':
    case 'burn':
    case 'bleed':
      return -(buff.value ?? 1) * Math.max(0, buff.duration);

    // O que o escudo absorve NO PRÓXIMO golpe, e não a cadeia inteira.
    //
    // A primeira versão somava a cadeia de decaimento (v + v-1 + … + 1), e
    // isso MEDIU PIOR: um Escudo de Carvalho de 2 de mana passava a valer 672,
    // 84% de um Lanceiro inteiro, e a IA guardava escudo em vez de trocar
    // material. O erro é de modelagem, não de gosto — consumir a cadeia inteira
    // exige sobreviver a três ataques separados, que é justamente o que não se
    // pode supor. Ver a medição na §6 do CLAUDE.md.
    case 'shield':
      return buff.value ?? TYPICAL_HIT;

    // Nega todo dano — mas o próprio ataque da unidade o consome, então na
    // prática vale cerca de um golpe, não a duração inteira.
    case 'invulnerable':
      return TYPICAL_HIT * Math.min(Math.max(buff.duration, 0), 2);

    // Metade: só detém o que vem de longe.
    case 'immune_ranged':
      return TYPICAL_HIT * Math.min(Math.max(buff.duration, 0), 2) * 0.5;

    default:
      return null;
  }
}

/** Valor de um buff como fração do valor da peça (tempo e ofensiva). */
function buffValueAsFraction(buff: Buff): number {
  switch (buff.type) {
    case 'stun': return -STUN_COST * Math.max(0, buff.duration);
    case 'rooted': return -ROOT_COST * Math.max(0, buff.duration);
    case 'fury': return FURY_GAIN * Math.max(0, Math.min(buff.duration, 3));
    case 'taunt': return TAUNT_GAIN;
    default: return 0;
  }
}

/**
 * O que os buffs desta unidade valem, na mesma moeda do resto da eval.
 *
 * Exportada para teste: é a parte da eval mais fácil de errar em silêncio.
 */
export function buffsValue(unit: Unit): number {
  const baseVal = CLASS_WEIGHTS[unit.unitClass] ?? 600;
  const precoDoHp = unit.maxHp > 0 ? (baseVal * HP_SHARE) / unit.maxHp : 0;

  let total = 0;
  for (const buff of unit.buffs) {
    const emHp = buffHpDelta(buff);
    total += emHp !== null ? emHp * precoDoHp : buffValueAsFraction(buff) * baseVal;
  }
  return total * BUFF_SCALE;
}

function hexKey(hex: HexCoordinates): string {
  return `${hex.q},${hex.r}`;
}

function occupiedKeys(state: GameState): Set<string> {
  const keys = new Set<string>();
  for (const u of Object.values(state.boardUnits)) keys.add(hexKey(u.position));
  return keys;
}

/** Distância de ataque que a classe quer manter do alvo. */
function idealRange(unitClass: string): number {
  return unitClass === 'Arqueiro' || unitClass === 'Alquimista' ? 3 : 1;
}

/** Vizinhas livres dentro do tabuleiro. Varia finamente com a posição. */
function countFreedom(position: HexCoordinates, occupied: Set<string>): number {
  let freedom = 0;
  for (const n of getHexNeighbors(position)) {
    if (!isInsideBoard(n)) continue;
    if (!occupied.has(hexKey(n))) freedom++;
  }
  return freedom;
}

function calculateSideValue(
  state: GameState,
  playerId: string,
  opponentId: string,
  occupied: Set<string>,
): number {
  const player = state.players[playerId];
  const boardUnits = Object.values(state.boardUnits);
  const myUnits = boardUnits.filter(u => u.playerId === playerId);
  const oppUnits = boardUnits.filter(u => u.playerId === opponentId);
  const oppKing = oppUnits.find(u => u.unitClass === 'Rei');
  const myKing = myUnits.find(u => u.unitClass === 'Rei');
  const span = BOARD_RADIUS * 2; // maior distância possível entre dois hexes

  let value = 0;

  // Economia: mana parada é recurso desperdiçado; mana máxima e cartas são potencial.
  if (player) {
    value -= player.mana * 100;
    value += player.maxMana * 100;
    // A mão era `hand.length * 10`: meteoro e lanceiro básico valiam 10 cada, e a
    // IA não sabia reconhecer mão forte nem segurar carta boa. Custo de mana é o
    // melhor proxy barato de poder. Fica abaixo de uma peça: mão é potencial,
    // tabuleiro é real.
    for (const cardId of player.hand) {
      // Carta oculta vale o custo ESPERADO do baralho, não zero. Avaliar a mão
      // escondida do adversário como se fosse lixo faria a IA se achar à frente
      // em toda posição e quebraria a soma-zero da eval.
      const custo = cardId === HIDDEN_CARD ? expectedCardCostFor(player) : getCardManaCost(cardId);
      value += 10 + (Number.isFinite(custo) ? custo * 25 : 0);
    }
  }

  for (const unit of myUnits) {
    const baseVal = CLASS_WEIGHTS[unit.unitClass] ?? 600;
    const hpFactor = unit.maxHp > 0 ? unit.hp / unit.maxHp : 0;
    value += baseVal * (0.3 + 0.7 * hpFactor);

    value += countFreedom(unit.position, occupied) * MOBILITY_WEIGHT;
    // Calculado aqui dentro, para os dois lados, porque `calculateSideValue`
    // roda uma vez por jogador: é o que mantém a eval soma-zero. Há teste.
    value += buffsValue(unit);

    if (oppKing) {
      const dKing = getHexDistance(unit.position, oppKing.position);
      // Gradiente contínuo até a distância de ataque da classe, no lugar do degrau.
      const off = Math.abs(dKing - idealRange(unit.unitClass));
      value += KING_PRESSURE * Math.max(0, 1 - off / span);
      value += ADVANCE_WEIGHT * (span - dKing);
    }
  }

  // Progresso rumo à vitória é DANO no rei inimigo, não proximidade dele.
  if (oppKing && oppKing.maxHp > 0) {
    value += KING_DAMAGE_WEIGHT * (1 - oppKing.hp / oppKing.maxHp);
  }

  if (myKing) {
    // Ameaça graduada pela distância, não contagem binária dentro de um raio.
    for (const u of oppUnits) {
      const d = getHexDistance(u.position, myKing.position);
      if (d < 3) value -= THREAT_WEIGHT * (3 - d);
    }
    // Rei cercado por casas livres é rei com rota de fuga.
    value += countFreedom(myKing.position, occupied) * MOBILITY_WEIGHT;
  }

  // Derrota por baralho vazio: a busca é rasa demais para enxergar o deck-out,
  // então um termo de eval mantém a IA consciente do recurso nas últimas cartas.
  if (player && player.deck.length <= 3) {
    value -= (4 - player.deck.length) * 1500;
  }

  return value;
}

// ══════════════════════════════════════════════
//  Geração de ações
// ══════════════════════════════════════════════

export function getPossibleActions(state: GameState, playerId: string): AIAction[] {
  const player = state.players[playerId];
  if (!player) return [];
  // Depois que playCard passou a validar o turno, nenhuma ação de quem não tem a
  // vez é legal — gerar essas ações só produziria ramos mortos na busca.
  if (!state.sandboxMode && state.currentTurnPlayerId !== playerId) return [];
  if (state.currentPhase === 'GAME_OVER') return [];

  // Turno parado no limite de mão: a única jogada legal é descartar.
  if (state.currentPhase === 'END_PHASE') {
    return dedupe(player.hand).map(cardId => ({ type: 'DISCARD' as const, cardId }));
  }

  const actions: AIAction[] = [];
  const boardUnits = Object.values(state.boardUnits);
  const myUnits = boardUnits.filter(u => u.playerId === playerId);
  const oppUnits = boardUnits.filter(u => u.playerId !== playerId);
  const oppKing = oppUnits.find(u => u.unitClass === 'Rei');

  const unitAt = (pos: HexCoordinates) =>
    boardUnits.find(u => u.position.q === pos.q && u.position.r === pos.r);

  for (const unit of myUnits) {
    if (unit.summoningSickness) continue;

    if (unit.canAttack) {
      for (const tPos of getValidAttackTargets(state, unit.id, false)) {
        const t = unitAt(tPos);
        if (t) actions.push({ type: 'ATTACK', attackerId: unit.id, targetId: t.id, special: false });
      }

      if (player.mana >= 3 && unit.abilityCooldown === 0 &&
          (unit.unitClass === 'Cavaleiro' || unit.unitClass === 'Assassino')) {
        for (const stPos of getValidAttackTargets(state, unit.id, true)) {
          const st = unitAt(stPos);
          if (st) actions.push({ type: 'ATTACK', attackerId: unit.id, targetId: st.id, special: true });
        }
      }

      // Prece de Esperança: o Clérigo tem ataque 0, curar é a jogada dele.
      if (unit.unitClass === 'Clerigo') {
        const range = 1 + artifactMods(unit).healRange;
        for (const ally of myUnits) {
          if (ally.id === unit.id || ally.hp >= ally.maxHp) continue;
          if (getHexDistance(unit.position, ally.position) <= range) {
            actions.push({ type: 'HEAL', healerId: unit.id, targetId: ally.id });
          }
        }
      }
    }

    if (unit.canMove && !unit.buffs.some(b => b.type === 'rooted')) {
      for (const m of getValidMoveCoordinates(state, unit.id, false)) {
        actions.push({ type: 'MOVE', unitId: unit.id, target: m });
      }
    }
  }

  for (const cardId of player.hand) {
    if (player.mana < getCardManaCost(cardId)) continue;

    if (cardId.startsWith('unit_') || cardId.startsWith('hero_')) {
      const spawnPoints = getValidSpawnCoordinates(state, playerId, cardId);
      if (oppKing) {
        spawnPoints.sort((a, b) => getHexDistance(a, oppKing.position) - getHexDistance(b, oppKing.position));
      }
      for (const p of spawnPoints.slice(0, 12)) actions.push({ type: 'PLAY_CARD', cardId, target: p });
    } else if (cardId.startsWith('spl_')) {
      // Em quem mirar vem DA CARTA (`targeting`), não de uma lista de ids aqui
      // dentro. Com as listas, um feitiço novo não estava em nenhuma das duas
      // e caía no ramo de casa vazia: a IA mirava dano em chão. Agora carta
      // nova funciona sem editar a busca — ver cardPool.ts.
      const alvo = findCard(cardId)?.targeting ?? 'empty';
      if (alvo === 'enemy') {
        for (const u of oppUnits) actions.push({ type: 'PLAY_CARD', cardId, target: u.position });
      } else if (alvo === 'ally') {
        for (const u of myUnits) actions.push({ type: 'PLAY_CARD', cardId, target: u.position });
      } else {
        for (const p of getValidSpawnCoordinates(state, playerId, cardId).slice(0, 8)) {
          actions.push({ type: 'PLAY_CARD', cardId, target: p });
        }
      }
    } else if (cardId.startsWith('art_')) {
      for (const u of myUnits) {
        if (u.unitClass !== 'Estrutura' && !(u.equippedArtifacts || []).includes(cardId)) {
          actions.push({ type: 'PLAY_CARD', cardId, target: u.position });
        }
      }
    }
  }

  // Oferendar era sempre `hand[0]`: qual carta sacrificar nunca era decidido,
  // numa mecânica que é o land-drop do jogo.
  if (player.canOfferCard && player.hand.length > 0) {
    for (const cardId of dedupe(player.hand)) actions.push({ type: 'OFFER', cardId });
  }

  // Passar a vez é sempre legal — e é o que faz o turno trocar dentro da busca.
  actions.push({ type: 'END_TURN' });
  return actions;
}

export function simulateAction(state: GameState, playerId: string, action: AIAction): GameState | null {
  try {
    switch (action.type) {
      case 'MOVE':      return moveTo(state, action.unitId, action.target);
      case 'ATTACK':    return attack(state, action.attackerId, action.targetId, action.special);
      case 'PLAY_CARD': return playCard(state, playerId, action.cardId, action.target);
      case 'OFFER':     return offerCard(state, playerId, action.cardId);
      case 'HEAL':      return heal(state, action.healerId, action.targetId);
      case 'DISCARD':   return discardCard(state, playerId, action.cardId);
      case 'END_TURN':  return endTurn(state);
    }
  } catch {
    return null;
  }
  return null;
}

/** Ordenação barata para a poda alfa-beta ver primeiro as jogadas promissoras. */
/** Contexto de ordenação, calculado uma vez por nó em vez de por comparação. */
interface OrderCtx {
  oppKing?: Unit;
  enemies: Unit[];
}

function makeOrderCtx(state: GameState, playerId: string): OrderCtx {
  const enemies = Object.values(state.boardUnits).filter(u => u.playerId !== playerId);
  return { oppKing: enemies.find(u => u.unitClass === 'Rei'), enemies };
}

/** Identidade de uma ação, para killer moves. */
function actionKey(a: AIAction): string {
  switch (a.type) {
    case 'MOVE':      return `M${a.unitId}:${a.target.q},${a.target.r}`;
    case 'ATTACK':    return `A${a.attackerId}:${a.targetId}:${a.special ? 1 : 0}`;
    case 'PLAY_CARD': return `P${a.cardId}:${a.target.q},${a.target.r}`;
    case 'OFFER':     return `O${a.cardId}`;
    case 'HEAL':      return `H${a.healerId}:${a.targetId}`;
    case 'DISCARD':   return `D${a.cardId}`;
    case 'END_TURN':  return 'E';
  }
}

/**
 * Ordenação de jogadas. É CORRETUDE, não só velocidade: `INNER_BREADTH` corta a
 * lista depois de ordenar, então o que fica mal ordenado é simplesmente
 * descartado e a busca nunca o considera.
 *
 * Antes: `MOVE` devolvia 1000 fixo — todos os movimentos empatavam e o corte
 * escolhia por ordem de geração. `ATTACK` devolvia `5000 + ataque * 100`, sem
 * distinguir o golpe que ABATE do que arranha.
 */
function scoreAction(state: GameState, action: AIAction, ctx: OrderCtx): number {
  switch (action.type) {
    case 'ATTACK': {
      const target = state.boardUnits[action.targetId];
      if (!target) return 6000;
      if (target.unitClass === 'Rei') return 30_000;
      const attacker = state.boardUnits[action.attackerId];
      const dano = attacker?.attack ?? 1;
      const abate = dano >= target.hp;
      const valorAlvo = CLASS_WEIGHTS[target.unitClass] ?? 600;
      // Abater tira a peça do tabuleiro; arranhar devolve o troco no turno seguinte.
      return (abate ? 18_000 : 6000) + valorAlvo / 10 + dano * 100;
    }
    case 'PLAY_CARD': {
      const cost = getCardManaCost(action.cardId);
      const finiteCost = Number.isFinite(cost) ? cost : 0;
      if (action.cardId.startsWith('unit_') || action.cardId.startsWith('hero_')) return 10_000 + finiteCost * 500;
      if (action.cardId === 'spl_meteoro') return 12_000;
      if (action.cardId === 'spl_raio') return 11_000;
      if (action.cardId.startsWith('art_')) return 9000;
      return 8000;
    }
    case 'HEAL': return 4000;
    case 'MOVE': {
      const unit = state.boardUnits[action.unitId];
      if (!unit) return 1000;
      let score = 1000;

      if (ctx.oppKing) {
        const antes = getHexDistance(unit.position, ctx.oppKing.position);
        const depois = getHexDistance(action.target, ctx.oppKing.position);
        score += (antes - depois) * 400;
      }

      // Entrar no alcance de um inimigo é jogada com consequência; ficar vagando
      // no vazio não é. Isso separa movimentos que antes eram todos iguais.
      for (const e of ctx.enemies) {
        if (getHexDistance(action.target, e.position) === 1) {
          score += 300 + (CLASS_WEIGHTS[e.unitClass] ?? 600) / 20;
        }
      }
      return score;
    }
    case 'DISCARD': {
      // Descarta o que está mais fora de alcance: carta cara vale menos agora.
      const cost = getCardManaCost(action.cardId);
      return Number.isFinite(cost) ? 500 + cost * 50 : 900;
    }
    // Sacrificar a carta mais barata primeiro: a cara tende a valer mais em jogo.
    case 'OFFER': {
      const cost = getCardManaCost(action.cardId);
      return 300 - (Number.isFinite(cost) ? cost * 30 : 0);
    }
    case 'END_TURN': return 0;
  }
}

// ══════════════════════════════════════════════
//  Busca (alfa-beta com troca de lado explícita)
// ══════════════════════════════════════════════

interface CacheEntry {
  depth: number;
  score: number;
  flag: 'EXACT' | 'UPPER' | 'LOWER';
}

/**
 * Chave completa do estado. A versão anterior usava um Zobrist que só via
 * posição/dono/classe, então tabuleiros com HP, mana ou buffs diferentes
 * colidiam e a busca reaproveitava notas de outra posição.
 */
function stateKey(state: GameState): string {
  const units = Object.values(state.boardUnits)
    .map(u => [
      u.id, u.playerId, u.unitClass,
      `${u.position.q},${u.position.r}`,
      u.hp,
      `${u.canMove ? 1 : 0}${u.canAttack ? 1 : 0}${u.summoningSickness ? 1 : 0}`,
      u.abilityCooldown,
      u.buffs.map(b => `${b.type}${b.duration}${b.value ?? ''}`).sort().join('|'),
      (u.equippedArtifacts ?? []).slice().sort().join('|'),
    ].join(':'))
    .sort()
    .join(';');

  const players = Object.values(state.players)
    .map(p => `${p.id}:${p.mana}/${p.maxMana}:${p.canOfferCard ? 1 : 0}:${p.hand.slice().sort().join(',')}`)
    .sort()
    .join(';');

  return `${state.currentTurnPlayerId}|${state.currentPhase}|${state.winner ?? ''}|${units}|${players}`;
}

class SearchContext {
  readonly table = new Map<string, CacheEntry>();
  /** Killer moves por profundidade: a jogada que cortou aqui antes tende a cortar de novo. */
  readonly killers = new Map<number, string>();
  readonly deadline: number;
  aborted = false;

  constructor(timeBudgetMs: number) {
    this.deadline = Date.now() + timeBudgetMs;
  }

  outOfTime(): boolean {
    if (this.aborted) return true;
    if (Date.now() >= this.deadline) {
      this.aborted = true;
      return true;
    }
    return false;
  }
}

/**
 * Devolve a nota do ponto de vista de `state.currentTurnPlayerId`.
 *
 * Uma jogada NÃO troca necessariamente o lado a jogar: no Hexum um jogador
 * encadeia várias ações no mesmo turno e só END_TURN passa a vez. Por isso a
 * negação do negamax é condicional — negar sempre (como a versão anterior
 * fazia) inverte o sinal no meio do turno do próprio jogador.
 */
function search(state: GameState, depth: number, alpha: number, beta: number, ctx: SearchContext): number {
  const me = state.currentTurnPlayerId;

  if (state.currentPhase === 'GAME_OVER') return evaluateState(state, me);
  if (depth <= 0 || ctx.outOfTime()) return evaluateState(state, me);

  const key = stateKey(state);
  const cached = ctx.table.get(key);
  if (cached && cached.depth >= depth) {
    if (cached.flag === 'EXACT') return cached.score;
    if (cached.flag === 'LOWER' && cached.score >= beta) return cached.score;
    if (cached.flag === 'UPPER' && cached.score <= alpha) return cached.score;
  }

  const alphaOrig = alpha;
  const oc = makeOrderCtx(state, me);
  const killer = ctx.killers.get(depth);
  const ordena = (a: AIAction) => scoreAction(state, a, oc) + (actionKey(a) === killer ? 50_000 : 0);
  const todas = getPossibleActions(state, me).sort((a, b) => ordena(b) - ordena(a));
  const actions = todas.slice(0, INNER_BREADTH);

  // END_TURN NUNCA PODE SER CORTADO.
  //
  // `scoreAction` devolve 0 para END_TURN — o menor valor da tabela — e o corte
  // acima acontece DEPOIS de ordenar. Em toda posição com mais de
  // INNER_BREADTH ações legais, portanto, a única ação que PASSA A VEZ era
  // descartada: `search` explorava só o próprio encadeamento de ações e nunca
  // chegava à resposta do adversário. Medido em 38% das posições de uma
  // partida inteira, nas duas formações.
  //
  // É o mesmo gênero de falha que a auditoria já registrou neste arquivo — a
  // busca que não trocava de lado e por isso achava toda jogada vencedora —,
  // só que por PODA em vez de por geração. E é por isso que a IA jogava com o
  // próprio Rei sob ataque sem reagir: em 2 de cada 5 nós ela literalmente não
  // enxergava o golpe seguinte do adversário.
  //
  // Medido: 16×8 contra a versão sem esta linha (24 partidas, formação antiga).
  if (todas.length > actions.length && !actions.some(a => a.type === 'END_TURN')) {
    const passar = todas.find(a => a.type === 'END_TURN');
    if (passar) actions.push(passar);
  }

  if (actions.length === 0) return evaluateState(state, me);

  let best = -Infinity;
  for (const action of actions) {
    if (ctx.outOfTime()) break;
    // Sorteios desligados: a mesma ação precisa avaliar igual todas as vezes,
    // senão a tabela de transposição guarda notas de desfechos diferentes sob a
    // mesma chave. Quem aplica a ação de verdade continua sorteando.
    const next = withoutChance(() => simulateAction(state, me, action));
    if (!next) continue;

    // A negação depende SÓ de quem passa a jogar. Um estado terminal mantém o
    // lado a mover, então negar nele inverteria o sinal da própria vitória.
    const score = next.currentTurnPlayerId === me
      ? search(next, depth - 1, alpha, beta, ctx)          // mesmo lado continua jogando
      : -search(next, depth - 1, -beta, -alpha, ctx);      // a vez passou: inverte

    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) {
      ctx.killers.set(depth, actionKey(action));
      break;
    }
  }

  if (best === -Infinity) return evaluateState(state, me);

  if (!ctx.aborted) {
    const flag: CacheEntry['flag'] =
      best <= alphaOrig ? 'UPPER' : best >= beta ? 'LOWER' : 'EXACT';
    ctx.table.set(key, { depth, score: best, flag });
  }
  return best;
}

/**
 * Melhor ação para `playerId`. Aprofundamento iterativo com orçamento de tempo:
 * se o tempo acabar, devolve a melhor jogada da última profundidade concluída.
 */
export function getBestAction(trueState: GameState, playerId: string, options: SearchOptions = {}): AIAction | null {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const ctx = new SearchContext(options.timeBudgetMs ?? DEFAULT_TIME_BUDGET_MS);

  // A IA planeja sobre o que PODE ver. São duas coisas diferentes:
  //
  // `redactStateFor` apaga o CONTEÚDO da mão e do baralho do adversário (as
  // contagens ficam — mão cheia e baralho curto são informação pública).
  //
  // `shuffleOwnDeck` apaga a ORDEM do próprio baralho. A receita dele é
  // pública, mas a ordem não: com a ordem real no estado, a busca sabia
  // exatamente qual carta ia comprar no fim do turno. Reembaralhar troca isso
  // por uma amostra sorteada — a IA continua planejando contra uma ordem
  // concreta, só que uma que não acerta mais que o acaso. Fica na RAIZ, fora
  // do `withoutChance()`: lá dentro `rng()` é constante e o Fisher-Yates
  // viraria identidade, sem esconder nada.
  //
  // Nada da raiz referencia carta do adversário nem posição de baralho (as
  // ações falam de unidades, posições e cartas da própria mão), então a jogada
  // escolhida continua válida contra o estado real.
  const state = options.omniscient
    ? trueState
    : shuffleOwnDeck(redactStateFor(trueState, playerId), playerId);

  const rootOc = makeOrderCtx(state, playerId);
  const rootActions = getPossibleActions(state, playerId)
    .sort((a, b) => scoreAction(state, b, rootOc) - scoreAction(state, a, rootOc))
    .slice(0, ROOT_BREADTH);

  const legal = rootActions
    .map(action => ({ action, next: withoutChance(() => simulateAction(state, playerId, action)) }))
    .filter((entry): entry is { action: AIAction; next: GameState } => entry.next !== null);

  if (legal.length === 0) return null;

  let bestAction: AIAction = legal[0].action;

  for (let depth = 1; depth <= maxDepth; depth++) {
    let depthBest: AIAction | null = null;
    let depthScore = -Infinity;
    let alpha = -Infinity;

    for (const { action, next } of legal) {
      if (ctx.outOfTime()) break;
      const score = next.currentTurnPlayerId === playerId
        ? search(next, depth - 1, alpha, Infinity, ctx)
        : -search(next, depth - 1, -Infinity, -alpha, ctx);

      if (score > depthScore) {
        depthScore = score;
        depthBest = action;
        if (score > alpha) alpha = score;
      }
    }

    // Uma profundidade interrompida no meio não é confiável; mantém a anterior.
    if (depthBest && !ctx.aborted) {
      bestAction = depthBest;
      // Ordena a próxima iteração pela melhor jogada conhecida.
      legal.sort((a, b) => (a.action === depthBest ? -1 : b.action === depthBest ? 1 : 0));
      if (depthScore >= WIN_SCORE) break;
    }
    if (ctx.aborted) break;
  }

  return bestAction;
}
