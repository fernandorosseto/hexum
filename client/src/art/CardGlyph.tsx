import React from 'react';
import { GRADE } from './tokens';
import { EstruturaGlyph, type GlyphProps } from './UnitGlyph';

/**
 * GLIFO DE CARTA — feitiços e artefatos, no lugar das letras.
 *
 * Até a 7.5 os onze feitiços desenhavam a letra **f** e os dez artefatos a
 * letra **a** (`assets/icons/VectorIcons.tsx`), e quem dizia qual carta era
 * ficava por conta do nome escrito e de um emoji no mapa de ícones. É
 * exatamente a forma do bug que a 7.3 corrigiu nos estados da peça, onde os
 * onze buffs desenhavam a letra **b**: quando o desenho não diz, a cor e o
 * texto têm que dizer sozinhos — e aí a mão precisa de cinco fundos coloridos
 * para se explicar.
 *
 * Valem as MESMAS regras do glifo de unidade (`Design_Visual.md` §4 e
 * `UnitGlyph.tsx`): grade de 24 com margem 2, `currentColor` no traço e no
 * preenchimento, vazio interno como BURACO (`fillRule`) e nunca como mancha
 * escura, sem gradiente e sem filtro. A folha de contato (`npm run arte`)
 * mostra estes junto com os de unidade, porque é na mão que eles aparecem
 * lado a lado.
 */

const V = `0 0 ${GRADE.lado} ${GRADE.lado}`;

const Glifo: React.FC<GlyphProps & { nome: string; children: React.ReactNode }> = ({
  size = 32, className = '', style, title, nome, children,
}) => (
  <svg
    viewBox={V}
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={GRADE.traco}
    strokeLinejoin="miter"
    strokeLinecap="butt"
    className={className}
    style={style}
    role={title ? 'img' : undefined}
    aria-hidden={title ? undefined : true}
    data-glifo={nome}
  >
    {title && <title>{title}</title>}
    {children}
  </svg>
);

// ═════════════════════════════════════════════════════════════
// ARTEFATOS — objetos. Primitiva dominante: o próprio objeto.
// ═════════════════════════════════════════════════════════════

/** Escudo de Carvalho — escudo de brasão com a banda central vazada. */
export const EscudoGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="art_carvalho">
    <path
      d={
        'M12 2 L20.5 5 V12 C20.5 17.5 16.6 20.6 12 22 C7.4 20.6 3.5 17.5 3.5 12 V5 Z' +
        ' M10.9 6.4 H13.1 V18.6 H10.9 Z'
      }
      fill="currentColor"
      fillRule="evenodd" stroke="none" />
  </Glifo>
);

/** Lâmina do Carrasco — espada de ponta CHATA: carrasco não estoca. */
export const LaminaGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="art_lamina">
    {/* Guarda CURTA e lâmina longa. Com guarda de 12,4 contra lâmina de 11
        o glifo virava uma cruz — a folha de contato leu "+", não "espada". */}
    <path
      d={'M8.8 2 H15.2 V14 H8.8 Z M11.4 4.4 H12.6 V11.6 H11.4 Z'}
      fill="currentColor"
      fillRule="evenodd" stroke="none" />
    <path d="M7 14 H17 V16 H7 Z" fill="currentColor" stroke="none" />
    <path d="M10.9 16 H13.1 V19.8 H10.9 Z" fill="currentColor" stroke="none" />
    <path d="M9.6 19.8 H14.4 V22 H9.6 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

/** Arco Longo Élfico — o arco SEM flecha: a flecha é do Arqueiro. */
export const ArcoGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="art_arco">
    {/* Curva para a ESQUERDA, corda à direita. Curvando para o lado da corda
        o arco fecha um "D" chapado — é a mesma falha que o Arqueiro teve na
        7.0 e que o teste de 32px pegou lá. E as pontas são RECURVAS: é o que
        separa este arco do que o Arqueiro já carrega. */}
    {/* ESPELHADO em relação ao Arqueiro: ele curva para a esquerda, este
        para a DIREITA. É o que separa os dois na mão sem precisar de flecha,
        que é do Arqueiro.
        Duas tentativas descartadas, nesta ordem: corda armada em V fecha uma
        LENTE pontuda (não lê bico de arco nenhum), e punho na borda esquerda
        fica um ponto solto ao lado de um "D". O punho vai no MEIO DA CURVA —
        o meio desta quadrática está em x = 13,4, não na borda. */}
    <path d="M7.4 2.4 Q 19.4 12 7.4 21.6" strokeWidth={3.2} />
    <path d="M7.4 2.4 L7.4 21.6" strokeWidth={1.4} />
    <path d="M11.8 9.8 H15 V14.2 H11.8 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

/** Adagas Envenenadas — a lâmina curta e a GOTA, que é o veneno. */
export const AdagasGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="art_adagas">
    {/* A ponta afina só nos 3,6 de cima; o resto da lâmina tem lados RETOS.
        Afinando o comprimento todo, o glifo vira um pinheiro. */}
    <path d="M7 2 L8.8 5.6 V13.2 H5.2 V5.6 Z" fill="currentColor" stroke="none" />
    <path d="M2.8 13.2 H11.2 V15 H2.8 Z" fill="currentColor" stroke="none" />
    <path d="M5.9 15 H8.1 V20.4 H5.9 Z" fill="currentColor" stroke="none" />
    <path d="M4.9 20.4 H9.1 V22 H4.9 Z" fill="currentColor" stroke="none" />
    {/* A GOTA é o veneno — e é ela que separa esta carta de uma adaga. */}
    <path d="M17.2 10.4 C19.8 14 21.2 15.7 21.2 17.4 A4.1 4.1 0 0 1 13 17.4 C13 15.7 14.6 14 17.2 10.4 Z"
      fill="currentColor" stroke="none" />
  </Glifo>
);

/** Anel do Arquimago — o aro e a pedra hexagonal, que é o motivo arcano. */
export const AnelGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="art_anel">
    <circle cx="12" cy="15" r="6.2" strokeWidth={2.6} />
    <path d="M12 2 L16.4 4.6 V9.4 L12 12 L7.6 9.4 V4.6 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

/** Corcel de Guerra — a ferradura: diz cavalo sem desenhar um. */
export const CorcelGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="art_corcel">
    <path d="M5 20 V12 A7 7 0 0 1 19 12 V20" strokeWidth={3.4} strokeLinecap="butt" />
    <path d="M3.2 20 H7.4 V22.2 H3.2 Z" fill="currentColor" stroke="none" />
    <path d="M16.6 20 H20.8 V22.2 H16.6 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

/**
 * Coroa do Regente — coroa ARQUEADA, e as ondas do medo.
 *
 * O Rei já é uma coroa. Duas coroas no mesmo jogo é o mesmo erro que o
 * Lanceiro-flecha da 7.4. O que separa as duas é o que a carta FAZ: ela
 * assusta num raio de 2, então a coroa vem com as ondas do medo — e a do Rei
 * é um diadema de três pontas, esta é arqueada e fechada.
 */
export const CoroaGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="art_coroa">
    {/* Coroa IMPERIAL: arco fechado e orbe em cima. O Rei já é uma coroa —
        um diadema aberto de três pontas —, e duas coroas abertas no mesmo
        jogo é o Lanceiro-flecha da 7.4 outra vez. O que separa é a estrutura,
        não o detalhe: esta fecha por cima.
        As ondas do medo que estavam aqui saíram: de um lado e de outro elas
        viravam PARÊNTESES em volta da coroa. */}
    {/* Coroa de três pontas, como a do Rei, e os RAIOS do medo acima dela —
        é a carta que assusta num raio de 2, e é o efeito que a diferencia.
        Duas tentativas descartadas: arco imperial com orbe por cima lê SINO,
        e as ondas de um lado e de outro leem PARÊNTESES em volta da coroa.
        A coroa do Rei tem a faixa com pedras vazadas; esta tem faixa lisa. */}
    <path d="M12 2 V4.4 M6 3.4 L7.6 5.6 M18 3.4 L16.4 5.6" strokeWidth={2} strokeLinecap="square" />
    <path d="M5 17 V9.4 L8.5 12.4 L12 7.4 L15.5 12.4 L19 9.4 V17 Z" fill="currentColor" stroke="none" />
    <path d="M5 18.4 H19 V21.6 H5 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

/** Tomo Sagrado — o livro ABERTO, com a cruz vazada na página. */
export const TomoGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="art_tomo">
    {/* DUAS páginas, com o vão da lombada entre elas. Como caminho único o
        livro virava uma mancha e a cruz, pequena no meio, sumia. */}
    <path d="M2.5 5.4 C6 4 9 4.5 11.1 6.6 V20 C9 18 6 17.6 2.5 19 Z" fill="currentColor" stroke="none" />
    <path
      d={
        'M12.9 6.6 C15 4.5 18 4 21.5 5.4 V19 C18 17.6 15 18 12.9 20 Z' +
        ' M16.4 8.8 H17.9 V11.5 H20.4 V13 H17.9 V16.6 H16.4 V13 H13.9 V11.5 H16.4 Z'
      }
      fill="currentColor"
      fillRule="evenodd" stroke="none" />
  </Glifo>
);

/** Amuleto da Ilusão — o pingente na corrente. */
export const AmuletoGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="art_amuleto">
    {/* A corrente termina no topo do pingente. Passando dele, as duas pernas
        se cruzavam e o glifo lia "X sobre pentágono". */}
    {/* O cordão é um arco que PENDURA, não duas retas. Em V as duas pernas
        leem como um X riscado por cima do pingente. */}
    <path d="M4.2 3.6 Q 12 13 19.8 3.6" strokeWidth={1.8} />
    <path
      d={
        'M12 8.2 L17.6 13 L15.4 20.8 H8.6 L6.4 13 Z' +
        ' M12 12.2 L14.6 14.5 L13.6 18.1 H10.4 L9.4 14.5 Z'
      }
      fill="currentColor"
      fillRule="evenodd" stroke="none" />
  </Glifo>
);

/** Estandarte da Coragem — o mastro e a flâmula de cauda de andorinha. */
export const EstandarteGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="art_estandarte">
    <path d="M4.6 2 H6.8 V22 H4.6 Z" fill="currentColor" stroke="none" />
    <path d="M6.8 3.4 H21 L17.6 8.4 L21 13.4 H6.8 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

// ═════════════════════════════════════════════════════════════
// FEITIÇOS — eventos. Primitiva dominante: o movimento do efeito.
// ═════════════════════════════════════════════════════════════

/** Aura Rúnica — o anel partido de runas em volta do centro. */
export const AuraRunicaGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="spl_aurarunica">
    <circle cx="12" cy="12" r="9" strokeWidth={2.4} strokeDasharray="5.5 4.3" />
    <path d="M12 7.2 L16.2 9.6 V14.4 L12 16.8 L7.8 14.4 V9.6 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

/** Cadeia de Relâmpagos — o raio e a DERIVAÇÃO, que é a cadeia. */
export const RaioGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="spl_raio">
    <path d="M13.5 2 L5.5 12.8 H10.2 L8.4 22 L17.4 10.4 H12.4 Z" fill="currentColor" stroke="none" />
    <path d="M17.6 14.4 L21.6 15.6 L18.8 18 L21.4 21.4" strokeWidth={1.8} strokeLinecap="square" />
  </Glifo>
);

/** Transfusão Sombria — o que sai de um alvo e entra no outro. */
export const TransfusaoGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="spl_transfusao">
    {/* Origem CHEIA, destino VAZADO: a carta drena um e enche o outro, e a
        diferença de preenchimento diz isso sem texto. Com os dois iguais o
        glifo lia "haltere". */}
    {/* DUAS SETAS OPOSTAS: sai de um, entra no outro. Três tentativas antes
        desta, e cada uma virou outra coisa — círculo-haste-anel é uma CHAVE,
        dois círculos sob um arco é uma CARINHA, e anel sobre haste com ponta
        é o símbolo de Vênus. O que todas tinham em comum era o CÍRCULO; sem
        nenhum, não sobra rosto nem chaveiro. */}
    <path d="M4.6 9.6 Q 12 3.6 19.4 9.6" strokeWidth={2.4} />
    <path d="M21.6 11.8 L15.8 11 L19.2 6.4 Z" fill="currentColor" stroke="none" />
    <path d="M19.4 14.4 Q 12 20.4 4.6 14.4" strokeWidth={2.4} />
    <path d="M2.4 12.2 L8.2 13 L4.8 17.6 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

/** Névoa Densa — as três bandas, cortadas, que é como névoa se desenha. */
export const NevoaGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="spl_nevoa">
    <path d="M3 7.5 H13.5 M16.5 7.5 H21" strokeWidth={2.6} strokeLinecap="square" />
    <path d="M3 12 H7.5 M10.5 12 H21" strokeWidth={2.6} strokeLinecap="square" />
    <path d="M3 16.5 H15 M18 16.5 H21" strokeWidth={2.6} strokeLinecap="square" />
  </Glifo>
);

/** Passos do Vento — as três lâminas de ar do deslocamento. */
export const PassosGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="spl_passos">
    <path d="M3 6.5 H15" strokeWidth={2.6} strokeLinecap="square" />
    <path d="M6 12 H21" strokeWidth={2.6} strokeLinecap="square" />
    <path d="M3 17.5 H12.5" strokeWidth={2.6} strokeLinecap="square" />
    <path d="M14.8 8.2 L18.6 12 L14.8 15.8" strokeWidth={2.2} strokeLinecap="square" />
  </Glifo>
);

/** Chuva de Meteoros — a pedra e o rastro, mais a segunda queda. */
export const MeteoroGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="spl_meteoro">
    <circle cx="14.4" cy="15.4" r="5" fill="currentColor" stroke="none" />
    <path d="M18.6 2.6 L13.6 8.4 M21.4 7.2 L17.8 10.6 M12.6 2.4 L10.6 8.8"
      strokeWidth={2} strokeLinecap="square" />
    <circle cx="4.6" cy="19.4" r="2.2" fill="currentColor" stroke="none" />
    <path d="M7.6 13.4 L5.6 16.6" strokeWidth={1.8} strokeLinecap="square" />
  </Glifo>
);

/** Bênção Divina — os raios QUE DESCEM sobre a cabeça do alvo. */
export const BencaoGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="spl_bencao">
    {/* HALO + CÁLICE. A primeira volta era raios sobre uma cúpula e um
        rodapé, e a folha devolveu um abajur; a segunda trocou a cúpula pelo
        cálice e os três raios retos viraram chifres. O halo é um anel só,
        não disputa espaço com a taça e diz "divino" sozinho. */}
    <ellipse cx="12" cy="4.8" rx="5.6" ry="2.3" strokeWidth={1.9} />
    <path d="M5.6 9.4 H18.4 V11.8 C18.4 15.6 15.6 17.5 12 17.7 C8.4 17.5 5.6 15.6 5.6 11.8 Z" fill="currentColor" stroke="none" />
    <path d="M10.9 17.7 H13.1 V20 H10.9 Z" fill="currentColor" stroke="none" />
    <path d="M7.6 20 H16.4 V22 H7.6 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

/** Raízes da Terra — o chão e o que prende por baixo dele. */
export const RaizesGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="spl_raizes">
    <path d="M2.5 8.6 H21.5 V11.2 H2.5 Z" fill="currentColor" stroke="none" />
    {/* TRÊS raízes. Com cinco o glifo virava emaranhado a 32px. */}
    <path d="M12 11.2 V21.6 M12 14.4 L6.8 20.4 M12 14.4 L17.2 20.4"
      strokeWidth={2.4} strokeLinecap="square" />
  </Glifo>
);

/** Fúria de Batalha — as três cunhas que sobem. */
export const FuriaGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="spl_furia">
    {/* Três cunhas do MESMO peso. A primeira era um triângulo cheio e as
        outras duas traço: a de cima colava nas outras e virava um borrão. */}
    <path d="M4.6 10.4 L12 3 L19.4 10.4" strokeWidth={2.8} strokeLinecap="square" />
    <path d="M4.6 16 L12 8.6 L19.4 16" strokeWidth={2.8} strokeLinecap="square" />
    <path d="M4.6 21.6 L12 14.2 L19.4 21.6" strokeWidth={2.8} strokeLinecap="square" />
  </Glifo>
);

/** Chamado de Reforços — a trompa: a carta que CONVOCA. */
export const ReforcosGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="spl_reforcos">
    {/* O PORTAL, e o que sai por ele. A primeira volta era uma trompa e a
        folha leu "ícone de volume" — o cone com dois arcos é o desenho que
        toda interface usa para som. O arco é forma livre neste conjunto. */}
    <path
      d={
        'M3 22 V10.6 A9 9 0 0 1 21 10.6 V22 H16.6 V10.6 A4.6 4.6 0 0 0 7.4 10.6 V22 Z'
      }
      fill="currentColor"
      fillRule="evenodd" stroke="none" />
    <path d="M12 8.4 L15.4 12.4 H13 V21.4 H11 V12.4 H8.6 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

/** Carta sem desenho: não some da mão. */
export const CartaDesconhecidaGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="carta_desconhecida">
    <path d="M4 3.5 H20 V20.5 H4 Z" strokeWidth={2.2} />
    <path d="M12 8 V13" strokeWidth={2.4} strokeLinecap="square" />
    <circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none" />
  </Glifo>
);

/**
 * Despachante por id de carta.
 *
 * `switch` e não mapa pelo mesmo motivo de `UnitGlyph`: escolher o componente
 * durante o render e montá-lo em JSX é o que o React Compiler proíbe ("Cannot
 * create components during render").
 *
 * **A Muralha de Gelo usa o glifo da ESTRUTURA de propósito**, e não é
 * economia: a carta invoca justamente aquela peça. A §6 do `Design_Visual.md`
 * diz que a janela da carta mostra o mesmo glifo que o tabuleiro — aqui ela é
 * literal.
 */
export const CardGlyph: React.FC<GlyphProps & { cardId: string }> = ({ cardId, ...p }) => {
  switch (cardId) {
    case 'art_carvalho': return <EscudoGlyph {...p} />;
    case 'art_lamina': return <LaminaGlyph {...p} />;
    case 'art_arco': return <ArcoGlyph {...p} />;
    case 'art_adagas': return <AdagasGlyph {...p} />;
    case 'art_anel': return <AnelGlyph {...p} />;
    case 'art_corcel': return <CorcelGlyph {...p} />;
    case 'art_coroa': return <CoroaGlyph {...p} />;
    case 'art_tomo': return <TomoGlyph {...p} />;
    case 'art_amuleto': return <AmuletoGlyph {...p} />;
    case 'art_estandarte': return <EstandarteGlyph {...p} />;
    case 'spl_aurarunica': return <AuraRunicaGlyph {...p} />;
    case 'spl_raio': return <RaioGlyph {...p} />;
    case 'spl_transfusao': return <TransfusaoGlyph {...p} />;
    case 'spl_nevoa': return <NevoaGlyph {...p} />;
    case 'spl_muralha': return <EstruturaGlyph {...p} />;
    case 'spl_passos': return <PassosGlyph {...p} />;
    case 'spl_meteoro': return <MeteoroGlyph {...p} />;
    case 'spl_bencao': return <BencaoGlyph {...p} />;
    case 'spl_raizes': return <RaizesGlyph {...p} />;
    case 'spl_furia': return <FuriaGlyph {...p} />;
    case 'spl_reforcos': return <ReforcosGlyph {...p} />;
    default: return <CartaDesconhecidaGlyph {...p} />;
  }
};
