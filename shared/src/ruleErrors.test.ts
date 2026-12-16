import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleError, RULE_MESSAGES, translateRuleError } from './ruleErrors';
import { moveTo, attack, playCard } from './gameEngine';
import { makeState, makeUnit, hex } from './testUtils';

const AQUI = dirname(fileURLToPath(import.meta.url));
const MOTOR = ['gameEngine.ts', 'unitBehaviors.ts', 'spellHandlers.ts'];
const fonte = (arquivo: string) => readFileSync(join(AQUI, arquivo), 'utf8');

describe('tabela de recusas', () => {
  it('todo código tem as duas línguas, e não é a mesma frase copiada', () => {
    for (const [code, msg] of Object.entries(RULE_MESSAGES)) {
      expect(msg.en.trim(), code).not.toBe('');
      expect(msg.pt.trim(), code).not.toBe('');
      expect(msg.pt, `${code} não foi traduzido`).not.toBe(msg.en);
    }
  });

  it('os dois idiomas usam os MESMOS campos interpolados', () => {
    // `{n}` só em inglês significaria número sumindo na tradução.
    const campos = (t: string) => (t.match(/\{(\w+)\}/g) ?? []).sort().join(',');
    for (const [code, msg] of Object.entries(RULE_MESSAGES)) {
      expect(campos(msg.pt), code).toBe(campos(msg.en));
    }
  });

  it('interpola o valor em vez de imprimir o molde', () => {
    const err = new RuleError('archer_move_max', { n: 2 });
    expect(translateRuleError(err, 'pt')).toContain('2');
    expect(translateRuleError(err, 'pt')).not.toContain('{n}');
    expect(translateRuleError(err, 'en')).toContain('2');
  });

  it('a mensagem crua continua em inglês, para console e pilha', () => {
    expect(new RuleError('already_moved').message).toBe(RULE_MESSAGES.already_moved.en);
  });

  it('erro que não é de regra passa reto, em vez de sumir', () => {
    expect(translateRuleError(new Error('estourou outra coisa'), 'pt')).toBe('estourou outra coisa');
    expect(translateRuleError('string solta', 'pt')).toBe('string solta');
  });
});

describe('o motor não fabrica mais frase solta', () => {
  it('nenhum `throw new Error` sobrou nos arquivos de regra', () => {
    // Guarda de regressão: `throw new Error("texto")` volta a vazar inglês para
    // o log do jogador. Recusa de regra é `RuleError` com código.
    const vazamentos: string[] = [];
    for (const arquivo of MOTOR) {
      const linhas = fonte(arquivo).split('\n');
      linhas.forEach((linha, i) => {
        if (linha.includes('throw new Error(')) vazamentos.push(`${arquivo}:${i + 1}`);
      });
    }
    expect(vazamentos).toEqual([]);
  });

  it('todo código da tabela é usado de verdade por algum arquivo de regra', () => {
    const tudo = MOTOR.map(fonte).join('\n');
    const orfaos = Object.keys(RULE_MESSAGES).filter(code => !tudo.includes(`'${code}'`));
    expect(orfaos).toEqual([]);
  });
});

describe('recusa de verdade, ponta a ponta', () => {
  const estado = () => makeState([
    makeUnit({ id: 'arq', playerId: 'p1', unitClass: 'Arqueiro', position: hex(0, 0) }),
    makeUnit({ id: 'longe', playerId: 'p2', position: hex(-3, 3) }),
    makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: hex(1, 0) }),
  ]);

  function recusa(fn: () => unknown) {
    try { fn(); } catch (err) { return err; }
    throw new Error('deveria ter sido recusado');
  }

  it('movimento longe demais devolve código e frase traduzida', () => {
    const err = recusa(() => moveTo(estado(), 'arq', hex(3, -3), false));
    expect(err).toBeInstanceOf(RuleError);
    expect(translateRuleError(err, 'pt')).not.toBe(translateRuleError(err, 'en'));
    expect(translateRuleError(err, 'pt')).toMatch(/[áâãàéêíóôõúç]|hexágono|Arqueiro/i);
  });

  it('ataque corpo a corpo longe demais também', () => {
    const err = recusa(() => attack(estado(), 'cav', 'longe', false));
    expect(err).toBeInstanceOf(RuleError);
    expect((err as RuleError).code).toBe('knight_attack_adjacent');
  });

  it('carta fora da mão também', () => {
    const err = recusa(() => playCard(estado(), 'p1', 'spl_raio', hex(0, 1)));
    expect(err).toBeInstanceOf(RuleError);
    expect((err as RuleError).code).toBe('card_not_in_hand');
  });
});
