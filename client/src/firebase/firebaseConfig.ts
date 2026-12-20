// ============================================================
//  firebase/firebaseConfig.ts
//  Inicializa o app Firebase com as credenciais do .env
//  Veja client/.env.example para a lista de variáveis.
// ============================================================

import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
};

/**
 * Credenciais obrigatórias. `initializeApp` NÃO lança com valores undefined,
 * então o try/catch anterior nunca protegia nada: `auth` e `db` ficavam
 * não-nulos e o erro só aparecia depois, como falha de rede em runtime.
 */
const REQUIRED_KEYS = ['apiKey', 'authDomain', 'projectId', 'appId'] as const;
const missing = REQUIRED_KEYS.filter(key => !firebaseConfig[key]);

export const isFirebaseConfigured = missing.length === 0;

/** `projectId` -> `VITE_FIREBASE_PROJECT_ID`. Era literal dentro do aviso. */
function nomeDaVariavel(chave: string): string {
  return `VITE_FIREBASE_${chave.replace(/[A-Z]/g, c => '_' + c).toUpperCase()}`;
}

/**
 * As variáveis obrigatórias que faltam, com o nome que a pessoa digita no
 * painel do deploy. A página `/status` lista isto; o aviso do console usa a
 * mesma fonte, para não haver duas listas discordando.
 */
export const credenciaisFaltando: readonly string[] = missing.map(nomeDaVariavel);

/**
 * O projeto do Firebase com que ESTE build fala.
 *
 * É informação pública — vai dentro do bundle de qualquer jeito, e quem
 * protege o banco são as regras, não ela. Mostrar na tela responde a pergunta
 * que só se respondia abrindo o painel do deploy: "as variáveis apontam para o
 * projeto onde eu publiquei as regras?". Apontar para outro projeto é
 * indistinguível de regra errada pelo sintoma.
 */
export const projectIdConfigurado: string | null = firebaseConfig.projectId ?? null;

/**
 * Falar com os EMULADORES locais em vez da nuvem.
 *
 * Existe porque o caminho de rede do PvP era a única parte do jogo que nunca
 * tinha sido exercitada de verdade: testes de regra rodam contra o emulador,
 * mas sem cliente; testes de unidade rodam o cliente, mas sem rede. No meio
 * dos dois mora tudo o que só quebra em rede — `onSnapshot` que coalesce,
 * transação que perde a corrida, regra que recusa um `update` que passava no
 * papel. `npm run pvp` fecha esse vão com dois navegadores de verdade.
 *
 * Só liga por `client/.env.emulador`, e o aviso no console é de propósito: um
 * build de produção que caísse aqui falaria com `127.0.0.1` e pareceria
 * simplesmente "offline".
 */
export const usarEmulador = import.meta.env.VITE_FIREBASE_EMULADOR === '1';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    if (usarEmulador) {
      console.warn('🧪 Firebase nos EMULADORES locais (auth 9099, firestore 8080).');
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
    }
  } catch (error) {
    console.error('Firebase: falha ao inicializar.', error);
    app = null;
    auth = null;
    db = null;
  }
} else {
  console.warn(
    `⚠️ Firebase desativado — faltam as variáveis: ${credenciaisFaltando.join(', ')}. ` +
    'O jogo roda normalmente offline (solo e sandbox); o PvP fica indisponível.'
  );
}

export { auth, db };
export default app;
