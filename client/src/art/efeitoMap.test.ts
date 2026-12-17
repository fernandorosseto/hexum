import { describe, it, expect } from 'vitest';
import { SPELL_NAMES, type UnitClass } from 'shared';
import { EFEITO_DE_ATAQUE, EFEITO_DE_CARTA, efeitoDeAtaque, efeitoDeCarta } from './efeitoMap';

/**
 * O MAPEAMENTO É DADO, E A REDE COBRA ISSO.
 *
 * Estes mapas existem porque o mesmo mapeamento estava escrito DUAS VEZES —
 * uma cadeia de oito `if (unitClass === …)` em `attemptPlayCard` e a MESMA
 * cadeia em `gameStore.triggerRemoteVfx`, mais um `Record<string, string>` de
 * nomes de campo em texto para os feitiços. Trocar a animação de uma classe
 * num lugar e esquecer o outro dava duas animações para a mesma peça: a
 * §3.2 do `CLAUDE.md`, a mesma forma do artefato cravado em cinco arquivos.
 *
 * O que estes testes NÃO decidem é se o efeito está bom. Isso é olho, e é o
 * que a revisão uma a uma vai fazer. Aqui se cobra FIAÇÃO.
 */
describe('o traço de ataque', () => {
  const CLASSES: UnitClass[] = [
    'Rei', 'Clerigo', 'Cavaleiro', 'Lanceiro', 'Arqueiro', 'Alquimista', 'Assassino', 'Mago', 'Estrutura',
  ];

  it('toda classe do motor tem um traço declarado', () => {
    const semTraço = CLASSES.filter(c => !EFEITO_DE_ATAQUE[c]);
    expect(semTraço).toEqual([]);
  });

  it('`Mago` e `Alquimista` desenham o mesmo, porque são a mesma peça', () => {
    // Apelido do motor (CLAUDE.md §4): `getUnitCard` mapeia os dois para
    // `unit_alquimista`, e `glyphMap` já lhes dá o mesmo glifo.
    expect(EFEITO_DE_ATAQUE.Mago).toEqual(EFEITO_DE_ATAQUE.Alquimista);
  });

  it('classe desconhecida cai na reserva, e não em `undefined`', () => {
    // O caminho do PvP monta o atacante a partir do snapshot: a peça pode já
    // ter sumido do tabuleiro local quando o efeito chega.
    expect(efeitoDeAtaque(undefined)).toEqual({ tipo: 'corte', variante: 'lamina' });
  });
});

describe('o efeito das cartas', () => {
  /**
   * As duas cartas que NÃO desenham na casa, e por quê — escritas aqui para
   * que "feitiço novo sem efeito nenhum" não passe despercebido.
   *
   * `spl_raio` marca a PEÇA e não a casa: sai por `animatingUnits`, como o
   * baque, porque a cadeia acende duas peças ao mesmo tempo.
   *
   * `spl_reforcos` não toca o tabuleiro: o handler põe `unit_lanceiro` na mão
   * e no baralho de quem conjurou. Não há casa para desenhar — o que muda é
   * a MÃO, e hoje ela não tem efeito de entrada de carta. É assunto da
   * revisão uma a uma, não desta rede.
   */
  const SEM_DESENHO_NA_CASA = ['spl_raio', 'spl_reforcos'];

  it('todo feitiço do motor desenha alguma coisa', () => {
    const feiticos = Object.keys(SPELL_NAMES);
    const mudos = feiticos.filter(
      id => !EFEITO_DE_CARTA[id] && !SEM_DESENHO_NA_CASA.includes(id),
    );
    expect(mudos).toEqual([]);
  });

  it('o mapa não inventa carta que o motor não tem', () => {
    const fantasmas = Object.keys(EFEITO_DE_CARTA).filter(id => !SPELL_NAMES[id]);
    expect(fantasmas).toEqual([]);
  });

  it('carta sem efeito próprio devolve null, e não um desenho vazio', () => {
    expect(efeitoDeCarta('unit_lanceiro')).toBeNull();
    expect(efeitoDeCarta('art_lamina')).toBeNull();
  });

  /**
   * Cinco cartas dividem a `bencao` HOJE. Não é defeito e não é acaso: são
   * cinco regras diferentes que ainda não ganharam desenho próprio, e isso
   * está declarado no mapa em vez de escondido em cinco campos de store que
   * renderizavam a mesma coisa. O teste trava o número para que a revisão uma
   * a uma veja quando ele muda — para baixo, que é o caminho certo.
   */
  it('as repetições de desenho estão à vista', () => {
    const porDesenho = new Map<string, string[]>();
    for (const [id, d] of Object.entries(EFEITO_DE_CARTA)) {
      const chave = `${d.tipo}:${'variante' in d ? d.variante : ''}`;
      porDesenho.set(chave, [...(porDesenho.get(chave) ?? []), id]);
    }
    expect(porDesenho.get('conjuracao:bencao')).toHaveLength(5);
  });
});
