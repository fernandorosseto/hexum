/** @vitest-environment jsdom */
// ============================================================
//  ui/RedeDeSeguranca.test.tsx
//  Cobre a rede de segurança da raiz: exceção capturada mostra a tela de
//  recuperação, registra erro + componentStack no console, e o botão de
//  recomeçar limpa a chave real do `persist` antes de recarregar.
// ============================================================
import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { RedeDeSeguranca } from './RedeDeSeguranca';
import { CHAVE_DO_ESTADO_PERSISTIDO } from '../store/gameStore';
import { translations } from './translations';

function Bomba(): React.ReactElement {
  throw new Error('falha proposital de render');
}

function Saudavel(): React.ReactElement {
  return <div data-testid="filho-ok">ok</div>;
}

describe('RedeDeSeguranca', () => {
  beforeEach(() => {
    document.documentElement.lang = 'pt';
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('deixa passar o filho saudável sem interferir', () => {
    render(
      <RedeDeSeguranca>
        <Saudavel />
      </RedeDeSeguranca>,
    );

    expect(screen.getByTestId('filho-ok')).toBeTruthy();
    expect(document.querySelector('[data-painel="erro-fatal"]')).toBeNull();
  });

  it('captura exceção de filho, mostra a tela de recuperação e registra no console', () => {
    const spyErro = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <RedeDeSeguranca aoRecarregar={() => {}} aoIrParaStatus={() => {}}>
        <Bomba />
      </RedeDeSeguranca>,
    );

    expect(document.querySelector('[data-painel="erro-fatal"]')).not.toBeNull();
    expect(screen.getByText(translations.pt.erroInesperadoTitulo)).toBeTruthy();
    expect(screen.getByText('falha proposital de render')).toBeTruthy();
    expect(spyErro).toHaveBeenCalled();
    // Garante que o nosso componentDidCatch logou o erro + componentStack.
    const logNosso = spyErro.mock.calls.some(
      args => typeof args[0] === 'string' && args[0].includes('RedeDeSeguranca'),
    );
    expect(logNosso).toBe(true);
  });

  it('o botão de recomeçar apaga o estado salvo do localStorage e recarrega', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const removeSpy = vi.spyOn(Storage.prototype, 'removeItem');
    const aoRecarregar = vi.fn();

    render(
      <RedeDeSeguranca aoRecarregar={aoRecarregar} aoIrParaStatus={() => {}}>
        <Bomba />
      </RedeDeSeguranca>,
    );

    fireEvent.click(screen.getByText(translations.pt.erroRecomecar));

    expect(removeSpy).toHaveBeenCalledWith(CHAVE_DO_ESTADO_PERSISTIDO);
    expect(aoRecarregar).toHaveBeenCalledTimes(1);
  });

  it('aciona as saídas de recarregar e /status', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const aoRecarregar = vi.fn();
    const aoIrParaStatus = vi.fn();

    render(
      <RedeDeSeguranca aoRecarregar={aoRecarregar} aoIrParaStatus={aoIrParaStatus}>
        <Bomba />
      </RedeDeSeguranca>,
    );

    fireEvent.click(screen.getByText(translations.pt.erroRecarregar));
    fireEvent.click(screen.getByText(translations.pt.erroAbrirStatus));

    expect(aoRecarregar).toHaveBeenCalledTimes(1);
    expect(aoIrParaStatus).toHaveBeenCalledTimes(1);
  });
});
