// ============================================================
//  hooks/retomadaDePvp.test.ts
//  Cobre todos os ramos da regra pura de retomada PvP após F5/reload.
// ============================================================
import { describe, it, expect } from 'vitest';
import { createInitialState } from 'shared';
import type { LobbyDoc } from '../firebase/firestore';
import { decidirRetomadaDePvp, CHAVE_DO_DESCARTE, type MotivoDeDescarte } from './retomadaDePvp';
import { translations } from '../ui/translations';

const COMPROMISSO = 'a'.repeat(64);
const SEMENTE_HOST = '1234567890abcdef';
const SEMENTE_GUEST = 'fedcba0987654321';

function salaBase(overrides: Partial<LobbyDoc> = {}): LobbyDoc {
  return {
    code: 'ABC234',
    hostId: 'uid-host',
    hostName: 'Host',
    guestId: 'uid-guest',
    guestName: 'Guest',
    status: 'in_progress',
    createdAt: null,
    gameState: createInitialState(),
    compromissoHost: COMPROMISSO,
    sementeGuest: SEMENTE_GUEST,
    sementeHost: SEMENTE_HOST,
    saiu: null,
    ...overrides,
  };
}

const sessaoHost = {
  lobbyId: 'sala-1',
  lobbyCode: 'ABC234',
  myRole: 'p1' as const,
  isPvP: true,
};

const sessaoGuest = {
  lobbyId: 'sala-1',
  lobbyCode: 'ABC234',
  myRole: 'p2' as const,
  isPvP: true,
};

describe('decidirRetomadaDePvp', () => {
  it('descarta como semSessaoGuardada quando não há sessão PvP salva', () => {
    expect(decidirRetomadaDePvp({
      sessao: { lobbyId: null, lobbyCode: null, myRole: null, isPvP: false },
      uid: 'uid-host',
      sala: salaBase(),
      sementeHostLocal: null,
    })).toEqual({ acao: 'descartar', motivo: 'semSessaoGuardada' });
  });

  it('descarta como salaNaoExiste quando o documento não existe mais', () => {
    expect(decidirRetomadaDePvp({
      sessao: sessaoGuest,
      uid: 'uid-guest',
      sala: null,
      sementeHostLocal: null,
    })).toEqual({ acao: 'descartar', motivo: 'salaNaoExiste' });
  });

  it('descarta como salaEncerrada quando o status é finished', () => {
    expect(decidirRetomadaDePvp({
      sessao: sessaoGuest,
      uid: 'uid-guest',
      sala: salaBase({ status: 'finished' }),
      sementeHostLocal: null,
    })).toEqual({ acao: 'descartar', motivo: 'salaEncerrada' });
  });

  it('descarta como naoSouParticipante quando o uid atual não bate com host nem guest', () => {
    expect(decidirRetomadaDePvp({
      sessao: sessaoGuest,
      uid: 'uid-estranho',
      sala: salaBase(),
      sementeHostLocal: null,
    })).toEqual({ acao: 'descartar', motivo: 'naoSouParticipante' });
  });

  it('retoma com o gameState remoto no caso feliz e sinaliza limparSaiu quando pagehide marcou o próprio papel', () => {
    const estadoRemoto = createInitialState();
    const res = decidirRetomadaDePvp({
      sessao: sessaoGuest,
      uid: 'uid-guest',
      sala: salaBase({ gameState: estadoRemoto, saiu: 'p2' }),
      sementeHostLocal: null,
    });
    expect(res).toEqual({
      acao: 'retomar',
      gameState: estadoRemoto,
      papel: 'p2',
      limparSaiu: true,
    });
  });

  it('não pede limparSaiu se quem está marcado como saiu é o adversário', () => {
    const estadoRemoto = createInitialState();
    const res = decidirRetomadaDePvp({
      sessao: sessaoHost,
      uid: 'uid-host',
      sala: salaBase({ gameState: estadoRemoto, saiu: 'p2' }),
      sementeHostLocal: null,
    });
    expect(res).toEqual({
      acao: 'retomar',
      gameState: estadoRemoto,
      papel: 'p1',
      limparSaiu: false,
    });
  });

  it('retoma pelo acordo no Turno 1 antes da primeira ação (gameState null, duas sementes presentes)', () => {
    const res = decidirRetomadaDePvp({
      sessao: sessaoGuest,
      uid: 'uid-guest',
      sala: salaBase({ gameState: null, sementeHost: SEMENTE_HOST, sementeGuest: SEMENTE_GUEST }),
      sementeHostLocal: null,
    });
    expect(res).toEqual({
      acao: 'retomarPorAcordo',
      papel: 'p2',
      limparSaiu: false,
    });
  });

  it('B3: host com a metade da semente guardada consegue voltar para a sala de espera/revelação', () => {
    const res = decidirRetomadaDePvp({
      sessao: sessaoHost,
      uid: 'uid-host',
      sala: salaBase({
        status: 'in_progress',
        gameState: null,
        sementeGuest: SEMENTE_GUEST,
        sementeHost: null,
      }),
      sementeHostLocal: SEMENTE_HOST,
    });
    expect(res).toEqual({
      acao: 'aguardarAcordo',
      papel: 'p1',
      codigo: 'ABC234',
      limparSaiu: false,
    });
  });

  it('B3: host SEM a metade da semente guardada cai em acordoIrrecuperavel e manda fechar a sala', () => {
    const res = decidirRetomadaDePvp({
      sessao: sessaoHost,
      uid: 'uid-host',
      sala: salaBase({
        status: 'in_progress',
        gameState: null,
        sementeGuest: SEMENTE_GUEST,
        sementeHost: null,
      }),
      sementeHostLocal: null,
    });
    expect(res).toEqual({
      acao: 'descartar',
      motivo: 'acordoIrrecuperavel',
      fecharSala: true,
    });
  });

  it('guest esperando revelação volta para aguardarAcordo', () => {
    const res = decidirRetomadaDePvp({
      sessao: sessaoGuest,
      uid: 'uid-guest',
      sala: salaBase({
        status: 'in_progress',
        gameState: null,
        sementeGuest: SEMENTE_GUEST,
        sementeHost: null,
      }),
      sementeHostLocal: null,
    });
    expect(res).toEqual({
      acao: 'aguardarAcordo',
      papel: 'p2',
      codigo: 'ABC234',
      limparSaiu: false,
    });
  });

  it('descarta como partidaNaoComecou quando guest está numa sala sem sementeGuest publicada', () => {
    const res = decidirRetomadaDePvp({
      sessao: sessaoGuest,
      uid: 'uid-guest',
      sala: salaBase({
        status: 'waiting',
        gameState: null,
        sementeGuest: null,
        sementeHost: null,
      }),
      sementeHostLocal: null,
    });
    expect(res).toEqual({ acao: 'descartar', motivo: 'partidaNaoComecou' });
  });

  it('todo MotivoDeDescarte tem frase válida nos dois idiomas', () => {
    const motivos: MotivoDeDescarte[] = [
      'semSessaoGuardada',
      'salaNaoExiste',
      'salaEncerrada',
      'naoSouParticipante',
      'acordoIrrecuperavel',
      'partidaNaoComecou',
    ];
    for (const m of motivos) {
      const chave = CHAVE_DO_DESCARTE[m];
      expect(translations.en[chave].trim()).not.toBe('');
      expect(translations.pt[chave].trim()).not.toBe('');
    }
  });
});
