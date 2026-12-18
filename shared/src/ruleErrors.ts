/**
 * Recusas de regra como CÓDIGO, não como frase.
 *
 * O motor sempre recusou jogada inválida com `throw new Error("texto")`, e o
 * texto era quase todo em inglês cru. Enquanto a recusa morria num
 * `console.warn` isso não aparecia para ninguém. Desde que ela passou a ir para
 * o log de combate, um jogador em português lia "This unit already moved this
 * turn." no meio de um log traduzido.
 *
 * Traduzir no ponto do `throw` não resolve: o motor roda também fora do
 * navegador (Node, e um dia a Cloud Function da dívida 1), onde não existe
 * idioma de sessão. Então o motor emite CÓDIGO e quem mostra é que traduz —
 * `translateRuleError(err, lang)`.
 *
 * `RuleError.message` continua sendo a frase em inglês, de propósito: é o que
 * aparece em `console.warn`, em pilha de erro e nos testes que casam por texto.
 */

export type RuleCode = keyof typeof RULE_MESSAGES;

/** Valores interpolados na mensagem (`{n}` vira `params.n`). */
export type RuleParams = Record<string, string | number>;

export class RuleError extends Error {
  readonly code: RuleCode;
  readonly params: RuleParams;

  constructor(code: RuleCode, params: RuleParams = {}) {
    super(fill(RULE_MESSAGES[code].en, params));
    this.name = 'RuleError';
    this.code = code;
    this.params = params;
  }
}

function fill(template: string, params: RuleParams): string {
  return template.replace(/\{(\w+)\}/g, (todo, chave) =>
    chave in params ? String(params[chave]) : todo
  );
}

/**
 * Frase da recusa no idioma pedido.
 *
 * Aceita qualquer erro: o que não for `RuleError` devolve a própria mensagem,
 * para que um `throw` ainda não convertido apareça do mesmo jeito em vez de
 * sumir. É assim que a conversão pôde ser incremental.
 */
export function translateRuleError(err: unknown, lang: 'en' | 'pt' = 'en'): string {
  if (err instanceof RuleError) {
    const entry = RULE_MESSAGES[err.code];
    if (entry) return fill(lang === 'pt' ? entry.pt : entry.en, err.params);
  }
  if (err instanceof Error) return err.message;
  return String(err);
}

/** Todo código precisa das duas línguas — há teste. */
export const RULE_MESSAGES = {
  // ── Turno e recursos ──
  not_your_turn: { en: 'Not your turn.', pt: 'Não é o seu turno.' },
  unknown_player: { en: 'Unknown player.', pt: 'Jogador desconhecido.' },
  not_enough_mana: { en: 'Not enough mana.', pt: 'Mana insuficiente.' },
  not_enough_mana_ability: { en: 'Not enough mana for special ability.', pt: 'Mana insuficiente para a habilidade especial.' },
  already_offered: { en: 'You already made an offering this turn.', pt: 'Você já fez uma oferenda neste turno.' },
  card_not_in_hand: { en: 'Card not in hand.', pt: 'Essa carta não está na sua mão.' },
  invalid_card: { en: 'Invalid card.', pt: 'Carta inválida.' },
  nothing_to_discard: { en: 'Nothing to discard right now.', pt: 'Não há nada para descartar agora.' },

  // ── Estado da unidade ──
  invalid_unit_or_turn: { en: 'Invalid unit or not your turn.', pt: 'Unidade inválida, ou não é o seu turno.' },
  invalid_units: { en: 'Invalid units.', pt: 'Unidades inválidas.' },
  invalid_attack: { en: 'Invalid attack action.', pt: 'Ataque inválido.' },
  already_moved: { en: 'This unit already moved this turn.', pt: 'Esta unidade já se moveu neste turno.' },
  already_attacked: { en: 'This unit already attacked.', pt: 'Esta unidade já atacou neste turno.' },
  already_acted: { en: 'This unit already acted this turn.', pt: 'Esta unidade já agiu neste turno.' },
  summoning_sickness: { en: 'Unit has summoning sickness.', pt: 'Unidade está com enjoo de invocação.' },
  stunned: { en: 'Unit is stunned!', pt: 'Unidade atordoada!' },
  rooted: { en: 'Unit is rooted!', pt: 'Unidade enraizada!' },
  rooted_no_impact: { en: 'Rooted unit: Cannot use impact abilities.', pt: 'Unidade enraizada: não pode usar habilidades de impacto.' },
  ability_on_cooldown: { en: 'Ability on cooldown.', pt: 'Habilidade em recarga.' },
  structure_cannot_move: { en: 'Structures cannot move.', pt: 'Estruturas não se movem.' },
  structure_cannot_attack: { en: 'Structures cannot attack.', pt: 'Estruturas não atacam.' },

  // ── Tabuleiro ──
  out_of_board: { en: 'Destination out of board bounds!', pt: 'Destino fora do tabuleiro!' },
  hex_occupied: { en: 'Hexagon occupied!', pt: 'Hexágono ocupado!' },
  path_blocked: { en: 'Path blocked!', pt: 'Caminho bloqueado!' },
  trajectory_blocked: { en: 'Trajectory blocked!', pt: 'Trajetória bloqueada!' },

  // ── Movimento por classe ──
  king_move_max: { en: 'King only moves up to {n} hex(es).', pt: 'O Rei move até {n} hexágono(s).' },
  archer_move_max: { en: 'Archer moves up to {n} hex(es).', pt: 'O Arqueiro move até {n} hexágono(s).' },
  cleric_move_max: { en: 'Cleric moves up to {n} hex(es).', pt: 'O Clérigo move até {n} hexágono(s).' },
  alchemist_move_max: { en: 'Alchemist moves up to {n} hex(es).', pt: 'O Alquimista move até {n} hexágono(s).' },
  knight_straight_line: { en: 'Knight marches in a straight line.', pt: 'O Cavaleiro marcha em linha reta.' },
  knight_move_max: { en: 'Knight marches up to {n} hex(es).', pt: 'O Cavaleiro marcha até {n} hexágono(s).' },
  lancer_forward_back: { en: 'Lancer: 1 hex up or down the column, or 1 hex forward on a diagonal.', pt: 'Lanceiro: 1 hexágono na coluna, ou 1 na diagonal — mas a diagonal só para a frente.' },
  archer_diagonal_only: { en: 'Archer moves only diagonally.', pt: 'O Arqueiro só se move na diagonal.' },
  assassin_move_one: { en: 'Assassin (Normal): Moves only 1 hex.', pt: 'Assassino (normal): move apenas 1 hexágono.' },

  // ── Ataque por classe ──
  king_attack_adjacent: { en: 'King only attacks adjacent hexes.', pt: 'O Rei só ataca hexágonos vizinhos.' },
  knight_attack_adjacent: { en: 'Knight only attacks adjacent hexes.', pt: 'O Cavaleiro só ataca hexágonos vizinhos.' },
  assassin_attack_adjacent: { en: 'Assassin (Normal): Attacks only adjacent hexes.', pt: 'Assassino (normal): só ataca hexágonos vizinhos.' },
  lancer_range: { en: 'Lancer: Maximum range 2.', pt: 'Lanceiro: alcance máximo de 2.' },
  lancer_vertical_line: { en: 'Lancer: Attacks only along the 4 diagonals.', pt: 'Lanceiro: só ataca nas 4 diagonais.' },
  archer_range: { en: 'Archer: Range 3.', pt: 'Arqueiro: alcance 3.' },
  alchemist_range: { en: 'Alchemist: Range 3.', pt: 'Alquimista: alcance 3.' },
  cleric_range: { en: 'Cleric: Range 1.', pt: 'Clérigo: alcance 1.' },
  immune_ranged_fog: { en: 'Target immune to ranged attacks (Fog).', pt: 'Alvo imune a ataques à distância (Névoa).' },
  taunt_must_attack: { en: 'Taunt: you must attack the unit that is taunting.', pt: 'Provocar: você deve atacar a unidade que está provocando.' },

  // ── Habilidades especiais ──
  charge_straight_line: { en: 'Iron Charge must be in a straight line up to 3 hexes away.', pt: 'Investida de Ferro: em linha reta, até 3 hexágonos.' },
  charge_landing_occupied: { en: 'Charge landing spot is occupied!', pt: 'A casa de chegada da investida está ocupada!' },
  special_needs_full_turn: { en: 'Iron Charge takes the whole turn: either move and attack, or charge.', pt: 'A Investida custa o turno inteiro: ou anda e ataca, ou investe.' },
  leap_diagonal: { en: 'Ethereal Shift: Requires destination 2 diagonal hexes away.', pt: 'Deslocamento Etéreo: requer destino a 2 hexágonos na diagonal.' },

  // ── Cura e conversão ──
  only_cleric_heals: { en: 'Only Clerics can heal.', pt: 'Só o Clérigo pode curar.' },
  only_cleric_converts: { en: 'Only Clerics can convert.', pt: 'Só o Clérigo pode converter.' },
  heal_allies_only: { en: 'You can only heal allied units.', pt: 'Você só pode curar unidades aliadas.' },
  heal_out_of_range: { en: 'Target out of range to heal.', pt: 'Alvo fora do alcance da cura.' },
  cleric_self_heal: { en: 'The Cleric cannot heal itself.', pt: 'O Clérigo não pode curar a si mesmo.' },
  convert_out_of_range: { en: 'Conversion: Target must be in range.', pt: 'Conversão: o alvo precisa estar ao alcance.' },
  convert_allies: { en: 'Cannot convert allies.', pt: 'Não dá para converter aliados.' },
  convert_king: { en: 'The King cannot be converted.', pt: 'O Rei não pode ser convertido.' },
  convert_steed_immune: { en: 'Knight with Steed is immune to conversion.', pt: 'Cavaleiro com Corcel é imune a conversão.' },

  // ── Invocação ──
  summon_outside_board: { en: 'Cannot summon outside the board!', pt: 'Não dá para invocar fora do tabuleiro.' },
  summon_near_king: { en: 'Units must be summoned on a hex adjacent to your King.', pt: 'Invocação só em casa vizinha ao seu Rei.' },
  summon_hex_occupied: { en: 'Hexagon already occupied.', pt: 'Essa casa já está ocupada.' },

  // ── Artefatos ──
  artifact_select_unit: { en: 'Select a unit to equip.', pt: 'Escolha uma unidade para equipar.' },
  artifact_ally_only: { en: 'Must equip on an allied unit.', pt: 'O artefato só vai em unidade aliada.' },
  artifact_duplicate: { en: 'This unit already carries this artifact.', pt: 'Esta unidade já está equipada com este artefato.' },
  artifact_limit: { en: 'Limit of {n} artifacts per unit reached.', pt: 'Limite de {n} artefatos por unidade atingido.' },

  // ── Feitiços ──
  spell_invalid_target: { en: 'Invalid target for this spell.', pt: 'Alvo inválido para este feitiço.' },
  spell_unknown: { en: 'Unknown spell: {id}', pt: 'Feitiço desconhecido: {id}' },
  spell_select_ally: { en: 'Select an ally for this spell.', pt: 'Escolha um aliado para este feitiço.' },
  spell_select_enemy: { en: 'Select an enemy for this spell.', pt: 'Escolha um inimigo para este feitiço.' },
  lightning_invalid_target: { en: 'Invalid target for Chain Lightning.', pt: 'Alvo inválido para a Cadeia de Relâmpagos.' },
  lightning_out_of_range: { en: 'Target out of range (max {n} hexes from the King).', pt: 'Alvo fora de alcance (máx {n} hexágonos do Rei).' },
  transfusion_invalid_target: { en: 'Invalid target for Shadow Transfusion (select who will lose HP).', pt: 'Alvo inválido para a Transfusão Sombria (escolha quem perde HP).' },
  transfusion_needs_king: { en: 'The King must be on the board to use Transfusion.', pt: 'O Rei precisa estar no tabuleiro para a Transfusão.' },
  transfusion_king_adjacent: { en: 'The King must be adjacent to the target to perform the transfusion.', pt: 'O Rei precisa estar vizinho ao alvo para a transfusão.' },
  wall_needs_space: { en: 'The Wall requires adjacent empty spaces.', pt: 'A Muralha precisa de casas vazias vizinhas.' },
} as const satisfies Record<string, { en: string; pt: string }>;
