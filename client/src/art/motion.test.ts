import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURACAO, ORCAMENTO, SUAVIZACAO, tempo, ANIMACOES_LIGADAS, LENTIDAO, dur } from './motion';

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

/**
 * NÚMERO CRU DE DURAÇÃO É BUG, E AGORA HÁ VARREDURA.
 *
 * A 7.7 puxou ataque e morte para o orçamento e deixou DOIS caminhos de fora:
 * o do feitiço, com dez `animationDuration = 800` / `= 1000` escritos à mão
 * dentro de `attemptPlayCard`, e o da cura, com dois `600` para um
 * `@keyframes` que dura 300ms. O teste acima não os via porque eles não
 * passavam por `DURACAO` — e o efeito prático era o tabuleiro travado 800 a
 * 1000ms enquanto o desenho acabava em 520.
 *
 * Esta varredura fecha o buraco pela raiz: `setTimeout` com número cravado
 * não existe mais no código do app. Toda espera sai de `DURACAO` (animação,
 * sujeita ao orçamento) ou de `RITMO` (pausa entre ações, que não é desenho).
 */
describe('nenhum prazo escrito à mão', () => {
  // As chaves do glob são relativas a ESTE arquivo (`src/art/`), então
  // `../art/Aro.tsx` volta normalizado como `./Aro.tsx`. Resolver contra o
  // diretório do teste cobre as duas formas.
  const aqui = dirname(fileURLToPath(import.meta.url));
  const arquivos = Object.keys(
    import.meta.glob('../{store,animations,ui,board,hooks,art}/**/*.{ts,tsx}'),
  )
    .map(p => resolve(aqui, p))
    .filter(p => !/\.test\.tsx?$/.test(p));

  /**
   * Os prazos de cada `setTimeout` de um arquivo.
   *
   * Contar parêntese em vez de casar com regex não é preciosismo: o corpo de
   * um `setTimeout` tem vírgulas e parênteses aos montes, e um regex
   * preguiçoso acha o primeiro `, 60000)` do arquivo INTEIRO — inclusive o de
   * uma divisão por minuto trinta linhas abaixo. A primeira versão desta rede
   * acusou seis prazos, e três eram invenção dela.
   */
  function prazosDe(fonte: string): string[] {
    const prazos: string[] = [];
    for (let i = fonte.indexOf('setTimeout('); i >= 0; i = fonte.indexOf('setTimeout(', i + 1)) {
      let nivel = 0;
      let virgula = -1;
      for (let j = i + 'setTimeout'.length; j < fonte.length; j++) {
        const c = fonte[j];
        if (c === '(' || c === '[' || c === '{') nivel++;
        else if (c === ')' || c === ']' || c === '}') {
          nivel--;
          if (nivel === 0) {
            if (virgula > 0) prazos.push(fonte.slice(virgula + 1, j).trim());
            break;
          }
        } else if (c === ',' && nivel === 1) virgula = j;
      }
    }
    return prazos;
  }

  it('todo setTimeout do app recebe uma duração nomeada', () => {
    const cravados: string[] = [];
    for (const arquivo of arquivos) {
      for (const prazo of prazosDe(readFileSync(arquivo, 'utf8'))) {
        // Nome, chamada ou expressão: tudo serve, menos número solto.
        if (/^\d+$/.test(prazo)) cravados.push(`${arquivo.split('/src/')[1]}: ${prazo}`);
      }
    }
    expect(cravados).toEqual([]);
  });

  it('a varredura lê o prazo certo, e não o primeiro número que aparecer', () => {
    // A rede tem que falhar quando deve, e só quando deve.
    expect(prazosDe('setTimeout(() => { f(a, 1); }, 800);')).toEqual(['800']);
    expect(prazosDe('setTimeout(() => g(), dur(DURACAO.morte));')).toEqual(['dur(DURACAO.morte)']);
    expect(prazosDe('setTimeout(h, RITMO.autoPass);\nconst m = x / 60000;')).toEqual(['RITMO.autoPass']);
  });
});

/**
 * A CÂMERA LENTA É LENTE, NÃO DECISÃO DE PROJETO.
 *
 * `dur()` multiplica; `DURACAO` não muda. Se a lente mexesse na tabela, o
 * orçamento acima passaria a medir a lente em vez do jogo.
 */
describe('câmera lenta', () => {
  it('fora do navegador o fator é 1, e `dur` é identidade', () => {
    expect(LENTIDAO).toBe(1);
    expect(dur(250)).toBe(250);
  });

  it('a tabela de durações não é afetada pela lente', () => {
    expect(DURACAO.ataque).toBe(ORCAMENTO.ataque);
  });
});
