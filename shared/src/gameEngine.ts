import type { GameState, Unit, Card, UnitCard, PlayerState } from './types';
import { getHexDistance, getHexNeighbors, isInsideBoard, BOARD_RADIUS } from './hexMath';
import type { HexCoordinates } from './hexMath';
import { ARTIFACTS, SPELLS, getUnitCard, tryGetUnitCard } from './cardLibrary';
import { findCard, toCard } from './cardPool';
import { artifactMods, artifactHas } from './artifactEffects';
import { UNIT_BEHAVIORS, checkEffectTrigger, handleUnitDeath, addCombatLog } from './unitBehaviors';
import { SPELL_REGISTRY, RAIO_MAX_DIST_FROM_KING } from './spellHandlers';
import { ARTIFACT_REGISTRY } from './artifactHandlers';
import { getValidAttackTargets } from './getValidAttackTargets';
import { rng, embaralhar, comSemente } from './rng';
import { RuleError } from './ruleErrors';
import { nextUnitId } from './unitIds';
import { type DeckRecipe, DEFAULT_RECIPE, buildDeck, expectedCardCost } from './deckRecipe';

// ══════════════════════════════════════════════
//  Utilitários
// ══════════════════════════════════════════════

let idCounter = 0;

/**
 * Id curto e sem colisão: contador monotônico + ruído aleatório.
 *
 * Só serve ao `matchId`, que quer ser único entre clientes e nunca é lido pela
 * busca. Id de UNIDADE não passa por aqui: ver `nextUnitId` em `unitIds.ts`.
 */
function makeId(prefix: string, suffix = ''): string {
  idCounter += 1;
  const noise = Math.random().toString(36).slice(2, 7);
  return suffix ? `${prefix}_${idCounter}${noise}_${suffix}` : `${prefix}_${idCounter}${noise}`;
}

/**
 * Funções Puras (Reducers) para manipular o Estado
 * Todas retornam um NOVO objeto GameState alterado.
 * 
 * A lógica específica de cada classe/feitiço/artefato foi extraída para:
 *   - unitBehaviors.ts  (movimento e ataque por classe)
 *   - spellHandlers.ts  (efeitos de feitiços)
 *   - artifactHandlers.ts (efeitos de artefatos)
 */

// ══════════════════════════════════════════════
//  Spawn / Posicionamento Válido
// ══════════════════════════════════════════════

export function getValidSpawnCoordinates(state: GameState, playerId: string, cardId: string): HexCoordinates[] {
  const boardUnits = Object.values(state.boardUnits);
  const myKing = boardUnits.find(u => u.unitClass === 'Rei' && u.playerId === playerId);
  const range = BOARD_RADIUS;

  // MANA É REGRA, e o realce tem que obedecê-la (§3.2). Sem isto o helper
  // acendia as casas de uma carta que o jogador não podia pagar: ele clicava na
  // casa certa, `playCard` recusava com "Mana insuficiente" e, do lado de quem
  // joga, invocar simplesmente não funcionava. A busca da IA já filtrava por
  // custo antes de chamar aqui, então para ela nada muda.
  const player = state.players[playerId];
  if (!state.sandboxMode && player && player.mana < getCardManaCost(cardId)) return [];

  if (cardId.startsWith('unit_') || cardId.startsWith('hero_')) {
    if (state.sandboxMode) return getAllEmptyHexes(boardUnits, range);
    
    const valid: HexCoordinates[] = [];
    for (let q = -range; q <= range; q++) {
      for (let r = Math.max(-range, -q - range); r <= Math.min(range, -q + range); r++) {
        const hex = { q, r, s: -q - r };
        if (boardUnits.some(u => u.position.q === hex.q && u.position.r === hex.r)) continue;
        const isAdjacentToKing = myKing ? getHexDistance(myKing.position, hex) === 1 : false;
        if (isAdjacentToKing) valid.push(hex);
      }
    }
    return valid;
  }

  if (cardId.startsWith('art_')) {
    if (state.sandboxMode) return boardUnits.map(u => u.position);
    return boardUnits.filter(u => u.playerId === playerId).map(u => u.position);
  }

  if (cardId.startsWith('spl_')) {
    if (cardId === 'spl_muralha') {
      return getAllEmptyHexes(boardUnits, range);
    }
    
    // Feitiços de SUPORTE (Aliados)
    if (['spl_aurarunica', 'spl_nevoa', 'spl_passos', 'spl_bencao', 'spl_furia'].includes(cardId)) {
      if (state.sandboxMode) return boardUnits.filter(u => u.playerId === playerId).map(u => u.position);
      return boardUnits.filter(u => u.playerId === playerId).map(u => u.position);
    }
    
    // Feitiços de ATAQUE (Inimigos)
    if (['spl_raio', 'spl_raizes'].includes(cardId)) {
      const inimigos = boardUnits.filter(u => u.playerId !== playerId);
      // Cadeia de Relâmpagos tem alcance e Raízes não. Sem este filtro a UI
      // acendia inimigos longe demais e o clique era recusado pelo handler
      // depois — 31 realces mentirosos em 30 partidas medidas.
      if (cardId === 'spl_raio' && myKing && !state.sandboxMode) {
        return inimigos
          .filter(u => getHexDistance(myKing.position, u.position) <= RAIO_MAX_DIST_FROM_KING)
          .map(u => u.position);
      }
      return inimigos.map(u => u.position);
    }

    // Transfusão Sombria (Adjacente ao Rei, qualquer lado)
    if (cardId === 'spl_transfusao') {
      if (state.sandboxMode) return boardUnits.map(u => u.position);
      const myKing = boardUnits.find(u => u.unitClass === 'Rei' && u.playerId === playerId);
      if (!myKing) return [];
      const neighbors = getHexNeighbors(myKing.position);
      return boardUnits.filter(u => 
        neighbors.some(n => n.q === u.position.q && n.r === u.position.r)
      ).map(u => u.position);
    }

    if (cardId === 'spl_meteoro') {
      if (state.sandboxMode) return getAllHexes(Math.max(range, 4));
      const myKing = boardUnits.find(u => u.unitClass === 'Rei' && u.playerId === playerId);
      if (!myKing) return [];
      return getAllHexes(range).filter(hex => getHexDistance(myKing.position, hex) <= 4);
    }
    
    return getAllHexes(range);
  }

  return [];
}

function getAllEmptyHexes(boardUnits: Unit[], range: number): HexCoordinates[] {
  const valid: HexCoordinates[] = [];
  for (let q = -range; q <= range; q++) {
    for (let r = Math.max(-range, -q - range); r <= Math.min(range, -q + range); r++) {
      const hex = { q, r, s: -q - r };
      if (!boardUnits.some(u => u.position.q === hex.q && u.position.r === hex.r)) valid.push(hex);
    }
  }
  return valid;
}

function getAllHexes(range: number): HexCoordinates[] {
  const valid: HexCoordinates[] = [];
  for (let q = -range; q <= range; q++) {
    for (let r = Math.max(-range, -q - range); r <= Math.min(range, -q + range); r++) {
      valid.push({ q, r, s: -q - r });
    }
  }
  return valid;
}

// ══════════════════════════════════════════════
//  Estado Inicial
// ══════════════════════════════════════════════

/**
 * A partida nova — e, com `semente`, a MESMA partida nova nas duas máquinas.
 *
 * Sem semente nada muda: `Math.random` monta e embaralha como sempre, que é o
 * caso do jogo contra a IA e de todo teste que não liga para a ordem.
 *
 * Com semente, TUDO que o estado inicial sorteia sai dela: os dois baralhos
 * (`buildDeck` embaralha os potes e depois o baralho inteiro), as duas mãos
 * iniciais (`drawInitialHand` reembaralha até sair 2 unidades em 3 cartas) e
 * até o `matchId`. É isto que o PvP precisa: o host não pode ser quem SORTEIA
 * a partida, porque aí ele escolhe a mão que quiser — ele só contribui com
 * metade da semente, e a montagem é a mesma função nos dois clientes.
 *
 * Por que o `matchId` também: deixado no `makeId` aleatório, dois clientes
 * montariam estados que diferem num campo — e aí "os estados batem?" deixa de
 * ser uma pergunta respondível por igualdade.
 */
export function createInitialState(
  recipes?: { p1?: DeckRecipe; p2?: DeckRecipe },
  semente?: number,
): GameState {
  if (semente === undefined) return montarEstadoInicial(recipes);
  return comSemente(semente, () => montarEstadoInicial(recipes, semente));
}

function montarEstadoInicial(
  recipes?: { p1?: DeckRecipe; p2?: DeckRecipe },
  semente?: number,
): GameState {
  const p1Id = 'p1';
  const p2Id = 'p2';

  const state: GameState = {
    matchId: semente === undefined ? makeId('m') : `m_${(semente >>> 0).toString(36)}`,
    turnNumber: 1,
    currentPhase: 'MAIN_PHASE',
    currentTurnPlayerId: p1Id,
    players: {
      [p1Id]: createInitialPlayer(p1Id, recipes?.p1 ?? DEFAULT_RECIPE),
      [p2Id]: createInitialPlayer(p2Id, recipes?.p2 ?? DEFAULT_RECIPE)
    },
    boardUnits: {}
  };

  // A CUNHA. O Rei atrás e um Lanceiro em cada diagonal DA FRENTE — a da
  // esquerda e a da direita, as duas para dentro do tabuleiro —, com a casa da
  // COLUNA vazia no meio dos dois. No topo chato cada casa tem três vizinhas
  // de cada lado (↖ ↑ ↗ e ↙ ↓ ↘): os Lanceiros ficam nas duas de canto da
  // frente, o Rei atrás deles, e a do meio fica livre — é por ela que a cunha
  // avança, e é para ela que cada Lanceiro NÃO anda (ele anda na própria
  // coluna).
  //
  // Antes da 7.11 um Lanceiro nascia na coluna do Rei, bem em cima dele. Isso
  // ficou torto quando a peça virou peão na 7.10: ele tapava a casa de
  // invocação, e o Rei abria a partida na ponta da formação em vez de atrás
  // dela.
  //
  // O REI NÃO NASCE NA PONTA — NASCE UMA CASA ANTES DELA, com a ponta vazia
  // às suas costas. Da 7.11 até a 7.18 ele nascia NA ponta (`q = 0, r = ±3`),
  // a casa que se sobressai na base do tabuleiro, e isso o afunilava: a ponta
  // tem só TRÊS vizinhas dentro do tabuleiro, os dois Lanceiros ocupavam duas,
  // e sobrava UMA — a da coluna. Uma casa de invocação no turno 1 não é uma
  // escolha, é um corredor: toda partida abria igual, o Rei não tinha para
  // onde recuar, e bastava o adversário ocupar aquela casa para ele abrir o
  // turno sem poder invocar nada.
  //
  // Uma casa para dentro, o Rei passa a ter SEIS vizinhas; os Lanceiros
  // continuam ocupando duas e sobram QUATRO: a coluna da frente (por onde a
  // cunha avança), a ponta atrás (para onde ele recua) e as duas diagonais de
  // trás. A cunha é a MESMA FORMA — Rei atrás, um Lanceiro em cada diagonal
  // da frente, a casa da coluna vazia entre os dois —, só que com chão atrás
  // dela.
  addInitialUnit(state, p1Id, 'hero_balduino', { q: 0, r: 2, s: -2 });
  addInitialUnit(state, p1Id, 'hero_elcid', { q: -1, r: 2, s: -1 });
  addInitialUnit(state, p1Id, 'hero_elcid', { q: 1, r: 1, s: -2 });

  // O p2 é o giro de 180° do p1 (coordenadas negadas): a mesma cunha, virada.
  addInitialUnit(state, p2Id, 'hero_leonidas', { q: 0, r: -2, s: 2 });
  addInitialUnit(state, p2Id, 'hero_landsknecht', { q: 1, r: -2, s: 1 });
  addInitialUnit(state, p2Id, 'hero_landsknecht', { q: -1, r: -1, s: 2 });

  drawInitialHand(state, p1Id);
  drawInitialHand(state, p2Id);

  // O primeiro turno do p1 é um turno como qualquer outro: passa pelo mesmo
  // início de turno que todos os demais, senão ele abre a partida um degrau de
  // mana e uma carta atrás do p2.
  beginTurnFor(state, p1Id);

  return state;
}

/**
 * O baralho padrão, desdobrado para quem só quer a lista.
 *
 * A receita mora em `deckRecipe.ts` e é parâmetro de `createInitialState`:
 * campanha e construção de deck entram por ali, sem tocar no motor.
 */
export const DECK_HEROES = DEFAULT_RECIPE.heroes;
export const DECK_ARTIFACTS = DEFAULT_RECIPE.artifactCount;
export const DECK_SPELLS = DEFAULT_RECIPE.spellCount;

/**
 * Custo de mana ESPERADO de uma carta que ainda não se viu.
 *
 * A receita do baralho é informação pública (todo mundo joga com a mesma), e é
 * exatamente o que um jogador honesto sabe sobre a mão do adversário: quantas
 * cartas ele tem e de que baralho elas saíram — nunca quais. Serve para avaliar
 * uma mão oculta sem precisar espiá-la.
 */
export const EXPECTED_CARD_COST = expectedCardCost(DEFAULT_RECIPE);

/**
 * Custo esperado de carta oculta NA MÃO DESTE JOGADOR.
 *
 * A eval precisa da média do baralho de quem segura a carta, não da média do
 * baralho de quem está avaliando: com decks diferentes, as duas divergem e usar
 * a própria média para julgar a mão alheia é erro, não aproximação.
 */
export function expectedCardCostFor(player: PlayerState | undefined): number {
  return expectedCardCost(player?.deckRecipe ?? DEFAULT_RECIPE);
}

function createInitialPlayer(id: string, recipe: DeckRecipe) {
  return {
    id, mana: 0, maxMana: 0, canOfferCard: true,
    hand: [] as string[], deck: buildDeck(recipe), graveyard: [] as string[],
    timeRemainingMs: MATCH_TIME_MS, deckRecipe: recipe
  };
}

function addInitialUnit(state: GameState, playerId: string, heroId: string, pos: HexCoordinates) {
  const card = getUnitCard(heroId);
  const id = nextUnitId(state, card.unitClass.toLowerCase());
  state.boardUnits[id] = {
    id, playerId, cardId: heroId, unitClass: card.unitClass,
    hp: card.baseHp, maxHp: card.baseHp, attack: card.baseAttack, position: pos,
    buffs: [], roundsInField: 0, summoningSickness: false, canMove: true, canAttack: true, 
    abilityCooldown: 0, equippedArtifacts: []
  };
}

// ══════════════════════════════════════════════
//  Compra de Cartas
// ══════════════════════════════════════════════

/**
 * Compra uma carta. Devolve `false` quando o baralho está vazio — quem precisa
 * comprar e não consegue perde a partida (ver `endTurn`).
 */
export function drawCard(state: GameState, playerId: string): boolean {
  const player = state.players[playerId];
  const cardId = player.deck.pop();
  if (!cardId) return false;
  player.hand.push(cardId);
  return true;
}

function drawInitialHand(state: GameState, playerId: string) {
  const player = state.players[playerId];
  let attempts = 0;
  while (attempts < 50) {
    const tempDeck = embaralhar(player.deck);
    const tempHand = tempDeck.splice(0, 3);
    const unitCount = tempHand.filter(id => id.startsWith('hero_') || id.startsWith('unit_')).length;
    if (unitCount >= 2) {
      player.hand = tempHand;
      player.deck = tempDeck;
      return;
    }
    attempts++;
  }
  player.hand = player.deck.splice(0, 3);
}

// ══════════════════════════════════════════════
//  Fast Clone (Performance)
// ══════════════════════════════════════════════
export function cloneGameState(state: GameState): GameState {
  const newPlayers: Record<string, import('./types').PlayerState> = {};
  for (const pid in state.players) {
    const p = state.players[pid];
    newPlayers[pid] = { ...p, hand: [...p.hand], deck: [...p.deck], graveyard: [...p.graveyard] };
  }

  const newBoard: Record<string, import('./types').Unit> = {};
  for (const uid in state.boardUnits) {
    const u = state.boardUnits[uid];
    newBoard[uid] = { 
      ...u, 
      position: { ...u.position }, 
      buffs: u.buffs.map(b => ({ ...b })),
      equippedArtifacts: u.equippedArtifacts ? [...u.equippedArtifacts] : []
    };
  }

  return {
    matchId: state.matchId,
    turnNumber: state.turnNumber,
    currentPhase: state.currentPhase,
    currentTurnPlayerId: state.currentTurnPlayerId,
    // `language` precisa ser copiado: os reducers leem state.language para escolher
    // o idioma dos logs e das mensagens de erro depois do clone.
    language: state.language,
    sandboxMode: state.sandboxMode,
    unitSeq: state.unitSeq,
    winner: state.winner,
    winReason: state.winReason,
    players: newPlayers,
    boardUnits: newBoard,
    combatLogs: state.combatLogs ? [...state.combatLogs] : [],
    lastActionVfx: state.lastActionVfx ? { ...state.lastActionVfx } : undefined,
  };
}

// ══════════════════════════════════════════════
//  Fim de Turno
// ══════════════════════════════════════════════

export function endTurn(state: GameState): GameState {
  // Já parado aguardando descarte: reentrar aplicaria os DoTs de novo.
  if (state.currentPhase === 'END_PHASE') return cloneGameState(state);

  const newState = cloneGameState(state);

  const endingPlayerId = newState.currentTurnPlayerId;

  // 1. Resolução de Fim de Turno (Veneno e Debuffs limitados ocorrem aqui)
  for (const unitId in newState.boardUnits) {
    const unit = newState.boardUnits[unitId];
    if (unit.playerId === endingPlayerId) {
      unit.buffs = unit.buffs.filter((buff) => {
        // Aplica Dano Contínuo no Final do Turno (dando 1 turno de chance pro jogador agir antes)
        if (buff.type === 'poison' || buff.type === 'burn' || buff.type === 'bleed') {
          unit.hp -= (buff.value || 1);
        }
        // Reverte bônus de Fúria ao expirar
        if (buff.type === 'fury' && buff.duration <= 1) {
          unit.attack -= (buff.value || 2);
        }
        buff.duration -= 1;
        return buff.duration > 0;
      });

      // Diminuir cooldown de habilidades
      if (unit.abilityCooldown > 0) {
        unit.abilityCooldown -= 1;
      }

      if (artifactHas(unit, 'cleansesAtTurnStart')) {
        unit.buffs = unit.buffs.filter(b => b.type !== 'poison' && b.type !== 'burn' && b.type !== 'stun' && b.type !== 'bleed');
      }

      if (unit.hp <= 0) {
        if (unit.unitClass === 'Rei' && !newState.sandboxMode) {
          newState.currentPhase = 'GAME_OVER';
          newState.winner = endingPlayerId === 'p1' ? 'p2' : 'p1';
          newState.winReason = 'king';
        }
        delete newState.boardUnits[unitId];
      }
    }
  }

  // Se o jogo acabou pelo veneno no rei, não continuamos configurando o próximo jogador
  if (newState.currentPhase === 'GAME_OVER') {
     return newState;
  }

  // 2. Limite de mão: quem termina o turno acima do limite precisa descartar
  // ANTES de a vez passar. O turno fica parado em END_PHASE até `discardCard`
  // resolver — é uma decisão do jogador, não um descarte automático.
  if (!newState.sandboxMode && newState.players[endingPlayerId].hand.length > HAND_LIMIT) {
    newState.currentPhase = 'END_PHASE';
    return newState;
  }

  return advanceToNextPlayer(newState);
}

/**
 * Descarta uma carta durante a END_PHASE. Quando a mão chega ao limite, a vez
 * passa de fato para o próximo jogador.
 */
export function discardCard(state: GameState, playerId: string, cardId: string): GameState {
  const newState = cloneGameState(state);

  if (newState.currentPhase !== 'END_PHASE') throw new RuleError('nothing_to_discard');
  if (playerId !== newState.currentTurnPlayerId) {
    throw new RuleError('not_your_turn');
  }

  const player = newState.players[playerId];
  const index = player.hand.indexOf(cardId);
  if (index === -1) throw new RuleError('card_not_in_hand');

  player.hand.splice(index, 1);
  player.graveyard.push(cardId);

  // Ainda acima do limite: continua em END_PHASE aguardando o próximo descarte.
  if (player.hand.length > HAND_LIMIT) return newState;

  newState.currentPhase = 'MAIN_PHASE';
  return advanceToNextPlayer(newState);
}

/** Quantas cartas ainda precisam ser descartadas para o turno poder passar. */
export function getPendingDiscards(state: GameState, playerId: string): number {
  if (state.currentPhase !== 'END_PHASE') return 0;
  if (state.currentTurnPlayerId !== playerId) return 0;
  const player = state.players[playerId];
  if (!player) return 0;
  return Math.max(0, player.hand.length - HAND_LIMIT);
}

/** Passa a vez: mana, compra, reset de fadiga das tropas do próximo jogador. */
/**
 * Início de turno: mana, compra e fadiga do jogador que vai jogar.
 *
 * TODO turno passa por aqui, inclusive o primeiro do p1. Antes esta etapa vivia
 * dentro de `advanceToNextPlayer`, e o primeiro turno da partida era o único do
 * jogo que a pulava: o p1 abria com a mana e a mão iniciais enquanto o p2
 * entrava já incrementado. O p2 ficava um degrau de mana e uma carta à frente
 * pelo resto da partida — medido em auto-jogo, 25 pontos percentuais de viés no
 * regime longo (quem compra primeiro esgota o baralho primeiro).
 *
 * Devolve false quando não havia carta para comprar; o chamador encerra a
 * partida por baralho vazio.
 */
function beginTurnFor(state: GameState, playerId: string): boolean {
  const player = state.players[playerId];

  // `?? 0` e não `|| 0`: jogador novo começa em 0 e `0 || 1` daria 1, fazendo o
  // primeiro turno abrir com 2 de mana.
  player.maxMana = Math.min((player.maxMana ?? 0) + 1, 6);
  player.mana = player.maxMana;
  player.canOfferCard = true;

  // Derrota por baralho vazio. No Sandbox a regra não vale, para não
  // interromper testes.
  const drew = drawCard(state, playerId);
  if (!drew && !state.sandboxMode) return false;

  // Zera estados de invocação / fadiga das tropas de quem vai jogar.
  for (const unitId in state.boardUnits) {
    const unit = state.boardUnits[unitId];
    if (unit.playerId !== playerId) continue;

    unit.roundsInField += 1;
    unit.summoningSickness = false;

    const isStunned = unit.buffs.some(b => b.type === 'stun');
    const isRooted = unit.buffs.some(b => b.type === 'rooted');

    unit.canMove = !isStunned && !isRooted;
    unit.canAttack = !isStunned;
  }

  return true;
}

/**
 * Relógio de xadrez: orçamento de tempo de cada jogador para a partida inteira.
 * Cinco minutos por jogador — partida de ~10 min no pior caso.
 */
export const MATCH_TIME_MS = 5 * 60 * 1000;

/**
 * Desconta `elapsedMs` do relógio do jogador da vez.
 *
 * É relógio de xadrez, não cronômetro de turno: o tempo é da partida inteira e
 * só corre para quem está jogando. Quem zera perde — é a quarta condição de
 * derrota, ao lado de rei morto, baralho vazio e desistência.
 *
 * Fica no motor, e não no cliente, porque derrota é regra de jogo: a IA, o PvP
 * e os testes precisam enxergar o mesmo fim de partida.
 */
export function consumeTime(state: GameState, playerId: string, elapsedMs: number): GameState {
  // Sandbox não tem relógio — é bancada de teste, não partida.
  if (state.sandboxMode) return state;
  if (state.currentPhase === 'GAME_OVER') return state;
  if (state.currentTurnPlayerId !== playerId) return state;
  const atual = state.players[playerId];
  if (!atual) return state;
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return state;

  const newState = cloneGameState(state);
  const player = newState.players[playerId];
  player.timeRemainingMs = Math.max(0, player.timeRemainingMs - elapsedMs);

  if (player.timeRemainingMs === 0) {
    const adversario = Object.keys(newState.players).find(id => id !== playerId);
    newState.currentPhase = 'GAME_OVER';
    newState.winner = adversario;
    newState.winReason = 'timeout';
    newState.combatLogs = [];
    addCombatLog(
      newState,
      `⏱️ ${playerId === 'p1' ? 'Blue' : 'Red'} ran out of time and was defeated.`,
      `⏱️ ${playerId === 'p1' ? 'Azul' : 'Vermelho'} ficou sem tempo e foi derrotado.`,
    );
  }

  return newState;
}

function advanceToNextPlayer(newState: GameState): GameState {
  newState.turnNumber += 1;
  const endingPlayerId = newState.currentTurnPlayerId;
  const nextPlayerId = endingPlayerId === 'p1' ? 'p2' : 'p1';
  newState.currentTurnPlayerId = nextPlayerId;

  if (!beginTurnFor(newState, nextPlayerId)) {
    newState.currentPhase = 'GAME_OVER';
    newState.winner = nextPlayerId === 'p1' ? 'p2' : 'p1';
    newState.winReason = 'deckout';
    addCombatLog(
      newState,
      `📜 ${nextPlayerId === 'p1' ? 'Blue' : 'Red'} has no cards left to draw and was defeated.`,
      `📜 ${nextPlayerId === 'p1' ? 'Azul' : 'Vermelho'} ficou sem cartas para comprar e foi derrotado.`,
    );
    return newState;
  }

  return cleanupDeaths(newState);
}

// ══════════════════════════════════════════════
//  Movimento
// ══════════════════════════════════════════════

export function moveTo(state: GameState, unitId: string, targetPosition: HexCoordinates, useSpecial: boolean = false): GameState {
  const newState = cloneGameState(state);
  const unit = newState.boardUnits[unitId];

  if (!unit || unit.playerId !== newState.currentTurnPlayerId) throw new RuleError('invalid_unit_or_turn');
  if (unit.summoningSickness) throw new RuleError('summoning_sickness');
  if (!unit.canMove) throw new RuleError('already_moved');
  if (!isInsideBoard(targetPosition)) throw new RuleError('out_of_board');

  if (useSpecial) {
    if (unit.abilityCooldown > 0) throw new RuleError('ability_on_cooldown');
    if (unit.buffs.some(b => b.type === 'rooted')) throw new RuleError('rooted_no_impact');
    // Habilidade que anda E bate custa o turno inteiro da peça: ela não se
    // soma ao movimento nem ao ataque normais. Quem já gastou um dos dois
    // nesta rodada não investe mais.
    if (UNIT_BEHAVIORS[unit.unitClass].especialConsomeOTurno && (!unit.canMove || !unit.canAttack)) {
      throw new RuleError('special_needs_full_turn');
    }

    const cost = unit.unitClass === 'Cavaleiro' ? 3 : (unit.unitClass === 'Assassino' ? 3 : 0);
    const player = newState.players[unit.playerId];
    if (player.mana < cost) throw new RuleError('not_enough_mana_ability');
    player.mana -= cost;
    unit.abilityCooldown = 2; // Inicia cooldown (pulará o próximo turno do dono)
  }

  if (unit.buffs.some(b => b.type === 'stun')) throw new RuleError('stunned');
  if (unit.buffs.some(b => b.type === 'rooted')) throw new RuleError('rooted');

  const dist = getHexDistance(unit.position, targetPosition);
  
  // Base de movimento por classe
  let baseMove = 1;
  if (unit.unitClass === 'Cavaleiro') baseMove = 2;
  
  const maxMoveDist = baseMove + artifactMods(unit).moveRange;

  // Validação delegada à behavior da classe
  const behavior = UNIT_BEHAVIORS[unit.unitClass];
  behavior.validateMove(unit, targetPosition, dist, maxMoveDist, newState, useSpecial);

  // Colisão (compartilhado)
  const collision = Object.values(newState.boardUnits).some(u =>
    u.position.q === targetPosition.q && u.position.r === targetPosition.r && u.position.s === targetPosition.s
  );
  if (collision) throw new RuleError('hex_occupied');

  unit.position = targetPosition;
  unit.canMove = false;
  if (useSpecial && UNIT_BEHAVIORS[unit.unitClass].especialConsomeOTurno) unit.canAttack = false;
  return newState;
}

export function getValidMoveCoordinates(state: GameState, unitId: string, useSpecial: boolean = false): HexCoordinates[] {
  const unit = state.boardUnits[unitId];
  if (!unit) return [];

  // Checa restrições globais
  if (!state.sandboxMode) {
    if (unit.summoningSickness || !unit.canMove) return [];
  }

  const isStunned = unit.buffs.some(b => b.type === 'stun');
  const isRooted = unit.buffs.some(b => b.type === 'rooted');

  if (isStunned || isRooted) return [];
  if (useSpecial && unit.abilityCooldown > 0) return [];

  const behavior = UNIT_BEHAVIORS[unit.unitClass];
  const validMoves: HexCoordinates[] = [];
  
  // Estruturas não se movem
  if (unit.unitClass === 'Estrutura') {
    return [];
  }

  // Lógica Padrão para outras unidades (Raio 3 de visualização para performance)
  const searchRange = 3; 

  for (let q = -searchRange; q <= searchRange; q++) {
    for (let r = Math.max(-searchRange, -q - searchRange); r <= Math.min(searchRange, -q + searchRange); r++) {
      const targetPos = { q: unit.position.q + q, r: unit.position.r + r, s: unit.position.s + (-q - r) };
      const dist = getHexDistance(unit.position, targetPos);
      if (dist === 0) continue;
      // A janela de busca é um losango ao redor da unidade, então para quem está
      // na borda metade dela cai fora do tabuleiro. `moveTo` recusa essas casas
      // ("Destination out of board bounds!"), e sem este filtro o helper as
      // oferecia mesmo assim: invisível para o humano (o HexGrid só desenha o
      // que é de dentro) e caro para a IA, que gerava ~16% de jogadas ilegais e
      // as deixava roubar vaga no corte de ROOT_BREADTH, feito ANTES da filtragem.
      if (!isInsideBoard(targetPos)) continue;

      if (behavior.isValidMovePosition(unit, targetPos, dist, state, useSpecial)) {
        const collision = Object.values(state.boardUnits).some(u =>
          u.position.q === targetPos.q && u.position.r === targetPos.r && u.position.s === targetPos.s
        );
        if (!collision) validMoves.push(targetPos);
      }
    }
  }
  return validMoves;
}

// ══════════════════════════════════════════════
//  Ataque
// ══════════════════════════════════════════════

/** Alcance em que uma unidade com Provocar força o inimigo a atacá-la. */
export const TAUNT_RADIUS = 2;

/** Lista os inimigos com Provocar que obrigam `unit` a mudar de alvo. */
export function getTauntingEnemies(state: GameState, unit: Unit): Unit[] {
  return Object.values(state.boardUnits).filter(u =>
    u.playerId !== unit.playerId &&
    u.buffs.some(b => b.type === 'taunt') &&
    getHexDistance(unit.position, u.position) <= TAUNT_RADIUS
  );
}

function assertTauntRespected(state: GameState, attacker: Unit, target: Unit): void {
  const taunting = getTauntingEnemies(state, attacker);
  if (taunting.length === 0) return;
  if (taunting.some(u => u.id === target.id)) return;
  throw new RuleError('taunt_must_attack');
}

export function attack(state: GameState, attackerId: string, targetId: string, useSpecial: boolean = false): GameState {
  const newState = cloneGameState(state);
  const attacker = newState.boardUnits[attackerId];
  const target = newState.boardUnits[targetId];

  if (!attacker || !target) throw new RuleError('invalid_attack');
  if (attacker.playerId !== newState.currentTurnPlayerId) throw new RuleError('not_your_turn');
  if (attacker.summoningSickness) throw new RuleError('summoning_sickness');
  if (!attacker.canAttack) throw new RuleError('already_attacked');

  if (useSpecial) {
    if (attacker.abilityCooldown > 0) throw new RuleError('ability_on_cooldown');
    if (attacker.buffs.some(b => b.type === 'rooted')) throw new RuleError('rooted_no_impact');
    // Mesma regra do lado do ataque: a Investida é o turno inteiro da peça.
    // Sem isto o Cavaleiro andava as duas casas do L e AINDA investia três,
    // que é alcance 5 numa rodada.
    if (UNIT_BEHAVIORS[attacker.unitClass].especialConsomeOTurno && (!attacker.canMove || !attacker.canAttack)) {
      throw new RuleError('special_needs_full_turn');
    }

    const cost = attacker.unitClass === 'Cavaleiro' ? 3 : (attacker.unitClass === 'Assassino' ? 3 : 0);
    const player = newState.players[attacker.playerId];
    if (player.mana < cost) throw new RuleError('not_enough_mana_ability');
    player.mana -= cost;
    attacker.abilityCooldown = 2;
  }

  if (attacker.buffs.some(b => b.type === 'stun')) throw new RuleError('stunned');

  const dist = getHexDistance(attacker.position, target.position);

  if (target.buffs.some(b => b.type === 'immune_ranged') && dist > 1) {
    throw new RuleError('immune_ranged_fog');
  }

  const rangeBonus = artifactMods(attacker).attackRange;

  // Provocar: se houver inimigo com Taunt ao alcance da regra, ele é alvo obrigatório.
  // Precisa viver aqui (e não só no helper de UI), senão IA e PvP ignoram o efeito.
  assertTauntRespected(newState, attacker, target);

  // Delega validação à behavior da classe
  const behavior = UNIT_BEHAVIORS[attacker.unitClass];
  behavior.validateAttack(attacker, target, dist, rangeBonus, useSpecial, newState);

  // Prepara o array de logs detalhados (limpa o que veio do turno anterior)
  newState.combatLogs = [];

  // Aura de Medo do Rei (compartilhado). O raio vem de getFearStatus — com a
  // Coroa do Regente ele é 2, e antes esta checagem fixava dist === 1.
  const fearInfo = getFearStatus(attacker, newState);
  if (fearInfo.inRange) {
    if (rng() < fearInfo.chance) {
      const fearMsg = newState.language === 'pt'
        ? `😱 ${attacker.unitClass} sucumbiu ao Medo do Rei inimigo e hesitou em atacar!`
        : `😱 ${attacker.unitClass} succumbed to the enemy King's Fear and hesitated to attack!`;
      newState.combatLogs.push(fearMsg);
      attacker.canAttack = false;
      return newState;
    }
  }

  // Delega dano e efeitos à behavior da classe
  behavior.applyDamage(attacker, target, newState, dist, useSpecial, rangeBonus);

  if (newState.boardUnits[attackerId]) {
    newState.boardUnits[attackerId].canAttack = false;
    // A Investida JÁ é o deslocamento da peça (ela pousa ao lado do alvo), e
    // por isso leva o movimento junto.
    if (useSpecial && behavior.especialConsomeOTurno) newState.boardUnits[attackerId].canMove = false;
  }
  return cleanupDeaths(newState);
}

// ══════════════════════════════════════════════
//  Jogar Carta (Unidade, Feitiço, Artefato)
// ══════════════════════════════════════════════

/** Quantos artefatos diferentes uma mesma unidade pode carregar. */
export const MAX_ARTIFACTS_PER_UNIT = 3;

/** Tamanho máximo da mão ao encerrar o turno; o excedente é descartado. */
export const HAND_LIMIT = 5;

export function playCard(state: GameState, playerId: string, cardId: string, targetHex: HexCoordinates): GameState {
  const newState = cloneGameState(state);
  const player = newState.players[playerId];

  if (!player) throw new RuleError('unknown_player');
  // Sandbox permite montar o tabuleiro dos dois lados; a partida real, não.
  if (!newState.sandboxMode && playerId !== newState.currentTurnPlayerId) {
    throw new RuleError('not_your_turn');
  }
  if (!player.hand.includes(cardId)) throw new RuleError('card_not_in_hand');

  let card: Card | UnitCard | undefined;
  if (cardId.startsWith('unit_') || cardId.startsWith('hero_')) {
    card = getUnitCard(cardId);
  } else {
    // Do CATÁLOGO, pelo mesmo motivo de `getCardManaCost`: `ARTIFACTS` e
    // `SPELLS` são fotografias tiradas na carga do módulo e existem para a UI.
    // Com a busca gerando a jogada a partir do catálogo e o motor conferindo
    // numa cópia, os dois lados podiam discordar sobre a carta existir.
    const def = findCard(cardId);
    card = def ? toCard(def) : undefined;
  }
  if (!card) throw new RuleError('invalid_card');
  if (player.mana < card.manaCost) throw new RuleError('not_enough_mana');

  // ── Unidade ──
  if (card.type === 'Unit') {
    const unitCard = card as UnitCard;
    const myKing = Object.values(newState.boardUnits).find(u => u.unitClass === 'Rei' && u.playerId === playerId);
    const distToKing = myKing ? getHexDistance(myKing.position, targetHex) : 999;
    const isAdjacentToKing = distToKing === 1;

    if (!isInsideBoard(targetHex)) {
      throw new RuleError('summon_outside_board');
    }
    if (!newState.sandboxMode && !isAdjacentToKing) {
      throw new RuleError('summon_near_king');
    }

    const collision = Object.values(newState.boardUnits).find(u =>
      u.position.q === targetHex.q && u.position.r === targetHex.r && u.position.s === targetHex.s
    );
    if (collision) {
      throw new RuleError('summon_hex_occupied');
    }

    const newUnitId = nextUnitId(newState, unitCard.unitClass.toLowerCase());
    newState.boardUnits[newUnitId] = {
      id: newUnitId, playerId, cardId, unitClass: unitCard.unitClass,
      hp: unitCard.baseHp, maxHp: unitCard.baseHp, attack: unitCard.baseAttack,
      position: targetHex, buffs: [], roundsInField: 0,
      summoningSickness: true, canMove: false, canAttack: false, 
      abilityCooldown: 0, equippedArtifacts: []
    };
  }
  // ── Feitiço ──
  else if (card.type === 'Spell') {
    const validCoords = getValidSpawnCoordinates(state, playerId, cardId);
    const isValidTarget = validCoords.some(c => c.q === targetHex.q && c.r === targetHex.r);
    
    if (!isValidTarget) {
      throw new RuleError('spell_invalid_target');
    }

    const handler = SPELL_REGISTRY[card.id];
    if (!handler) throw new RuleError('spell_unknown', { id: card.id });
    handler.execute(newState, playerId, targetHex);

    // Cleanup de mortes após feitiço. Usa handleUnitDeath para que o vencedor seja
    // sempre o adversário do Rei que caiu — inclusive quando o feitiço mata o
    // próprio Rei do conjurador (fogo amigo de Meteoro/Relâmpago).
    cleanupDeaths(newState);
  }
  // ── Artefato ──
  else if (card.type === 'Artifact') {
    const targetUnit = Object.values(newState.boardUnits).find(u =>
      u.position.q === targetHex.q && u.position.r === targetHex.r && u.position.s === targetHex.s
    );
    if (!targetUnit) throw new RuleError('artifact_select_unit');
    if (!newState.sandboxMode && targetUnit.playerId !== playerId) throw new RuleError('artifact_ally_only');
    if ((targetUnit.equippedArtifacts || []).includes(card.id)) {
      throw new RuleError('artifact_duplicate');
    }
    if ((targetUnit.equippedArtifacts || []).length >= MAX_ARTIFACTS_PER_UNIT) {
      throw new RuleError('artifact_limit', { n: MAX_ARTIFACTS_PER_UNIT });
    }

    if (!targetUnit.equippedArtifacts) targetUnit.equippedArtifacts = [];
    targetUnit.equippedArtifacts.push(card.id);

    const handler = ARTIFACT_REGISTRY[card.id];
    if (handler) handler.onEquip(targetUnit);
  }

  // Pagar custo e remover da mão
  player.mana -= card.manaCost;
  const cardIndex = player.hand.indexOf(cardId);
  if (cardIndex !== -1) player.hand.splice(cardIndex, 1);

  return cleanupDeaths(newState);
}

// ══════════════════════════════════════════════
//  Habilidades do Clérigo
// ══════════════════════════════════════════════

export function heal(state: GameState, healerId: string, targetId: string): GameState {
  const newState = cloneGameState(state);
  const healer = newState.boardUnits[healerId];
  const target = newState.boardUnits[targetId];

  if (!healer || !target) throw new RuleError('invalid_units');
  if (healer.unitClass !== 'Clerigo') throw new RuleError('only_cleric_heals');
  if (healer.id === target.id) throw new RuleError('cleric_self_heal');
  if (!newState.sandboxMode) {
    if (healer.playerId !== newState.currentTurnPlayerId) {
      throw new RuleError('not_your_turn');
    }
    if (healer.summoningSickness) {
      throw new RuleError('summoning_sickness');
    }
  }
  if (target.playerId !== healer.playerId) throw new RuleError('heal_allies_only');
  if (!healer.canAttack) throw new RuleError('already_acted');
  if (healer.buffs.some(b => b.type === 'stun')) throw new RuleError('stunned');

  const mods = artifactMods(healer);
  const healAmount = 2 + mods.healPower;
  const rangeBonus = mods.healRange;
  if (getHexDistance(healer.position, target.position) > 1 + rangeBonus) throw new RuleError('heal_out_of_range');

  target.hp = Math.min(target.maxHp, target.hp + healAmount);
  if (checkEffectTrigger(healer)) target.buffs.push({ type: 'shield', duration: 1 });

  healer.canAttack = false;
  return newState;
}

export function convert(state: GameState, healerId: string, targetId: string): GameState {
  const newState = cloneGameState(state);
  const healer = newState.boardUnits[healerId];
  const target = newState.boardUnits[targetId];

  if (!healer || !target) throw new RuleError('invalid_units');
  if (healer.unitClass !== 'Clerigo') throw new RuleError('only_cleric_converts');
  if (healer.playerId !== newState.currentTurnPlayerId) throw new RuleError('not_your_turn');
  if (healer.summoningSickness) throw new RuleError('summoning_sickness');
  if (!healer.canAttack) throw new RuleError('already_acted');
  if (target.playerId === healer.playerId) throw new RuleError('convert_allies');
  if (target.unitClass === 'Rei') throw new RuleError('convert_king');
  if (artifactHas(target, 'immuneToConversion')) throw new RuleError('convert_steed_immune');

  const rangeBonus = artifactMods(healer).healRange;
  const dist = getHexDistance(healer.position, target.position);
  if (dist > 1 + rangeBonus) throw new RuleError('convert_out_of_range');

  const successChance = (1 + healer.roundsInField) / 100;
  if (rng() < successChance) {
    target.playerId = healer.playerId;
  }

  healer.canAttack = false;
  return newState;
}

// ══════════════════════════════════════════════
//  Oferenda
// ══════════════════════════════════════════════

export function offerCard(state: GameState, playerId: string, cardId: string): GameState {
  const newState = cloneGameState(state);
  const player = newState.players[playerId];

  if (playerId !== newState.currentTurnPlayerId) throw new RuleError('not_your_turn');
  if (!player.canOfferCard) throw new RuleError('already_offered');
  if (!player.hand.includes(cardId)) throw new RuleError('card_not_in_hand');

  player.hand = player.hand.filter(id => id !== cardId);
  player.maxMana = Math.min(player.maxMana + 1, 6);
  player.canOfferCard = false;

  return newState;
}
// ══════════════════════════════════════════════
//  Utilitários de Aura (Medo)
// ══════════════════════════════════════════════

export function getFearStatus(unit: Unit, state: GameState): { inRange: boolean, chance: number, radius: number } {
  const enemyKing = Object.values(state.boardUnits).find(u => u.unitClass === 'Rei' && u.playerId !== unit.playerId);
  if (!enemyKing) return { inRange: false, chance: 0, radius: 0 };

  const radius = 1 + artifactMods(enemyKing).fearRadius;
  const inRange = getHexDistance(unit.position, enemyKing.position) <= radius;

  // Fórmula: 5% base + 1% por turno que o rei sobreviveu (roundsInField), teto de 30%
  const chance = Math.min(0.05 + (enemyKing.roundsInField * 0.01), 0.30);
  return { inRange, chance, radius };
}

// ══════════════════════════════════════════════
//  Verificador de Ações Válidas (Auto-Pass)
// ══════════════════════════════════════════════

export function hasAnyValidAction(state: GameState, playerId: string): boolean {
  if (state.sandboxMode || state.currentPhase !== 'MAIN_PHASE') return true;
  const player = state.players[playerId];
  if (!player) return false;

  // 1. Oferenda (sacrifício) NÃO é considerada aqui.
  // offerCard aumenta apenas maxMana — a mana utilizável só chega no próximo
  // turno —, então sacrificar nunca destrava uma jogada no turno corrente e não
  // deve impedir o auto-pass.

  // 2. O jogador pode jogar alguma carta da mão com a mana ATUAL?
  for (const cardId of player.hand) {
    const cardCost = getCardManaCost(cardId);
    if (player.mana >= cardCost) {
      const validSpawns = getValidSpawnCoordinates(state, playerId, cardId);
      if (validSpawns.length > 0) return true;
    }
  }

  // 3. Alguma unidade pode mover ou atacar?
  const myUnits = Object.values(state.boardUnits).filter(u => u.playerId === playerId);
  for (const unit of myUnits) {
    if (unit.canMove && !unit.summoningSickness) {
      const validMoves = getValidMoveCoordinates(state, unit.id, false);
      if (validMoves.length > 0) return true;
    }
    if (unit.canAttack && !unit.summoningSickness) {
      const validAttacks = getValidAttackTargets(state, unit.id, false);
      if (validAttacks.length > 0) return true;
      
      if (unit.unitClass === 'Clerigo') {
         // Prece de Esperança / Chamado da Fé: alcance 1 (+1 com Anel do Arquimago).
         const clericRange = 1 + artifactMods(unit).healRange;
         const friends = myUnits.filter(u => u.id !== unit.id && getHexDistance(unit.position, u.position) <= clericRange);
         if (friends.some(f => f.hp < f.maxHp)) return true;
         const enemies = Object.values(state.boardUnits).filter(u =>
           u.playerId !== playerId && u.unitClass !== 'Rei' && getHexDistance(unit.position, u.position) <= clericRange);
         if (enemies.length > 0) return true;
      }
    }
  }

  return false;
}

/** Custo de mana de qualquer carta; Infinity quando o id é desconhecido. */
export function getCardManaCost(cardId: string): number {
  const unit = tryGetUnitCard(cardId);
  if (unit) return unit.manaCost;
  // Direto do CATÁLOGO, não de `ARTIFACTS`/`SPELLS`: essas duas são
  // fotografias tiradas na carga do módulo (`cardsOfType(...).map(toCard)`) e
  // existem para a UI. Lendo delas, uma carta registrada depois custava
  // Infinity e simplesmente não era jogável — nem pela IA, nem por ninguém.
  return findCard(cardId)?.manaCost ?? Number.POSITIVE_INFINITY;
}

export function cleanupDeaths(state: GameState): GameState {
  for (const unitId in state.boardUnits) {
    const unit = state.boardUnits[unitId];
    if (unit.hp <= 0) {
      handleUnitDeath(state, unit);
    }
  }
  return state;
}


// ══════════════════════════════════════════════
//  Visão pública do estado (informação oculta)
// ══════════════════════════════════════════════

/** Ocupa o lugar de uma carta que o observador não pode ver. */
export const HIDDEN_CARD = 'hidden';

/**
 * Devolve o estado como `viewerId` pode enxergá-lo: a mão e o baralho do
 * adversário viram marcadores opacos, preservando apenas a QUANTIDADE (que a
 * UI mostra e o deck-out depende).
 *
 * Existe para o dia em que a resolução das jogadas sair do cliente: o servidor
 * guarda o estado real e publica uma cópia redigida por jogador. Hoje o PvP
 * ainda publica o estado inteiro num documento só — ver CLAUDE.md §7.
 *
 * ⚠️ O resultado é para EXIBIÇÃO, não para simulação: comprar uma carta a
 * partir de um estado redigido devolveria `HIDDEN_CARD`.
 */
/**
 * Devolve o estado com o baralho de `viewerId` reembaralhado.
 *
 * O dono do baralho conhece a RECEITA dele — é pública, todo mundo joga com a
 * mesma —, mas não a ORDEM. Guardar a ordem real no estado é conveniente para
 * o motor e vira informação privilegiada para quem simula: a busca da IA
 * sabia, dentro do seu próprio planejamento, exatamente qual carta ia comprar
 * no fim do turno.
 *
 * Reembaralhar é uma amostra: a IA segue planejando contra UMA ordem concreta,
 * só que uma ordem sorteada, que não tem nenhuma relação com a de verdade. Ela
 * não acerta mais que o acaso, que é tudo o que um jogador tem.
 *
 * Usa `rng()`, não `Math.random()`: assim `setRng` controla isto nos testes.
 */
export function shuffleOwnDeck(state: GameState, viewerId: string): GameState {
  const player = state.players[viewerId];
  if (!player || player.deck.length < 2) return state;

  const deck = embaralhar(player.deck);

  return { ...state, players: { ...state.players, [viewerId]: { ...player, deck } } };
}

export function redactStateFor(state: GameState, viewerId: string): GameState {
  const redacted = cloneGameState(state);

  for (const playerId in redacted.players) {
    if (playerId === viewerId) continue;
    const player = redacted.players[playerId];
    redacted.players[playerId] = {
      ...player,
      hand: player.hand.map(() => HIDDEN_CARD),
      deck: player.deck.map(() => HIDDEN_CARD),
      // O cemitério é informação pública: os dois viram o que já foi jogado.
      graveyard: [...player.graveyard],
    };
  }

  return redacted;
}
