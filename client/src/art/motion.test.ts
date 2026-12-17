import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURACAO, ORCAMENTO, SUAVIZACAO, tempo, ANIMACOES_LIGADAS } from './motion';

/**
 * O ORÇAMENTO DA §9, COBRADO.
 *
 * O jogo já teve dezoito ritmos: a investida levava 1,6s, o ataque simples
 * 0,7s, e o turno da IA 12–16s de parede — tempo de DESENHO, nunca de cálculo.
 * Estes testes existem para que um efeito novo não cresça "só mais 100ms" sem
 * ninguém ver.
 */
describe('orçamento de animação', () => {
  it('ataque, morte e feitiço cabem no orçamento declarado', () => {
    expect(DURACAO.ataque).toBeLessThanOrEqual(ORCAMENTO.ataque);
    expect(DURACAO.morte).toBeLessThanOrEqual(ORCAMENTO.morte);
    expect(DURACAO.feitico).toBeLessThanOrEqual(ORCAMENTO.feitico);
  });

  it('o ataque é a soma exata das suas partes', () => {
    expect(DURACAO.golpe + DURACAO.impacto).toBe(DURACAO.ataque);
  });

  it('nenhuma duração é maior que o feitiço, que é o teto do jogo', () => {
    for (const [nome, ms] of Object.entries(DURACAO)) {
      expect([nome, ms <= DURACAO.feitico]).toEqual([nome, true]);
      expect([nome, ms > 0]).toEqual([nome, true]);
    }
  });

  it('as três curvas são cúbicas de Bézier válidas', () => {
    for (const [nome, curva] of Object.entries(SUAVIZACAO)) {
      expect([nome, curva.length]).toEqual([nome, 4]);
      // os dois x de controle vivem em [0,1]; os y podem passar (overshoot)
      expect([nome, curva[0] >= 0 && curva[0] <= 1]).toEqual([nome, true]);
      expect([nome, curva[2] >= 0 && curva[2] <= 1]).toEqual([nome, true]);
    }
  });

  it('`tempo` devolve segundos, e zero com a animação desligada', () => {
    expect(tempo(250)).toBe(ANIMACOES_LIGADAS ? 0.25 : 0);
  });
});

/**
 * A PREFERÊNCIA DO SISTEMA, NAS DUAS METADES.
 *
 * `index.css` zera `animation` e `transition` sob `prefers-reduced-motion`, e
 * isso cobre só o que o CSS controla. Baque, corte, projétil, conjuração e a
 * queda do corpo são framer-motion: animam estilo inline por JS e passam por
 * baixo de qualquer media query. Quem fecha a outra metade é o
 * `MotionConfig reducedMotion="user"` na raiz — por isso ele é cobrado aqui, e
 * não deixado ao olho de quem lê o `main.tsx` da próxima vez.
 */
describe('prefers-reduced-motion', () => {
  const main = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../main.tsx'), 'utf8');

  it('a raiz envolve o app num MotionConfig que obedece ao sistema', () => {
    expect(main).toMatch(/import \{ MotionConfig \} from 'framer-motion'/);
    expect(main).toMatch(/<MotionConfig reducedMotion="user">/);
    // e o App mora DENTRO dele, não ao lado
    const i = main.indexOf('<MotionConfig');
    const j = main.indexOf('<App />');
    const k = main.indexOf('</MotionConfig>');
    expect([i >= 0 && i < j, j < k]).toEqual([true, true]);
  });
});
