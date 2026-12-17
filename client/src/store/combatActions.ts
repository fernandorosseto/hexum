import type { HexCoordinates, Unit } from 'shared';
import { 
  moveTo, attack, heal, playCard, offerCard, getHexDistance, getHexNeighbors, 
  hasAnyValidAction, tryGetUnitCard, getClassDisplayName, ARTIFACT_NAMES, SPELL_NAMES, translateRuleError} from 'shared';
import { 
  scheduleProjectileAnimation, scheduleThrustAnimation, scheduleMeleeAnimation, 
  scheduleMageAttack, scheduleAssassinAttack, scheduleHeavyMelee, scheduleCleaveAttack,
  AnimationType 
} from './animationActions';
import { beginAction } from './actionGuard';
import { ANIMACOES_LIGADAS, DURACAO } from '../art/motion';
import type { GameStore } from './gameStore';

/**
 * Idioma da sessão para traduzir a recusa do motor.
 *
 * O motor não sabe o idioma de propósito: ele emite CÓDIGO de regra
 * (`RuleError`) e quem mostra traduz. Enquanto o cliente logava `err.message`
 * cru, um jogador em português lia "This unit already moved this turn." no
 * meio de um log traduzido.
 */
const idiomaAtual = (get: () => { language?: 'en' | 'pt' }): 'en' | 'pt' =>
  (get().language ?? 'pt');

type StoreSet = (partial: Partial<GameStore> | ((state: GameStore) => Partial<GameStore>)) => void;
type StoreGet = () => GameStore;

/** Janela máxima de animação; depois dela a UI volta a aceitar cliques. */
// Janela em que o clique humano fica travado para a animação ser vista. Com
// animação desligada ela não existe: nada há para ver, e segurar o jogador
// seria só lentidão. Ver `art/motion.ts`.
// O orçamento da §9: um ataque inteiro dura `DURACAO.ataque`, e é esse o
// tempo que o clique fica travado. O corpo cai DEPOIS, por fora da janela —
// morte é desenho, e o motor já tirou o morto do tabuleiro no instante do
// golpe. Eram 1400ms fixos, que somados às ~8 ações de um turno davam os
// 12–16s de parede que fizeram a animação ser desligada.
const RESOLVE_WINDOW_MS = DURACAO.ataque;

export const createCombatActions = (set: StoreSet, get: StoreGet) => {
  const checkAutoPass = () => {
    const state = get();
    // No modo Sandbox ou se já acabou o jogo, não fazemos auto-pass
    if (state.sandboxMode || state.currentPhase !== 'MAIN_PHASE') return;
    
    // Se não houver mais NENHUMA ação válida possível para o jogador atual
    if (!hasAnyValidAction(state, state.currentTurnPlayerId)) {
      // Pequeno delay para o jogador ver o resultado da última ação antes de passar
      setTimeout(() => {
        const latestState = get();
        // Verifica novamente se ainda é o mesmo turno e se ainda não tem ações (segurança anti-race condition)
        if (latestState.currentTurnPlayerId === state.currentTurnPlayerId && !hasAnyValidAction(latestState, latestState.currentTurnPlayerId)) {
          get().triggerEndTurn();
        }
      }, 1500);
    }
  };

  return {
  attemptMove: (unitId: string, targetHex: HexCoordinates, useSpecial = false) => {
    const action = beginAction(set, get);
    try {
      const currentGameState = get();
      const unit = currentGameState.boardUnits[unitId];
      if (!unit) return;

      let effectiveState = currentGameState;
      if (currentGameState.sandboxMode) {
        effectiveState = {
          ...currentGameState,
          boardUnits: {
            ...currentGameState.boardUnits,
            [unitId]: { ...unit, canMove: true, summoningSickness: false }
          },
          players: {
            ...currentGameState.players,
            [unit.playerId]: { ...currentGameState.players[unit.playerId], mana: 99 }
          }
        };
      }

      const finalUseSpecial = useSpecial || !!currentGameState.selectedAbility;
      const newState = moveTo(effectiveState, unitId, targetHex, finalUseSpecial);
      action.set({ 
        ...newState, 
        selectedHex: null, 
        selectedAbility: null,
        lastActionVfx: { type: 'MOVE', sourceId: unitId, sourcePos: unit.position, targetPos: targetHex, timestamp: Date.now() }
      });

      const lang: 'en' | 'pt' = (get().language || 'pt') as 'en' | 'pt';
      const who = getClassDisplayName(unit.unitClass, lang);
      const moveTemplates = lang === 'pt' ? [
        `O ${who} marchou pelo campo de batalha.`,
        `O ${who} se posicionou estrategicamente.`,
        `O ${who} avançou em direção ao objetivo.`
      ] : [
        `The ${who} marched across the battlefield.`,
        `${who} positioned strategically.`,
        `The ${who} advanced toward the objective.`
      ];
      const moveMsg = moveTemplates[Math.floor(Math.random() * moveTemplates.length)];
      get().addLog(moveMsg, unit.playerId);
      checkAutoPass();
    } catch (err) {
      // Recusa do motor vai para o log: antes só havia `console.warn`, então do
      // lado do jogador o clique simplesmente não fazia nada.
      const motivo = translateRuleError(err, idiomaAtual(get));
      console.warn("Erro de Regra:", motivo);
      get().addLog(motivo, get().currentTurnPlayerId);
      action.set({ selectedHex: null, selectedAbility: null });
    }
  },

  attemptAttack: (attackerId: string, targetId: string, useSpecial = false) => {
    const action = beginAction(set, get);
    try {
      const currentGameState = get();
      const attacker = currentGameState.boardUnits[attackerId];
      const target = currentGameState.boardUnits[targetId];

      if (!attacker || !target) return;
      const hpBefore = target.hp;
      const finalUseSpecial = useSpecial || !!currentGameState.selectedAbility;

      let effectiveState = currentGameState;
      if (currentGameState.sandboxMode) {
        effectiveState = {
          ...currentGameState,
          currentTurnPlayerId: attacker.playerId,
          boardUnits: {
            ...currentGameState.boardUnits,
            [attackerId]: { ...attacker, canAttack: true, summoningSickness: false }
          },
          players: { ...currentGameState.players, [attacker.playerId]: { ...currentGameState.players[attacker.playerId], mana: 99 } }
        };
      }

      const newState = attack(effectiveState, attackerId, targetId, finalUseSpecial);
      newState.currentTurnPlayerId = currentGameState.currentTurnPlayerId;

      const updatedTarget = newState.boardUnits[targetId];
      const damageDealt = hpBefore - (updatedTarget ? updatedTarget.hp : 0);

      const animations: Record<string, AnimationType> = { [attackerId]: 'attacking' };
      if (target) animations[targetId] = 'damaged';

      const details = (newState.combatLogs && newState.combatLogs.length > 0) ? `. ${newState.combatLogs.join('. ')}` : '';
      const lang: 'en' | 'pt' = (get().language || 'pt') as 'en' | 'pt';
      const who = getClassDisplayName(attacker.unitClass, lang);
      const foe = getClassDisplayName(target.unitClass, lang);
      const attackTemplates = lang === 'pt' ? [
        `O ${who} golpeou o ${foe} com um ataque preciso, causando ${damageDealt} de dano!`,
        `O ${who} atacou o ${foe} infligindo ${damageDealt} de dano.`,
        `O impacto do ${who} atingiu o ${foe} com força: ${damageDealt} de dano.`
      ] : [
        `The ${who} struck ${foe} with a precise blow dealing ${damageDealt} damage!`,
        `${who} attacked ${foe} inflicting ${damageDealt} damage.`,
        `The impact from ${who} hit ${foe} hard: ${damageDealt} damage.`
      ];
      const attackMsg = attackTemplates[Math.floor(Math.random() * attackTemplates.length)] + details;

      // Adiciona o gatilho de VFX para sincronização PvP
      newState.lastActionVfx = { 
        type: 'ATTACK', 
        sourceId: attackerId, 
        sourcePos: attacker.position,
        targetId: targetId, 
        targetPos: target.position,
        timestamp: Date.now() 
      };

      // SIMULAÇÃO: o resultado entra no estado AGORA, como já acontecia no
      // movimento. A animação virou apresentação pura e não escreve mais nada
      // de jogo — era ela quem perdia o ataque quando uma ação posterior a
      // cancelava antes do `setTimeout` disparar.
      // O corpo entra com hp 0: é o que o tabuleiro mostrava antes, quando a
      // unidade morta ficava em `boardUnits` com a vida zerada até a animação
      // acabar. Guardar a vida de antes faria o moribundo exibir HP cheio.
      const mortos: Record<string, Unit> = {};
      for (const [id, u] of Object.entries(currentGameState.boardUnits)) {
        if (!newState.boardUnits[id]) mortos[id] = { ...u, hp: 0 };
      }

      action.set({
        ...newState,
        selectedHex: null,
        targetHex: null,
        selectedAbility: null,
        combatLogs: [],
        // APRESENTAÇÃO: o motor já tirou o morto do tabuleiro; o desenho
        // segura o corpo até a animação de morte acabar.
        dyingUnits: ANIMACOES_LIGADAS ? mortos : {},
        isResolving: ANIMACOES_LIGADAS,
      });
      if (ANIMACOES_LIGADAS) {
        setTimeout(() => action.set({ isResolving: false }), RESOLVE_WINDOW_MS);
      }

      const set_ = action.set;
      if (attacker.unitClass === 'Arqueiro') {
        scheduleProjectileAnimation(set_, get, attacker, target, animations, attackMsg);
      } else if (attacker.unitClass === 'Lanceiro') {
        scheduleThrustAnimation(set_, get, attacker, target, animations, attackMsg);
      } else if (attacker.unitClass === 'Mago' || attacker.unitClass === 'Alquimista') {
        scheduleMageAttack(set_, get, attacker, target, animations, attackMsg);
      } else if (attacker.unitClass === 'Assassino') {
        scheduleAssassinAttack(set_, get, attacker, target, animations, attackMsg);
      } else if (attacker.unitClass === 'Cavaleiro') {
        scheduleHeavyMelee(set_, get, attacker, target, animations, attackMsg, attacker.position);
      } else if (attacker.unitClass === 'Rei') {
        scheduleCleaveAttack(set_, get, attacker, target, animations, attackMsg);
      } else if (attacker.unitClass === 'Clerigo') {
        scheduleCleaveAttack(set_, get, attacker, target, animations, attackMsg);
      } else {
        scheduleMeleeAnimation(set_, get, attacker, target, animations, attackMsg);
      }
      checkAutoPass();
    } catch (err) {
      const motivo = translateRuleError(err, idiomaAtual(get));
      console.warn("Erro de Ataque:", motivo);
      get().addLog(motivo, get().currentTurnPlayerId);
      action.set({ selectedHex: null, targetHex: null, selectedAbility: null, isResolving: false });
    }
  },

  attemptHeal: (healerId: string, targetId: string) => {
    const action = beginAction(set, get);
    try {
      const currentGameState = get();
      const healer = currentGameState.boardUnits[healerId];
      const target = currentGameState.boardUnits[targetId];

      let effectiveState = currentGameState;
      if (currentGameState.sandboxMode) {
        effectiveState = {
          ...currentGameState,
          boardUnits: {
            ...currentGameState.boardUnits,
            [healerId]: { ...healer, canAttack: true, summoningSickness: false }
          }
        };
      }

      const newState = heal(effectiveState, healerId, targetId);
      action.set({ 
        ...newState, 
        selectedHex: null, 
        animatingUnits: { [targetId]: 'healing' },
        lastActionVfx: { type: 'HEAL', sourceId: healerId, sourcePos: healer.position, targetId: targetId, targetPos: target.position, timestamp: Date.now() }
      });
      const lang: 'en' | 'pt' = (get().language || 'pt') as 'en' | 'pt';
      const msg = lang === 'pt'
        ? `O ${getClassDisplayName(healer.unitClass, lang)} usou preces divinas para curar o ${getClassDisplayName(target.unitClass, lang)}!`
        : `The ${getClassDisplayName(healer.unitClass, lang)} used divine prayers to heal ${getClassDisplayName(target.unitClass, lang)}!`;
      get().addLog(msg, healer.playerId);
      setTimeout(() => action.set({ animatingUnits: {} }), 600);
      checkAutoPass();
    } catch (err) {
      const motivo = translateRuleError(err, idiomaAtual(get));
      console.warn("Erro de Cura:", motivo);
      get().addLog(motivo, get().currentTurnPlayerId);
      action.set({ selectedHex: null });
    }
  },

  attemptPlayCard: (cardId: string, targetHex: HexCoordinates) => {
    const action = beginAction(set, get);
    try {
      const currentGameState = get();

      let effectiveState = currentGameState;
      if (currentGameState.sandboxMode && currentGameState.currentTurnPlayerId === 'p1') {
        effectiveState = {
          ...currentGameState,
          players: { ...currentGameState.players, p1: { ...currentGameState.players.p1, mana: 99 } }
        };
      }

      const newState = playCard(effectiveState, currentGameState.currentTurnPlayerId, cardId, targetHex);

      if (currentGameState.sandboxMode) {
        newState.players['p1'].mana = 99;
        newState.players['p1'].maxMana = 99;
      }
      let hasCustomAnimation = false;
      let animationDuration = 0;
      let setupAnimations = () => {};
      const boardUnitsArr = Object.values(currentGameState.boardUnits) as Unit[];

      if (cardId === 'spl_raio') {
        const targetUnitId = Object.keys(currentGameState.boardUnits).find(id => {
          const u = currentGameState.boardUnits[id];
          return u.position.q === targetHex.q && u.position.r === targetHex.r;
        });

        if (targetUnitId) {
          hasCustomAnimation = true;
          animationDuration = 800;
          setupAnimations = () => {
            const animations: Record<string, AnimationType> = { [targetUnitId]: 'lightning' };
            const myKing = boardUnitsArr.find(u => u.unitClass === 'Rei' && u.playerId === currentGameState.currentTurnPlayerId);
            const neighbors = getHexNeighbors(targetHex);
            const neighborUnits = boardUnitsArr.filter(u =>
              u.playerId !== currentGameState.currentTurnPlayerId &&
              u.id !== targetUnitId &&
              neighbors.some(n => n.q === u.position.q && n.r === u.position.r)
            );

            if (neighborUnits.length > 0) {
              neighborUnits.sort((a, b) => {
                if (a.hp !== b.hp) return a.hp - b.hp;
                if (!myKing) return 0;
                const distA = getHexDistance(a.position, myKing.position);
                const distB = getHexDistance(b.position, myKing.position);
                return distA - distB;
              });
              animations[neighborUnits[0].id] = 'lightning';
            }
            set({ animatingUnits: animations });
          };
        }
      } else if (cardId === 'spl_transfusao') {
        const myKing = boardUnitsArr.find(u => u.unitClass === 'Rei' && u.playerId === currentGameState.currentTurnPlayerId);
        if (myKing) {
          hasCustomAnimation = true;
          animationDuration = 1000;
          setupAnimations = () => {
            set({ activeTransfusion: { source: targetHex, target: myKing.position } });
          };
        }
      } else if (cardId === 'spl_meteoro') {
        hasCustomAnimation = true;
        animationDuration = 1000;
        setupAnimations = () => {
          set({ activeMeteor: targetHex });
          const neighbors = getHexNeighbors(targetHex);
          const affectedUnitIds = Object.keys(currentGameState.boardUnits).filter(id => {
            const u = currentGameState.boardUnits[id];
            return (u.position.q === targetHex.q && u.position.r === targetHex.r) ||
              neighbors.some(n => n.q === u.position.q && n.r === u.position.r);
          });

          if (affectedUnitIds.length > 0) {
            const animations: Record<string, AnimationType> = {};
            affectedUnitIds.forEach(id => { animations[id] = 'damaged'; });
            set({ animatingUnits: animations });
          }
        };
      } else if (cardId === 'spl_aurarunica') {
        hasCustomAnimation = true;
        animationDuration = 800;
        setupAnimations = () => { set({ activeAuraRunica: targetHex }); };
      } else if (cardId === 'spl_nevoa') {
        hasCustomAnimation = true;
        animationDuration = 800;
        setupAnimations = () => { set({ activeMistImpact: targetHex }); };
      } else if (cardId === 'spl_muralha') {
        hasCustomAnimation = true;
        animationDuration = 800;
        setupAnimations = () => {
          const wallTargets = [targetHex, ...getHexNeighbors(targetHex)];
          set({ activeWallFormation: wallTargets });
        };
      } else if (cardId === 'spl_passos') {
        hasCustomAnimation = true;
        animationDuration = 800;
        setupAnimations = () => { set({ activeWindTrail: targetHex }); };
      } else if (cardId === 'spl_bencao') {
        hasCustomAnimation = true;
        animationDuration = 800;
        setupAnimations = () => { set({ activeDivineBlessing: targetHex }); };
      } else if (cardId === 'spl_raizes') {
        hasCustomAnimation = true;
        animationDuration = 800;
        setupAnimations = () => { set({ activeEarthRoots: targetHex }); };
      } else if (cardId === 'spl_furia') {
        hasCustomAnimation = true;
        animationDuration = 800;
        setupAnimations = () => { set({ activeFuryPulse: targetHex }); };
      }

      // Prepara a mensagem de log
      const lang: 'en' | 'pt' = (get().language || 'pt') as 'en' | 'pt';
      // O baralho é feito de ids `hero_*`; tratar só `unit_*` fazia o log
      // mostrar o id cru ("Played HERO_LANDSKNECHT") em toda invocação.
      let cardName = cardId.replace(/^(unit|hero|spl|art)_/, '').toUpperCase();
      try {
        if (cardId.startsWith('unit_') || cardId.startsWith('hero_')) {
          cardName = tryGetUnitCard(cardId, lang)?.name ?? cardName;
        } else if (cardId.startsWith('art_')) {
          cardName = ARTIFACT_NAMES[cardId]?.[lang] || cardName;
        } else if (cardId.startsWith('spl_')) {
          cardName = SPELL_NAMES[cardId]?.[lang] || cardName;
        }
      } catch {
        // Sem nome traduzido: mantém o fallback derivado do id.
      }

      let playMsg = lang === 'pt' ? `Jogou ${cardName}` : `Played ${cardName}`;
      if (cardId.startsWith('unit_') || cardId.startsWith('hero_')) {
        const pName = currentGameState.currentTurnPlayerId === 'p1'
          ? (lang === 'pt' ? 'Azul' : 'Blue')
          : (lang === 'pt' ? 'Roxo' : 'Purple');
        playMsg = lang === 'pt'
          ? `O jogador ${pName} invocou o ${cardName} no campo de batalha!`
          : `${pName} summoned ${cardName} to the battlefield!`;
      } else if (cardId.startsWith('spl_')) {
        playMsg = lang === 'pt'
          ? `Um feitiço poderoso foi conjurado: ${cardName}!`
          : `A powerful spell was cast: ${cardName}!`;
      } else if (cardId.startsWith('art_')) {
        playMsg = lang === 'pt'
          ? `O artefato sagrado ${cardName} foi revelado.`
          : `The sacred artifact ${cardName} was revealed.`;
      }

      const reiConjurador = boardUnitsArr.find(
        u => u.unitClass === 'Rei' && u.playerId === currentGameState.currentTurnPlayerId
      );

      // Corpos que o feitiço derrubou. O motor já os tirou do tabuleiro; a
      // camada de desenho os segura enquanto a animação toca.
      const mortos: Record<string, Unit> = {};
      for (const [id, u] of Object.entries(currentGameState.boardUnits)) {
        if (!newState.boardUnits[id]) mortos[id] = { ...u, hp: 0 };
      }

      // SIMULAÇÃO: o efeito do feitiço entra no estado AGORA. Antes o
      // tabuleiro era congelado (`boardUnits: currentGameState.boardUnits`) e
      // o resultado só era aplicado dentro de um `setTimeout` — qualquer coisa
      // que invalidasse a ação nessa janela fazia o feitiço simplesmente não
      // acontecer, com a mana já gasta e a carta já na pilha.
      action.set({
        ...newState,
        selectedCard: null,
        selectedHex: null,
        animatingUnits: {},
        dyingUnits: hasCustomAnimation && ANIMACOES_LIGADAS ? mortos : {},
        isResolving: hasCustomAnimation && ANIMACOES_LIGADAS,
        lastActionVfx: {
          type: 'SPELL',
          sourceId: cardId === 'spl_transfusao' ? reiConjurador?.id : undefined,
          sourcePos: cardId === 'spl_transfusao' ? reiConjurador?.position : undefined,
          targetPos: targetHex,
          abilityId: cardId,
          timestamp: Date.now()
        }
      });
      get().addLog(playMsg, currentGameState.currentTurnPlayerId);

      if (hasCustomAnimation && ANIMACOES_LIGADAS) {
        // APRESENTAÇÃO: daqui para baixo nada de jogo muda. `setupAnimations`
        // liga os efeitos visuais e o timer só os desliga.
        setupAnimations();

        setTimeout(() => {
          action.set({
            isResolving: false,
            activeTransfusion: null,
            activeMeteor: null,
            activeAuraRunica: null,
            activeMistImpact: null,
            activeWallFormation: null,
            activeWindTrail: null,
            activeDivineBlessing: null,
            activeEarthRoots: null,
            activeFuryPulse: null,
            animatingUnits: {},
            dyingUnits: {}
          });
          checkAutoPass();
        }, animationDuration);
      } else {
        checkAutoPass();
      }
    } catch (err) {
      // Antes isto era só console.warn e a carta ainda era DESSELECIONADA: do
      // lado do jogador, a carta sumia da seleção e nada acontecia, sem uma
      // palavra de explicação. Agora o motivo vai para o log de combate e a
      // carta continua escolhida, para poder clicar em outra casa.
      const motivo = translateRuleError(err, idiomaAtual(get));
      console.warn("Erro ao jogar carta:", motivo);
      get().addLog(motivo, get().currentTurnPlayerId);
      action.set({ selectedHex: null, isResolving: false });
    }
  },

  offerCard: (cardId: string) => {
    try {
      const currentGameState = get();
      let effectiveState = currentGameState;
      if (currentGameState.sandboxMode) {
        const pId = currentGameState.currentTurnPlayerId;
        effectiveState = {
          ...currentGameState,
          players: { ...currentGameState.players, [pId]: { ...currentGameState.players[pId], canOfferCard: true } }
        };
      }

      const newState = offerCard(effectiveState, currentGameState.currentTurnPlayerId, cardId);

      if (currentGameState.sandboxMode && currentGameState.currentTurnPlayerId === 'p1') {
        newState.players['p1'].mana = 99;
        newState.players['p1'].maxMana = 99;
        newState.players['p1'].canOfferCard = true;
      }

      set({ ...newState });
      const lang: 'en' | 'pt' = (get().language || 'pt') as 'en' | 'pt';
      const pName = currentGameState.currentTurnPlayerId === 'p1'
        ? (lang === 'pt' ? 'Azul' : 'Blue')
        : (lang === 'pt' ? 'Roxo' : 'Purple');
      const offeringMsg = lang === 'pt'
        ? `Uma oferta de mana foi feita pelo ${pName}.`
        : `A mana offering was made by ${pName}.`;
      get().addLog(offeringMsg, currentGameState.currentTurnPlayerId);
      checkAutoPass();
    } catch (err) {
      const motivo = translateRuleError(err, idiomaAtual(get));
      console.warn("Erro ao oferecer carta:", motivo);
      get().addLog(motivo, get().currentTurnPlayerId);
    }
  },

  healUnit: (healerId: string, targetId: string) => {
    try {
      const currentGameState = get();
      const healer = currentGameState.boardUnits[healerId];
      const target = currentGameState.boardUnits[targetId];
      const newState = heal(currentGameState, healerId, targetId);
      set({ ...newState, animatingUnits: { [targetId]: 'healing' } });
      const lang: 'en' | 'pt' = (get().language || 'pt') as 'en' | 'pt';
      const msg = lang === 'pt'
        ? `O ${getClassDisplayName(healer.unitClass, lang)} curou o ${getClassDisplayName(target.unitClass, lang)}`
        : `${getClassDisplayName(healer.unitClass, lang)} healed ${getClassDisplayName(target.unitClass, lang)}`;
      get().addLog(msg, healer.playerId);
      setTimeout(() => set({ animatingUnits: {} }), 600);
      checkAutoPass();
    } catch (err) {
      const motivo = translateRuleError(err, idiomaAtual(get));
      console.warn("Erro ao curar:", motivo);
      get().addLog(motivo, get().currentTurnPlayerId);
    }
  }
}
};
