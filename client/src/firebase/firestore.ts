// ============================================================
//  firebase/firestore.ts
//  Funções de banco de dados: perfis, partidas, ranking, PvP
// ============================================================

import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  increment,
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  writeBatch,
  runTransaction,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebaseConfig';
import { ERRO_SEM_FIREBASE } from './diagnosticoPvp';
import type { GameState } from 'shared';

// ── Tipos ──────────────────────────────────────────────────

export interface UserProfile {
  displayName: string;
  email: string;
  createdAt?: unknown; // serverTimestamp
  stats: {
    wins: number;
    losses: number;
    draws: number;
  };
}

export interface MatchRecord {
  players: string[];       // [uid1, uid2]
  winner: string | 'draw'; // uid do vencedor ou 'draw'
  difficulty?: string;     // 'BEGINNER' | 'ELITE' | 'GRANDMASTER' | 'DEUS'
  durationSeconds?: number;
  startedAt?: unknown;
  endedAt?: unknown;
}

// ── Perfil de Usuário ──────────────────────────────────────

/**
 * Cria ou atualiza um perfil de usuário no Firestore.
 * Usa merge para não sobrescrever dados existentes.
 */
export async function createUserProfile(
  uid: string,
  data: { displayName: string; email: string }
): Promise<void> {
  if (!db) return;
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    // Novo usuário: cria o documento com stats zeradas
    await setDoc(ref, {
      ...data,
      createdAt: serverTimestamp(),
      stats: { wins: 0, losses: 0, draws: 0 },
    });
  } else {
    // Usuário existente: atualiza apenas nome/email (sem sobrescrever stats)
    await updateDoc(ref, { displayName: data.displayName, email: data.email });
  }
}

/**
 * Busca o perfil de um usuário pelo UID.
 */
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? (snap.data() as UserProfile) : null;
}

// ── Partidas ───────────────────────────────────────────────

/**
 * Salva o resultado e atualiza as estatísticas do JOGADOR LOCAL.
 *
 * Antes esta função escrevia no documento dos dois jogadores a partir do
 * navegador — qualquer cliente conseguia inflar (ou zerar) o placar alheio.
 * As regras do Firestore agora só permitem que cada um escreva no próprio
 * documento. Um ranking realmente confiável precisa de Cloud Function: o
 * cliente continua podendo mexer no próprio placar.
 */
export async function saveMatchResult(match: MatchRecord, localUid: string): Promise<string> {
  if (!db) return 'offline_match';

  const matchRef = await addDoc(collection(db, 'matches'), {
    ...match,
    endedAt: serverTimestamp(),
  });

  const isRealPlayer = localUid && localUid !== 'ai' && localUid !== 'p1' && localUid !== 'p2';
  if (isRealPlayer && match.players.includes(localUid)) {
    const result =
      match.winner === localUid ? 'wins'
      : match.winner === 'draw' ? 'draws'
      : 'losses';

    await updateDoc(doc(db, 'users', localUid), {
      [`stats.${result}`]: increment(1),
    });
  }

  return matchRef.id;
}

// ── Ranking ────────────────────────────────────────────────

/**
 * Retorna os top N jogadores ordenados por vitórias.
 */
export async function getTopPlayers(n = 10): Promise<(UserProfile & { uid: string })[]> {
  if (!db) return [];
  const q = query(
    collection(db, 'users'),
    orderBy('stats.wins', 'desc'),
    limit(n)
  );

  const snap = await getDocs(q);
  return snap.docs.map(d => ({ uid: d.id, ...(d.data() as UserProfile) }));
}

// ── PvP — Lobby / Match em tempo real ─────────────────────

export type LobbyStatus = 'waiting' | 'in_progress' | 'finished';

export interface LobbyDoc {
  code: string;             // código de 6 chars para entrar na sala
  hostId: string;           // uid do criador (joga como p1)
  hostName: string;
  guestId: string | null;   // uid do adversário (joga como p2)
  guestName: string | null;
  status: LobbyStatus;
  createdAt: unknown;
  /**
   * O estado da partida depois da PRIMEIRA ação. Nasce `null` de propósito: a
   * partida é montada pelos DOIS clientes a partir da semente acordada (ver
   * `acordoDeSala.ts`), e não entregue pronta pelo host. Enquanto ninguém
   * jogou, não há estado para transmitir.
   */
  gameState: GameState | null;
  /** Passo 1 do commit-reveal: SHA-256 da semente do host. */
  compromissoHost: string;
  /** Passo 2: a metade do guest, aberta. */
  sementeGuest: string | null;
  /** Passo 3: a revelação do host, conferida contra `compromissoHost`. */
  sementeHost: string | null;
  /**
   * Papel que sinalizou saída definitiva (`pagehide` com `persisted === false`),
   * ou `null`. Custa uma escrita no encerramento e zero escritas durante a
   * partida — nunca heartbeat.
   */
  saiu: 'p1' | 'p2' | null;
  /** uid de quem escreveu o último gameState (checado na recepção). */
  updatedBy?: string;
}

/**
 * Índice público código -> sala. Mantém o documento da partida legível apenas
 * pelos dois participantes: antes, entrar numa sala exigia listar `lobbies`,
 * o que deixava qualquer usuário ler o estado (e as mãos) de partidas alheias.
 * Este documento não guarda nada do jogo.
 */
export interface LobbyCodeDoc {
  lobbyId: string;
  hostName: string;
  status: LobbyStatus;
}

const LOBBY_CODE_LENGTH = 6;
const LOBBY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem I/O/0/1

function generateLobbyCode(): string {
  const bytes = new Uint32Array(LOBBY_CODE_LENGTH);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, b => LOBBY_CODE_ALPHABET[b % LOBBY_CODE_ALPHABET.length]).join('');
}

/**
 * Cria uma nova sala PvP e retorna o ID do documento.
 *
 * Não recebe mais o `GameState`: quem o montava era o host, e um host
 * adulterado refazia o sorteio até a mão sair boa. Agora ele publica só o
 * COMPROMISSO da metade dele da semente — ver `shared/sementeDaPartida.ts`.
 */
export async function createLobby(
  hostId: string,
  hostName: string,
  compromissoHost: string
): Promise<{ lobbyId: string; code: string }> {
  if (!db) throw new Error(ERRO_SEM_FIREBASE);

  const code = generateLobbyCode();
  const lobbyRef = doc(collection(db, 'lobbies'));

  // Sala e índice do código são gravados juntos para não existir código órfão.
  const batch = writeBatch(db);
  batch.set(lobbyRef, {
    code,
    hostId,
    hostName,
    guestId: null,
    guestName: null,
    status: 'waiting' as LobbyStatus,
    createdAt: serverTimestamp(),
    gameState: null,
    updatedBy: hostId,
    compromissoHost,
    sementeGuest: null,
    sementeHost: null,
    saiu: null,
  });
  batch.set(doc(db, 'lobbyCodes', code), {
    lobbyId: lobbyRef.id,
    hostName,
    status: 'waiting' as LobbyStatus,
  });
  await batch.commit();

  return { lobbyId: lobbyRef.id, code };
}

/**
 * Entra numa sala pelo código.
 *
 * A versão anterior lia as 20 salas mais recentes e filtrava no cliente: salas
 * mais antigas ficavam inacessíveis e, sem transação, dois convidados podiam
 * ocupar a mesma vaga. Agora o código resolve direto para o id da sala e a
 * ocupação da vaga é atômica.
 */
export async function joinLobbyByCode(
  code: string,
  guestId: string,
  guestName: string,
  sementeGuest: string
): Promise<{ lobbyId: string; hostName: string; compromissoHost: string } | null> {
  // `null` aqui quer dizer UMA coisa: a sala não existe (ou a vaga já foi
  // tomada). Sem Firebase não é isso — e devolver `null` fazia a tela dizer
  // "sala não encontrada" para quem nem tinha servidor para procurar nela.
  if (!db) throw new Error(ERRO_SEM_FIREBASE);
  const database = db;

  const normalized = code.trim().toUpperCase();
  const codeSnap = await getDoc(doc(database, 'lobbyCodes', normalized));
  if (!codeSnap.exists()) return null;

  const { lobbyId } = codeSnap.data() as LobbyCodeDoc;
  const lobbyRef = doc(database, 'lobbies', lobbyId);

  try {
    return await runTransaction(database, async transaction => {
      const lobbySnap = await transaction.get(lobbyRef);
      if (!lobbySnap.exists()) return null;

      const lobby = lobbySnap.data() as LobbyDoc;
      if (lobby.status !== 'waiting' || lobby.guestId) return null;
      if (lobby.hostId === guestId) return null; // não dá para jogar sozinho

      // A metade do guest sobe JUNTO com a ocupação da vaga, na mesma
      // transação: sem ela a sala ficaria num estado em que há guest e não há
      // o que acordar, e o host não saberia se espera ou desiste.
      transaction.update(lobbyRef, {
        guestId,
        guestName,
        status: 'in_progress' as LobbyStatus,
        sementeGuest,
      });
      transaction.update(doc(database, 'lobbyCodes', normalized), {
        status: 'in_progress' as LobbyStatus,
      });

      return { lobbyId, hostName: lobby.hostName, compromissoHost: lobby.compromissoHost };
    });
  } catch (error) {
    console.error('Falha ao entrar na sala:', error);
    return null;
  }
}

/**
 * Passo 3 do commit-reveal: o host revela a semente dele.
 *
 * Só depois de ver `sementeGuest` na sala — revelar antes seria entregar ao
 * guest a chance de escolher a metade dele sabendo o resultado, que é
 * exatamente o que o compromisso existe para impedir, só que do outro lado.
 */
export async function revelarSemente(lobbyId: string, sementeHost: string): Promise<void> {
  if (!db) throw new Error(ERRO_SEM_FIREBASE);
  await updateDoc(doc(db, 'lobbies', lobbyId), { sementeHost });
}

/**
 * A sonda da página `/status`: dá para criar e apagar uma sala?
 *
 * Mora AQUI, ao lado de `createLobby`, e não na página: o que ela precisa
 * provar é que o documento que `createLobby` escreve passa pelas regras, e um
 * molde copiado para outro arquivo deriva do original sem ninguém notar.
 *
 * Escreve só em `lobbies`, de propósito, e NÃO no índice de códigos. A regra
 * de `lobbyCodes` proíbe `delete` — código apagado é código que pode ser
 * reusado apontando para outra sala —, então uma sonda que criasse o índice
 * deixaria lixo a cada clique. E `lobbies` é a mais restritiva das duas
 * (`lobbyCodes` só pede estar autenticado), então é ela que vale testar: um
 * código sem índice não deixa ninguém entrar, e some junto no `delete`.
 */
export async function testarEscritaDeSala(
  hostId: string,
  compromissoHost: string,
): Promise<void> {
  if (!db) throw new Error(ERRO_SEM_FIREBASE);

  const ref = doc(collection(db, 'lobbies'));
  await setDoc(ref, {
    code: generateLobbyCode(),
    hostId,
    hostName: 'status',
    guestId: null,
    guestName: null,
    status: 'waiting' as LobbyStatus,
    createdAt: serverTimestamp(),
    gameState: null,
    updatedBy: hostId,
    compromissoHost,
    sementeGuest: null,
    sementeHost: null,
    saiu: null,
  });

  // A sala só é apagável pelo host (`firestore.rules`), então este `delete`
  // também prova que o `hostId` gravado é mesmo o desta sessão.
  await deleteDoc(ref);
}

/**
 * Busca única do documento da sala (`getDoc`, 1 leitura) para decidir a
 * retomada após F5 ou recarregamento da aba em segundo plano. Não abre
 * `onSnapshot`.
 */
export async function obterSala(lobbyId: string): Promise<LobbyDoc | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, 'lobbies', lobbyId));
  if (!snap.exists()) return null;
  return snap.data() as LobbyDoc;
}

/**
 * Escuta mudanças em tempo real no documento da sala.
 * Retorna a função para cancelar o listener (unsubscribe).
 */
export function subscribeToLobby(
  lobbyId: string,
  callback: (lobby: LobbyDoc) => void
): Unsubscribe {
  if (!db) return () => {};
  return onSnapshot(doc(db, 'lobbies', lobbyId), snap => {
    if (snap.exists()) callback(snap.data() as LobbyDoc);
  });
}

/**
 * Empurra o novo gameState para o Firestore após uma ação.
 * Só quem tem o turno deve chamar isso.
 */
export async function pushGameState(
  lobbyId: string,
  gameState: GameState,
  updatedBy: string
): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, 'lobbies', lobbyId), { gameState, updatedBy });
}

/**
 * Marca a sala como finalizada.
 */
export async function closeLobby(lobbyId: string, code?: string): Promise<void> {
  if (!db) return;
  const batch = writeBatch(db);
  batch.update(doc(db, 'lobbies', lobbyId), { status: 'finished' as LobbyStatus });
  if (code) batch.update(doc(db, 'lobbyCodes', code.toUpperCase()), { status: 'finished' as LobbyStatus });
  await batch.commit();
}

/**
 * Sinaliza uma única vez que este participante saiu definitivamente da sala
 * (aba fechada ou navegação definitiva no `pagehide`). Custa 1 escrita e não
 * usa heartbeat periódico.
 */
export async function sinalizarSaida(lobbyId: string, papel: 'p1' | 'p2'): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, 'lobbies', lobbyId), { saiu: papel });
}

/**
 * Limpa o sinal de saída quando o participante volta à sala (ex.: F5 / reload).
 * Sem isto o aviso de abandono ficaria preso na tela do adversário após a volta.
 */
export async function limparSaida(lobbyId: string): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, 'lobbies', lobbyId), { saiu: null });
}
