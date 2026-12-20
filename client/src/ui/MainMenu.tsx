// ============================================================
//  ui/MainMenu.tsx
//  A porta de entrada.
//
//  O que a 7.6 corrigiu aqui — e era a tela com mais dívida do projeto (88
//  cores literais):
//
//  1. **Cada botão tinha o SEU matiz**: índigo em "Start Battle", esmeralda em
//     "Play vs Friend", ardósia nos outros, âmbar no avatar e no seletor de
//     dificuldade. Seis famílias de cor numa tela só, nenhuma delas do jogo.
//     Hoje há UM destaque — o latão da ação principal — e o resto é pedra.
//     Numa tela, só UMA ação é a ação (ver `ui/Botao.tsx`).
//  2. **⚔️ 🛠️ 👥 🃏 📖 📩 🇧🇷 🇺🇸 eram a sinalização do menu.** Emoji em texto
//     de menu é aceitável (§4), mas aqui eles ERAM o ícone de navegação, e o
//     ⚔️ competia com a marca de ataque que a 7.5 fez virar desenho. Hoje são
//     traços vetoriais, e a língua se diz por PT/EN, não por bandeira — língua
//     não é país.
//  3. `rounded-2xl`/`rounded-xl` em tudo, zero corte de 30°.
// ============================================================
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore, CHAVE_DO_ESTADO_PERSISTIDO, type Difficulty } from '../store/gameStore';
import { CHAVE_DO_DESCARTE } from '../hooks/retomadaDePvp';
import { useAuth } from '../hooks/useAuth';
import { isFirebaseConfigured } from '../firebase/firebaseConfig';
import { disponibilidadeDoPvp } from '../firebase/diagnosticoPvp';
import { logout } from '../firebase/auth';
import { translations } from './translations';
import { Logotipo } from '../art/Logotipo';
import { Fundo } from '../art/Fundo';
import { Painel } from './Painel';
import { Abas } from './Abas';
import { Rotulo } from './Tipografia';
import { MarcaAtaque } from '../art/Marca';
import {
  IconeOficina, IconeDupla, IconeBaralho, IconeLivro, IconeCarta, IconeSair, IconeAlerta, IconeRecusa,
} from '../art/Icone';
import { corteCss, LATAO, PEDRA, TIPO, ESPACO, ELEVACAO, RAIO } from '../art/tokens';
import { varTema } from '../art/tema';

/**
 * Um item do menu. Era cinco botões com cinco molduras de cor diferentes.
 * `principal` é o único que ganha latão — e só há um na tela.
 */
const ItemDeMenu: React.FC<{
  icone: React.ReactNode;
  titulo: string;
  sub: string;
  principal?: boolean;
  onClick: () => void;
}> = ({ icone, titulo, sub, principal = false, onClick }) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex', alignItems: 'center', gap: ESPACO.lg, width: '100%',
      padding: `${principal ? ESPACO.lg : ESPACO.md}px ${ESPACO.lg}px`,
      clipPath: corteCss(principal ? 12 : 10),
      border: 'none', textAlign: 'left', cursor: 'pointer',
      background: principal ? LATAO.base : varTema('molduraAlta'),
      color: principal ? PEDRA[900] : varTema('molduraTexto'),
      boxShadow: principal ? ELEVACAO.media : ELEVACAO.baixa,
      fontFamily: TIPO.familia.texto,
    }}
  >
    <span style={{ display: 'flex', flexShrink: 0, opacity: principal ? 1 : 0.8 }}>{icone}</span>
    <span style={{ display: 'block' }}>
      <span style={{
        display: 'block', fontSize: principal ? TIPO.base : TIPO.corpo,
        fontWeight: TIPO.peso.display, letterSpacing: '0.02em',
      }}>
        {titulo}
      </span>
      <span style={{
        display: 'block', marginTop: 2, fontSize: TIPO.micro - 1,
        opacity: principal ? 0.72 : 0.55,
      }}>
        {sub}
      </span>
    </span>
  </button>
);

// ── Avatar dropdown ───────────────────────────────────────
const UserAvatar: React.FC<{ user: ReturnType<typeof useAuth>['user'] }> = ({ user }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const language = useGameStore(s => s.language);
  const t = translations[language];

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const initial = (user?.displayName ?? user?.email ?? '?')[0].toUpperCase();
  const selo = (lado: number): React.CSSProperties => ({
    width: lado, height: lado, flexShrink: 0,
    borderRadius: RAIO.pilula,
    background: LATAO.base, color: PEDRA[900],
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontFamily: TIPO.familia.display, fontWeight: TIPO.peso.negro,
    fontSize: Math.round(lado * 0.45),
  });

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        style={{ ...selo(38), border: 'none', cursor: 'pointer', boxShadow: ELEVACAO.baixa }}
        aria-label={t.profile}
      >
        {initial}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-12 w-60 z-50"
          >
            <Painel perna={12} elevacao="alta">
              <div style={{
                display: 'flex', alignItems: 'center', gap: ESPACO.md,
                padding: ESPACO.lg,
                borderBottom: `1px solid ${varTema('molduraAresta')}`,
              }}>
                <div style={selo(40)}>{initial}</div>
                <div className="min-w-0" style={{ fontFamily: TIPO.familia.texto }}>
                  <p className="truncate" style={{
                    margin: 0, fontSize: TIPO.corpo, fontWeight: TIPO.peso.negro,
                    color: varTema('molduraTexto'),
                  }}>
                    {user?.displayName ?? 'Player'}
                  </p>
                  <p className="truncate" style={{
                    margin: 0, fontSize: TIPO.micro, color: varTema('molduraTextoFraco'),
                  }}>
                    {user?.email}
                  </p>
                </div>
              </div>

              <div style={{ padding: ESPACO.sm }}>
                <button
                  onClick={async () => {
                    useGameStore.getState().resetGame();
                    useGameStore.getState().setCurrentView('MENU');
                    localStorage.removeItem(CHAVE_DO_ESTADO_PERSISTIDO);
                    await logout();
                    setOpen(false);
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: ESPACO.md, width: '100%',
                    padding: `${ESPACO.sm}px ${ESPACO.md}px`,
                    clipPath: corteCss(6),
                    border: 'none', background: 'transparent', cursor: 'pointer',
                    textAlign: 'left',
                    fontFamily: TIPO.familia.texto, fontSize: TIPO.corpo,
                    fontWeight: TIPO.peso.forte,
                    color: varTema('molduraTextoFraco'),
                  }}
                >
                  <IconeSair size={16} />
                  {t.signOut}
                </button>
              </div>
            </Painel>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ── MainMenu ───────────────────────────────────────────────
/**
 * Seletor de dificuldade.
 *
 * `AI_DIFFICULTY` tinha os tres niveis desde a calibragem, `setDifficulty`
 * existia no store e entrava no `persist` — mas nenhum componente chamava, e o
 * valor inicial era `'dificil'`. Todo jogador, no primeiro contato, pegava a IA
 * mais forte: contra um p1 que so passa a vez ela varre o tabuleiro ate o turno
 * 5. Nivel e escolha do jogador, nao constante de codigo.
 */
const DifficultyPicker: React.FC = () => {
  const difficulty = useGameStore(s => s.difficulty);
  const setDifficulty = useGameStore(s => s.setDifficulty);
  const language = useGameStore(s => s.language);
  const t = translations[language];

  const niveis: { id: Difficulty; label: string; hint: string }[] = [
    { id: 'facil', label: t.diffEasy, hint: t.diffEasyHint },
    { id: 'normal', label: t.diffNormal, hint: t.diffNormalHint },
    { id: 'dificil', label: t.diffHard, hint: t.diffHardHint },
  ];
  const atual = niveis.find(n => n.id === difficulty) ?? niveis[1];

  return (
    <div className="w-full">
      <Rotulo tamanho={10} style={{ display: 'block', marginBottom: ESPACO.sm, paddingLeft: ESPACO.xs }}>
        {t.difficulty}
      </Rotulo>
      <Abas
        nome={t.difficulty}
        valor={difficulty}
        aoTrocar={setDifficulty}
        opcoes={niveis.map(n => ({ id: n.id, rotulo: n.label }))}
      />
      <p style={{
        margin: `${ESPACO.xs}px 0 0`, paddingLeft: ESPACO.xs,
        minHeight: '2.2em', lineHeight: 1.35,
        fontFamily: TIPO.familia.texto, fontSize: TIPO.micro - 1,
        color: varTema('molduraTextoFraco'),
      }}>
        {atual.hint}
      </p>
    </div>
  );
};

export const MainMenu: React.FC = () => {
  const { setCurrentView, language, setLanguage, avisoRetomadaPvp, setAvisoRetomadaPvp } = useGameStore();
  const { user, sessaoReal } = useAuth();
  const t = translations[language];

  const linkDeFeedback = () => window.open('https://forms.gle/c9ReRbd2SAc5dggr7', '_blank');

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* O menu é CHROME: fica escuro mesmo no tema claro, como a moldura. */}
      <Fundo tema="escuro" />

      {/* ── Top bar ── */}
      <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-4 md:px-8 py-4">
        <Rotulo tamanho={TIPO.micro} style={{ color: varTema('molduraTextoFraco') }}>Hexum</Rotulo>
        <div className="flex items-center" style={{ gap: ESPACO.md }}>
          <button
            onClick={() => setLanguage(language === 'pt' ? 'en' : 'pt')}
            style={{
              padding: `${ESPACO.xs}px ${ESPACO.md}px`,
              clipPath: corteCss(6),
              border: 'none', cursor: 'pointer',
              background: varTema('molduraAlta'), color: varTema('molduraTexto'),
              fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
              fontWeight: TIPO.peso.display, letterSpacing: TIPO.rastreio.largo,
            }}
            aria-label={t.language}
          >
            {language === 'pt' ? 'PT' : 'EN'}
          </button>
          <button
            onClick={linkDeFeedback}
            className="hidden md:flex items-center"
            style={{
              gap: ESPACO.sm, border: 'none', background: 'transparent', cursor: 'pointer',
              color: varTema('molduraTextoFraco'),
              fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
              letterSpacing: TIPO.rastreio.largo, textTransform: 'uppercase',
            }}
          >
            <IconeCarta size={16} />
            <span>{t.feedback}</span>
          </button>
          <UserAvatar user={user} />
        </div>
      </div>

      {/* ── Main content — two-column on md+, single column on mobile ──
          A coluna ROLA no celular, e não é zelo preventivo: medido, ela tem
          565px de conteúdo mais 64 de folga no alto, e numa tela de 360×640
          passava 62px do fim — com `overflow-hidden` no invólucro, o "Como
          jogar" ficava CORTADO e o botão de feedback, fora da tela. A 390×760
          sobravam 2px entre ele e o copyright.

          O padrão é `min-h-full` por dentro de quem rola, e NÃO
          `justify-center` em quem rola: com `flex-col justify-center`, o que
          não cabe transborda para CIMA e some — o topo some sem barra de
          rolagem para alcançá-lo. Com `min-h-full` o filho ocupa a tela
          quando sobra espaço (e aí centra) e cresce quando falta (e aí
          rola). */}
      <div className="relative z-10 h-full overflow-y-auto overscroll-contain md:overflow-visible">
      <div className="min-h-full flex flex-col md:flex-row items-center justify-center gap-0 md:gap-12 lg:gap-20 px-4 md:px-12 lg:px-20 pt-12 md:pt-16 pb-3 md:pb-0">

        {/* LEFT — Hero art. Continua raster: é a dívida 2 da §7, e a fase 7.8
            a troca por um lockup vetorial. */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="flex-shrink-0 flex items-center justify-center w-full md:w-auto"
        >
          {/*
            O LOGO EM VETOR (`art/Logotipo.tsx`). Era um PNG de 8,9 MB — mais
            pesado que todo o resto do `dist/` somado — e pintado no par de cor
            de jogador APOSENTADO (verde e roxo), ou seja, a porta de entrada
            contradizia o azul e vermelho do tabuleiro. A largura sai da
            CLASSE, e o `Logotipo` não recebe `largura`: estilo inline ganha de
            classe, e um `largura="100%"` aqui apagaria os cinco pontos de
            corte de uma vez.
          */}
          <Logotipo
            className="relative w-[220px] sm:w-[280px] md:w-[340px] lg:w-[400px] xl:w-[440px]"
            style={{ filter: `drop-shadow(${ELEVACAO.alta})` }}
          />
        </motion.div>

        {/* RIGHT — Actions */}
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut', delay: 0.08 }}
          // O vão sai da CLASSE, não do `style`: no celular a coluna inteira
          // tem 565px de conteúdo, e 4px a menos em cada um dos seis vãos é
          // o que faz o copyright caber na tela sem rolar. Em `style` não dá
          // para variar por tamanho de tela — e estilo inline ganha de
          // classe, então os dois juntos não funcionariam.
          className="flex flex-col w-full max-w-sm md:max-w-[320px] lg:max-w-[360px] gap-2 md:gap-3"
        >
          <div className="md:hidden text-center">
            <Rotulo tamanho={TIPO.micro} style={{ color: varTema('molduraTexto') }}>
              {t.battlefield}
            </Rotulo>
          </div>

          {avisoRetomadaPvp && (
            <div data-retomada-descarte={avisoRetomadaPvp}>
              <Painel perna={8} elevacao="baixa">
                <div style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: ESPACO.sm,
                  padding: `${ESPACO.sm}px ${ESPACO.md}px`,
                }}>
                  <IconeAlerta size={16} style={{ flexShrink: 0, marginTop: 2, color: LATAO.base }} />
                  <p style={{
                    margin: 0,
                    flex: 1,
                    fontFamily: TIPO.familia.texto,
                    fontSize: TIPO.micro,
                    lineHeight: 1.4,
                    color: varTema('molduraTextoFraco'),
                  }}>
                    {t[CHAVE_DO_DESCARTE[avisoRetomadaPvp]]}
                  </p>
                  <button
                    type="button"
                    onClick={() => setAvisoRetomadaPvp(null)}
                    aria-label={t.close}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      padding: 2,
                      cursor: 'pointer',
                      color: varTema('molduraTextoFraco'),
                      display: 'flex',
                    }}
                  >
                    <IconeRecusa size={14} />
                  </button>
                </div>
              </Painel>
            </div>
          )}

          <ItemDeMenu
            principal
            icone={<MarcaAtaque size={22} />}
            titulo={t.startBattle}
            sub={t.quickMatch}
            onClick={() => setCurrentView('PLAY')}
          />

          <DifficultyPicker />

          <div className="flex items-center" style={{ gap: ESPACO.md }}>
            <div className="flex-1" style={{ height: 1, background: varTema('molduraAresta') }} />
            <Rotulo tamanho={10}>{t.or}</Rotulo>
            <div className="flex-1" style={{ height: 1, background: varTema('molduraAresta') }} />
          </div>

          <ItemDeMenu
            icone={<IconeOficina />}
            titulo={t.warSimulator}
            sub={t.trainingGround}
            onClick={() => setCurrentView('SANDBOX')}
          />
          <ItemDeMenu
            icone={<IconeDupla />}
            titulo={t.playVsFriend}
            // O menu não promete o que a sala não pode cumprir: quando falta
            // configuração ou a sessão é só local, o subtítulo já diz que o
            // online está fora — e a tela da sala diz POR QUÊ.
            sub={disponibilidadeDoPvp(isFirebaseConfigured, sessaoReal) === 'ok'
              ? t.privateRoom
              : t.pvpIndisponivel}
            onClick={() => setCurrentView('PVP')}
          />
          <ItemDeMenu
            icone={<IconeBaralho />}
            titulo={t.deckBuilder}
            sub={t.deckBuilderSub}
            onClick={() => setCurrentView('DECK')}
          />
          {/* Como Jogar — permanente, para quem volta depois de um mês. A
              primeira visita abre o painel sozinho (ver App.tsx). */}
          <ItemDeMenu
            icone={<IconeLivro />}
            titulo={t.howToPlay}
            sub={t.howToPlaySub}
            onClick={() => useGameStore.getState().openHowToPlay()}
          />

          <div className="md:hidden flex justify-center pt-1">
            <button
              onClick={linkDeFeedback}
              className="flex items-center"
              style={{
                gap: ESPACO.sm, border: 'none', background: 'transparent', cursor: 'pointer',
                color: varTema('molduraTextoFraco'),
                fontFamily: TIPO.familia.texto, fontSize: 10,
                letterSpacing: TIPO.rastreio.largo, textTransform: 'uppercase',
              }}
            >
              <IconeCarta size={16} />
              <span>{t.sendFeedback}</span>
            </button>
          </div>
        </motion.div>

        {/* O copyright é FILHO do fluxo no celular e fixo no desktop. Era
            `absolute bottom-4` sempre: numa tela curta o menu chegava nele,
            e os dois textos se encostavam sem erro nenhum — medido, 2px entre
            o "Como jogar" e o "© 2026". No fluxo não existe encostar. */}
        <div className="flex justify-center z-10 pointer-events-none w-full pt-4 md:pt-0 md:fixed md:bottom-4 md:inset-x-0">
          <Rotulo tamanho={10}>{t.copyright}</Rotulo>
        </div>
      </div>
      </div>
    </div>
  );
};
