// ============================================================
//  firebase/acordoDeSala.test.ts
//  Em que passo a sala está — lido do documento, não da memória.
// ============================================================

import { describe, it, expect } from 'vitest';
import { compromissoDe, sortearSemente, sementeDaPartida } from 'shared';
import { situacaoDoAcordo, type CamposDoAcordo } from './acordoDeSala';

const COMPROMISSO_QUALQUER = 'a'.repeat(64);

async function salaPronta(): Promise<{ sala: CamposDoAcordo; semente: number }> {
  const sementeHost = sortearSemente();
  const sementeGuest = sortearSemente();
  return {
    sala: {
      compromissoHost: await compromissoDe(sementeHost),
      sementeGuest,
      sementeHost,
    },
    semente: sementeDaPartida(sementeHost, sementeGuest),
  };
}

describe('situacaoDoAcordo: os três passos', () => {
  it('sala recém-criada espera o guest', async () => {
    const r = await situacaoDoAcordo({
      compromissoHost: COMPROMISSO_QUALQUER, sementeGuest: null, sementeHost: null,
    });
    expect(r.situacao).toBe('esperando-guest');
  });

  it('guest dentro, host ainda não revelou', async () => {
    const r = await situacaoDoAcordo({
      compromissoHost: COMPROMISSO_QUALQUER,
      sementeGuest: sortearSemente(),
      sementeHost: null,
    });
    expect(r.situacao).toBe('esperando-revelacao');
  });

  it('revelação honesta: pronto, com a semente das DUAS metades', async () => {
    const { sala, semente } = await salaPronta();
    const r = await situacaoDoAcordo(sala);
    expect(r).toEqual({ situacao: 'pronto', semente });
  });
});

describe('situacaoDoAcordo: o que quebra o acordo', () => {
  it('compromisso malformado (cliente velho, ou sala mexida)', async () => {
    const r = await situacaoDoAcordo({
      compromissoHost: 'não é hash', sementeGuest: null, sementeHost: null,
    });
    expect(r).toEqual({ situacao: 'quebrado', motivo: 'compromisso-invalido' });
  });

  it('metade do guest com forma errada', async () => {
    const r = await situacaoDoAcordo({
      compromissoHost: COMPROMISSO_QUALQUER, sementeGuest: 'XYZ', sementeHost: null,
    });
    expect(r).toEqual({ situacao: 'quebrado', motivo: 'semente-guest-invalida' });
  });

  it('o host revelou OUTRA semente — é esta a trapaça que o commit pega', async () => {
    const r = await situacaoDoAcordo({
      compromissoHost: await compromissoDe(sortearSemente()),
      sementeGuest: sortearSemente(),
      sementeHost: sortearSemente(),
    });
    expect(r).toEqual({ situacao: 'quebrado', motivo: 'revelacao-nao-confere' });
  });

  it('o compromisso MUDOU depois de a gente tê-lo visto', async () => {
    // O host espera a metade do guest, escolhe a partida que lhe agrada e
    // sobrescreve compromisso E revelação juntos: os dois são dele, então
    // `revelacaoConfere` passaria. Quem pega é o compromisso fixado.
    const sementeMaliciosa = sortearSemente();
    const sala: CamposDoAcordo = {
      compromissoHost: await compromissoDe(sementeMaliciosa),
      sementeGuest: sortearSemente(),
      sementeHost: sementeMaliciosa,
    };
    // Sem o compromisso fixado, a sala parece honesta...
    expect((await situacaoDoAcordo(sala)).situacao).toBe('pronto');
    // ...com ele, não.
    const r = await situacaoDoAcordo(sala, COMPROMISSO_QUALQUER);
    expect(r).toEqual({ situacao: 'quebrado', motivo: 'compromisso-trocado' });
  });

  it('o compromisso fixado IGUAL não atrapalha', async () => {
    const { sala, semente } = await salaPronta();
    const r = await situacaoDoAcordo(sala, sala.compromissoHost);
    expect(r).toEqual({ situacao: 'pronto', semente });
  });
});

describe('os dois lados leem o MESMO passo do MESMO documento', () => {
  it('host e guest chegam à mesma semente sem combinar nada além da sala', async () => {
    const { sala, semente } = await salaPronta();
    const noHost = await situacaoDoAcordo(sala, sala.compromissoHost);
    const noGuest = await situacaoDoAcordo(sala, sala.compromissoHost);
    expect(noHost).toEqual(noGuest);
    expect(noHost).toEqual({ situacao: 'pronto', semente });
  });
});
