// ============================================================
//  ui/statusDoSistema.ts
//  Quais linhas a página `/status` mostra, e em que situação cada uma está.
//
//  Isolado da tela pelo mesmo motivo de `hooks/pvpSync.ts`: o que decide é
//  regra, e regra se testa sem montar componente. A `StatusPage` fica só com o
//  desenho e com a interpolação dos valores (o id do projeto, a lista de
//  variáveis que faltam) — a SITUAÇÃO de cada linha sai daqui.
// ============================================================
import type { Dicionario } from './translations';
import { disponibilidadeDoPvp, CHAVE_DO_MOTIVO, type FalhaPvp } from '../firebase/diagnosticoPvp';

/**
 * `aviso` não é `falhou`: o build de emulador está CERTO em desenvolvimento e
 * errado em produção, e a linha não tem como saber onde está rodando. Quem
 * julga é quem lê, e a frase diz o que cada caso significa.
 *
 * `naoTestado` também não é falha: é a sonda de escrita esperando o botão.
 */
export type Situacao = 'ok' | 'falhou' | 'aviso' | 'verificando' | 'naoTestado';

export type ChaveDeVerificacao = 'credenciais' | 'projeto' | 'emulador' | 'login' | 'sala';

export interface Verificacao {
  /** Vira `data-verificacao` no nó: é por aqui que o navegador lê a linha. */
  chave: ChaveDeVerificacao;
  rotulo: keyof Dicionario;
  situacao: Situacao;
  detalhe: keyof Dicionario;
}

/** O estado da sonda de escrita — a única verificação que depende de clique. */
export type EstadoDaSala =
  | { situacao: 'naoTestado' }
  | { situacao: 'verificando' }
  | { situacao: 'ok' }
  | { situacao: 'falhou'; motivo: FalhaPvp };

export interface EntradaDoStatus {
  firebaseConfigurado: boolean;
  projectId: string | null;
  usarEmulador: boolean;
  /** `useAuth().loading` — ainda tentando entrar. */
  autenticando: boolean;
  /** `useAuth().sessaoReal` — o Firebase devolveu um usuário de verdade. */
  sessaoReal: boolean;
  sala: EstadoDaSala;
}

export function verificacoesDoStatus(e: EntradaDoStatus): Verificacao[] {
  const linhas: Verificacao[] = [
    {
      chave: 'credenciais',
      rotulo: 'statusCredenciais',
      situacao: e.firebaseConfigurado ? 'ok' : 'falhou',
      detalhe: e.firebaseConfigurado ? 'statusCredenciaisOk' : 'statusCredenciaisFalta',
    },
    {
      chave: 'projeto',
      rotulo: 'statusProjeto',
      situacao: e.projectId ? 'ok' : 'falhou',
      detalhe: 'statusProjetoDica',
    },
  ];

  // Só aparece quando está ligado: num build normal a linha não tem o que dizer.
  if (e.usarEmulador) {
    linhas.push({
      chave: 'emulador',
      rotulo: 'statusEmulador',
      situacao: 'aviso',
      detalhe: 'statusEmuladorAviso',
    });
  }

  linhas.push({
    chave: 'login',
    rotulo: 'statusLogin',
    situacao: e.autenticando ? 'verificando' : e.sessaoReal ? 'ok' : 'falhou',
    detalhe: e.autenticando
      ? 'statusLoginEntrando'
      : e.sessaoReal
        ? 'statusLoginOk'
        // A MESMA frase que a sala mostra para o mesmo motivo: duas telas
        // explicando a mesma causa com palavras diferentes leem como duas
        // causas. `disponibilidadeDoPvp` só devolve 'ok' quando `sessaoReal`
        // é verdadeiro, que é o ramo de cima — aqui ele nunca cai.
        : CHAVE_DO_MOTIVO[
          disponibilidadeDoPvp(e.firebaseConfigurado, e.sessaoReal) as FalhaPvp
        ],
  });

  linhas.push({
    chave: 'sala',
    rotulo: 'statusSala',
    situacao: e.sala.situacao,
    detalhe:
      e.sala.situacao === 'ok' ? 'statusSalaOk'
        : e.sala.situacao === 'verificando' ? 'statusTestando'
          : e.sala.situacao === 'falhou' ? CHAVE_DO_MOTIVO[e.sala.motivo]
            : 'statusSalaNaoTestada',
  });

  return linhas;
}

/**
 * Dá para rodar a sonda de escrita?
 *
 * Sem credencial ou sem sessão real ela falharia por um motivo que as linhas
 * ACIMA já nomearam — e um botão que só sabe repetir o diagnóstico anterior
 * convida a pessoa a clicar achando que vai mudar alguma coisa.
 */
export function podeTestarSala(e: EntradaDoStatus): boolean {
  return e.firebaseConfigurado
    && e.sessaoReal
    && !e.autenticando
    && e.sala.situacao !== 'verificando';
}

/** Passou em tudo — `aviso` e `naoTestado` não contam como passar. */
export function tudoCerto(linhas: readonly Verificacao[]): boolean {
  return linhas.every(l => l.situacao === 'ok');
}
