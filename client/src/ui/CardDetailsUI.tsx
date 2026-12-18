// ============================================================
//  ui/CardDetailsUI.tsx
//  A carta em tamanho grande: o que está selecionado, na mão ou no tabuleiro.
//
//  Era a segunda das três leituras de id de carta, e a única que conhecia a
//  REGRA — por isso tinha o seu próprio objeto, os seus oito temas de cor por
//  classe (`UNIT_ART_COLORS`) e os seus ícones de letra ("f" de feitiço, "a"
//  de artefato). Hoje é a mesma `Carta` da mão e do construtor, e o que sobra
//  aqui é o que SÓ esta tela tem: estados ativos, artefatos equipados e o
//  botão de habilidade.
//
//  No CELULAR ele não mora mais no meio da tela. Ficava `fixed left-0
//  top-1/2`, 240px de largura numa tela de 390, e isso é exatamente onde o
//  tabuleiro está: medido, ao escolher o Rei as TRÊS casas de destino ficavam
//  cobertas, e `elementFromPoint` devolvia o painel nas três — não era só
//  tapar, era comer o clique. Para mover a peça era preciso apagar o painel
//  na lupa primeiro.
//
//  A saída não foi encolher: foi mudar de lugar, para a faixa que a MÃO
//  desocupa. O `App` esconde a mão sempre que há casa ou carta escolhida, e é
//  exatamente quando este painel tem o que mostrar — então os 156px
//  reservados embaixo estão livres, garantido, toda vez que ele aparece. A
//  barra cabe ali e NÃO cobre casa nenhuma. A carta inteira continua a um
//  toque de distância, na própria barra ou na lupa.
//
//  No DESKTOP é o contrário: lá sobra coluna, e o que incomodava era o painel
//  PISCAR. Ele lia só `selectedHex`/`selectedCard`, e toda ação do jogo limpa
//  os dois — atacar, mover, curar, jogar carta. Medido no navegador: escolher
//  a peça acende a carta, o clique que ataca APAGA, e a coluna volta ao vazio
//  no exato instante em que a pessoa quer ver o que mudou. O vazio ainda lê
//  como "o clique não pegou", então ela clica outra vez — e com a peça já
//  desmarcada esse clique vira seleção do INIMIGO, e é a carta dele que
//  aparece. Medido na mesma sonda, em três cliques: minha carta → nada →
//  carta do adversário.
//
//  Por isso o desktop cai em `ultimoDetalhe` quando nada está escolhido: a
//  coluna fica na última peça ou carta que O JOGADOR escolheu, com os valores
//  relidos do tabuleiro de agora. Depois de atacar, o painel continua na peça
//  que atacou — a pessoa vê que a jogada saiu e não precisa clicar de novo. O
//  ✕ e o Escape limpam a memória, que é a saída que toda seleção precisa ter.
// ============================================================
import React from 'react';
import { useGameStore } from '../store/gameStore';
import { getFearStatus, buffLabels, ARTIFACT_NAMES } from 'shared';
import { motion } from 'framer-motion';
import { BuffGlyph } from '../art/BuffGlyph';
import { CardGlyph } from '../art/CardGlyph';
import { Carta } from './Carta';
import { dadosDaCarta, dadosDaUnidade, type DadosDaCarta } from './cartaDados';
import { PEDRA, TIPO, ESPACO, corteCss } from '../art/tokens';
import { varTema } from '../art/tema';
import { translations } from './translations';

/**
 * Tem coluna livre à esquerda, ou não tem?
 *
 * Era `window.innerWidth < 768` lido direto no corpo do componente: o valor
 * congelava no primeiro render e só se corrigia quando o store mudava por
 * outro motivo. Girar o aparelho deixava o painel no modo errado.
 *
 * O corte é 1024 (`lg`), e não 768 (`md`), porque a pergunta não é "é um
 * telefone?" — é "cabe uma coluna ao lado do tabuleiro?". A 780×1100 cabia no
 * papel e não cabia na tela: medido no navegador, a carta de 232×296 pousava
 * em cima das casas (-3,0) e (-2,-1), e `elementFromPoint` devolvia o PAINEL
 * nas duas — ou seja, comia o clique delas, que é a armadilha do painel fixo
 * (§4) de volta. Enquanto o painel ia e vinha com a seleção isso passava
 * batido; com ele parado na tela as duas casas morreriam de vez. A 1120 e a
 * 1280 não cobre nenhuma. Abaixo de 1024 o detalhe é a barra do rodapé, que
 * mora na faixa da mão e não cobre casa nenhuma em tamanho nenhum.
 */
const COLUNA_LIVRE = 1024;

function useEstreito(): boolean {
  const [estreito, setEstreito] = React.useState(
    () => typeof window !== 'undefined' && window.innerWidth < COLUNA_LIVRE,
  );
  React.useEffect(() => {
    const medir = () => setEstreito(window.innerWidth < COLUNA_LIVRE);
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);
  return estreito;
}

/** O rótulo do estado sem o emoji: quem desenha o estado é o `BuffGlyph`. */
function semEmoji(texto: string): string {
  return texto.replace(/^[^\p{L}]+/u, '');
}

/** A etiqueta de estado/artefato: mesma forma para os dois. */
const Etiqueta: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{
    display: 'inline-flex', alignItems: 'center', gap: ESPACO.xs,
    padding: `2px ${ESPACO.xs}px`,
    clipPath: corteCss(4),
    background: varTema('aresta'), color: varTema('texto'),
    fontSize: 10, fontWeight: TIPO.peso.negro,
  }}>
    {children}
  </span>
);

export const CardDetailsUI: React.FC = () => {
  const selectedCardId = useGameStore(state => state.selectedCard);
  const selectedHex = useGameStore(state => state.selectedHex);
  const boardUnits = useGameStore(state => state.boardUnits);
  const selectedAbility = useGameStore(state => state.selectedAbility);
  const setSelectedAbility = useGameStore(state => state.setSelectedAbility);
  const currentPlayerId = useGameStore(state => state.currentTurnPlayerId);
  const sandboxMode = useGameStore(state => state.sandboxMode);
  const activePlayer = useGameStore(state => state.players[currentPlayerId]);
  const setSelectedHex = useGameStore(state => state.setSelectedHex);
  const setSelectedCard = useGameStore(state => state.setSelectedCard);
  const isInspectMode = useGameStore(state => state.isInspectMode);
  const isCardDetailsExpanded = useGameStore(state => state.isCardDetailsExpanded);
  const ultimoDetalhe = useGameStore(state => state.ultimoDetalhe);
  const toggleCardDetails = useGameStore(state => state.toggleCardDetails);
  const gameState = useGameStore(state => state);
  const language = useGameStore(state => state.language);
  const t = translations[language];

  const estreito = useEstreito();

  // ── O que está selecionado ───────────────────────────────
  let dados: DadosDaCarta | null = null;
  let dono = 'p1';
  let ataque: number | undefined;
  let vida: number | undefined;
  let buffs: Array<{ type: string; duration: number }> | undefined;
  let artefatos: string[] | undefined;

  const unidadeNoHex = selectedHex
    ? Object.values(boardUnits).find(u => u.position.q === selectedHex.q && u.position.r === selectedHex.r)
    : undefined;

  /**
   * A peça da MEMÓRIA, relida do tabuleiro de agora.
   *
   * É uma busca por id em `boardUnits`, não uma cópia guardada: se ela tomou
   * dano, o painel mostra a vida nova; se morreu, ela simplesmente não está
   * mais lá e o painel se apaga sozinho. Guardar o objeto faria o contrário —
   * um retrato antigo, com a vida de antes do golpe, e cadáver em cartaz.
   */
  const unidadeLembrada = !estreito && ultimoDetalhe?.tipo === 'unidade'
    ? boardUnits[ultimoDetalhe.id]
    : undefined;

  /** O painel está mostrando a memória, e não o que está escolhido agora. */
  let daMemoria = false;

  const vestir = (u: NonNullable<typeof unidadeNoHex>) => {
    dono = u.playerId;
    ataque = u.playerId === 'p2' && sandboxMode ? 0 : u.attack;
    vida = u.hp;
    buffs = u.buffs;
    artefatos = u.equippedArtifacts;
  };

  if (selectedCardId) {
    dados = dadosDaCarta(selectedCardId, language);
    dono = currentPlayerId;
  } else if (unidadeNoHex) {
    // A peça em campo mostra os valores ATUAIS, não os de base.
    dados = dadosDaUnidade(unidadeNoHex.cardId, language);
    if (dados) vestir(unidadeNoHex);
  } else if (unidadeLembrada) {
    dados = dadosDaUnidade(unidadeLembrada.cardId, language);
    if (dados) { vestir(unidadeLembrada); daMemoria = true; }
  } else if (!estreito && ultimoDetalhe?.tipo === 'carta') {
    dados = dadosDaCarta(ultimoDetalhe.id, language);
    if (dados) { dono = currentPlayerId; daMemoria = true; }
  }

  /** Quem o painel está descrevendo — a escolhida ou a lembrada. */
  const unidade = unidadeNoHex ?? unidadeLembrada;

  if (!dados) {
    if (!isInspectMode || !estreito) return null;
    // Modo inspeção no celular, sem nada escolhido ainda: é uma DICA, e dica
    // não ocupa o meio do tabuleiro. Vai numa pílula debaixo do HUD.
    return (
      <motion.div
        initial={{ y: -12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -12, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="fixed inset-x-0 z-40 flex justify-center px-3 pointer-events-none"
        style={{ top: 56 }}
      >
        <div
          className="px-3 py-1.5 text-center pointer-events-auto"
          style={{ clipPath: corteCss(8), background: varTema('faceAlta'), color: varTema('texto') }}
        >
          <span style={{
            fontSize: TIPO.micro, fontWeight: TIPO.peso.display,
            textTransform: 'uppercase', letterSpacing: TIPO.rastreio.largo,
          }}>
            {t.inspectMode}
          </span>
          <span style={{ fontSize: TIPO.micro, color: varTema('textoFraco'), marginLeft: ESPACO.sm }}>
            {t.inspectDetails}
          </span>
        </div>
      </motion.div>
    );
  }

  const temHabilidade =
    !selectedCardId && selectedHex &&
    (dados.classe === 'Cavaleiro' || dados.classe === 'Assassino') &&
    (sandboxMode || dono === currentPlayerId);
  const semMana = !sandboxMode && activePlayer.mana < 3;
  const medo = unidade ? getFearStatus(unidade, gameState) : null;
  const temEstado = Boolean(unidade && (buffs?.length || medo?.inRange));

  // ── Os blocos que só esta tela tem ───────────────────────
  const estados = temEstado ? (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: ESPACO.xs }}>
      {buffs?.map((buff, i) => {
        const info = buffLabels[buff.type];
        if (!info) return null;
        return (
          <Etiqueta key={i}>
            <BuffGlyph buff={buff.type} size={12} />
            {semEmoji(info.label[language])} ({buff.duration}t)
          </Etiqueta>
        );
      })}
      {medo?.inRange && (
        <Etiqueta>
          <BuffGlyph buff="fear" size={12} />
          {t.fear} ({(medo.chance * 100).toFixed(0)}%)
        </Etiqueta>
      )}
    </div>
  ) : null;

  const equipados = artefatos && artefatos.length > 0 ? (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: ESPACO.xs }}>
      {artefatos.map((artId, i) => (
        <Etiqueta key={i}>
          <CardGlyph cardId={artId} size={12} />
          {ARTIFACT_NAMES[artId]?.[language] || artId}
        </Etiqueta>
      ))}
    </div>
  ) : null;

  const habilidade = temHabilidade ? (
    <button
      onClick={(e) => {
        e.stopPropagation();
        const nome = dados.classe === 'Cavaleiro' ? 'choque' : 'salto';
        setSelectedAbility(selectedAbility === nome ? null : nome);
      }}
      style={{
        width: '100%',
        clipPath: corteCss(8),
        border: 'none',
        padding: `${ESPACO.sm}px`,
        background: selectedAbility ? varTema('destaque') : varTema('aresta'),
        color: selectedAbility ? PEDRA[900] : varTema('texto'),
        fontSize: TIPO.micro, fontWeight: TIPO.peso.display,
        textTransform: 'uppercase', letterSpacing: TIPO.rastreio.largo,
        cursor: semMana ? 'not-allowed' : 'pointer',
        opacity: semMana ? 0.4 : 1,
      }}
    >
      {selectedAbility ? t.stop : (dados.classe === 'Cavaleiro' ? t.surge : t.move)}
    </button>
  ) : null;

  const fechar = () => { setSelectedHex(null); setSelectedCard(null); };

  /**
   * No desktop ele fica FORA da carta: por dentro caía em cima do nome, que
   * é alinhado à direita na grade da §6. Na barra do celular é o contrário —
   * fora dela ele flutua sobre o tabuleiro, e vira um alvo de 24px pairando
   * numa casa.
   */
  const botaoFechar = (dentro: boolean) => (
    <button
      onClick={(e) => { e.stopPropagation(); fechar(); }}
      aria-label="fechar"
      style={{
        position: 'absolute', zIndex: 1,
        ...(dentro ? { top: 4, right: 4 } : { top: -10, right: -10 }),
        width: 24, height: 24,
        clipPath: corteCss(6),
        border: 'none', background: varTema('aresta'), color: varTema('texto'),
        fontSize: TIPO.micro, fontWeight: TIPO.peso.display, cursor: 'pointer',
        lineHeight: 1,
      }}
    >
      ✕
    </button>
  );

  /**
   * A regra, em três linhas de ALTURA EXATA — não `-webkit-line-clamp`, pelo
   * mesmo motivo da `Carta`: o clamp depende de `-webkit-box`, que o React
   * nem sempre serializa, e o que aparece é a quarta linha cortada ao meio.
   */
  const LINHAS_NA_BARRA = 3;
  const regraCurta = dados.regra ? (
    <div style={{
      fontFamily: TIPO.familia.texto, fontSize: TIPO.micro, lineHeight: 1.4,
      color: varTema('texto'), opacity: 0.8,
      height: Math.round(TIPO.micro * 1.4 * LINHAS_NA_BARRA),
      overflow: 'hidden',
    }}>
      {dados.regra}
    </div>
  ) : null;

  // ── CELULAR: a faixa que a mão desocupa ──────────────────
  if (estreito) {
    return (
      <motion.div
        initial={{ y: '110%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '110%', opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-2 pb-2 pointer-events-none"
        style={{ paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))' }}
        data-detalhe={isCardDetailsExpanded ? 'aberto' : 'barra'}
      >
        <div className="relative w-full max-w-sm pointer-events-auto">
          {isCardDetailsExpanded ? (
            // Aberta: a carta inteira, subindo do rodapé. Cobre o pé do
            // tabuleiro, e isso é ESCOLHA do jogador — um toque abre, o
            // mesmo toque fecha.
            <div className="max-h-[70vh] overflow-y-auto">
              <Carta
                dados={dados}
                rotulos={t}
                tamanho="grande"
                dono={dono}
                esticar
                ataque={ataque}
                vida={vida}
                onClick={toggleCardDetails}
                title={t.toggleInspect}
              >
                {(estados || equipados || habilidade) && (
                  <div style={{
                    display: 'flex', flexDirection: 'column', gap: ESPACO.xs,
                    padding: `0 ${ESPACO.sm}px ${ESPACO.sm}px`,
                  }}>
                    {estados}
                    {equipados}
                    {habilidade}
                  </div>
                )}
              </Carta>
            </div>
          ) : (
            // Recolhida: a MESMA carta, pequena, deitada ao lado do que só
            // esta tela mostra. Cabe nos 156px da faixa da mão.
            <div
              onClick={toggleCardDetails}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleCardDetails(); } }}
              title={t.toggleInspect}
              className="flex items-center gap-2 w-full cursor-pointer"
              style={{
                clipPath: corteCss(10),
                background: varTema('faceAlta'),
                padding: ESPACO.sm,
              }}
            >
              <Carta
                dados={dados}
                rotulos={t}
                tamanho="pequena"
                dono={dono}
                ataque={ataque}
                vida={vida}
              />
              <div className="min-w-0 flex-1 flex flex-col" style={{ gap: ESPACO.xs }}>
                <span className="truncate" style={{
                  fontFamily: TIPO.familia.texto, fontSize: TIPO.corpo,
                  fontWeight: TIPO.peso.negro, color: varTema('texto'),
                }}>
                  {dados.nome}
                </span>
                {estados}
                {equipados}
                {habilidade}
                {regraCurta}
              </div>
            </div>
          )}
          {/* Na BARRA ele cabe por dentro, no canto vazio à direita. Na
              carta ABERTA, não: por dentro ele cai em cima do nome, que é
              alinhado à direita na grade da carta. Fora, ali, ele fica sobre
              o fundo — a carta sobe do rodapé e o tabuleiro acaba antes. */}
          {botaoFechar(!isCardDetailsExpanded)}
        </div>
      </motion.div>
    );
  }

  // ── DESKTOP: a coluna da esquerda, que é vazia ───────────
  return (
    <motion.div
      initial={{ x: '-100%', opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '-100%', opacity: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      // `w-fit`: sem isso o invólucro ocupa a coluna inteira e o botão de
      // fechar, que é ancorado nele, flutua longe da carta.
      className="z-40 flex flex-col relative w-fit"
      // Legível de fora, como `data-realce` e `data-efeito` (§4): o roteiro de
      // navegador precisa distinguir "esta é a peça escolhida agora" de "esta
      // é a última que eu escolhi", que é a diferença inteira desta mudança.
      data-painel={daMemoria ? 'memoria' : 'selecao'}
    >
      <Carta
        dados={dados}
        rotulos={t}
        tamanho="grande"
        dono={dono}
        ataque={ataque}
        vida={vida}
      >
        {(estados || equipados || habilidade) && (
          <div style={{
            display: 'flex', flexDirection: 'column', gap: ESPACO.xs,
            padding: `0 ${ESPACO.sm}px ${ESPACO.sm}px`,
          }}>
            {estados}
            {equipados}
            {habilidade}
          </div>
        )}
      </Carta>
      {botaoFechar(false)}
    </motion.div>
  );
};
