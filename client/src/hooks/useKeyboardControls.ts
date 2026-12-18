import { useEffect, useRef } from 'react';
import type { HexCoordinates } from 'shared';
import { useGameStore } from '../store/gameStore';
import { hexNaDirecao, proximaUnidadeAtiva, type Direcao } from '../board/keyboardNav';
import { hexToPixel, generateHexMap } from '../board/HexUtils';
import { BOARD_RADIUS } from 'shared';

const TABULEIRO = generateHexMap(BOARD_RADIUS);

/** Ordem de leitura: de cima para baixo, da esquerda para a direita. */
const ordemDeLeitura = (u: { position: HexCoordinates }) => {
  const p = hexToPixel(u.position);
  return p.y * 10000 + p.x;
};

const SETAS: Record<string, Direcao> = {
  ArrowUp: 'cima', ArrowDown: 'baixo', ArrowLeft: 'esquerda', ArrowRight: 'direita',
  w: 'cima', s: 'baixo', a: 'esquerda', d: 'direita',
};

/**
 * Atalhos de teclado do tabuleiro.
 *
 * A regra que organiza tudo: o teclado NÃO conhece regra de jogo. Ele move um
 * cursor e, no Enter, chama o MESMO `onAtivar` que o clique do mouse chama.
 * Qualquer validação continua acontecendo onde sempre aconteceu — no motor,
 * via wrappers. Um atalho que soubesse o que é movimento legal seria a mesma
 * armadilha do helper de UI que diverge do motor (§3.2).
 *
 * O cursor guarda a ÂNCORA de onde o movimento começou, como um editor de
 * texto: a coluna para quem sobe e desce, a fileira para quem anda de lado.
 * Sem isso o cursor escorrega na diagonal e a seta de volta nunca devolve a
 * casa de origem.
 */
export function useKeyboardControls(onAtivar: (hex: HexCoordinates) => void) {
  // Uma âncora por eixo: x para o movimento vertical, y para o horizontal.
  // Qual das duas é a que importa depende da orientação da grade (de topo
  // chato, são as setas laterais que têm dois candidatos), e manter as duas
  // deixa a navegação certa nas duas orientações.
  const colunaPreferida = useRef<number | null>(null);
  const fileiraPreferida = useRef<number | null>(null);
  const aoAtivar = useRef(onAtivar);
  // Em efeito, não durante o render: o listener é registrado uma vez só e
  // precisa sempre chamar a versão mais nova do callback.
  useEffect(() => { aoAtivar.current = onAtivar; }, [onAtivar]);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      // Enquanto o jogador digita (código de sala, nome), o teclado é dele.
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const store = useGameStore.getState();
      if (store.currentView === 'MENU') return;
      if (store.currentPhase === 'GAME_OVER') return;

      const cursor = store.cursorHex ?? store.selectedHex ?? { q: 0, r: 0, s: 0 };
      const direcao = SETAS[e.key] ?? SETAS[e.key.toLowerCase()];

      if (direcao) {
        e.preventDefault();
        // Uma âncora por EIXO, e cada movimento zera a do outro: a coluna
        // segura quem sobe e desce, a fileira segura quem anda de lado. De
        // topo chato são as setas laterais que têm dois candidatos, então
        // sem a fileira o cursor escorregava na diagonal para a direita e a
        // seta de volta não devolvia a casa de origem.
        const vertical = direcao === 'cima' || direcao === 'baixo';
        const ancoras = vertical ? colunaPreferida : fileiraPreferida;
        (vertical ? fileiraPreferida : colunaPreferida).current = null;
        const ancora = ancoras.current ?? (vertical ? hexToPixel(cursor).x : hexToPixel(cursor).y);
        const destino = hexNaDirecao(cursor, direcao, TABULEIRO, hexToPixel, ancora);
        if (destino) {
          ancoras.current = ancora;
          store.setCursorHex(destino);
        }
        return;
      }

      switch (e.key) {
        // Agir na casa sob o cursor: exatamente o que o clique faz.
        case 'Enter':
        case ' ':
          e.preventDefault();
          aoAtivar.current(cursor);
          return;

        // Próxima unidade que ainda pode agir — a pergunta "quem eu não mexi?".
        case 'Tab': {
          e.preventDefault();
          const meu = store.isPvP ? (store.myRole ?? 'p1') : 'p1';
          const atual = store.selectedHex
            ? Object.values(store.boardUnits).find(u =>
                u.position.q === store.selectedHex!.q && u.position.r === store.selectedHex!.r)?.id ?? null
            : null;
          const proxima = proximaUnidadeAtiva(store.boardUnits, meu, atual, ordemDeLeitura, e.shiftKey ? -1 : 1);
          if (proxima) {
            colunaPreferida.current = null;
            fileiraPreferida.current = null;
            store.setCursorHex(proxima.position);
            store.setSelectedHex(proxima.position);
          }
          return;
        }

        case 'Escape':
          e.preventDefault();
          store.setSelectedCard(null);
          store.setSelectedHex(null);
          return;

        case 'p':
        case 'P':
          e.preventDefault();
          if (!store.isResolving) store.triggerEndTurn();
          return;

        case 'i':
        case 'I':
          e.preventDefault();
          store.toggleInspectMode();
          return;

        case '?':
        case 'h':
        case 'H':
          e.preventDefault();
          store.toggleShortcutHelp();
          return;
      }

      // 1..9: escolhe a carta daquela posição na mão.
      if (/^[1-9]$/.test(e.key)) {
        e.preventDefault();
        const meu = store.isPvP ? (store.myRole ?? 'p1') : 'p1';
        const mao = store.players[meu]?.hand ?? [];
        const carta = mao[Number(e.key) - 1];
        if (carta) store.setSelectedCard(store.selectedCard === carta ? null : carta);
      }
    };

    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, []);
}
