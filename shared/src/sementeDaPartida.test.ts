// ============================================================
//  sementeDaPartida.test.ts
//  O host não pode escolher a partida. Nem o guest.
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  sortearSemente, ehSementeValida, ehCompromissoValido,
  compromissoDe, revelacaoConfere, sementeDaPartida,
} from './sementeDaPartida';
import { createInitialState } from './gameEngine';

describe('sortearSemente', () => {
  it('tem a forma que ehSementeValida aceita', () => {
    for (let i = 0; i < 50; i++) expect(ehSementeValida(sortearSemente())).toBe(true);
  });

  it('não repete — é sorteio de verdade, não contador', () => {
    const vistas = new Set<string>();
    for (let i = 0; i < 500; i++) vistas.add(sortearSemente());
    expect(vistas.size).toBe(500);
  });
});

describe('validação: o que vem da rede não promete nada', () => {
  it('recusa semente malformada', () => {
    for (const lixo of [
      '', 'abc', 'Z'.repeat(16), 'ABCDEF0123456789', 'abcdef012345678',
      'abcdef0123456789a', 42, null, undefined, {}, ['abcdef0123456789'],
    ]) {
      expect(ehSementeValida(lixo), String(lixo)).toBe(false);
    }
  });

  it('recusa compromisso que não é SHA-256 hex', () => {
    for (const lixo of ['', 'a'.repeat(63), 'a'.repeat(65), 'A'.repeat(64), 1, null, {}]) {
      expect(ehCompromissoValido(lixo), String(lixo)).toBe(false);
    }
    expect(ehCompromissoValido('0'.repeat(64))).toBe(true);
  });
});

describe('compromissoDe: prende o host à semente dele', () => {
  it('é determinístico e tem 64 dígitos hex', async () => {
    const c = await compromissoDe('abcdef0123456789');
    expect(c).toBe(await compromissoDe('abcdef0123456789'));
    expect(ehCompromissoValido(c)).toBe(true);
  });

  it('é o SHA-256 conhecido da string vazia — a conta é a de todo mundo', async () => {
    expect(await compromissoDe('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  it('sementes diferentes dão compromissos diferentes', async () => {
    const a = await compromissoDe('0000000000000000');
    const b = await compromissoDe('0000000000000001');
    expect(a).not.toBe(b);
  });
});

describe('revelacaoConfere: o host revelou o que prometeu?', () => {
  it('aceita a revelação honesta', async () => {
    const semente = sortearSemente();
    expect(await revelacaoConfere(semente, await compromissoDe(semente))).toBe(true);
  });

  it('RECUSA a troca de semente — é para isto que o compromisso existe', async () => {
    const prometida = sortearSemente();
    const trocada = sortearSemente();
    expect(await revelacaoConfere(trocada, await compromissoDe(prometida))).toBe(false);
  });

  it('recusa semente ou compromisso malformados sem nem calcular o hash', async () => {
    const semente = sortearSemente();
    const compromisso = await compromissoDe(semente);
    expect(await revelacaoConfere('não é hex', compromisso)).toBe(false);
    expect(await revelacaoConfere(semente, 'não é hash')).toBe(false);
    expect(await revelacaoConfere(null, compromisso)).toBe(false);
    expect(await revelacaoConfere(semente, undefined)).toBe(false);
    // Maiúscula é outra string: não dá para "quase" conferir.
    expect(await revelacaoConfere(semente, compromisso.toUpperCase())).toBe(false);
  });
});

describe('sementeDaPartida: nenhum dos dois decide sozinho', () => {
  it('é determinística', () => {
    expect(sementeDaPartida('aaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbb'))
      .toBe(sementeDaPartida('aaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbb'));
  });

  it('a ORDEM é do papel, não de quem chamou: trocar host por guest muda tudo', () => {
    expect(sementeDaPartida('aaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbb'))
      .not.toBe(sementeDaPartida('bbbbbbbbbbbbbbbb', 'aaaaaaaaaaaaaaaa'));
  });

  it('o separador impede colisão por deslocamento', () => {
    // Sem o ':', ('ab','cd') e ('abc','d') dariam a mesma semente.
    expect(sementeDaPartida('ab', 'cd')).not.toBe(sementeDaPartida('abc', 'd'));
  });

  it('mexer num dígito de QUALQUER metade muda a partida', () => {
    const base = sementeDaPartida('0000000000000000', '0000000000000000');
    expect(sementeDaPartida('0000000000000001', '0000000000000000')).not.toBe(base);
    expect(sementeDaPartida('0000000000000000', '0000000000000001')).not.toBe(base);
  });
});

describe('o protocolo inteiro, dos dois lados', () => {
  it('host e guest chegam à MESMA partida, sem nenhum dos dois tê-la sorteado', async () => {
    // ── passo 1: o host sorteia e publica só o compromisso ──
    const sementeHost = sortearSemente();
    const compromisso = await compromissoDe(sementeHost);

    // ── passo 2: o guest entra e publica a metade dele, aberta ──
    const sementeGuest = sortearSemente();

    // ── passo 3: o host revela; os DOIS conferem ──
    expect(await revelacaoConfere(sementeHost, compromisso)).toBe(true);

    const noHost = createInitialState(undefined, sementeDaPartida(sementeHost, sementeGuest));
    const noGuest = createInitialState(undefined, sementeDaPartida(sementeHost, sementeGuest));
    expect(noHost).toEqual(noGuest);
  });

  it('o host que refaz o sorteio é PEGO: a mão boa não bate com o compromisso', async () => {
    const honesta = sortearSemente();
    const compromisso = await compromissoDe(honesta);

    const sementeGuest = sortearSemente();
    const partidaHonesta = createInitialState(undefined, sementeDaPartida(honesta, sementeGuest));

    // O host gira sementes até achar uma partida que lhe agrade mais...
    let escolhida = honesta;
    for (let i = 0; i < 200; i++) {
      const tentativa = sortearSemente();
      const s = createInitialState(undefined, sementeDaPartida(tentativa, sementeGuest));
      if (s.players.p1.hand.join() !== partidaHonesta.players.p1.hand.join()) {
        escolhida = tentativa;
        break;
      }
    }
    expect(escolhida).not.toBe(honesta);

    // ...e não consegue revelar nenhuma delas.
    expect(await revelacaoConfere(escolhida, compromisso)).toBe(false);
  });

  it('o guest não aprende a metade do host com o compromisso', async () => {
    // O compromisso é a ÚNICA coisa que o guest vê no passo 1, e dele não sai a
    // semente: duas sementes quaisquer dão hashes sem relação visível.
    const a = sortearSemente();
    const b = sortearSemente();
    const [ca, cb] = [await compromissoDe(a), await compromissoDe(b)];
    expect(ca).not.toBe(cb);
    expect(ca.includes(a)).toBe(false);
    expect(cb.includes(b)).toBe(false);
  });
});
