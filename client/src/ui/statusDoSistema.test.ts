// ============================================================
//  ui/statusDoSistema.test.ts
//  A página /status só vale se cada linha disser a VERDADE sobre a causa.
//
//  O defeito que ela existe para evitar é o antigo "Erro ao criar sala. Tente
//  novamente.": uma frase só para quatro causas diferentes, três das quais
//  nunca se resolviam tentando de novo. Um diagnóstico que erra a causa é pior
//  que nenhum — manda a pessoa mexer no lugar errado.
// ============================================================
import { describe, it, expect } from 'vitest';
import {
  verificacoesDoStatus,
  podeTestarSala,
  tudoCerto,
  type EntradaDoStatus,
  type ChaveDeVerificacao,
} from './statusDoSistema';

/** Tudo no lugar: é a partir daqui que cada teste estraga UMA coisa. */
const SADIO: EntradaDoStatus = {
  firebaseConfigurado: true,
  projectId: 'hexum-de-verdade',
  usarEmulador: false,
  autenticando: false,
  sessaoReal: true,
  sala: { situacao: 'naoTestado' },
};

const com = (mudanca: Partial<EntradaDoStatus>): EntradaDoStatus => ({ ...SADIO, ...mudanca });

const linha = (e: EntradaDoStatus, chave: ChaveDeVerificacao) =>
  verificacoesDoStatus(e).find(l => l.chave === chave);

describe('as linhas da página /status', () => {
  it('num build sadio, só a sonda de escrita fica pendente', () => {
    const linhas = verificacoesDoStatus(SADIO);
    expect(linhas.map(l => l.chave)).toEqual(['credenciais', 'projeto', 'login', 'sala']);
    expect(linha(SADIO, 'credenciais')!.situacao).toBe('ok');
    expect(linha(SADIO, 'projeto')!.situacao).toBe('ok');
    expect(linha(SADIO, 'login')!.situacao).toBe('ok');
    // Ela ESCREVE no banco, então espera o botão — não é falha.
    expect(linha(SADIO, 'sala')!.situacao).toBe('naoTestado');
  });

  it('sem credenciais, a culpa é das credenciais e não do login', () => {
    // Este é o par que mais confundia: sem `.env`, `useAuth` devolve o
    // convidado LOCAL, então a sessão também não é real. As duas linhas
    // acendem, mas a de login tem que apontar para a causa de verdade.
    const e = com({ firebaseConfigurado: false, projectId: null, sessaoReal: false });
    expect(linha(e, 'credenciais')!.situacao).toBe('falhou');
    expect(linha(e, 'credenciais')!.detalhe).toBe('statusCredenciaisFalta');
    expect(linha(e, 'login')!.detalhe).toBe('pvpSemConfiguracao');
  });

  it('com credenciais e sem sessão, o motivo é o provedor Anônimo', () => {
    // O caso que custou caro: Firebase no ar, login anônimo DESLIGADO no
    // console. O Firestore recusa tudo porque, para ele, você não existe.
    const e = com({ sessaoReal: false });
    expect(linha(e, 'credenciais')!.situacao).toBe('ok');
    expect(linha(e, 'login')!.situacao).toBe('falhou');
    expect(linha(e, 'login')!.detalhe).toBe('pvpSessaoLocal');
  });

  it('enquanto o login não resolve, a linha espera em vez de acusar', () => {
    const e = com({ autenticando: true, sessaoReal: false });
    expect(linha(e, 'login')!.situacao).toBe('verificando');
    expect(linha(e, 'login')!.detalhe).toBe('statusLoginEntrando');
  });

  it('a linha do emulador só existe quando ele está ligado', () => {
    expect(linha(SADIO, 'emulador')).toBeUndefined();

    // E ela é AVISO, não falha: com os emuladores o build está certo em
    // desenvolvimento e errado em produção, e a linha não sabe onde roda.
    const e = com({ usarEmulador: true });
    expect(linha(e, 'emulador')!.situacao).toBe('aviso');
    expect(verificacoesDoStatus(e).map(l => l.chave)).toEqual(
      ['credenciais', 'projeto', 'emulador', 'login', 'sala'],
    );
  });

  it('a sonda de escrita reusa a frase do motivo que a sala usaria', () => {
    const recusada = com({ sala: { situacao: 'falhou', motivo: 'permissao' } });
    expect(linha(recusada, 'sala')!.detalhe).toBe('pvpPermissao');

    const semRede = com({ sala: { situacao: 'falhou', motivo: 'rede' } });
    expect(linha(semRede, 'sala')!.detalhe).toBe('pvpRede');

    const passou = com({ sala: { situacao: 'ok' } });
    expect(linha(passou, 'sala')!.situacao).toBe('ok');
    expect(linha(passou, 'sala')!.detalhe).toBe('statusSalaOk');
  });

  it('nenhuma linha fica sem rótulo nem sem detalhe', () => {
    // O `Record` de `CHAVE_DO_MOTIVO` é exaustivo, mas uma linha nova aqui
    // poderia esquecer o texto e aparecer vazia na tela.
    for (const e of [SADIO, com({ usarEmulador: true, sessaoReal: false, firebaseConfigurado: false, projectId: null })]) {
      for (const l of verificacoesDoStatus(e)) {
        expect(l.rotulo, `rótulo de ${l.chave}`).toBeTruthy();
        expect(l.detalhe, `detalhe de ${l.chave}`).toBeTruthy();
      }
    }
  });
});

describe('o botão da sonda de escrita', () => {
  it('fica disponível só quando falhar diria algo novo', () => {
    expect(podeTestarSala(SADIO)).toBe(true);

    // Sem credencial ou sem sessão, a sonda falharia por um motivo que as
    // linhas de cima JÁ nomearam — e um botão que só repete o diagnóstico
    // anterior convida a clicar achando que muda alguma coisa.
    expect(podeTestarSala(com({ firebaseConfigurado: false }))).toBe(false);
    expect(podeTestarSala(com({ sessaoReal: false }))).toBe(false);
    expect(podeTestarSala(com({ autenticando: true }))).toBe(false);
  });

  it('não deixa disparar duas vezes enquanto uma sonda está no ar', () => {
    expect(podeTestarSala(com({ sala: { situacao: 'verificando' } }))).toBe(false);
    // Mas depois de responder, pode repetir — é o caso de "arrumei, testa de novo".
    expect(podeTestarSala(com({ sala: { situacao: 'ok' } }))).toBe(true);
    expect(podeTestarSala(com({ sala: { situacao: 'falhou', motivo: 'rede' } }))).toBe(true);
  });
});

describe('o resumo do topo', () => {
  it('só diz "passou em tudo" quando passou em tudo mesmo', () => {
    // `naoTestado` não é passar: a sonda de escrita é justamente a que prova
    // que dá para jogar, e ela espera o botão.
    expect(tudoCerto(verificacoesDoStatus(SADIO))).toBe(false);
    expect(tudoCerto(verificacoesDoStatus(com({ sala: { situacao: 'ok' } })))).toBe(true);
  });

  it('aviso de emulador derruba o "passou em tudo"', () => {
    // Um build de produção apontando para 127.0.0.1 passaria em todas as
    // outras linhas e não daria para jogar com ninguém.
    const e = com({ usarEmulador: true, sala: { situacao: 'ok' } });
    expect(tudoCerto(verificacoesDoStatus(e))).toBe(false);
  });
});
