/** @vitest-environment jsdom */
// ============================================================
//  ui/StatusPage.test.tsx
//  A fiação da página: as linhas chegam ao DOM, legíveis pelo navegador, e o
//  resultado da sonda de escrita vira a frase do MOTIVO certo.
//
//  `statusDoSistema.test.ts` cobre a regra. Este cobre o que só se vê montado:
//  que `data-verificacao` / `data-situacao` existem (é por eles que o
//  `npm run cliques` e qualquer sonda de navegador leem a tela), e que o id do
//  projeto aparece — ele é a resposta para "as variáveis apontam para o
//  projeto certo?", que era o que só se descobria abrindo o painel do deploy.
// ============================================================
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useGameStore } from '../store/gameStore';
import { translations } from './translations';

const falso = vi.hoisted(() => ({
  sonda: { lanca: null as unknown },
}));

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({ user: { uid: 'u1' }, loading: false, sessaoReal: true }),
}));

vi.mock('../firebase/firebaseConfig', () => ({
  isFirebaseConfigured: true,
  credenciaisFaltando: [],
  projectIdConfigurado: 'hexum-de-verdade',
  usarEmulador: false,
  auth: null,
  db: null,
}));

vi.mock('../firebase/firestore', () => ({
  testarEscritaDeSala: async () => {
    if (falso.sonda.lanca) throw falso.sonda.lanca;
  },
}));

const { StatusPage } = await import('./StatusPage');

const t = translations.pt;

const situacaoDe = (chave: string) =>
  document.querySelector(`[data-verificacao="${chave}"]`)?.getAttribute('data-situacao');

beforeEach(() => {
  falso.sonda.lanca = null;
  useGameStore.setState({ language: 'pt' });
});

describe('a página /status no DOM', () => {
  it('põe cada linha num nó que o navegador consegue ler', () => {
    render(<StatusPage />);
    // Sem isto a tela existe para o olho e não para nenhuma sonda — foi a
    // lição da mira do alvo: sinal no DOM que não chega a quem lê não serve.
    expect(situacaoDe('credenciais')).toBe('ok');
    expect(situacaoDe('projeto')).toBe('ok');
    expect(situacaoDe('login')).toBe('ok');
    expect(situacaoDe('sala')).toBe('naoTestado');
    expect(document.querySelector('[data-painel="status"]')).not.toBeNull();
  });

  it('mostra COM QUAL projeto do Firebase este build fala', () => {
    render(<StatusPage />);
    const projeto = document.querySelector('[data-verificacao="projeto"]')!;
    expect(projeto.textContent).toContain('hexum-de-verdade');
  });

  it('a sonda de escrita, quando passa, diz que dá para jogar', async () => {
    render(<StatusPage />);
    fireEvent.click(screen.getByText(t.statusTestarSala));

    // `waitFor` e não um `act` só: a sonda passa por `compromissoDe`, que é
    // `crypto.subtle.digest` — assíncrono de verdade, e não um tick de
    // microtarefa que dê para contar.
    await waitFor(() => expect(situacaoDe('sala')).toBe('ok'));
    expect(document.querySelector('[data-tudo-certo="true"]')).not.toBeNull();
  });

  it('quando o Firestore recusa, a linha nomeia a causa em vez de "tente de novo"', async () => {
    // O defeito original: um `catch` que jogava o motivo fora e mandava tentar
    // de novo — o que nunca resolvia, porque regra recusada não é azar.
    falso.sonda.lanca = Object.assign(new Error('nope'), { code: 'permission-denied' });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<StatusPage />);
    fireEvent.click(screen.getByText(t.statusTestarSala));

    await waitFor(() => expect(situacaoDe('sala')).toBe('falhou'));
    const sala = document.querySelector('[data-verificacao="sala"]')!;
    expect(sala.textContent).toContain(t.pvpPermissao);
    // E o erro original tem que chegar ao console: `catch {}` sem `err` é
    // defeito (§4), porque a mensagem do Firebase é o que resolve o caso.
    expect(console.error).toHaveBeenCalled();
  });
});
