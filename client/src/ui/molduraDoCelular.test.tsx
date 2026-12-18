/** @vitest-environment jsdom */
import { render } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { BotaoFlutuante } from './BotaoFlutuante';
import { CardDetailsUI } from './CardDetailsUI';
import { useGameStore } from '../store/gameStore';

/**
 * A moldura no CELULAR.
 *
 * Três defeitos vieram de uma vez, por relato de quem estava jogando no
 * telefone, e os três são a mesma forma: a MESMA propriedade escrita em dois
 * lugares, com um dos dois vencendo em silêncio.
 *
 *  1. `BotaoFlutuante` escrevia `display: 'flex'` no `style`, e estilo inline
 *     ganha de classe: o `hidden md:flex` de quem chamava era letra morta, e
 *     o botão de ATALHOS — que é de TECLADO — aparecia no celular em cima da
 *     primeira carta da mão.
 *  2. `CardDetailsUI` tinha `relative` e `fixed` na mesma lista de classes.
 *     Vencia o `relative`, então `top-1/2 -translate-y-1/2` passava a contar
 *     da posição estática e o painel nascia metade fora da tela.
 *  3. A coluna de botões flutuantes começava a 100px do fundo, e a carta tem
 *     131px de altura: a lupa comia o topo da última carta.
 *
 * Os dois primeiros têm teste aqui. O terceiro é geometria de tela, e quem o
 * cobre é `npm run cliques`, que pergunta ao navegador — jsdom não faz layout.
 */

/** Finge uma janela de celular e avisa quem ouve o `resize`. */
function janela(largura: number) {
  Object.defineProperty(window, 'innerWidth', { value: largura, configurable: true });
  window.dispatchEvent(new Event('resize'));
}
describe('o display do botão flutuante sai na classe, não no style', () => {
  it('não escreve display inline, senão a classe de quem chama morre', () => {
    const { container } = render(<BotaoFlutuante>x</BotaoFlutuante>);
    const botao = container.querySelector('button')!;
    expect(botao.style.display).toBe('');
  });

  it('deixa passar a classe de quem chama, inclusive a que esconde', () => {
    const { container } = render(
      <BotaoFlutuante className="hidden md:flex">x</BotaoFlutuante>,
    );
    const botao = container.querySelector('button')!;
    expect(botao.className).toContain('hidden');
    expect(botao.className).toContain('md:flex');
  });

  it('a base é `flex`: numa folha do Tailwind `hidden` vence `flex` e perde para `inline-flex`', () => {
    const { container } = render(<BotaoFlutuante>x</BotaoFlutuante>);
    const classes = container.querySelector('button')!.className.split(/\s+/);
    expect(classes).toContain('flex');
    expect(classes).not.toContain('inline-flex');
  });
});

describe('o log conta a repetição em vez de empilhar cópias', () => {
  beforeEach(() => {
    useGameStore.setState({ logs: [] });
  });

  it('a mesma linha seguida vira uma só, com o contador', () => {
    const { addLog } = useGameStore.getState();
    addLog('Mana insuficiente.', 'p1');
    addLog('Mana insuficiente.', 'p1');
    addLog('Mana insuficiente.', 'p1');

    const logs = useGameStore.getState().logs;
    expect(logs).toHaveLength(1);
    expect(logs[0].vezes).toBe(3);
    expect(logs[0].message).toBe('Mana insuficiente.');
  });

  it('linha diferente abre entrada nova', () => {
    const { addLog } = useGameStore.getState();
    addLog('Mana insuficiente.', 'p1');
    addLog('O Lanceiro avançou.', 'p1');
    addLog('Mana insuficiente.', 'p1');

    const logs = useGameStore.getState().logs;
    expect(logs).toHaveLength(3);
    expect(logs.every(l => l.vezes === 1)).toBe(true);
  });

  it('a mesma linha de DONOS diferentes não se funde', () => {
    const { addLog } = useGameStore.getState();
    addLog('Turno encerrado.', 'p1');
    addLog('Turno encerrado.', 'p2');

    const logs = useGameStore.getState().logs;
    expect(logs).toHaveLength(2);
    expect(logs.map(l => l.playerId)).toEqual(['p1', 'p2']);
  });

  it('o id da linha é de contador, não sorteado: `key` repetida some do React', () => {
    const { addLog } = useGameStore.getState();
    addLog('a', 'p1');
    addLog('b', 'p1');
    const ids = useGameStore.getState().logs.map(l => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every(id => /^log\d+$/.test(id))).toBe(true);
  });
});

describe('o painel de detalhe não escreve position duas vezes', () => {
  beforeEach(() => {
    useGameStore.setState({
      selectedCard: 'spl_bencao',
      selectedHex: null,
      isCardDetailsExpanded: false,
      currentTurnPlayerId: 'p1',
    });
  });

  const invólucro = (container: HTMLElement) =>
    container.querySelector('.z-40')!.className;

  it('no celular é `fixed`, e `relative` não aparece junto', () => {
    janela(390);
    const { container } = render(<CardDetailsUI />);
    const classes = invólucro(container).split(/\s+/);
    expect(classes).toContain('fixed');
    expect(classes).not.toContain('relative');
  });

  it('no desktop é `relative`, e `fixed` não aparece junto', () => {
    janela(1280);
    const { container } = render(<CardDetailsUI />);
    const classes = invólucro(container).split(/\s+/);
    expect(classes).toContain('relative');
    expect(classes).not.toContain('fixed');
  });
});

/**
 * O painel NÃO MORA MAIS NO MEIO DA TELA no celular.
 *
 * Ele ficava `fixed left-0 top-1/2`, 240px numa tela de 390 — e é onde o
 * tabuleiro está. Medido no navegador, ao escolher o Rei as TRÊS casas de
 * destino ficavam cobertas e `elementFromPoint` devolvia o painel nas três:
 * não era tapar, era comer o clique.
 *
 * O que o tira dali é um FATO do layout: o `App` esconde a mão sempre que há
 * casa ou carta escolhida, que é exatamente quando este painel tem o que
 * mostrar. Então os 156px reservados embaixo estão livres toda vez que ele
 * aparece. jsdom não faz layout — o que dá para cobrar aqui é a ÂNCORA; a
 * geometria quem mede é o navegador.
 */
describe('no celular o detalhe nasce na faixa da mão, recolhido', () => {
  beforeEach(() => {
    useGameStore.setState({
      selectedCard: 'spl_bencao',
      selectedHex: null,
      isCardDetailsExpanded: false,
      currentTurnPlayerId: 'p1',
    });
  });

  it('ancora embaixo, nunca no meio da tela', () => {
    janela(390);
    const { container } = render(<CardDetailsUI />);
    const classes = container.querySelector('.z-40')!.className.split(/\s+/);
    expect(classes).toContain('bottom-0');
    // `top-1/2` + `-translate-y-1/2` era a âncora antiga, no meio do
    // tabuleiro. Voltar a ela é o defeito voltando.
    expect(classes).not.toContain('top-1/2');
    expect(classes).not.toContain('-translate-y-1/2');
  });

  it('começa RECOLHIDO: a carta inteira é escolha, não o padrão', () => {
    janela(390);
    const { container } = render(<CardDetailsUI />);
    expect(container.querySelector('[data-detalhe]')!.getAttribute('data-detalhe')).toBe('barra');
  });

  it('abrir e fechar é o mesmo interruptor da lupa', () => {
    janela(390);
    const { container, rerender } = render(<CardDetailsUI />);
    useGameStore.getState().toggleCardDetails();
    rerender(<CardDetailsUI />);
    expect(container.querySelector('[data-detalhe]')!.getAttribute('data-detalhe')).toBe('aberto');
    useGameStore.getState().toggleCardDetails();
    rerender(<CardDetailsUI />);
    expect(container.querySelector('[data-detalhe]')!.getAttribute('data-detalhe')).toBe('barra');
  });

  it('no desktop não há barra nenhuma: lá a coluna da esquerda é vazia', () => {
    janela(1280);
    const { container } = render(<CardDetailsUI />);
    expect(container.querySelector('[data-detalhe]')).toBeNull();
  });
});
