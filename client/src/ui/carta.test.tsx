/** @vitest-environment jsdom */
import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ARTIFACTS, SPELLS, HERO_POOL } from 'shared';
import { Carta } from './Carta';
import { dadosDaCarta, dadosDaUnidade } from './cartaDados';
import { translations } from './translations';
import { corteCss } from '../art/tokens';

const t = translations.pt;

function desenhar(cardId: string) {
  const dados = dadosDaCarta(cardId, 'pt')!;
  expect(dados, `sem dados: ${cardId}`).toBeTruthy();
  return render(<Carta dados={dados} rotulos={t} />).container;
}

/**
 * A leitura de id de carta existia TRÊS vezes (mão, detalhe, construtor), e
 * foi assim que a dica de herói do construtor ficou vazia por toda a vida da
 * tela: ele indexava `UNIT_DESCRIPTIONS` por `unitId`, e o mapa é por CLASSE.
 * É a §3.2 do CLAUDE.md em outra casa — a mesma pergunta respondida em dois
 * lugares diverge em silêncio.
 */
describe('cartaDados: a leitura de id de carta, uma vez só', () => {
  it('lê as 21 cartas do baralho e os heróis', () => {
    for (const c of [...ARTIFACTS, ...SPELLS]) {
      const d = dadosDaCarta(c.id, 'pt');
      expect(d, `sem dados: ${c.id}`).toBeTruthy();
      expect(d!.nome).not.toBe('');
      expect(d!.custo).toBeGreaterThan(0);
    }
    for (const h of HERO_POOL) {
      const d = dadosDaCarta(h.id, 'pt');
      expect(d, `sem dados: ${h.id}`).toBeTruthy();
      expect(d!.tipo).toBe('unidade');
    }
  });

  it('o herói traz a REGRA da classe — era o que o construtor perdia', () => {
    for (const h of HERO_POOL) {
      expect(dadosDaCarta(h.id, 'pt')!.regra, `${h.id} sem regra`).not.toBe('');
    }
  });

  it('o herói aparece pelo nome próprio, não pelo da classe', () => {
    expect(dadosDaCarta('hero_elcid', 'pt')!.nome).toBe('El Cid');
    expect(dadosDaCarta('hero_elcid', 'pt')!.classe).toBe('Lanceiro');
  });

  it('id que não é carta devolve `null`, e não explode', () => {
    // `getUnitCard` LANÇA para id que não é de unidade (§3.4). Quem chama
    // daqui não precisa lembrar do try/catch.
    expect(dadosDaCarta('nada_disso', 'pt')).toBeNull();
    expect(dadosDaCarta('art_inexistente', 'pt')).toBeNull();
  });

  it('a Muralha em campo não vira a carta de feitiço que a invocou', () => {
    // A peça nasce com `cardId: 'spl_muralha'`. Resolver por prefixo mostraria
    // "feitiço, custo 2, sem vida" para uma parede no tabuleiro.
    expect(dadosDaUnidade('spl_muralha', 'pt')).toBeNull();
    expect(dadosDaCarta('spl_muralha', 'pt')!.tipo).toBe('feitico');
  });
});

describe('a carta: tipo é CORTE e FAIXA, nunca cor de fundo', () => {
  const porTipo = {
    unidade: 'hero_elcid',
    artefato: 'art_lamina',
    feitico: 'spl_meteoro',
  } as const;

  function cortes() {
    return Object.values(porTipo).map(id => {
      const raiz = desenhar(id).firstElementChild as HTMLElement;
      return (raiz.firstElementChild as HTMLElement).style.clipPath;
    });
  }

  it('os três tipos recortam a carta de três jeitos diferentes', () => {
    const [unidade, artefato, feitico] = cortes();
    expect(new Set([unidade, artefato, feitico]).size).toBe(3);
  });

  it('e os três cortes saem de `corteCss`, não de um polígono à mão', () => {
    // §4 do CLAUDE.md: o corte de 30° tem UMA fonte. Variante nova entra em
    // `corteCss`, como `cantos`, e não num `clip-path` escrito no componente.
    const permitidos = new Set([
      corteCss(11, 'todos'), corteCss(11, 'alto'), corteCss(11, 'baixo'),
    ]);
    for (const corte of cortes()) expect(permitidos.has(corte)).toBe(true);
  });

  it('os três tipos usam o MESMO fundo de carta', () => {
    // Era o contrário: verde para unidade, âmbar para artefato, roxo para
    // feitiço — e a mão parava de ler como um conjunto.
    const fundos = Object.values(porTipo).map(id => {
      const raiz = desenhar(id).firstElementChild as HTMLElement;
      const face = raiz.querySelector<HTMLElement>('[style*="flex-direction: column"]')!;
      return face.style.background;
    });
    expect(new Set(fundos).size).toBe(1);
  });

  it('quem diz o tipo é a FAIXA, em palavra', () => {
    expect(desenhar('hero_elcid').textContent).toContain(t.unit);
    expect(desenhar('art_lamina').textContent).toContain(t.artifact);
    expect(desenhar('spl_meteoro').textContent).toContain(t.spell);
  });
});

describe('a carta: a janela mostra o glifo do tabuleiro', () => {
  it('unidade: o MESMO glifo que a peça desenha', () => {
    // É a regra que vale mais que a arte (`Design_Visual.md` §6): aprender o
    // ícone na mão passa a ensinar o tabuleiro.
    const c = desenhar('hero_elcid');
    expect(c.querySelector('[data-glifo]')?.getAttribute('data-glifo')).toBe('Lanceiro');
  });

  it('artefato e feitiço: o glifo da carta', () => {
    expect(desenhar('art_lamina').querySelector('[data-glifo]')).toBeTruthy();
    expect(desenhar('spl_meteoro').querySelector('[data-glifo]')).toBeTruthy();
  });

  it('a janela é pintada com o esmalte do DONO', () => {
    const dados = dadosDaCarta('hero_elcid', 'pt')!;
    const janela = (dono: string) => {
      const { container } = render(<Carta dados={dados} rotulos={t} dono={dono} />);
      return container.querySelector<HTMLElement>('[data-janela]')!.style.background;
    };
    expect(janela('p1')).not.toBe(janela('p2'));
  });
});

describe('a carta: o que cada tamanho mostra', () => {
  it('ataque e vida só em unidade, e em DESENHO — não em emoji', () => {
    // Eram ⚔ e ♥ literais. Emoji é cor e fonte de terceiro: o de espadas
    // cruzadas cai para um contorno fino em quase toda fonte de sistema e
    // some ao lado do número — visto no navegador, não no teste.
    const stats = desenhar('hero_elcid').querySelector('[data-stats]')!;
    expect(stats).toBeTruthy();
    expect(stats.textContent).toBe('14');            // ataque 1, vida 4
    expect(stats.querySelectorAll('svg').length).toBe(2);
    expect(stats.textContent).not.toMatch(/[⚔♥]/);
    expect(desenhar('art_lamina').querySelector('[data-stats]')).toBeNull();
    expect(desenhar('spl_meteoro').querySelector('[data-stats]')).toBeNull();
  });

  it('a pequena não traz a regra: a mão é um conjunto, não um texto', () => {
    const dados = dadosDaCarta('hero_elcid', 'pt')!;
    const pequena = render(<Carta dados={dados} rotulos={t} tamanho="pequena" />).container;
    const grande = render(<Carta dados={dados} rotulos={t} tamanho="grande" />).container;
    expect(pequena.textContent).not.toContain(dados.regra.slice(0, 20));
    expect(grande.textContent).toContain(dados.regra.slice(0, 20));
  });
});

describe('a carta não nomeia cor', () => {
  const fontes = import.meta.glob('./{Carta.tsx,cartaDados.ts}', {
    query: '?raw', import: 'default', eager: true,
  }) as Record<string, string>;

  it('toda cor vem dos tokens, nenhuma está escrita no componente', () => {
    expect(Object.keys(fontes).length).toBe(2);
    for (const [arquivo, fonte] of Object.entries(fontes)) {
      const semComentarios = fonte
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^[ \t]*\/\/.*$/gm, '');
      expect(semComentarios.match(/#[0-9a-fA-F]{3,8}\b/g), arquivo).toBeNull();
      expect(semComentarios.match(/\brgba?\(/g), arquivo).toBeNull();
    }
  });
});
