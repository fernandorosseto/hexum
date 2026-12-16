import type { GameState, Unit } from './types';
import { applyFinalDamage } from './unitBehaviors';
import { getHexDistance, getHexNeighbors, isInsideBoard } from './hexMath';
import type { HexCoordinates } from './hexMath';
import { nextUnitId } from './unitIds';

// ══════════════════════════════════════════════
//  Interface do Handler de Feitiço
// ══════════════════════════════════════════════

export interface SpellHandler {
  /** Executa o efeito do feitiço. Modifica state in-place (já clonado). */
  execute(state: GameState, playerId: string, targetHex: HexCoordinates): void;
}

// ══════════════════════════════════════════════
//  Handlers Individuais
// ══════════════════════════════════════════════

const AuraRunica: SpellHandler = {
  execute(state, playerId, targetHex) {
    const targetUnit = findUnitAtHex(state, targetHex);
    if (!targetUnit || targetUnit.playerId !== playerId) throw new Error("Select an ally for Runic Aura.");
    targetUnit.maxHp += 2;
    targetUnit.hp += 2;
    targetUnit.buffs.push({ type: 'shield', duration: 99 });
  }
};

/**
 * Alcance da Cadeia de Relâmpagos, contado a partir do Rei de quem conjura.
 *
 * Exportado porque `getValidSpawnCoordinates` precisa do MESMO número: enquanto
 * só o handler conhecia o limite, a UI realçava inimigos distantes e o motor
 * recusava o clique depois (regra de ouro §3.2 — a regra não pode viver só de
 * um lado).
 */
export const RAIO_MAX_DIST_FROM_KING = 5;

const CadeiaDeRelampagos: SpellHandler = {
  execute(state, playerId, targetHex) {
    const targetUnit = findUnitAtHex(state, targetHex);
    if (!targetUnit) throw new Error("Invalid target for Chain Lightning.");

    const myKing = Object.values(state.boardUnits).find(u => u.unitClass === 'Rei' && u.playerId === playerId);
    if (myKing && !state.sandboxMode) {
      const dist = getHexDistance(myKing.position, targetHex);
      if (dist > RAIO_MAX_DIST_FROM_KING) throw new Error(state.language === 'en'
        ? `Target out of range (max ${RAIO_MAX_DIST_FROM_KING} hexes from the King).`
        : `Alvo fora de alcance (máx ${RAIO_MAX_DIST_FROM_KING} hexágonos do Rei).`);
    }

    applyFinalDamage(targetUnit, 2, state);
    const neighbors = getHexNeighbors(targetHex);
    const neighborUnits = Object.values(state.boardUnits).filter(u =>
      u.playerId !== playerId && 
      u.id !== targetUnit.id &&
      neighbors.some(n => n.q === u.position.q && n.r === u.position.r)
    );

    if (neighborUnits.length > 0) {
      // Ordenar por HP (menor primeiro) e desempate por proximidade ao Rei
      neighborUnits.sort((a, b) => {
        if (a.hp !== b.hp) return a.hp - b.hp;
        if (!myKing) return 0;
        const distA = getHexDistance(a.position, myKing.position);
        const distB = getHexDistance(b.position, myKing.position);
        return distA - distB;
      });
      applyFinalDamage(neighborUnits[0], 1, state);
    }
  }
};

const TransfusaoSombria: SpellHandler = {
  execute(state, playerId, targetHex) {
    const targetUnit = findUnitAtHex(state, targetHex);
    if (!targetUnit) throw new Error("Invalid target for Shadow Transfusion (select who will lose HP).");

    const myKing = Object.values(state.boardUnits).find(u => u.unitClass === 'Rei' && u.playerId === playerId);
    if (!myKing) throw new Error("The King must be on the board to use Transfusion.");

    if (!state.sandboxMode) {
      const dist = getHexDistance(myKing.position, targetHex);
      if (dist > 1) throw new Error("The King must be adjacent to the target to perform the transfusion.");
    }

    applyFinalDamage(targetUnit, 2, state);
    myKing.hp = Math.min(myKing.maxHp, myKing.hp + 2);
  }
};

const NevoaEspessa: SpellHandler = {
  execute(state, playerId, targetHex) {
    const targetUnit = findUnitAtHex(state, targetHex);
    if (!targetUnit || targetUnit.playerId !== playerId) throw new Error("Select an ally to protect with Fog.");
    targetUnit.buffs.push({ type: 'immune_ranged', duration: 2 });
  }
};

const MuralhaDeGelo: SpellHandler = {
  execute(state, playerId, targetHex) {
    const targets = [targetHex, ...getHexNeighbors(targetHex)];
    let wallsSpawned = 0;

    for (const hex of targets) {
      if (wallsSpawned >= 3) break;
      const occupant = findUnitAtHex(state, hex);
      if (!occupant && isInsideBoard(hex)) {
        const wallId = nextUnitId(state, 'muralha');
        state.boardUnits[wallId] = {
          id: wallId, playerId, cardId: 'spl_muralha', unitClass: 'Estrutura' as any,
          hp: 6, maxHp: 6, attack: 0, position: hex, buffs: [], roundsInField: 0,
          summoningSickness: true, canMove: false, canAttack: false,
          abilityCooldown: 0, equippedArtifacts: []
        };
        wallsSpawned++;
      }
    }
    if (wallsSpawned === 0) throw new Error("The Wall requires adjacent empty spaces.");
  }
};

const PassosDeVento: SpellHandler = {
  execute(state, playerId, targetHex) {
    const targetUnit = findUnitAtHex(state, targetHex);
    if (!targetUnit || targetUnit.playerId !== playerId) throw new Error("Select an ally for Wind Steps.");
    targetUnit.canMove = true;
    targetUnit.canAttack = true;
  }
};

const ChuvaDeMeteoros: SpellHandler = {
  execute(state, playerId, targetHex) {
    const targetUnit = findUnitAtHex(state, targetHex);
    const targetId = targetUnit ? targetUnit.id : null;
    if (targetUnit) {
      const damage = targetUnit.unitClass === 'Estrutura' ? 4 : 2;
      applyFinalDamage(targetUnit, damage, state);
    }
    const neighbors = getHexNeighbors(targetHex);
    const splashUnits = Object.values(state.boardUnits).filter(u =>
      u.id !== targetId && neighbors.some(n => n.q === u.position.q && n.r === u.position.r)
    );
    splashUnits.forEach(u => {
      const damage = u.unitClass === 'Estrutura' ? 2 : 1;
      applyFinalDamage(u, damage, state);
    });
  }
};

const BencaoDivina: SpellHandler = {
  execute(state, playerId, targetHex) {
    const targetUnit = findUnitAtHex(state, targetHex);
    if (!targetUnit || targetUnit.playerId !== playerId) throw new Error("Select an ally for Divine Blessing.");
    targetUnit.hp = Math.min(targetUnit.maxHp, targetUnit.hp + 3);
    targetUnit.buffs = targetUnit.buffs.filter(b => b.type !== 'poison' && b.type !== 'burn' && b.type !== 'stun' && b.type !== 'bleed');
  }
};

const RaizesDaTerra: SpellHandler = {
  execute(state, playerId, targetHex) {
    const targetUnit = findUnitAtHex(state, targetHex);
    if (!targetUnit || targetUnit.playerId === playerId) throw new Error("Select an enemy to root.");
    targetUnit.buffs.push({ type: 'rooted', duration: 1 });
  }
};

const FuriaDeBatalha: SpellHandler = {
  execute(state, playerId, targetHex) {
    const targetUnit = findUnitAtHex(state, targetHex);
    if (!targetUnit || targetUnit.playerId !== playerId) throw new Error("Select an ally for Fury.");
    targetUnit.attack += 2;
    targetUnit.buffs.push({ type: 'fury', duration: 1, value: 2 });
  }
};

const ChamadoDosReforcos: SpellHandler = {
  execute(state, playerId) {
    const player = state.players[playerId];
    player.deck.push('unit_lanceiro');
    player.hand.push('unit_lanceiro');
  }
};

// ══════════════════════════════════════════════
//  Utilitário
// ══════════════════════════════════════════════

function findUnitAtHex(state: GameState, hex: HexCoordinates): Unit | undefined {
  return Object.values(state.boardUnits).find(u =>
    u.position.q === hex.q && u.position.r === hex.r && u.position.s === hex.s
  );
}

// ══════════════════════════════════════════════
//  Registry
// ══════════════════════════════════════════════

export const SPELL_REGISTRY: Record<string, SpellHandler> = {
  'spl_aurarunica': AuraRunica,
  'spl_raio': CadeiaDeRelampagos,
  'spl_transfusao': TransfusaoSombria,
  'spl_nevoa': NevoaEspessa,
  'spl_muralha': MuralhaDeGelo,
  'spl_passos': PassosDeVento,
  'spl_meteoro': ChuvaDeMeteoros,
  'spl_bencao': BencaoDivina,
  'spl_raizes': RaizesDaTerra,
  'spl_furia': FuriaDeBatalha,
  'spl_reforcos': ChamadoDosReforcos,
};
