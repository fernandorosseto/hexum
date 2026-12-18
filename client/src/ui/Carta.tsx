// ============================================================
//  ui/Carta.tsx
//  A carta. UM componente, três tamanhos, três telas.
//
//  `Design_Visual.md` §6: uma carta é um objeto TIPOGRÁFICO, não uma moldura
//  com uma figura dentro. A grade é custo · nome · janela · faixa · regra ·
//  stats, e a janela mostra O MESMO GLIFO que a peça no tabuleiro — é isso
//  que faz aprender a mão ensinar o tabuleiro.
//
//  E a regra que decidiu o desenho: **tipo de carta se distingue pelo CORTE
//  e pela FAIXA, nunca por cor de fundo.** A mão precisa ler como um conjunto;
//  cinco fundos coloridos destroem isso — era o que havia aqui, com verde
//  `#0b622f` e roxo `#602471`, que ainda por cima eram o par de cor de jogador
//  ANTIGO, brigando com o esmalte azul/vermelho do tabuleiro.
// ============================================================
import React from 'react';
import { CardGlyph } from '../art/CardGlyph';
import { UnitGlyph } from '../art/UnitGlyph';
import {
  corteCss, esmalteDe, pontosHexagono, LATAO, PEDRA, TIPO, ESPACO, ELEVACAO,
  PROPORCAO_DA_CARTA, type CantosCortados,
} from '../art/tokens';
import { MarcaAtaque, MarcaVida } from '../art/Marca';
import { varTema } from '../art/tema';
import { rotuloDoTipo, type DadosDaCarta, type TipoDeCarta } from './cartaDados';
import { MEDIDAS, type TamanhoDeCarta } from './cartaMedidas';

export type { TamanhoDeCarta };

/**
 * O CORTE por tipo, e ele sobrevive a `grayscale(1)`:
 *  - unidade  → os quatro cantos, como o tile e a peça: é o que entra em campo;
 *  - artefato → só os de BAIXO, e a carta lê como objeto APOIADO;
 *  - feitiço  → só os de CIMA, e a carta lê como algo que vem do alto.
 */
const CANTOS_POR_TIPO: Record<TipoDeCarta, CantosCortados> = {
  unidade: 'todos',
  artefato: 'baixo',
  feitico: 'alto',
};

/**
 * A ÚLTIMA LINHA SE APAGA quando há mais regra embaixo.
 *
 * Medido: com a carta na largura de desenho, 30 das 33 regras não cabem em
 * três linhas — e alargar quase não ajuda (25/33 a 176px, 19/33 a 210px),
 * porque o texto é longo, não a caixa é estreita. O corte seco lia como
 * frase que simplesmente para. A regra inteira continua no `title` e na carta
 * `grande`, que não corta.
 */
const MASCARA_DO_CORTE = 'linear-gradient(to bottom, currentColor calc(100% - 9px), transparent)';

/**
 * A caixa da regra está CORTANDO texto?
 *
 * Existe porque a resposta decide se a última linha se apaga, e apagar sem
 * ter o que esconder é o realce mentindo (§4): das 33 cartas, 30 cortam e 3
 * cabem, e nessas três a máscara apagaria uma frase inteira que terminou. CSS
 * não sabe responder isto — `scrollHeight` contra `clientHeight` sabe, e o
 * `ResizeObserver` refaz a conta quando a coluna muda de largura.
 */
function useCortada(regra: string | undefined) {
  const alvo = React.useRef<HTMLDivElement>(null);
  const [cortada, setCortada] = React.useState(false);
  React.useLayoutEffect(() => {
    const n = alvo.current;
    if (!n) { setCortada(false); return; }
    const medir = () => setCortada(n.scrollHeight > n.clientHeight + 1);
    medir();
    // jsdom não faz layout e não tem `ResizeObserver`: lá `scrollHeight` e
    // `clientHeight` são ambos 0, `cortada` fica falso, e isso é a resposta
    // certa para um ambiente sem layout. Quem mede a máscara de verdade é o
    // navegador (33/33 acertos na sonda).
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(medir);
    ro.observe(n);
    return () => ro.disconnect();
  }, [regra]);
  return [alvo, cortada] as const;
}

/** O custo: hexágono de latão, o único metal do jogo (`tokens.LATAO`). */
const Custo: React.FC<{ valor: number; lado: number }> = ({ valor, lado }) => (
  <svg width={lado} height={lado} viewBox="-12 -12 24 24" aria-hidden style={{ display: 'block' }}>
    <polygon points={pontosHexagono(11)} fill={LATAO.base} stroke={LATAO.escuro} strokeWidth={1} />
    <text
      x="0" y="0" textAnchor="middle" dominantBaseline="central"
      fill={PEDRA[900]} fontWeight={TIPO.peso.display} fontSize={13}
    >
      {valor}
    </text>
  </svg>
);

export interface CartaProps {
  dados: DadosDaCarta;
  rotulos: { unit: string; artifact: string; spell: string };
  tamanho?: TamanhoDeCarta;
  /** De quem é o esmalte da janela. O tabuleiro pinta a peça pela mesma conta. */
  dono?: string;
  selecionada?: boolean;
  /** Sem mana, fora do turno: a carta continua legível, só não convida. */
  indisponivel?: boolean;
  /** Construtor de baralho: quantas cópias estão na receita. */
  copias?: number;
  /** Ocupa a largura do contêiner em vez da largura do tamanho. */
  esticar?: boolean;
  /** Valores ATUAIS, quando a carta descreve uma peça já em campo. */
  ataque?: number;
  vida?: number;
  onClick?: () => void;
  title?: string;
  children?: React.ReactNode;
}

export const Carta: React.FC<CartaProps> = ({
  dados, rotulos, tamanho = 'media', dono = 'p1',
  selecionada = false, indisponivel = false, copias = 0, esticar = false,
  ataque, vida, onClick, title, children,
}) => {
  const m = MEDIDAS[tamanho];
  const [caixaDaRegra, regraCortada] = useCortada(dados.regra);
  const esmalte = esmalteDe(dono);
  const corte = corteCss(m.perna, CANTOS_POR_TIPO[dados.tipo]);
  const atk = ataque ?? dados.ataque;
  const hp = vida ?? dados.vida;

  return (
    <div
      onClick={onClick}
      title={title}
      // A carta é clicável inteira, e não pode ser um `<button>`: dentro de um
      // botão só cabe conteúdo de frase, e a carta tem janela, faixa e rodapé,
      // que são blocos. `role` + `tabIndex` + tecla é o caminho acessível —
      // sem isso a mão e o construtor ficam inalcançáveis pelo teclado.
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
      } : undefined}
      aria-pressed={onClick ? selecionada : undefined}
      data-carta={dados.id}
      data-tipo={dados.tipo}
      style={{
        position: 'relative',
        width: esticar ? '100%' : m.largura,
        // O PISO da proporção (`PROPORCAO_DA_CARTA`): a carta nunca fica mais
        // baixa que largura × 1,4, e pode passar disso quando a regra é longa.
        // Esticada não tem piso — ali quem manda na largura é o contêiner, e
        // uma altura mínima calculada sobre a largura NOMINAL mentiria.
        minHeight: esticar ? undefined : Math.round(m.largura * PROPORCAO_DA_CARTA),
        display: 'flex', flexDirection: 'column',
        flexShrink: 0,
        cursor: onClick ? 'pointer' : undefined,
        // A SELEÇÃO é latão e elevação, não um segundo fundo: a carta
        // selecionada sobe, as outras continuam iguais a si mesmas.
        transform: selecionada ? 'translateY(-10px)' : undefined,
        filter: indisponivel && !selecionada ? 'saturate(0.35)' : undefined,
        opacity: indisponivel && !selecionada ? 0.92 : 1,
        transition: 'transform 180ms ease, opacity 180ms ease, filter 180ms ease',
      }}
    >
      {/* A borda é uma camada por baixo, recortada igual: `clip-path` corta a
          borda do CSS fora, então ela tem que ser desenho, não `border`. */}
      <div
        style={{
          clipPath: corte,
          background: selecionada ? LATAO.base : varTema('aresta'),
          padding: selecionada ? 2 : 1,
          boxShadow: selecionada ? ELEVACAO.alta : ELEVACAO.baixa,
          // As duas camadas CRESCEM, senão o piso de altura do pai não empurra
          // nada: a sobra ficaria por baixo da face, como uma tira de borda.
          // Quem recebe a sobra é o rodapé de stats, que já tem `margin-top:
          // auto` — então a carta respira embaixo em vez de esticar a janela.
          flex: 1, display: 'flex', flexDirection: 'column',
        }}
      >
        <div
          style={{
            clipPath: corte,
            background: varTema('faceAlta'),
            color: varTema('texto'),
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* ── custo + nome ───────────────────────────────── */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: ESPACO.xs,
            padding: `${ESPACO.xs}px ${ESPACO.sm}px`,
            // O selo de cópias mora no canto superior DIREITO, por cima da
            // borda: sem esta folga ele cobria o fim do nome, e nomes longos
            // ("Landsknecht") passavam por baixo dele em vez de reticenciar.
            paddingRight: copias > 0 ? 20 : ESPACO.sm,
          }}>
            <Custo valor={dados.custo} lado={m.nome + 8} />
            <span style={{
              flex: 1, minWidth: 0,
              fontSize: m.nome, fontWeight: TIPO.peso.negro, lineHeight: 1.15,
              letterSpacing: '0.01em',
              // Uma linha, corta com reticências — NUNCA duas (§6). Nome de
              // duas linhas empurra a janela e a mão deixa de ter uma altura.
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              textAlign: 'right',
            }}>
              {dados.nome}
            </span>
          </div>

          {/* ── janela: o glifo, sobre o esmalte do dono ───── */}
          <div data-janela style={{
            height: m.janela,
            background: esmalte.base,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: PEDRA[50],
            boxShadow: `inset 0 1px 0 ${esmalte.claro}, inset 0 -1px 0 ${esmalte.escuro}`,
          }}>
            {dados.tipo === 'unidade' && dados.classe
              ? <UnitGlyph unitClass={dados.classe} size={m.glifo} />
              : <CardGlyph cardId={dados.id} size={m.glifo} />}
          </div>

          {/* ── faixa: é ELA que diz o tipo ─────────────────── */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: ESPACO.sm,
            padding: `${ESPACO.xs}px ${ESPACO.sm}px`,
            color: varTema('textoFraco'),
          }}>
            <span style={{ flex: 1, height: 1, background: 'currentColor', opacity: 0.4 }} />
            <span style={{
              fontSize: m.rotulo, fontWeight: TIPO.peso.negro,
              textTransform: 'uppercase', letterSpacing: TIPO.rastreio.titulo,
              whiteSpace: 'nowrap',
            }}>
              {rotuloDoTipo(dados.tipo, rotulos)}
            </span>
            <span style={{ flex: 1, height: 1, background: 'currentColor', opacity: 0.4 }} />
          </div>

          {/* ── regra ───────────────────────────────────────── */}
          {m.regra !== null && dados.regra && (
            <div
              ref={caixaDaRegra}
              title={m.linhas === null ? undefined : dados.regra}
              data-cortada={regraCortada ? '' : undefined}
              style={{
                padding: `0 ${ESPACO.sm}px ${ESPACO.sm}px`,
                fontSize: m.regra, lineHeight: 1.45,
                color: varTema('texto'), opacity: 0.85,
                // ALTURA EXATA de `linhas` linhas, não `-webkit-line-clamp`:
                // o clamp depende de `-webkit-box`, que o React nem sempre
                // serializa, e o que apareceu na tela foram três linhas e
                // meia — a quarta cortada ao meio, vazando da carta.
                ...(m.linhas === null ? {} : {
                  height: Math.round(m.regra! * 1.45 * m.linhas),
                  overflow: 'hidden',
                  // A ÚLTIMA LINHA SE APAGA quando há mais texto embaixo.
                  // Medido: com a carta na largura de desenho, 30 das 33
                  // regras não cabem em três linhas — e alargar quase não
                  // ajuda (25/33 a 176px, 19/33 a 210px), porque o texto é
                  // longo, não a caixa é estreita. O corte seco lia como
                  // frase que simplesmente para. Isto é MÁSCARA, não cor:
                  // não nomeia tinta nenhuma, sobrevive à troca de tema e ao
                  // `grayscale(1)`, e quando a regra acaba antes a máscara
                  // cai sobre espaço vazio e não aparece. A regra inteira
                  // continua no `title` e na carta `grande`, que não corta.
                  // `currentColor`, e não um preto escrito à mão: numa
                  // máscara só o ALFA conta, então qualquer cor opaca serve —
                  // e nomear uma seria cravar tinta num arquivo de `ui/`, que
                  // é exatamente o que `ui/superficie.test.ts` varre.
                  ...(regraCortada ? {
                    maskImage: MASCARA_DO_CORTE,
                    WebkitMaskImage: MASCARA_DO_CORTE,
                  } : {}),
                }),
              }}
            >
              {dados.regra.split('\n').map((linha, i) => {
                const [cabeca, ...resto] = linha.split('—');
                return (
                  <p key={i} style={{ margin: i === 0 ? 0 : `${ESPACO.xs}px 0 0` }}>
                    {resto.length > 0
                      ? <><strong>{cabeca}—</strong>{resto.join('—')}</>
                      : linha}
                  </p>
                );
              })}
            </div>
          )}

          {children}

          {/* ── stats: só unidade ───────────────────────────── */}
          {dados.tipo === 'unidade' && atk !== undefined && hp !== undefined && (
            <div data-stats style={{
              marginTop: 'auto',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: `${ESPACO.xs}px ${ESPACO.sm}px`,
              borderTop: `1px solid ${varTema('aresta')}`,
              fontSize: m.stats, fontWeight: TIPO.peso.display,
              fontVariantNumeric: 'tabular-nums',
            }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: ESPACO.xs }}>
                <MarcaAtaque size={m.stats} />{atk}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: ESPACO.xs }}>
                <MarcaVida size={m.stats} />{hp}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Cópias na receita: o construtor de baralho, e só ele. */}
      {copias > 0 && (
        <span style={{
          // À ESQUERDA ficava em cima do hexágono de custo, que é o canto
          // superior esquerdo da grade da §6.
          position: 'absolute', top: -6, right: -6,
          minWidth: 22, height: 22, padding: `0 ${ESPACO.xs}px`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          // MOLDURA, não latão. Os dois selos eram da MESMA tinta — hexágono
          // de latão à esquerda, quadrado de latão à direita — e a 22px a
          // forma não dá conta sozinha: lidos de relance, o custo de mana e a
          // contagem de cópias viravam o mesmo par de números dourados no
          // alto da carta. Latão é RECURSO (§4), e mana é recurso; quantas
          // cópias eu pus na receita não é dado da carta, é CHROME do
          // construtor — então ele veste a paleta do chrome, que é a mesma
          // dos rótulos e das bordas desta tela. A aresta existe porque o
          // selo encosta metade na carta clara e metade na moldura escura.
          //
          // E o selo é CLARO, não escuro. Tirar o latão resolveu a confusão
          // com a mana e criou a seguinte: `molduraAlta` é PEDRA[800] e a
          // página do construtor é `moldura`, PEDRA[900] — sete pontos de
          // luminância entre os dois, e o selo mora em `top:-6, right:-6`,
          // ou seja, quase todo FORA da carta, lido contra a página. Ele
          // sumia, e só aparecia no pedaço que encavala o topo branco. O
          // selo tem que separar das DUAS superfícies que toca, então ele é
          // o cinza do meio (`molduraTextoFraco`: PEDRA[300] no claro,
          // PEDRA[200] no escuro) com texto `moldura`. Branco (`molduraTexto`)
          // também separa, mas vira a coisa mais clara do canto e passa a ler
          // como botão de fechar.
          background: varTema('molduraTextoFraco'), color: varTema('moldura'),
          outline: `1px solid ${varTema('molduraAresta')}`, outlineOffset: -1,
          fontSize: TIPO.micro, fontWeight: TIPO.peso.display,
          clipPath: corteCss(5),
          boxShadow: ELEVACAO.baixa,
        }}>
          ×{copias}
        </span>
      )}
    </div>
  );
};
