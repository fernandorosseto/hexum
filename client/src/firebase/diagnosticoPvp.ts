// ============================================================
//  firebase/diagnosticoPvp.ts
//  POR QUE o PvP não está disponível — como dado, não como mensagem.
// ============================================================

import type { Dicionario } from '../ui/translations';

/**
 * O PvP tinha um só jeito de falhar na tela: "Erro ao criar sala. Tente
 * novamente." — e "tente novamente" era mentira em três dos quatro casos,
 * porque tentar de novo nunca ia resolver.
 *
 * A cadeia que produzia isso:
 *
 *   1. `useAuth` cai no CONVIDADO LOCAL quando o Firebase não está
 *      configurado, ou quando o login anônimo falha. Esse convidado é um
 *      objeto comum com um uid inventado — ele existe só nesta aba.
 *   2. Como `user` é verdadeiro, o menu e a sala oferecem o botão.
 *   3. `createLobby` lança ("Firebase não inicializado"), ou o Firestore
 *      recusa com `permission-denied` — porque do lado dele `request.auth` é
 *      nulo, e a regra pede `isSelf(hostId)`.
 *   4. `catch { setError(...) }` jogava o motivo fora.
 *
 * O erro não era a falha: era não dizer qual. Aqui o motivo é um VALOR, com
 * um texto para cada um, e a tela mostra o que couber ao caso.
 */
export type MotivoPvp =
  /** Dá para jogar. */
  | 'ok'
  /** Faltam as variáveis do Firebase: o jogo nem conversa com o servidor. */
  | 'sem-configuracao'
  /** Firebase configurado, mas esta sessão é o convidado local (login anônimo
   *  não entrou). O Firestore vai recusar tudo: para ele você não existe. */
  | 'sessao-local'
  /** O Firestore recusou: regra de segurança, ou sessão não autenticada. */
  | 'permissao'
  /** Não chegou lá: offline, serviço fora, bloqueio de rede. */
  | 'rede'
  /** Chegou, falhou, e não sabemos classificar. O texto manda olhar o console. */
  | 'desconhecido';

/**
 * Dá para OFERECER o PvP? Respondido antes de qualquer clique, com o que já
 * se sabe — é o que impede a tela de pôr na frente da pessoa um botão que não
 * tem como funcionar.
 */
export function disponibilidadeDoPvp(
  firebaseConfigurado: boolean,
  sessaoReal: boolean,
): MotivoPvp {
  if (!firebaseConfigurado) return 'sem-configuracao';
  if (!sessaoReal) return 'sessao-local';
  return 'ok';
}

/** Um motivo que NÃO é 'ok' — o que sobra quando alguma coisa falhou. */
export type FalhaPvp = Exclude<MotivoPvp, 'ok'>;

/** Os códigos do Firestore que sabemos ler. O resto cai em 'desconhecido'. */
const POR_CODIGO: Record<string, FalhaPvp> = {
  'permission-denied': 'permissao',
  'unauthenticated': 'permissao',
  'unavailable': 'rede',
  'deadline-exceeded': 'rede',
  'resource-exhausted': 'rede',
  'failed-precondition': 'rede',
};

/**
 * Classifica a falha de uma chamada que JÁ foi tentada.
 *
 * O `FirebaseError` traz `code`; a mensagem que `createLobby` lança quando
 * `db` é nulo não traz, então ela é reconhecida pelo texto — e é por isso que
 * esse texto mora numa constante exportada, e não solto nos dois arquivos.
 */
export const ERRO_SEM_FIREBASE = 'Firebase não inicializado';

export function motivoDaFalha(erro: unknown): FalhaPvp {
  if (erro && typeof erro === 'object') {
    const codigo = (erro as { code?: unknown }).code;
    if (typeof codigo === 'string' && POR_CODIGO[codigo]) return POR_CODIGO[codigo];
  }
  const texto = erro instanceof Error ? erro.message : String(erro ?? '');
  if (texto.includes(ERRO_SEM_FIREBASE)) return 'sem-configuracao';
  // `fetch` recusado pelo navegador (offline, bloqueador) não tem `code`.
  if (/network|fetch|offline/i.test(texto)) return 'rede';
  return 'desconhecido';
}

/**
 * Motivo → a frase que o jogador lê. O mapa mora AQUI, num lugar só: a tela de
 * sala e o menu mostram o mesmo texto para o mesmo motivo, e um motivo novo
 * não compila sem a sua frase (o `Record` é exaustivo).
 *
 * É `import type`, então nada de `ui/` entra no pacote por causa deste
 * arquivo — o que viaja é só a checagem de que a chave existe.
 */
export const CHAVE_DO_MOTIVO: Record<FalhaPvp, keyof Dicionario> = {
  'sem-configuracao': 'pvpSemConfiguracao',
  'sessao-local': 'pvpSessaoLocal',
  'permissao': 'pvpPermissao',
  'rede': 'pvpRede',
  'desconhecido': 'pvpDesconhecido',
};
