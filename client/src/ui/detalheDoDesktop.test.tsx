/** @vitest-environment jsdom */
import { render } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { CardDetailsUI } from './CardDetailsUI';
import { useGameStore } from '../store/gameStore';
import type { Unit } from 'shared';

/**
 * O PAINEL DE DETALHE NÃO PISCA MAIS NO DESKTOP.
 *
 * Ele lia só `selectedHex`/`selectedCard`, e TODA ação do jogo limpa os dois:
 * `attemptAttack`, `attemptMove`, `attemptHeal` e `attemptPlayCard` fazem
 * `set({ selectedHex: null })` quando a jogada entra no estado. Medido no
 * navegador, em três cliques: escolher a peça acende a carta dela, o clique
 * que ATACA apaga o painel, e o clique seguinte no inimigo — que a pessoa dá
 * porque o vazio parece "não pegou" — acende a carta DO INIMIGO. Os dois
 * relatos de quem estava jogando ("a carta fica aparecendo e sumindo" e "não
 * preciso ver a carta do inimigo, só cliquei nele para atacar") eram o mesmo
 * defeito pelas duas pontas.
 *
 * A memória é `ultimoDetalhe`: a última PEÇA ou CARTA que o jogador escolheu,
 * guardada como REFERÊNCIA. Por isso os testes de vida nova e de peça morta
 * abaixo — um retrato guardado mostraria a vida de antes do golpe e deixaria
 * cadáver em cartaz.
 */

const PECA: Unit = {
  id: 'u1', playerId: 'p1', cardId: 'unit_arqueiro', unitClass: 'Arqueiro',
  hp: 4, maxHp: 4, attack: 2, buffs: [], position: { q: 0, r: 0, s: 0 },
  canMove: true, canAttack: true, summoningSickness: false,
  roundsInField: 1, abilityCooldown: 0,
};

/** Finge o tamanho da janela e avisa quem ouve o `resize`. */
function janela(largura: number) {
  Object.defineProperty(window, 'innerWidth', { value: largura, configurable: true });
  window.dispatchEvent(new Event('resize'));
}

/** O que a coluna está mostrando, pelo atributo que o nó publica. */
const origem = (c: HTMLElement) => c.querySelector('[data-painel]')?.getAttribute('data-painel') ?? null;
const texto = (c: HTMLElement) => c.textContent ?? '';

beforeEach(() => {
  useGameStore.setState({
    boardUnits: { u1: { ...PECA } },
    selectedHex: null, selectedCard: null, ultimoDetalhe: null,
    isInspectMode: false, sandboxMode: false, currentTurnPlayerId: 'p1',
  });
});

describe('no desktop o painel guarda a última escolha do jogador', () => {
  it('escolher a peça diz SELEÇÃO, e sobra o nome dela', () => {
    janela(1280);
    useGameStore.getState().setSelectedHex({ q: 0, r: 0, s: 0 });
    const { container } = render(<CardDetailsUI />);
    expect(origem(container)).toBe('selecao');
  });

  it('a AÇÃO limpa a seleção e o painel CONTINUA na mesma peça', () => {
    janela(1280);
    useGameStore.getState().setSelectedHex({ q: 0, r: 0, s: 0 });
    const { container, rerender } = render(<CardDetailsUI />);
    const antes = texto(container);

    // Exatamente o que `attemptAttack` faz quando a jogada entra no estado:
    // `set` direto, sem passar pelo setter — é por isso que a memória
    // sobrevive ao ataque e some no ✕.
    useGameStore.setState({ selectedHex: null });
    rerender(<CardDetailsUI />);

    expect(origem(container)).toBe('memoria');
    expect(texto(container)).toBe(antes);
  });

  it('a memória relê o tabuleiro: a vida mostrada é a de AGORA', () => {
    janela(1280);
    useGameStore.getState().setSelectedHex({ q: 0, r: 0, s: 0 });
    const { container, rerender } = render(<CardDetailsUI />);
    expect(texto(container)).toContain('4');

    useGameStore.setState({ selectedHex: null, boardUnits: { u1: { ...PECA, hp: 1 } } });
    rerender(<CardDetailsUI />);

    expect(origem(container)).toBe('memoria');
    expect(texto(container)).toContain('1');
  });

  it('peça que morreu cai fora sozinha — nada de cadáver em cartaz', () => {
    janela(1280);
    useGameStore.getState().setSelectedHex({ q: 0, r: 0, s: 0 });
    const { container, rerender } = render(<CardDetailsUI />);

    useGameStore.setState({ selectedHex: null, boardUnits: {} });
    rerender(<CardDetailsUI />);

    expect(origem(container)).toBeNull();
    expect(container.querySelector('.z-40')).toBeNull();
  });

  it('carta da mão também fica, e some quando a carta é largada', () => {
    janela(1280);
    useGameStore.getState().setSelectedCard('spl_bencao');
    const { container, rerender } = render(<CardDetailsUI />);
    expect(origem(container)).toBe('selecao');

    useGameStore.setState({ selectedCard: null });
    rerender(<CardDetailsUI />);
    expect(origem(container)).toBe('memoria');

    // O ✕ e o Escape passam pelos SETTERS, e setter limpa a memória: toda
    // seleção precisa de saída (§4).
    useGameStore.getState().setSelectedCard(null);
    rerender(<CardDetailsUI />);
    expect(origem(container)).toBeNull();
  });

  it('o ✕ / Escape na peça limpa a memória junto', () => {
    janela(1280);
    useGameStore.getState().setSelectedHex({ q: 0, r: 0, s: 0 });
    const { container, rerender } = render(<CardDetailsUI />);

    useGameStore.getState().setSelectedHex(null);
    rerender(<CardDetailsUI />);

    expect(useGameStore.getState().ultimoDetalhe).toBeNull();
    expect(origem(container)).toBeNull();
  });

  it('casa VAZIA não vira memória: não há carta nenhuma para guardar', () => {
    janela(1280);
    useGameStore.getState().setSelectedHex({ q: 2, r: -2, s: 0 });
    expect(useGameStore.getState().ultimoDetalhe).toBeNull();
  });
});

describe('no celular a memória não aparece: lá o espaço é o problema', () => {
  it('sem nada escolhido, a barra some — mesmo havendo memória', () => {
    janela(390);
    useGameStore.getState().setSelectedHex({ q: 0, r: 0, s: 0 });
    const { container, rerender } = render(<CardDetailsUI />);
    expect(container.querySelector('[data-detalhe]')).not.toBeNull();

    useGameStore.setState({ selectedHex: null });
    rerender(<CardDetailsUI />);

    expect(useGameStore.getState().ultimoDetalhe).not.toBeNull();
    expect(container.querySelector('[data-detalhe]')).toBeNull();
  });
});

/**
 * O FEEDBACK É DO MENU, NÃO DA PARTIDA.
 *
 * Havia um "Feedback Beta" flutuando no canto da tela DURANTE o jogo, e ele
 * ainda escorregava 336px para a direita quando o painel de detalhe abria na
 * mesma coluna — movimento sem informação nenhuma, em cima de um botão que
 * ninguém aperta no meio de um turno. O link continua onde a pessoa está
 * entre partidas: no alto do menu no desktop, debaixo de "Como jogar" no
 * celular.
 *
 * A varredura é de FONTE porque o `App` não se monta em jsdom (ele puxa
 * Firebase, áudio e o relógio), e o que importa aqui é onde o link mora.
 */
describe('o link de feedback mora no menu, não dentro da partida', () => {
  const app = Object.values(
    import.meta.glob('../App.tsx', { query: '?raw', import: 'default', eager: true }),
  )[0] as string;
  const menu = Object.values(
    import.meta.glob('./MainMenu.tsx', { query: '?raw', import: 'default', eager: true }),
  )[0] as string;

  it('o `App` não abre mais o formulário', () => {
    expect(app).not.toContain('forms.gle');
  });

  it('o menu abre, e nos DOIS tamanhos de tela', () => {
    expect(menu).toContain('forms.gle');
    // Uma chamada para o desktop (barra de cima) e outra para o celular
    // (debaixo de "Como jogar"): a do desktop é `hidden md:flex` e some no
    // telefone, então sem a segunda o link sumia justamente de quem mais
    // tende a relatar defeito.
    expect(menu.match(/linkDeFeedback/g)?.length).toBeGreaterThanOrEqual(3);
  });
});
