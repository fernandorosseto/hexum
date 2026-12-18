import type { GameState, Unit, UnitClass } from './types';
import { getHexDistance, getHexNeighbors, isLine, getLineOfSight, isDiagonal, isInsideBoard } from './hexMath';
import { getClassDisplayName } from './cardLibrary';
import type { HexCoordinates } from './hexMath';
import { rng } from './rng';
import { RuleError } from './ruleErrors';
import { artifactMods, artifactHas } from './artifactEffects';

// ══════════════════════════════════════════════
//  Utilitários Compartilhados
// ══════════════════════════════════════════════

export function isPathBlocked(state: GameState, start: HexCoordinates, end: HexCoordinates): boolean {
  const line = getLineOfSight(start, end);
  for (const step of line.slice(1, -1)) {
    const obstacle = Object.values(state.boardUnits).find(u =>
      u.position.q === step.q && u.position.r === step.r
    );
    if (obstacle) return true;
  }
  return false;
}

export function checkEffectTrigger(unit: Unit): boolean {
  const chance = (1 + unit.roundsInField) / 100;
  return rng() < chance;
}

/**
 * O que corta a trajetória de um ataque à distância.
 *
 * `tudo` — qualquer unidade no caminho bloqueia. É o golpe de haste do
 *   Lanceiro, que atravessa o espaço na altura do corpo.
 * `estruturas` — só Muralhas bloqueiam. É a flecha, disparada em arco: passa
 *   por cima de tropa, então o Arqueiro mira quem está atrás de outra unidade.
 *
 * O Alquimista não usa nenhum dos dois: o Cataclismo cai do céu e só o alcance
 * o limita. Ambas as decisões são do dono do projeto — a auditoria tinha posto
 * linha de visão total nos dois por suposição.
 */
type TrajectoryBlockers = 'tudo' | 'estruturas';

function checkTrajectory(
  state: GameState,
  attacker: Unit,
  target: Unit,
  startIndex: number,
  blockers: TrajectoryBlockers = 'tudo',
): void {
  const dist = getHexDistance(attacker.position, target.position);
  if (dist <= 1) return;
  const line = getLineOfSight(attacker.position, target.position);
  for (const step of line.slice(startIndex, -1)) {
    const obstacle = Object.values(state.boardUnits).find(u =>
      u.position.q === step.q && u.position.r === step.r &&
      (blockers === 'tudo' || u.unitClass === 'Estrutura')
    );
    if (obstacle) throw new RuleError('trajectory_blocked');
  }
}

/**
 * Dano REAL das Adagas Envenenadas: ignora escudos de propósito (GDD §6), mas
 * respeita `invulnerable`, que nega qualquer dano.
 */
function applyArtifactDamageEffects(attacker: Unit, target: Unit): number {
  const trueDamage = artifactMods(attacker).trueDamage;
  const poisons = artifactHas(attacker, 'poisonsOnHit');
  if (trueDamage === 0 && !poisons) return 0;

  if (target.buffs.some(b => b.type === 'invulnerable')) return 0;
  target.hp -= trueDamage;
  if (poisons) applyDoT(target, 'poison', 1, 1);
  return trueDamage;
}

/**
 * Função centralizada para aplicação de dano com lógica de escudo.
 * Se a unidade tem o buff 'shield', o mesmo absorve TODO o dano e é destruído.
 */
export function applyFinalDamage(target: Unit, damage: number, state: GameState): void {
  if (target.buffs.some(b => b.type === 'invulnerable')) {
    addCombatLog(state, `🛡️ Invulnerable Target! (Damage Negated)`, `🛡️ Alvo Invulnerável! (Dano Negado)`);
    return;
  }

  const shieldIndex = target.buffs.findIndex(b => b.type === 'shield');
  
  if (shieldIndex !== -1) {
    const shield = target.buffs[shieldIndex];
    
    // Escudo de Carvalho (ou outros escudos com 'value')
    if (shield.value !== undefined) {
      const absorbed = Math.min(damage, shield.value);
      const remainingDamage = damage - absorbed;
      
      addCombatLog(state, `🛡️ Shield absorbed ${absorbed} damage!`, `🛡️ Escudo absorveu ${absorbed} de dano!`);
      
      // Decai a proteção: 3 -> 2 -> 1 -> remove
      if (shield.value > 1) {
        shield.value -= 1;
      } else {
        target.buffs.splice(shieldIndex, 1);
        addCombatLog(state, `🛡️ The shield couldn't withstand the hit and broke!`, `🛡️ O escudo não resistiu ao golpe e se quebrou!`);
      }
      
      if (remainingDamage > 0) {
        target.hp -= remainingDamage;
      }
      return;
    }

    // Escudo padrão (Aura Rúnica / Escudo Sagrado) - Absorve 1 hit total
    target.buffs.splice(shieldIndex, 1);
    addCombatLog(state, `🛡️ Divine Protection! The shield absorbed the full impact.`, `🛡️ Proteção Divina! O escudo absorveu todo o impacto.`);
    return;
  }

  target.hp -= damage;
}

export function applyDoT(target: Unit, type: 'poison' | 'burn' | 'bleed', duration: number, value: number): void {
  const existing = target.buffs.find(b => b.type === type);
  if (existing) {
    existing.duration = Math.max(existing.duration, duration);
    existing.value = Math.max(existing.value || 0, value);
  } else {
    target.buffs.push({ type, duration, value });
  }
}

function applyFuryEffect(attacker: Unit, state: GameState): void {
  if (attacker.buffs.some(b => b.type === 'fury')) {
    attacker.hp -= 1;
    addCombatLog(state, `🩸 Battle Fury: ${attacker.unitClass} lost 1 HP.`, `🩸 Fúria de Batalha: ${attacker.unitClass} perdeu 1 de HP.`);
    handleUnitDeath(state, attacker);
  }
}

function checkAndConsumeInvulnerability(attacker: Unit, state: GameState): void {
  if (attacker.buffs.some(b => b.type === 'invulnerable')) {
    attacker.buffs = attacker.buffs.filter(b => b.type !== 'invulnerable');
    addCombatLog(state, `⚖️ Sacrifice! Invulnerability consumed by the attack.`, `⚖️ Sacrifício! Invulnerabilidade consumida pelo ataque.`);
  }
}

export function addCombatLog(state: GameState, logEn: string, logPt: string): void {
  if (!state.combatLogs) state.combatLogs = [];
  const log = state.language === 'pt' ? logPt : logEn;
  state.combatLogs.push(log);
}

export function handleUnitDeath(state: GameState, unit: Unit): void {
  if (unit.hp <= 0) {
    if (unit.unitClass === 'Rei' && !state.sandboxMode) {
      state.currentPhase = 'GAME_OVER';
      state.winner = unit.playerId === 'p1' ? 'p2' : 'p1';
      state.winReason = 'king';
    }
    delete state.boardUnits[unit.id];
    addCombatLog(
      state,
      `💀 The ${getClassDisplayName(unit.unitClass, 'en')} succumbed and was removed from the field.`,
      `💀 O ${getClassDisplayName(unit.unitClass, 'pt')} sucumbiu e foi removido de campo.`,
    );
  }
}

/**
 * Alcance de movimento da unidade: base da classe + Corcel de Guerra.
 * Usado pelos helpers `isValidMovePosition` para que os realces da UI batam
 * exatamente com o que `moveTo` aceita.
 */
/**
 * OS TRÊS EIXOS DO HEXÁGONO, E COMO ELES CAEM NA TELA.
 *
 * `hexMath` é cúbico e não sabe para que lado o hexágono aponta — mas o
 * tabuleiro é de TOPO CHATO em toda tela (`GIRO_DO_TABULEIRO`, §4), e com essa
 * projeção os três eixos caem assim:
 *
 *   q travado  →  ↑↓  a COLUNA vertical
 *   r travado  →  ↖↘  diagonal rasa (30°)
 *   s travado  →  ↗↙  diagonal rasa (30°)
 *
 * O Lanceiro é a única peça cuja regra nomeia um eixo, e por isso é a única
 * que GIRA junto com o tabuleiro. Quando a grade era de bico para cima, `r`
 * travado era a fileira HORIZONTAL e a regra de então ("r tem que mudar") lia
 * como "nunca anda de lado". Ao virar topo chato a mesma regra passou a
 * proibir duas diagonais, que não quer dizer nada. Se a orientação mudar de
 * novo, é aqui que se corrige — e em nenhum outro lugar, porque todas as
 * outras peças falam em distância, vizinhança ou `isLine`, que não têm lado.
 */
export function ehColuna(a: HexCoordinates, b: HexCoordinates): boolean {
  return a.q === b.q;
}

/**
 * As duas diagonais rasas: `isLine` em qualquer eixo MENOS a coluna.
 *
 * Travar `q` é a coluna; travar `r` ou `s` são as duas diagonais. Como dois
 * hexágonos distintos não podem ter dois eixos travados ao mesmo tempo,
 * "está em linha E a coluna mudou" é exatamente "está numa das diagonais".
 */
export function ehDiagonalRasa(a: HexCoordinates, b: HexCoordinates): boolean {
  return isLine(a, b) && a.q !== b.q;
}

/**
 * ESTE DESTINO É PARA A FRENTE, PARA O DONO DESTA PEÇA?
 *
 * É o TERCEIRO (e último) lugar onde a regra encosta na orientação da tela,
 * junto com `ehColuna` e `ehDiagonalRasa` — e pelo mesmo motivo: o Lanceiro é
 * peão, e peão tem lado. Avançar e ameaçar precisam se sobrepor, senão andar
 * nunca aproxima do que a peça bate, que foi o que aconteceu na 7.10: ela
 * andava num eixo e batia noutro, totalmente disjuntos.
 *
 * Com o topo chato, a altura na tela de uma casa é `√3·(r + q/2)`, ou seja ela
 * cresce com `2r + q`. Para a frente é a altura DIMINUINDO para o p1 (que nasce
 * embaixo e sobe) e CRESCENDO para o p2. Não se compara `r` sozinho: a
 * diagonal ↖ mantém `r` e mesmo assim sobe na tela.
 *
 * O lado sai do `playerId` porque sai da FORMAÇÃO INICIAL — o p1 nasce em
 * `r = 3` e o p2 em `r = -3` (§4). Se um dia a formação virar, isto vira
 * junto, e há teste amarrando os dois.
 */
export function ehParaFrente(
  playerId: string,
  de: HexCoordinates,
  para: HexCoordinates,
): boolean {
  const alturaDe = 2 * de.r + de.q;
  const alturaPara = 2 * para.r + para.q;
  return playerId === 'p1' ? alturaPara < alturaDe : alturaPara > alturaDe;
}

/**
 * O L LONGO está obstruído?
 *
 * O L do Cavaleiro passou a ser as doze casas a DISTÂNCIA 3 fora de linha
 * (7.12). Lá o caminho tem três passos, não dois, e cada destino tem
 * exatamente TRÊS caminhos mínimos — contados: nem mais, nem menos, para
 * qualquer uma das doze casas. Vale a mesma regra de antes: o Cavaleiro não
 * pula, mas basta UM caminho livre, e só as casas do MEIO contam (a de chegada
 * é validada pelo redutor, que é quem sabe se ali cabe peça).
 */
export function caminhoDoLLongoBloqueado(
  state: GameState,
  unit: Unit,
  destino: HexCoordinates,
): boolean {
  if (artifactHas(unit, 'ignoresBlockedPath')) return false;
  const ocupada = (h: HexCoordinates) =>
    Object.values(state.boardUnits).some((u) => u.position.q === h.q && u.position.r === h.r);

  for (const meio1 of getHexNeighbors(unit.position)) {
    if (!isInsideBoard(meio1) || getHexDistance(meio1, destino) !== 2) continue;
    if (ocupada(meio1)) continue;
    for (const meio2 of getHexNeighbors(meio1)) {
      if (!isInsideBoard(meio2) || getHexDistance(meio2, destino) !== 1) continue;
      if (!ocupada(meio2)) return false;
    }
  }
  return true;
}

/** O L do Cavaleiro: as doze casas a distância 3 que NÃO estão em linha. */
export function ehLLongo(a: HexCoordinates, b: HexCoordinates): boolean {
  return getHexDistance(a, b) === 3 && !isLine(a, b);
}

export function maxMoveDistFor(unit: Unit, baseMove: number): number {
  return baseMove + artifactMods(unit).moveRange;
}

/**
 * O caminho até `destino` está obstruído para esta unidade?
 *
 * Uma única resposta para as três bocas que perguntam (o redutor, o helper de
 * realce e a investida), porque era exatamente aí que Lanceiro e Cavaleiro
 * divergiam: o primeiro tinha a checagem, o segundo não tinha nenhuma.
 */
export function bloqueiaCaminho(
  state: GameState,
  unit: Unit,
  destino: HexCoordinates,
  dist: number,
): boolean {
  if (dist <= 1) return false;
  if (artifactHas(unit, 'ignoresBlockedPath')) return false;
  return isPathBlocked(state, unit.position, destino);
}

// ══════════════════════════════════════════════
//  Interface do Comportamento de Unidade
// ══════════════════════════════════════════════

export interface UnitBehavior {
  /**
   * A habilidade especial desta classe consome o TURNO INTEIRO da peça?
   *
   * A Investida do Cavaleiro anda E bate numa tacada só, então ela não pode
   * ser somada ao andar e bater normais: ou ele anda e ataca, ou ele investe.
   * Fica como DADO na behavior — e não como `if (unitClass === 'Cavaleiro')`
   * dentro do redutor — porque é a mesma razão da §4 sobre `passives`: quem
   * crava a classe no redutor obriga a próxima peça com habilidade assim a
   * descobrir este `if` por acidente. `moveTo` e `attack` leem a flag.
   */
  especialConsomeOTurno?: boolean;

  validateMove(unit: Unit, target: HexCoordinates, dist: number, maxMoveDist: number, state: GameState, useSpecial?: boolean): void;
  isValidMovePosition(unit: Unit, targetPos: HexCoordinates, dist: number, state: GameState, useSpecial?: boolean): boolean;
  validateAttack(attacker: Unit, target: Unit, dist: number, rangeBonus: number, useSpecial: boolean, state: GameState): void;
  applyDamage(attacker: Unit, target: Unit, state: GameState, dist: number, useSpecial: boolean, rangeBonus: number): void;
}

// ══════════════════════════════════════════════
//  Rei
// ══════════════════════════════════════════════

const ReiBehavior: UnitBehavior = {
  validateMove(unit, target, dist, maxMoveDist) {
    if (dist > maxMoveDist) throw new RuleError('king_move_max', { n: maxMoveDist });
  },
  isValidMovePosition(unit, targetPos, dist) {
    return dist <= maxMoveDistFor(unit, 1);
  },
  validateAttack(attacker, target, dist, rangeBonus) {
    if (dist > 1 + rangeBonus) throw new RuleError('king_attack_adjacent');
  },
  applyDamage(attacker, target, state) {
    if (attacker.buffs.some(b => b.type === 'invulnerable')) {
      attacker.buffs = attacker.buffs.filter(b => b.type !== 'invulnerable');
      addCombatLog(state, `⚖️ Invulnerability consumed by the attack!`, `⚖️ Invulnerabilidade consumida pelo ataque!`);
    }

    addCombatLog(state, `Base: ${attacker.attack}`, `Base: ${attacker.attack}`);
    applyFinalDamage(target, attacker.attack, state);
    const extra = applyArtifactDamageEffects(attacker, target);
    if (extra > 0) addCombatLog(state, `Artifacts: +${extra}`, `Artefatos: +${extra}`);
    applyFuryEffect(attacker, state);
    handleUnitDeath(state, target);
  }
};

// ══════════════════════════════════════════════
//  Cavaleiro
// ══════════════════════════════════════════════

const CavaleiroBehavior: UnitBehavior = {
  // A Investida é EXCLUSIVA: ou o Cavaleiro anda e ataca, ou ele investe.
  especialConsomeOTurno: true,

  validateMove(unit, target, dist, maxMoveDist, state, useSpecial) {
    if (useSpecial) {
      if (dist > 3 || !isLine(unit.position, target)) {
        throw new RuleError('charge_straight_line');
      }
      // O CAVALO NÃO PULA. A linha reta diz a DIREÇÃO, não licença para
      // atravessar corpo. Quem ignora o bloqueio é só quem carrega o Amuleto
      // da Ilusão, pela flag da carta.
      if (bloqueiaCaminho(state, unit, target, dist)) throw new RuleError('path_blocked');
      return;
    }
    // O L DO CAVALO, E ELE TROCA DE COR (7.12). São as DOZE casas a distância 3
    // que não estão em linha. Não são as seis a distância 2: aquelas conservam
    // `(q−r) mod 3`, a cor do hexágono, e prendiam o Cavaleiro em 13 das 37
    // casas — um bispo, não um cavalo. O cavalo do xadrez TROCA de casa a cada
    // lance, e no hexágono quem troca é o L de distância 3 (Δ(q−r) mod 3 ∈
    // {1,2}): alcance 13/37 → 37/37.
    //
    // De quebra, as três formas do anel passam a se repartir sem sobrepor:
    // as 18 casas em linha são a Investida, as 12 fora de linha a distância 3
    // são o L, e as 6 a distância 2 ficam sendo só do Salto do Assassino.
    if (!ehLLongo(unit.position, target)) throw new RuleError('knight_l_shape');
    if (caminhoDoLLongoBloqueado(state, unit, target)) throw new RuleError('path_blocked');
  },
  isValidMovePosition(unit, targetPos, dist, state, useSpecial) {
    if (useSpecial) {
      if (dist > 3 || !isLine(unit.position, targetPos)) return false;
      return !bloqueiaCaminho(state, unit, targetPos, dist);
    }
    // Mesma checagem de `validateMove`, pela §3.2: realce que acende casa que o
    // motor recusa é clique que não faz nada para o humano e jogada ilegal
    // ocupando vaga no corte da busca da IA.
    if (!ehLLongo(unit.position, targetPos)) return false;
    return !caminhoDoLLongoBloqueado(state, unit, targetPos);
  },
  validateAttack(attacker, target, dist, rangeBonus, useSpecial, state) {
    if (useSpecial) {
      if (dist > 3 || !isLine(attacker.position, target.position)) {
        throw new RuleError('charge_straight_line');
      }
    } else {
      if (dist > 1 + rangeBonus) throw new RuleError('knight_attack_adjacent');
    }

    // Validação de Pouso do Rompante de Ferro
    if (useSpecial && dist > 1) {
      const line = getLineOfSight(attacker.position, target.position);
      const landingPos = line[line.length - 2];
      const collision = Object.values(state.boardUnits).some(u => 
        u.position.q === landingPos.q && u.position.r === landingPos.r
      );
      if (collision) {
        throw new RuleError('charge_landing_occupied');
      }
      // E o CAMINHO até o pouso também: a casa de chegada estar livre não
      // autoriza atravessar quem está antes dela. Com dist 3 e um corpo na
      // casa 1, a investida passava por dentro dele e batia atrás.
      if (bloqueiaCaminho(state, attacker, target.position, dist)) {
        throw new RuleError('path_blocked');
      }
    }
  },
  applyDamage(attacker, target, state, dist, useSpecial) {
    checkAndConsumeInvulnerability(attacker, state);
    let damage = attacker.attack;
    addCombatLog(state, `Base: ${attacker.attack}`, `Base: ${attacker.attack}`);

    if (useSpecial) {
      damage += 2;
      addCombatLog(state, `🐎 Iron Charge: +2 extra impact!`, `🐎 Investida de Ferro: +2 de impacto extra!`);
      const line = getLineOfSight(attacker.position, target.position);
      if (line.length > 2) {
        const landingPos = line[line.length - 2];
        const collision = Object.values(state.boardUnits).some(u => 
          u.position.q === landingPos.q && u.position.r === landingPos.r
        );
        if (!collision) {
          attacker.position = landingPos;
        } else {
          addCombatLog(state, `⚠️ Charge: Landing spot obstructed at the moment of impact!`, `⚠️ Investida: Local de pouso obstruído no momento do impacto!`);
        }
      }
    }
    
    applyFinalDamage(target, damage, state);
    const extra = applyArtifactDamageEffects(attacker, target);
    if (extra > 0) addCombatLog(state, `Artifacts: +${extra}`, `Artefatos: +${extra}`);

    if ((dist > 1 || useSpecial) && checkEffectTrigger(attacker)) {
      target.buffs.push({ type: 'stun', duration: 1 });
      addCombatLog(state, `💫 The target was stunned by the shock!`, `💫 O alvo foi atordoado pelo choque!`);
    }
    applyFuryEffect(attacker, state);
    handleUnitDeath(state, target);
  }
};

// ══════════════════════════════════════════════
//  Lanceiro
// ══════════════════════════════════════════════

/**
 * O LANCEIRO É PEÃO, E PEÃO TEM LADO (7.12).
 *
 * Anda na coluna (↑↓) OU avança numa das duas diagonais da FRENTE — e só para
 * a frente. As quatro diagonais do ataque continuam inteiras, nos dois
 * sentidos: avançar passa a aproximar do que ele ameaça, que é a tensão que
 * faz o peão do xadrez valer alguma coisa.
 *
 * Na 7.10 ele andava SÓ na coluna, e com isso `q` nunca mudava: cada Lanceiro
 * morria na coluna em que nasceu, 7 das 37 casas (4 nas colunas curtas). A
 * diagonal da frente é o que devolve o tabuleiro inteiro à peça — medido:
 * alcance 7/37 → 37/37, opções médias 1,62 → 3,24.
 */
function lanceiroPodeAndar(unit: Unit, destino: HexCoordinates, maxMoveDist: number): boolean {
  const dist = getHexDistance(unit.position, destino);
  if (ehColuna(unit.position, destino)) return dist <= maxMoveDist;
  // A diagonal é SEMPRE de uma casa: o alcance extra do Corcel estende o eixo
  // da coluna, não abre avanço diagonal longo.
  return dist === 1
    && ehDiagonalRasa(unit.position, destino)
    && ehParaFrente(unit.playerId, unit.position, destino);
}

const LanceiroBehavior: UnitBehavior = {
  validateMove(unit, target, dist, maxMoveDist, state) {
    if (!lanceiroPodeAndar(unit, target, maxMoveDist)) {
      throw new RuleError('lancer_forward_back');
    }
    if (dist > 1 && !artifactHas(unit, 'ignoresBlockedPath') && isPathBlocked(state, unit.position, target)) {
      throw new RuleError('path_blocked');
    }
  },
  isValidMovePosition(unit, targetPos, dist, state) {
    if (!lanceiroPodeAndar(unit, targetPos, maxMoveDistFor(unit, 1))) return false;
    // O bloqueio de caminho estava SÓ em `validateMove`: com o Corcel (move 2)
    // e um inimigo no meio, a UI acendia a casa e o motor recusava o clique
    // depois. Regra de ouro §3.2, a mesma forma do realce fora do tabuleiro —
    // e, como aquele, também fazia a IA gerar jogada ilegal, que ocupa vaga no
    // corte de `ROOT_BREADTH`.
    if (dist > 1 && !artifactHas(unit, 'ignoresBlockedPath')
        && isPathBlocked(state, unit.position, targetPos)) return false;
    return true;
  },
  validateAttack(attacker, target, dist, rangeBonus, useSpecial, state) {
    if (!ehDiagonalRasa(attacker.position, target.position)) {
      throw new RuleError('lancer_vertical_line');
    }
    if (dist > 2 + rangeBonus) throw new RuleError('lancer_range');
    if (dist > 1) checkTrajectory(state, attacker, target, 1);
  },
  applyDamage(attacker, target, state, dist) {
    checkAndConsumeInvulnerability(attacker, state);
    addCombatLog(state, `Base: ${attacker.attack}`, `Base: ${attacker.attack}`);
    applyFinalDamage(target, attacker.attack, state);

    const extra = applyArtifactDamageEffects(attacker, target);
    if (extra > 0) addCombatLog(state, `Artifacts: +${extra}`, `Artefatos: +${extra}`);

    if (checkEffectTrigger(attacker)) {
      const dq = (target.position.q - attacker.position.q) / dist;
      const dr = (target.position.r - attacker.position.r) / dist;
      const pushTarget = { q: target.position.q + dq, r: target.position.r + dr, s: -(target.position.q + dq) - (target.position.r + dr) };
      const collision = Object.values(state.boardUnits).some(u => u.position.q === pushTarget.q && u.position.r === pushTarget.r);
      if (isInsideBoard(pushTarget) && !collision) {
        target.position = pushTarget;
        addCombatLog(state, `💨 Phalanx Impact: Pushed the target!`, `💨 Impacto de Falange: Empurrou o alvo!`);
      }
    }
    applyFuryEffect(attacker, state);
    handleUnitDeath(state, target);
  }
};

// ══════════════════════════════════════════════
//  Arqueiro
// ══════════════════════════════════════════════

const ArqueiroBehavior: UnitBehavior = {
  // O Arqueiro é o ESPELHO do Lanceiro no andar: o Lanceiro só anda na coluna
  // (↑↓) e o Arqueiro só anda nas diagonais (↗↘↖↙) — juntos cobrem as seis
  // direções, cada um com a metade que o outro não tem. O ataque não mudou.
  validateMove(unit, target, dist, maxMoveDist, state) {
    if (dist > maxMoveDist) throw new RuleError('archer_move_max', { n: maxMoveDist });
    if (!ehDiagonalRasa(unit.position, target)) throw new RuleError('archer_diagonal_only');
    if (bloqueiaCaminho(state, unit, target, dist)) throw new RuleError('path_blocked');
  },
  isValidMovePosition(unit, targetPos, dist, state) {
    if (dist > maxMoveDistFor(unit, 1)) return false;
    if (!ehDiagonalRasa(unit.position, targetPos)) return false;
    // §3.2: o realce obedece à regra INTEIRA. Com o Corcel o Arqueiro anda 2,
    // e aí o caminho passa a existir e pode estar ocupado.
    return !bloqueiaCaminho(state, unit, targetPos, dist);
  },
  validateAttack(attacker, target, dist, rangeBonus, useSpecial, state) {
    if (dist > 3 + rangeBonus) throw new RuleError('archer_range');
    // A flecha sai em arco: passa por cima de tropa e só a Muralha a detém.
    // Sem isso o Arqueiro não conseguia mirar quem estava atrás de outra
    // unidade, que é justamente o uso dele.
    checkTrajectory(state, attacker, target, 1, 'estruturas');
  },
  applyDamage(attacker, target, state) {
    checkAndConsumeInvulnerability(attacker, state);
    addCombatLog(state, `Base: ${attacker.attack}`, `Base: ${attacker.attack}`);
    applyFinalDamage(target, attacker.attack, state);
    const extra = applyArtifactDamageEffects(attacker, target);
    if (extra > 0) addCombatLog(state, `Artifacts: +${extra}`, `Artefatos: +${extra}`);
    if (checkEffectTrigger(attacker)) {
      target.buffs.push({ type: 'stun', duration: 1 });
      addCombatLog(state, `🎯 Precision Shot! The target was paralyzed.`, `🎯 Tiro Preciso! O alvo foi paralisado.`);
    }
    applyFuryEffect(attacker, state);
    handleUnitDeath(state, target);
  }
};

// ══════════════════════════════════════════════
//  Assassino
// ══════════════════════════════════════════════

const AssassinoBehavior: UnitBehavior = {
  validateMove(unit, target, dist, maxMoveDist, state, useSpecial) {
    if (useSpecial) {
      const isLeap = dist === 2 && isDiagonal(unit.position, target);
      if (!isLeap) throw new RuleError('leap_diagonal');
    } else {
      if (dist !== 1) throw new RuleError('assassin_move_one');
    }
  },
  isValidMovePosition(unit, targetPos, dist, state, useSpecial) {
    if (useSpecial) return dist === 2 && isDiagonal(unit.position, targetPos);
    return dist === 1;
  },
  validateAttack(attacker, target, dist, rangeBonus, useSpecial, state) {
    if (useSpecial) {
      const isLeap = dist === 2 && isDiagonal(attacker.position, target.position);
      if (!isLeap) throw new RuleError('leap_diagonal');
    } else {
      if (dist > 1 + rangeBonus) throw new RuleError('assassin_attack_adjacent');
    }
  },
  applyDamage(attacker, target, state, dist, useSpecial) {
    checkAndConsumeInvulnerability(attacker, state);
    const originalPos = { ...attacker.position };
    const targetPos = { ...target.position };

    addCombatLog(state, `Base: ${attacker.attack}`, `Base: ${attacker.attack}`);
    applyFinalDamage(target, attacker.attack, state);
    
    applyDoT(target, 'bleed', 2, 1);
    addCombatLog(state, `🩸 Lethal Touch Applied! (Bleeding)`, `🩸 Toque Letal Aplicado! (Sangramento)`);
    
    if (useSpecial) {
      applyFinalDamage(target, 2, state);
      addCombatLog(state, `🦘 Ethereal Leap: +2 bonus damage!`, `🦘 Salto Etéreo: +2 de dano bônus!`);
    }
    
    const extra = applyArtifactDamageEffects(attacker, target);
    if (extra > 0) addCombatLog(state, `Artifacts: +${extra}`, `Artefatos: +${extra}`);

    applyFuryEffect(attacker, state);
    const targetDied = target.hp <= 0;
    handleUnitDeath(state, target);

    if (useSpecial) {
      if (targetDied) {
        attacker.position = targetPos;
        addCombatLog(state, `🦘 Ethereal Shift: Occupied the target's spot.`, `🦘 Deslocamento Etéreo: Ocupou o lugar do alvo.`);
      } else {
        const neighbors = getHexNeighbors(targetPos);
        let landed = false;
        for (const n of neighbors) {
          const collision = Object.values(state.boardUnits).some(u => u.position.q === n.q && u.position.r === n.r);
          if (isInsideBoard(n) && !collision) {
            attacker.position = n;
            landed = true;
            addCombatLog(state, `🦘 Ethereal Shift: Landed nearby.`, `🦘 Deslocamento Etéreo: Pousou por perto.`);
            break;
          }
        }
        if (!landed) {
          attacker.position = originalPos;
          addCombatLog(state, `🦘 No space to shift! Returned to origin.`, `🦘 Sem espaço para se deslocar! Retornou à origem.`);
        }
      }
    }
  }
};

// ══════════════════════════════════════════════
//  Alquimista
// ══════════════════════════════════════════════

const AlquimistaBehavior: UnitBehavior = {
  validateMove(unit, target, dist, maxMoveDist) {
    if (dist > maxMoveDist) throw new RuleError('alchemist_move_max', { n: maxMoveDist });
  },
  isValidMovePosition(unit, targetPos, dist) {
    return dist <= maxMoveDistFor(unit, 1);
  },
  validateAttack(attacker, target, dist, rangeBonus, useSpecial, state) {
    if (dist > 3 + rangeBonus) throw new RuleError('alchemist_range');
    // Nada detém o Cataclismo: o feitiço cai do céu, como o trovão. Nem tropa
    // nem Muralha bloqueiam — só o alcance limita. Decisão de design do dono
    // do projeto; a auditoria tinha posto linha de visão aqui por suposição.
  },
  applyDamage(attacker, target, state) {
    checkAndConsumeInvulnerability(attacker, state);
    const splashRadius = 1 + artifactMods(attacker).splashRadius;
    addCombatLog(state, `⚗️ Arcane Cataclysm: Initiating reaction!`, `⚗️ Cataclismo Arcano: Iniciando reação!`);
    
    // Lista de TODAS as unidades afetadas pelo splash (inclui aliados — friendly fire intencional)
    const affectedUnits: Unit[] = [];
    for (const uId in state.boardUnits) {
      const u = state.boardUnits[uId];
      if (getHexDistance(target.position, u.position) <= splashRadius) {
        affectedUnits.push(u);
      }
    }

    affectedUnits.forEach(u => {
      applyFinalDamage(u, attacker.attack, state);
      if (u.id === target.id) {
        addCombatLog(state, `Main Target: ${attacker.attack}`, `Alvo Principal: ${attacker.attack}`);
      } else {
        addCombatLog(state, `AoE Damage on ${u.unitClass}: ${attacker.attack}`, `Dano em Área em ${u.unitClass}: ${attacker.attack}`);
      }
      if (rng() < 0.3) {
        applyDoT(u, 'burn', 2, 1);
        addCombatLog(state, `🔥 Alchemical Fire: Ignited the ${u.unitClass}!`, `🔥 Fogo Alquímico: Incendiou o ${u.unitClass}!`);
      }
      handleUnitDeath(state, u);
    });
    applyFuryEffect(attacker, state);
  }
};

// ══════════════════════════════════════════════
//  Clérigo
// ══════════════════════════════════════════════

const ClerigoBehavior: UnitBehavior = {
  validateMove(unit, target, dist, maxMoveDist) {
    if (dist > maxMoveDist) throw new RuleError('cleric_move_max', { n: maxMoveDist });
  },
  isValidMovePosition(unit, targetPos, dist) {
    return dist <= maxMoveDistFor(unit, 1);
  },
  validateAttack(attacker, target, dist, rangeBonus) {
    if (dist > 1 + rangeBonus) throw new RuleError('cleric_range');
  },
  applyDamage(attacker, target, state) {
    checkAndConsumeInvulnerability(attacker, state);
    addCombatLog(state, `Base: ${attacker.attack}`, `Base: ${attacker.attack}`);
    applyFinalDamage(target, attacker.attack, state);
    const extra = applyArtifactDamageEffects(attacker, target);
    if (extra > 0) addCombatLog(state, `Artifacts: +${extra}`, `Artefatos: +${extra}`);
    applyFuryEffect(attacker, state);
    handleUnitDeath(state, target);
  }
};

// ══════════════════════════════════════════════
//  Estrutura (Muralhas, etc)
// ══════════════════════════════════════════════

const EstruturaBehavior: UnitBehavior = {
  validateMove() { throw new RuleError('structure_cannot_move'); },
  isValidMovePosition() { return false; },
  validateAttack() { throw new RuleError('structure_cannot_attack'); },
  applyDamage(attacker, target, state) {
    // Apenas aplica o dano no alvo (muralha), sem contra-ataque ou lógica complexa
    addCombatLog(state, `Base: ${attacker.attack}`, `Base: ${attacker.attack}`);
    applyFinalDamage(target, attacker.attack, state);
    const extra = applyArtifactDamageEffects(attacker, target);
    if (extra > 0) addCombatLog(state, `Artifacts: +${extra}`, `Artefatos: +${extra}`);
    handleUnitDeath(state, target);
  }
};

// ══════════════════════════════════════════════
//  Registry
// ══════════════════════════════════════════════

export const UNIT_BEHAVIORS: Record<UnitClass, UnitBehavior> = {
  Rei: ReiBehavior,
  Cavaleiro: CavaleiroBehavior,
  Lanceiro: LanceiroBehavior,
  Arqueiro: ArqueiroBehavior,
  Assassino: AssassinoBehavior,
  Alquimista: AlquimistaBehavior,
  Mago: AlquimistaBehavior,
  Clerigo: ClerigoBehavior,
  Estrutura: EstruturaBehavior,
};
