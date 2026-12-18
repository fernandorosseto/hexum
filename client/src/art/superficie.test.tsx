/**
 * A SUPERFÍCIE (Fase 7.1 e 7.2).
 *
 * O que estes testes guardam não é "está bonito" — é que a aparência continue
 * saindo de UM lugar. Cor literal num componente novo, chanfro redesenhado à
 * mão, tema que só existe no claro: é assim que o jogo voltaria a ter nove
 * cores de sinal e dois pares de cor de jogador.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import {
  CHANFRO, CORTE_TAN, ANGULOS, PEDRA, TEMAS, TEMA_PADRAO,
  corteCss, pontosHexagono, pontosHexagonoChanfrado, sombraDePeca, SOMBRA_PECA,
  BICO_PARA_CIMA, TOPO_CHATO, CHANFRO_TILE,
} from './tokens';
import { aplicarTema, PERNA_DO_CORTE, varTema, temaAtual } from './tema';
import { Fundo } from './Fundo';

afterEach(cleanup);

/** Lê um arquivo do repositório como texto. `import.meta.url` não é um
 *  caminho de arquivo sob o Vite, então quem lê fonte aqui é o `glob`. */
function fonteDe<T>(modulos: Record<string, unknown>, caminho: string): T {
  const achado = modulos[caminho];
  expect(achado, `não encontrei ${caminho}`).toBeDefined();
  return achado as T;
}

/** `#14181D` → `rgb(20, 24, 29)`, que é como o DOM serializa cor. */
function paraRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}

/** Os ângulos das arestas de um polígono, normalizados para 0–180. */
function angulosDasArestas(points: string): number[] {
  const pts = points.split(' ').map(p => p.split(',').map(Number) as [number, number]);
  const angs = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const a = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
    return Math.round((((a % 180) + 180) % 180) * 10) / 10;
  });
  return [...new Set(angs)].sort((a, b) => a - b);
}

describe('o corte de 30°, uma geometria só', () => {
  it('o hexágono da MARCA só tem arestas nos ângulos permitidos', () => {
    // Um hexágono de bico para cima tem arestas verticais (90°) e inclinadas
    // a ±30° — as três direções que o chanfro depois herda.
    expect(angulosDasArestas(pontosHexagono(100))).toEqual([30, 90, 150]);
  });

  it('CHANFRADO: as doze arestas CONTINUAM nos ângulos permitidos', () => {
    // É esta a razão de recuar ao longo das arestas vizinhas em vez de cortar
    // um canto qualquer: não há como o chanfro inventar um ângulo fora da
    // família. Se alguém trocar a conta, este teste cai.
    const angs = angulosDasArestas(pontosHexagonoChanfrado(100));
    expect(angs).toEqual([0, 30, 60, 90, 120, 150]);
    angs.forEach(a => expect(ANGULOS).toContain(a as (typeof ANGULOS)[number]));
  });

  it('a CASA do tabuleiro é de topo chato — e a marca NÃO acompanha', () => {
    // As duas orientações são o mesmo hexágono girado 30°, então as arestas
    // da casa caem na outra metade da mesma família: 0°, 60° e 120°.
    expect(angulosDasArestas(pontosHexagono(100, TOPO_CHATO))).toEqual([0, 60, 120]);
    expect(angulosDasArestas(pontosHexagonoChanfrado(100, CHANFRO, TOPO_CHATO)))
      .toEqual([0, 30, 60, 90, 120, 150]);

    // E o padrão continua sendo o da marca. Esta linha é a rede do favicon:
    // quem trocar o padrão para girar o tabuleiro gira o logotipo junto, e
    // `client/public/favicon.svg` passa a divergir do vetor.
    expect(pontosHexagono(100)).toBe(pontosHexagono(100, BICO_PARA_CIMA));
    expect(pontosHexagono(100)).not.toBe(pontosHexagono(100, TOPO_CHATO));
    expect(pontosHexagonoChanfrado(100, CHANFRO_TILE))
      .not.toBe(pontosHexagonoChanfrado(100, CHANFRO_TILE, TOPO_CHATO));
  });

  it('o chanfro come a fração declarada do lado, metade por canto', () => {
    const r = 100;
    const lado = r; // num hexágono regular, o lado é igual ao circunraio
    const pts = pontosHexagonoChanfrado(r).split(' ').map(p => p.split(',').map(Number));
    // A aresta "reta" entre dois cortes: o que sobra do lado original.
    const [ax, ay] = pts[1];
    const [bx, by] = pts[2];
    const sobra = Math.hypot(bx - ax, by - ay);
    expect(sobra / lado).toBeCloseTo(1 - CHANFRO, 2);
  });

  it('o corte do CSS é o MESMO de 30° do SVG, não um chanfro de 45°', () => {
    const css = corteCss(16);
    expect(css).toContain('16px 0');
    // perna vertical = horizontal × tan(30°). Num corte de 45° seriam iguais.
    expect(css).toContain(`100% ${(16 * CORTE_TAN).toFixed(2)}px`);
    expect(Number((16 * CORTE_TAN).toFixed(2))).toBeCloseTo(9.24, 2);
  });

  it('o `.cortado` do CSS recebe as mesmas duas pernas, dos tokens', () => {
    // O clip-path do CSS não duplica a conta: `aplicarTema` escreve as duas
    // pernas no documento a partir de `CORTE_TAN`. Os valores no `:root` são
    // só reserva para antes de o script rodar.
    aplicarTema('claro', document);
    const raiz = document.documentElement.style;
    const perna = Number(raiz.getPropertyValue('--corte-perna').replace('px', ''));
    const altura = Number(raiz.getPropertyValue('--corte-altura').replace('px', ''));
    expect(perna).toBe(PERNA_DO_CORTE);
    expect(altura).toBeCloseTo(perna * CORTE_TAN, 2);
    // E é a mesma geometria que `corteCss` produz para quem a chama direto.
    expect(corteCss(perna)).toContain(`100% ${altura.toFixed(2)}px`);
  });
});

describe('o tema', () => {
  it('o claro é o padrão — superfície clara, peça escura', () => {
    expect(TEMA_PADRAO).toBe('claro');
    expect(temaAtual().faceAlta).toBe(PEDRA[50]);
  });

  it('os dois temas declaram exatamente as mesmas chaves', () => {
    // Tema não é "o claro mais alguns ajustes": é o mesmo contrato duas vezes.
    // Chave faltando no escuro é componente transparente ao trocar de tema.
    expect(Object.keys(TEMAS.escuro).sort()).toEqual(Object.keys(TEMAS.claro).sort());
    Object.values(TEMAS).forEach(tema =>
      Object.values(tema).forEach(valor => expect(valor).toBeTruthy()),
    );
  });

  it('a faixa de luminosidade do tile é ESTREITA nos dois temas', () => {
    // O tabuleiro inteiro vive em ~10% de variação de valor: tile com textura
    // forte compete com a peça e perde (`Design_Visual.md` §7).
    const luz = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
    };
    Object.values(TEMAS).forEach(tema => {
      const delta = Math.abs(luz(tema.faceAlta) - luz(tema.faceBaixa));
      expect(delta).toBeLessThan(0.12);
      expect(delta).toBeGreaterThan(0.01); // mas existe: um tile chapado não tem luz
    });
  });

  it('aplicarTema escreve o gancho e as variáveis no documento', () => {
    aplicarTema('escuro', document);
    expect(document.documentElement.dataset.tema).toBe('escuro');
    expect(document.documentElement.style.getPropertyValue('--tema-face-alta'))
      .toBe(TEMAS.escuro.faceAlta);
    aplicarTema('claro', document);
    expect(document.documentElement.dataset.tema).toBe('claro');
    expect(document.documentElement.style.getPropertyValue('--tema-face-alta'))
      .toBe(TEMAS.claro.faceAlta);
  });

  it('varTema leva a reserva junto, para o SVG não sair transparente', () => {
    // Fora do navegador (aqui dentro) as variáveis não existem. Sem reserva o
    // tile renderizaria sem cor nenhuma e o teste visual não acusaria.
    expect(varTema('faceAlta')).toBe(`var(--tema-face-alta, ${TEMAS.claro.faceAlta})`);
    expect(varTema('aro', 'escuro')).toBe(`var(--tema-aro, ${TEMAS.escuro.aro})`);
  });
});

describe('uma fonte de luz, do alto à esquerda', () => {
  it('a sombra da peça cai para baixo e para a direita', () => {
    expect(SOMBRA_PECA.dx).toBeGreaterThan(0);
    expect(SOMBRA_PECA.dy).toBeGreaterThan(0);
    expect(sombraDePeca()).toBe(
      `drop-shadow(${SOMBRA_PECA.dx}px ${SOMBRA_PECA.dy}px ${SOMBRA_PECA.desfoque}px ${SOMBRA_PECA.cor})`,
    );
  });

  it('a sombra é CURTA: a peça está apoiada no tabuleiro, não flutuando', () => {
    expect(SOMBRA_PECA.desfoque).toBeLessThanOrEqual(12);
  });
});

describe('o fundo', () => {
  it('não carrega imagem nenhuma — é vetor', () => {
    const { container } = render(<Fundo />);
    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(container.querySelectorAll('image')).toHaveLength(0);
    expect(container.innerHTML).not.toMatch(/\.(jpg|jpeg|png|webp)/i);
  });

  it('tem as três camadas: gradiente, trama e vinheta', () => {
    const { container } = render(<Fundo />);
    expect(container.querySelector('pattern')).toBeTruthy();
    expect(container.querySelectorAll('pattern polygon').length).toBeGreaterThan(1);
    expect(container.innerHTML).toContain('linear-gradient');
    expect(container.innerHTML).toContain('radial-gradient');
  });

  it('a trama é fraca o bastante para não virar textura', () => {
    // ≤4% de luminância. Acima disso ela compete com a peça.
    Object.values(TEMAS).forEach(tema => {
      const alfa = Number(tema.trama.match(/([\d.]+)\)$/)?.[1]);
      expect(alfa).toBeLessThanOrEqual(0.04);
    });
  });

  it('dois fundos na mesma página não colidem de id', () => {
    // `useId`, não uma constante de módulo: o lobby renderiza dois.
    const { container } = render(<><Fundo /><Fundo /></>);
    const ids = [...container.querySelectorAll('pattern')].map(p => p.id);
    expect(new Set(ids).size).toBe(2);
  });

  it('o tema forçado crava valores, sem depender das variáveis', () => {
    const { container } = render(<Fundo tema="escuro" />);
    // O DOM serializa cor como `rgb(...)`, então a comparação é pelo canal.
    expect(container.innerHTML).toContain(paraRgb(TEMAS.escuro.fundoDe));
    expect(container.innerHTML).not.toContain('var(--tema-');
  });

  it('sem tema forçado, segue as variáveis do documento', () => {
    const { container } = render(<Fundo />);
    expect(container.innerHTML).toContain('var(--tema-fundo-de');
  });
});

/** Tira comentários de bloco e de linha, para a varredura ver só código. */
function semComentarios(fonte: string): string {
  return fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

describe('nenhuma cor literal fora dos tokens', () => {
  it('nenhum arquivo de `art/` crava cor', async () => {
    // A varredura de `board/` entra na 7.3: o que resta de literal lá é o
    // SISTEMA DE SINAL (as nove cores), que é justamente o que a 7.3 troca por
    // latão + forma. Ver `Plano_Implementacao.md`.
    const modulos = import.meta.glob('./*.tsx', { query: '?raw', import: 'default', eager: true });
    const ofensores: string[] = [];
    for (const [caminho, fonte] of Object.entries(modulos)) {
      if (caminho.includes('.test.')) continue;
      const texto = fonte as string;
      // A isenção de `#000` MORREU na 7.4. Ela existia para o entalhe interno
      // do glifo — frestas do elmo, vão do capuz, juntas da muralha —, que era
      // desenhado como mancha preta POR CIMA. A folha de contato mostrou o
      // preço: em silhueta a mancha some junto com a cor e o elmo vira uma pá
      // chapada. Hoje o entalhe é BURACO no próprio caminho (`fillRule`), que
      // sobrevive à silhueta e ainda deixa o esmalte do dono aparecer por
      // dentro. Nenhum arquivo de `art/` crava cor nenhuma, nem preto.
      // Comentário fora: o que a varredura procura é cor CRAVADA NO DESENHO.
      // Os comentários da 7.4 citam o `#000` que foi embora, e citar a
      // doença não pode reprovar a cura.
      const codigo = semComentarios(texto);
      const achados = [
        ...codigo.matchAll(/#[0-9a-fA-F]{3,8}\b/g),
        ...codigo.matchAll(/\brgba?\(/g),
      ].map(m => m[0]);
      if (achados.length) ofensores.push(`${caminho}: ${achados.join(', ')}`);
    }
    expect(ofensores).toEqual([]);
  });

  it('o tile do tabuleiro pinta pelo tema, não por classe de cor', () => {
    const fonte = fonteDe<string>(
      import.meta.glob('../board/HexGrid.tsx', { query: '?raw', import: 'default', eager: true }),
      '../board/HexGrid.tsx',
    );
    // A FACE do tile (não o realce de sinal, que a 7.3 refaz).
    expect(fonte).toContain("fill={isHovered ? 'url(#tile-face-hover)' : 'url(#tile-face)'}");
    expect(fonte).toContain("stroke={varTema('aresta')}");
    expect(fonte).not.toContain('fill-slate-100/20');
  });
});
