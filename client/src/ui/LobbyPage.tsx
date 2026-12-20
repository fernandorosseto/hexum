// ============================================================
//  ui/LobbyPage.tsx
//  Tela de sala PvP: criar sala (host) ou entrar por código (guest)
//
//  A 7.6 tirou daqui a sexta família de cor da interface: tudo era ÍNDIGO
//  (`from-indigo-600 to-indigo-500`, `border-indigo-500/30`, o halo
//  `rgba(99,102,241,0.3)`), que não é cor de nada no jogo — nem esmalte, nem
//  latão, nem pedra. E os ícones eram emoji (⚔️ 🏰 🚪 📋 ⏳ ⚠️). Hoje a ação é
//  latão, a superfície é `Painel`, e o erro se diz por FORMA: o triângulo de
//  alerta, que sobrevive a `grayscale(1)` — vermelho de erro, aqui, seria o
//  esmalte do p2 falando de outra coisa.
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
import { useGameStore } from '../store/gameStore';
import { createLobby, joinLobbyByCode, subscribeToLobby, revelarSemente } from '../firebase/firestore';
import { guardarSementeHost, lerSementeHost, apagarSementeHost } from '../firebase/sementeLocal';
import { situacaoDoAcordo, type MotivoDeQuebra } from '../firebase/acordoDeSala';
import { isFirebaseConfigured } from '../firebase/firebaseConfig';
import { disponibilidadeDoPvp, motivoDaFalha, CHAVE_DO_MOTIVO } from '../firebase/diagnosticoPvp';
import { sortearSemente, compromissoDe } from 'shared';
import { translations } from './translations';
import { Fundo } from '../art/Fundo';
import { Painel } from './Painel';
import { Abas } from './Abas';
import { Campo } from './Campo';
import { Botao } from './Botao';
import { Titulo, Rotulo } from './Tipografia';
import { Girando } from './Girando';
import { IconeAlerta, IconeCopiar, IconeVoltar, IconeTorre, IconePorta } from '../art/Icone';
import { corteCss, LATAO, TIPO, ESPACO } from '../art/tokens';
import { varTema } from '../art/tema';

type LobbyTab = 'create' | 'join';

export const LobbyPage: React.FC = () => {
  const { user, loading: autenticando, sessaoReal } = useAuth();
  const { setCurrentView, setLobbySession, iniciarPartidaPvp, setPlayerNames, clearLobbySession } = useGameStore();
  const language = useGameStore(state => state.language);
  const t = translations[language];

  const [tab, setTab]           = useState<LobbyTab>('create');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [joinCode, setJoinCode] = useState('');

  // Estado depois de criar a sala OU de entrar nela: os dois lados agora
  // esperam, porque os dois precisam do acordo de semente antes de jogar.
  const [waitingLobbyId, setWaitingLobbyId] = useState<string | null>(null);
  const [roomCode, setRoomCode]             = useState('');
  const [papelNaEspera, setPapelNaEspera]   = useState<'p1' | 'p2'>('p1');
  const [acordoQuebrado, setAcordoQuebrado] = useState<MotivoDeQuebra | null>(null);

  // A metade do host, que NÃO sobe junto com a sala — só o hash dela sobe. Fica
  // num ref e não no estado porque mudá-la nunca deve redesenhar nada, e
  // porque ela precisa sobreviver ao redesenho do efeito que revela.
  const sementeHostRef = useRef<string | null>(null);
  const jaRevelou      = useRef(false);

  // O compromisso como ele era no PRIMEIRO contato com a sala. Trocá-lo depois
  // é o ataque que furaria tudo — ver `MotivoDeQuebra` em `acordoDeSala.ts`.
  const compromissoFixado = useRef<string | null>(null);

  const displayName = user?.displayName ?? user?.email ?? 'Player';

  // POR QUE o PvP pode não estar disponível — respondido ANTES do clique, para
  // não pôr na frente da pessoa um botão que não tem como funcionar. É isto que
  // o "Erro ao criar sala. Tente novamente." escondia: em dois dos casos não
  // havia o que tentar de novo.
  const indisponivel = disponibilidadeDoPvp(isFirebaseConfigured, sessaoReal);

  // Limpa qualquer sessão PvP anterior no início para evitar estados residuais,
  // EXCETO quando viemos de uma retomada pós-F5 de uma sala ainda em acordo
  // (`retomandoAcordo === true` — Plano B3).
  useEffect(() => {
    const estado = useGameStore.getState();
    if (estado.retomandoAcordo && estado.lobbyId && estado.myRole) {
      if (estado.myRole === 'p1') {
        sementeHostRef.current = lerSementeHost(estado.lobbyId);
      }
      jaRevelou.current = false;
      compromissoFixado.current = null;
      setRoomCode(estado.lobbyCode ?? '');
      setPapelNaEspera(estado.myRole);
      setWaitingLobbyId(estado.lobbyId);
      useGameStore.setState({ retomandoAcordo: false });
      return;
    }
    clearLobbySession();
  }, [clearLobbySession]);

  // ── Criar sala (host = p1) ─────────────────────────────────
  const handleCreate = async () => {
    if (!user) return;
    setError('');
    setLoading(true);
    try {
      // Passo 1: sorteia a metade do host e publica SÓ o compromisso dela.
      const semente = sortearSemente();
      sementeHostRef.current = semente;
      jaRevelou.current = false;
      const compromisso = await compromissoDe(semente);
      compromissoFixado.current = compromisso;
      const { lobbyId, code } = await createLobby(user.uid, displayName, compromisso);
      // Guarda a metade do host no `localStorage` para sobreviver a um F5 antes
      // de o guest entrar / de o host revelar (Plano B3). Apagada ao iniciar.
      guardarSementeHost(lobbyId, semente);

      setRoomCode(code);
      setPapelNaEspera('p1');
      setLobbySession(lobbyId, code, 'p1');
      setWaitingLobbyId(lobbyId);
    } catch (err) {
      const motivo = motivoDaFalha(err);
      console.error(`[pvp] falha ao criar sala (${motivo})`, err);
      setError(t[CHAVE_DO_MOTIVO[motivo]]);
    } finally {
      setLoading(false);
    }
  };

  // ── O acordo de semente, lido do DOCUMENTO ────────────────
  //  Um efeito só, igual nos dois lados: é a sala que diz em que passo o
  //  protocolo está (ver `acordoDeSala.ts`). O host se reconhece por ter a
  //  semente em mãos — ninguém guarda "em que passo eu acho que estou".
  useEffect(() => {
    if (!waitingLobbyId) return;
    let vivo = true;

    const unsub = subscribeToLobby(waitingLobbyId, (lobby) => {
      void (async () => {
        const passo = await situacaoDoAcordo(lobby, compromissoFixado.current);
        if (!vivo) return;

        if (passo.situacao === 'quebrado') {
          console.error(`[pvp] acordo de semente quebrado (${passo.motivo})`, {
            compromissoHost: lobby.compromissoHost,
            sementeHost: lobby.sementeHost,
            sementeGuest: lobby.sementeGuest,
          });
          setAcordoQuebrado(passo.motivo);
          return;
        }

        // Passo 2 pendente: o guest ainda não entrou. Nada a fazer.
        if (passo.situacao === 'esperando-guest') return;

        // Passo 3: só o host pode revelar, e só uma vez. O `jaRevelou` existe
        // porque o Firestore reentrega o snapshot: sem ele, a mesma revelação
        // seria escrita várias vezes enquanto a primeira não volta.
        if (passo.situacao === 'esperando-revelacao') {
          if (!sementeHostRef.current || jaRevelou.current) return;
          jaRevelou.current = true;
          revelarSemente(waitingLobbyId, sementeHostRef.current).catch(err => {
            jaRevelou.current = false;
            const motivo = motivoDaFalha(err);
            console.error(`[pvp] falha ao revelar a semente (${motivo})`, err);
            if (vivo) setError(t[CHAVE_DO_MOTIVO[motivo]]);
          });
          return;
        }

        // Pronto: os dois lados montam a MESMA partida da mesma semente, e
        // nada de estado de jogo precisou atravessar a rede.
        apagarSementeHost(waitingLobbyId);
        setPlayerNames(lobby.hostName, lobby.guestName || 'Player 2');
        iniciarPartidaPvp(passo.semente);
        unsub();
        setCurrentView('PVP');
      })();
    });

    return () => { vivo = false; unsub(); };
    // `t` entra porque a mensagem de erro sai dele; trocar de idioma no meio da
    // espera só reinscreve o listener, que é barato e idempotente.
  }, [waitingLobbyId, setCurrentView, iniciarPartidaPvp, setPlayerNames, t]);

  // ── Entrar em sala (guest = p2) ────────────────────────────
  const handleJoin = async () => {
    if (!user || !joinCode.trim()) return;
    setError('');
    setLoading(true);
    try {
      // Passo 2: o guest sorteia a metade dele e a publica ABERTA — pode, o
      // host já está preso ao compromisso e ver esta metade não lhe serve.
      const result = await joinLobbyByCode(
        joinCode.trim(), user.uid, displayName, sortearSemente(),
      );
      if (!result) {
        setError(t.errorRoomNotFound);
        return;
      }
      // A partida NÃO começa aqui: falta o host revelar. Quem decide é o
      // efeito acima, lendo a sala.
      compromissoFixado.current = result.compromissoHost;
      setLobbySession(result.lobbyId, joinCode.trim().toUpperCase(), 'p2');
      setPlayerNames(result.hostName, displayName);
      setPapelNaEspera('p2');
      setWaitingLobbyId(result.lobbyId);
    } catch (err) {
      const motivo = motivoDaFalha(err);
      console.error(`[pvp] falha ao entrar na sala (${motivo})`, err);
      setError(t[CHAVE_DO_MOTIVO[motivo]]);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (waitingLobbyId) apagarSementeHost(waitingLobbyId);
    clearLobbySession();
    setCurrentView('MENU');
  };

  // ── O acordo não passou na conferência ────────────────────
  //  Caminho sem volta de propósito: a única saída é sair. Insistir numa sala
  //  cuja revelação não bate seria aceitar a partida que o host escolheu, que
  //  é exatamente o que o commit-reveal existe para recusar.
  if (acordoQuebrado) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <Fundo tema="escuro" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-sm mx-4 text-center"
        >
          <Painel perna={16} elevacao="alta">
            <div
              data-acordo-quebrado={acordoQuebrado}
              style={{
                padding: ESPACO.xxl,
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: ESPACO.lg,
              }}
            >
              <span style={{ color: LATAO.claro }}><IconeAlerta size={32} /></span>
              <Rotulo tamanho={TIPO.micro}>{t.pvpAcordoQuebrado}</Rotulo>
              <p style={{
                margin: 0, fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
                lineHeight: 1.6, color: varTema('molduraTextoFraco'),
              }}>
                {t.pvpAcordoQuebradoDesc}
              </p>
              <Botao tom="latao" tamanho="grande" esticar onClick={handleBack}>
                {t.backToMenu}
              </Botao>
            </div>
          </Painel>
        </motion.div>
      </div>
    );
  }

  // ── Tela de espera: host aguardando guest, ou guest aguardando a revelação ──
  if (waitingLobbyId) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <Fundo tema="escuro" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-sm mx-4 text-center"
        >
          <Painel perna={16} elevacao="alta">
            <div style={{
              padding: ESPACO.xxl,
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: ESPACO.lg,
            }}>
              <Girando size={56} />

              <Rotulo tamanho={TIPO.micro}>
                {papelNaEspera === 'p1' ? t.waitingOpponent : t.pvpEsperandoRevelacao}
              </Rotulo>

              {/* O código é do HOST: é ele quem tem o que ditar. O guest já
                  digitou o dele e o que falta é o host revelar a semente — pôr
                  um código aqui seria dar à pessoa uma coisa para fazer que
                  não existe. */}
              {papelNaEspera === 'p1' ? (
                <>
                  {/* O único número grande da tela, em versalete e com rastreio
                      largo — é para ser DITADO por voz. */}
                  <div style={{
                    width: '100%',
                    padding: `${ESPACO.md}px ${ESPACO.xl}px`,
                    clipPath: corteCss(10),
                    background: varTema('molduraAlta'),
                  }}>
                    <Rotulo tamanho={10}>{t.roomCode}</Rotulo>
                    <Titulo
                      como="h2"
                      tamanho={30}
                      style={{ marginTop: ESPACO.xs, letterSpacing: '0.34em', color: LATAO.claro }}
                    >
                      {roomCode || '...'}
                    </Titulo>
                  </div>

                  <p style={{
                    margin: 0, fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
                    lineHeight: 1.5, color: varTema('molduraTextoFraco'),
                  }}>
                    {t.roomCodeDesc}
                  </p>

                  <Botao
                    tom="latao"
                    tamanho="grande"
                    esticar
                    onClick={() => { if (roomCode) navigator.clipboard.writeText(roomCode); }}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: ESPACO.sm }}
                  >
                    <IconeCopiar size={16} />
                    {t.copyCode}
                  </Botao>
                </>
              ) : (
                <p style={{
                  margin: 0, fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
                  lineHeight: 1.6, color: varTema('molduraTextoFraco'),
                }}>
                  {t.pvpEsperandoRevelacaoDesc}
                </p>
              )}

              <Botao tom="fantasma" tamanho="pequeno" onClick={handleBack}>
                {t.cancelBack}
              </Botao>
            </div>
          </Painel>
        </motion.div>
      </div>
    );
  }

  // ── Ainda não sabemos quem é você ─────────────────────────
  //  Enquanto o Firebase não responde, `sessaoReal` é falso — e perguntar a
  //  disponibilidade aqui acusaria 'sessao-local' por um instante, piscando um
  //  aviso que não é verdade. Então a tela espera, e o botão só existe depois
  //  de a resposta chegar.
  if (autenticando) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <Fundo tema="escuro" />
        <div className="relative z-10">
          <Girando size={56} />
        </div>
      </div>
    );
  }

  // ── Tela principal (criar / entrar) ───────────────────────
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <Fundo tema="escuro" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-sm mx-4"
      >
        <button
          onClick={handleBack}
          style={{
            display: 'flex', alignItems: 'center', gap: ESPACO.sm,
            marginBottom: ESPACO.md,
            border: 'none', background: 'transparent', cursor: 'pointer',
            fontFamily: TIPO.familia.texto, fontSize: TIPO.corpo,
            color: varTema('molduraTextoFraco'),
          }}
        >
          <IconeVoltar size={16} />
          {t.backToMenu}
        </button>

        <Painel perna={16} elevacao="alta">
          <div style={{ padding: `${ESPACO.xl}px ${ESPACO.xl}px ${ESPACO.xxl}px` }}>
            <Titulo como="h1" tamanho={TIPO.titulo}>{t.playVsFriendTitle}</Titulo>
            <p style={{
              margin: `${ESPACO.xs}px 0 ${ESPACO.xl}px`,
              fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
              color: varTema('molduraTextoFraco'),
            }}>
              {t.privateRoom}
            </p>

            {indisponivel !== 'ok' ? (
              /* Sem servidor não há sala, então não há formulário: no lugar do
                 botão vai o MOTIVO. O alerta se diz por FORMA (o triângulo),
                 como o resto desta tela — ver o cabeçalho do arquivo. */
              <div
                data-pvp-indisponivel={indisponivel}
                style={{
                  display: 'flex', flexDirection: 'column', gap: ESPACO.sm,
                  padding: ESPACO.lg,
                  clipPath: corteCss(10),
                  background: varTema('molduraAlta'),
                }}
              >
                <div style={{
                  display: 'flex', alignItems: 'center', gap: ESPACO.sm,
                  color: LATAO.claro,
                }}>
                  <IconeAlerta size={16} />
                  <Rotulo tamanho={TIPO.micro}>{t.pvpIndisponivel}</Rotulo>
                </div>
                <p style={{
                  margin: 0,
                  fontFamily: TIPO.familia.texto, fontSize: TIPO.micro, lineHeight: 1.6,
                  color: varTema('molduraTextoFraco'),
                }}>
                  {t[CHAVE_DO_MOTIVO[indisponivel]]}
                </p>
              </div>
            ) : (
              <>
            <Abas
              nome={t.playVsFriendTitle}
              valor={tab}
              aoTrocar={(id: LobbyTab) => { setTab(id); setError(''); }}
              style={{ marginBottom: ESPACO.xl }}
              opcoes={[
                { id: 'create', rotulo: t.createRoom, icone: <IconeTorre size={14} /> },
                { id: 'join', rotulo: t.join, icone: <IconePorta size={14} /> },
              ]}
            />

            <AnimatePresence mode="wait">
              {tab === 'create' ? (
                <motion.div
                  key="create"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.15 }}
                >
                  <p style={{
                    margin: `0 0 ${ESPACO.xl}px`,
                    fontFamily: TIPO.familia.texto, fontSize: TIPO.corpo, lineHeight: 1.6,
                    color: varTema('molduraTextoFraco'),
                  }}>
                    {t.createRoomDesc}
                  </p>
                  <Botao tom="latao" tamanho="grande" esticar onClick={handleCreate} disabled={loading}>
                    {loading ? t.creatingRoom : t.createRoom}
                  </Botao>
                </motion.div>
              ) : (
                <motion.div
                  key="join"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.15 }}
                  style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.md }}
                >
                  <Campo
                    type="text"
                    placeholder={t.enterCodePlaceholder}
                    value={joinCode}
                    onChange={e => setJoinCode(e.target.value.toUpperCase())}
                    maxLength={6}
                    aria-label={t.roomCode}
                    style={{
                      textAlign: 'center',
                      fontFamily: TIPO.familia.display, fontSize: TIPO.titulo,
                      fontWeight: TIPO.peso.negro, letterSpacing: '0.3em',
                      textTransform: 'uppercase',
                    }}
                  />
                  <Botao
                    tom="latao"
                    tamanho="grande"
                    esticar
                    onClick={handleJoin}
                    disabled={loading || joinCode.length < 6}
                  >
                    {loading ? t.joining : t.joinRoom}
                  </Botao>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: ESPACO.sm,
                    margin: `${ESPACO.md}px 0 0`,
                    fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
                    color: LATAO.claro,
                  }}
                >
                  <IconeAlerta size={14} /> {error}
                </motion.p>
              )}
            </AnimatePresence>
              </>
            )}
          </div>
        </Painel>
      </motion.div>
    </div>
  );
};
