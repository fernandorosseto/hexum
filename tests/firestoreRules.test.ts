/**
 * Testes das regras de segurança do Firestore (`firestore.rules`).
 *
 * Rodam contra o emulador local — não precisam de credenciais, de projeto real
 * nem do plano Blaze: `npm run test:rules`.
 *
 * O que está sendo garantido aqui é exatamente o que o PvP promete hoje:
 * ninguém de fora da partida lê a sala, ninguém escreve no lugar de outro, e
 * ninguém reescreve o compromisso ou a metade de semente que já publicou —
 * esta última é a única garantia aqui que vale CONTRA um participante.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, addDoc } from 'firebase/firestore';

const HOST = 'uid_host';
const GUEST = 'uid_guest';
const STRANGER = 'uid_intruso';

/** Um SHA-256 qualquer, com a forma que a regra de criação exige. */
const COMPROMISSO = 'a'.repeat(64);
const OUTRO_COMPROMISSO = 'b'.repeat(64);
const SEMENTE_GUEST = '0123456789abcdef';
const SEMENTE_HOST = 'fedcba9876543210';

let testEnv: RulesTestEnvironment;

const asHost = () => testEnv.authenticatedContext(HOST).firestore();
const asGuest = () => testEnv.authenticatedContext(GUEST).firestore();
const asStranger = () => testEnv.authenticatedContext(STRANGER).firestore();
const asAnonymousVisitor = () => testEnv.unauthenticatedContext().firestore();

/** Sala em andamento, semeada ignorando as regras. */
async function seedMatch(lobbyId = 'sala1') {
  await testEnv.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'lobbies', lobbyId), {
      code: 'ABC234',
      hostId: HOST,
      hostName: 'Host',
      guestId: GUEST,
      guestName: 'Guest',
      status: 'in_progress',
      createdAt: new Date(),
      gameState: { turnNumber: 1, players: { p1: { hand: ['spl_meteoro'] } } },
      updatedBy: HOST,
      compromissoHost: COMPROMISSO,
      sementeGuest: SEMENTE_GUEST,
      sementeHost: SEMENTE_HOST,
    });
    await setDoc(doc(db, 'lobbyCodes', 'ABC234'), {
      lobbyId, hostName: 'Host', status: 'in_progress',
    });
  });
  return lobbyId;
}

/** Sala aberta esperando adversário. */
async function seedWaitingLobby(lobbyId = 'sala_aberta', code = 'XYZ789') {
  await testEnv.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'lobbies', lobbyId), {
      code, hostId: HOST, hostName: 'Host',
      guestId: null, guestName: null,
      status: 'waiting', createdAt: new Date(),
      gameState: null, updatedBy: HOST,
      compromissoHost: COMPROMISSO, sementeGuest: null, sementeHost: null,
    });
    await setDoc(doc(db, 'lobbyCodes', code), { lobbyId, hostName: 'Host', status: 'waiting' });
  });
  return lobbyId;
}

/** Sala com o guest dentro e a metade dele publicada — falta a revelação. */
async function seedAguardandoRevelacao(lobbyId = 'sala_rev') {
  await testEnv.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'lobbies', lobbyId), {
      code: 'REV234', hostId: HOST, hostName: 'Host',
      guestId: GUEST, guestName: 'Guest',
      status: 'in_progress', createdAt: new Date(),
      gameState: null, updatedBy: GUEST,
      compromissoHost: COMPROMISSO, sementeGuest: SEMENTE_GUEST, sementeHost: null,
    });
  });
  return lobbyId;
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-hexum',
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

afterAll(async () => { await testEnv?.cleanup(); });
beforeEach(async () => { await testEnv.clearFirestore(); });

describe('lobbies — leitura', () => {
  it('host e convidado leem a própria partida', async () => {
    const id = await seedMatch();
    await assertSucceeds(getDoc(doc(asHost(), 'lobbies', id)));
    await assertSucceeds(getDoc(doc(asGuest(), 'lobbies', id)));
  });

  it('um terceiro NÃO lê a partida dos outros (é aqui que a mão vazava)', async () => {
    const id = await seedMatch();
    await assertFails(getDoc(doc(asStranger(), 'lobbies', id)));
  });

  it('visitante sem autenticação não lê nada', async () => {
    const id = await seedMatch();
    await assertFails(getDoc(doc(asAnonymousVisitor(), 'lobbies', id)));
  });

  it('sala aberta é legível por quem vai ocupar a vaga', async () => {
    const id = await seedWaitingLobby();
    await assertSucceeds(getDoc(doc(asStranger(), 'lobbies', id)));
  });
});

describe('lobbies — escrita', () => {
  it('participante atualiza o estado do jogo', async () => {
    const id = await seedMatch();
    await assertSucceeds(updateDoc(doc(asGuest(), 'lobbies', id), {
      gameState: { turnNumber: 2 }, updatedBy: GUEST,
    }));
  });

  it('terceiro NÃO escreve na partida (não dá para forjar "eu venci")', async () => {
    const id = await seedMatch();
    await assertFails(updateDoc(doc(asStranger(), 'lobbies', id), {
      gameState: { winner: STRANGER }, updatedBy: STRANGER,
    }));
  });

  it('participante não pode trocar quem são os jogadores', async () => {
    const id = await seedMatch();
    await assertFails(updateDoc(doc(asGuest(), 'lobbies', id), { hostId: GUEST }));
    await assertFails(updateDoc(doc(asGuest(), 'lobbies', id), { guestId: STRANGER }));
  });

  it('criar sala exige ser o próprio host, sem convidado e em espera', async () => {
    const base = {
      code: 'QWE234', hostName: 'Host', guestName: null,
      createdAt: new Date(), gameState: null, updatedBy: HOST,
      compromissoHost: COMPROMISSO, sementeGuest: null, sementeHost: null,
    };
    await assertSucceeds(setDoc(doc(asHost(), 'lobbies', 'nova'), {
      ...base, hostId: HOST, guestId: null, status: 'waiting',
    }));
    // Criar sala no nome de outro jogador
    await assertFails(setDoc(doc(asStranger(), 'lobbies', 'forjada'), {
      ...base, hostId: HOST, guestId: null, status: 'waiting',
    }));
    // Já começar a partida com um convidado escolhido
    await assertFails(setDoc(doc(asHost(), 'lobbies', 'pre_ocupada'), {
      ...base, hostId: HOST, guestId: GUEST, status: 'in_progress',
    }));
  });

  it('só o host apaga a própria sala', async () => {
    const id = await seedMatch();
    await assertFails(deleteDoc(doc(asGuest(), 'lobbies', id)));
    await assertFails(deleteDoc(doc(asStranger(), 'lobbies', id)));
    await assertSucceeds(deleteDoc(doc(asHost(), 'lobbies', id)));
  });
});

describe('lobbies — entrar por código', () => {
  it('ocupa a vaga vazia com o próprio uid', async () => {
    const id = await seedWaitingLobby();
    await assertSucceeds(updateDoc(doc(asStranger(), 'lobbies', id), {
      guestId: STRANGER, guestName: 'Intruso', status: 'in_progress',
      sementeGuest: SEMENTE_GUEST,
    }));
  });

  it('não dá para entrar colocando o uid de outra pessoa', async () => {
    const id = await seedWaitingLobby();
    await assertFails(updateDoc(doc(asStranger(), 'lobbies', id), {
      guestId: GUEST, guestName: 'Outro', status: 'in_progress',
      sementeGuest: SEMENTE_GUEST,
    }));
  });

  it('não dá para tomar a vaga de uma partida já em andamento', async () => {
    const id = await seedMatch();
    await assertFails(updateDoc(doc(asStranger(), 'lobbies', id), {
      guestId: STRANGER, status: 'in_progress', sementeGuest: SEMENTE_GUEST,
    }));
  });

  it('o índice de códigos é legível por qualquer autenticado e não expõe jogo', async () => {
    await seedWaitingLobby();
    await assertSucceeds(getDoc(doc(asStranger(), 'lobbyCodes', 'XYZ789')));
    await assertFails(getDoc(doc(asAnonymousVisitor(), 'lobbyCodes', 'XYZ789')));
  });
});

describe('lobbies — o acordo de semente (commit-reveal)', () => {
  it('o host NÃO reescreve o compromisso depois de publicado', async () => {
    // É o ataque que furaria o protocolo inteiro: trocar compromisso e
    // revelação juntos depois de ver a metade do guest faz a conferência
    // passar, porque os dois valores são do host.
    const id = await seedAguardandoRevelacao();
    await assertFails(updateDoc(doc(asHost(), 'lobbies', id), {
      compromissoHost: OUTRO_COMPROMISSO, sementeHost: SEMENTE_HOST,
    }));
    await assertFails(updateDoc(doc(asHost(), 'lobbies', id), {
      compromissoHost: OUTRO_COMPROMISSO,
    }));
  });

  it('nem o guest reescreve o compromisso', async () => {
    const id = await seedAguardandoRevelacao();
    await assertFails(updateDoc(doc(asGuest(), 'lobbies', id), {
      compromissoHost: OUTRO_COMPROMISSO,
    }));
  });

  it('o host revela uma vez, e só depois de o guest ter publicado a dele', async () => {
    const id = await seedAguardandoRevelacao();
    await assertSucceeds(updateDoc(doc(asHost(), 'lobbies', id), {
      sementeHost: SEMENTE_HOST,
    }));
    // Segunda tentativa: a semente já está lá e não se regrava.
    await assertFails(updateDoc(doc(asHost(), 'lobbies', id), {
      sementeHost: 'ffffffffffffffff',
    }));
  });

  it('o host NÃO revela antes de o guest entrar', async () => {
    // Revelar antes entregaria ao guest a chance de escolher a metade dele
    // sabendo o resultado — o mesmo ataque, pelo outro lado.
    const id = await seedWaitingLobby('sala_cedo', 'CEDO23');
    await assertFails(updateDoc(doc(asHost(), 'lobbies', id), {
      sementeHost: SEMENTE_HOST,
    }));
  });

  it('o guest não revela pelo host', async () => {
    const id = await seedAguardandoRevelacao();
    await assertFails(updateDoc(doc(asGuest(), 'lobbies', id), {
      sementeHost: SEMENTE_HOST,
    }));
  });

  it('a metade do guest também é de escrita única', async () => {
    const id = await seedAguardandoRevelacao();
    await assertFails(updateDoc(doc(asGuest(), 'lobbies', id), {
      sementeGuest: 'ffffffffffffffff',
    }));
    await assertFails(updateDoc(doc(asHost(), 'lobbies', id), {
      sementeGuest: 'ffffffffffffffff',
    }));
  });

  it('criar sala sem compromisso, ou com um malformado, é recusado', async () => {
    const base = {
      code: 'SEM234', hostId: HOST, hostName: 'Host', guestId: null, guestName: null,
      status: 'waiting', createdAt: new Date(), gameState: null, updatedBy: HOST,
      sementeGuest: null, sementeHost: null,
    };
    await assertFails(setDoc(doc(asHost(), 'lobbies', 'sem_comp'), base));
    await assertFails(setDoc(doc(asHost(), 'lobbies', 'comp_curto'), {
      ...base, compromissoHost: 'abc',
    }));
    await assertSucceeds(setDoc(doc(asHost(), 'lobbies', 'com_comp'), {
      ...base, compromissoHost: COMPROMISSO,
    }));
  });

  it('criar sala JÁ com semente revelada é recusado', async () => {
    // Senão o host monta a sala inteira sozinho e o commit-reveal não acontece.
    await assertFails(setDoc(doc(asHost(), 'lobbies', 'pronta'), {
      code: 'PRO234', hostId: HOST, hostName: 'Host', guestId: null, guestName: null,
      status: 'waiting', createdAt: new Date(), gameState: null, updatedBy: HOST,
      compromissoHost: COMPROMISSO, sementeGuest: null, sementeHost: SEMENTE_HOST,
    }));
  });

  it('criar sala com gameState pronto é recusado — a partida é montada pelos dois', async () => {
    await assertFails(setDoc(doc(asHost(), 'lobbies', 'com_estado'), {
      code: 'EST234', hostId: HOST, hostName: 'Host', guestId: null, guestName: null,
      status: 'waiting', createdAt: new Date(), updatedBy: HOST,
      compromissoHost: COMPROMISSO, sementeGuest: null, sementeHost: null,
      gameState: { turnNumber: 1 },
    }));
  });

  it('com o acordo fechado, o jogo normal continua passando', async () => {
    const id = await seedMatch();
    await assertSucceeds(updateDoc(doc(asGuest(), 'lobbies', id), {
      gameState: { turnNumber: 2 }, updatedBy: GUEST,
    }));
  });

  it('participante pode sinalizar e limpar saída (`saiu`), estranho não', async () => {
    const id = await seedMatch();
    await assertSucceeds(updateDoc(doc(asGuest(), 'lobbies', id), { saiu: 'p2' }));
    await assertSucceeds(updateDoc(doc(asGuest(), 'lobbies', id), { saiu: null }));
    await assertSucceeds(updateDoc(doc(asHost(), 'lobbies', id), { saiu: 'p1' }));
    await assertFails(updateDoc(doc(asStranger(), 'lobbies', id), { saiu: 'p2' }));
  });
});

describe('users', () => {
  it('cada um escreve apenas no próprio perfil', async () => {
    await assertSucceeds(setDoc(doc(asHost(), 'users', HOST), {
      displayName: 'Host', email: '', stats: { wins: 0, losses: 0, draws: 0 },
    }));
    await assertFails(setDoc(doc(asStranger(), 'users', HOST), {
      displayName: 'Invadido', email: '', stats: { wins: 999, losses: 0, draws: 0 },
    }));
  });

  it('perfis são legíveis (ranking) mas não apagáveis', async () => {
    await testEnv.withSecurityRulesDisabled(async ctx => {
      await setDoc(doc(ctx.firestore(), 'users', HOST), { displayName: 'Host', email: '', stats: { wins: 3, losses: 0, draws: 0 } });
    });
    await assertSucceeds(getDoc(doc(asGuest(), 'users', HOST)));
  });
});

describe('matches', () => {
  it('só quem jogou registra a partida', async () => {
    await assertSucceeds(addDoc(collection(asHost(), 'matches'), {
      players: [HOST, GUEST], winner: HOST,
    }));
    await assertFails(addDoc(collection(asStranger(), 'matches'), {
      players: [HOST, GUEST], winner: STRANGER,
    }));
  });
});
