// ============================================================
//  ui/RedeDeSeguranca.tsx — ErrorBoundary da raiz do cliente
//
//  Sem isto, qualquer exceção de React apaga a tela inteira em silêncio —
//  nem "recarregue", nem "/status", nem como escapar de um `localStorage`
//  corrompido que quebra no arranque em laço infinito.
//
//  Tem que ser classe (`getDerivedStateFromError` não existe em hook) e
//  NÃO pode depender do store, de `useAuth` nem do Firebase: ela precisa
//  continuar de pé justamente quando o resto do app quebrou ao subir.
// ============================================================
import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { IconeAlerta } from '../art/Icone';
import { ESPACO, TIPO, LATAO } from '../art/tokens';
import { varTema } from '../art/tema';
import { CHAVE_DO_ESTADO_PERSISTIDO } from '../store/gameStore';
import { Painel } from './Painel';
import { Botao } from './Botao';
import { Titulo, Rotulo } from './Tipografia';
import { translations } from './translations';

export interface RedeDeSegurancaProps {
  children: ReactNode;
  /** Injetável em testes para evitar navegação real do jsdom. */
  aoRecarregar?: () => void;
  /** Injetável em testes para verificar a ida a `/status`. */
  aoIrParaStatus?: () => void;
}

interface RedeDeSegurancaState {
  erro: Error | null;
}

/**
 * Escolhe o idioma sem tocar no store (que pode ser justamente o que quebrou).
 * Lê o `<html lang>` que `tema.ts` mantém atualizado e cai no idioma do
 * navegador se o erro aconteceu antes da primeira pintura.
 */
function idiomaSeguro(): 'pt' | 'en' {
  try {
    const htmlLang = typeof document !== 'undefined' ? document.documentElement.lang : '';
    if (htmlLang.toLowerCase().startsWith('pt')) return 'pt';
    if (htmlLang.toLowerCase().startsWith('en')) return 'en';
    const navLang = typeof navigator !== 'undefined' ? navigator.language : '';
    return navLang.toLowerCase().startsWith('pt') ? 'pt' : 'en';
  } catch (err) {
    console.error('RedeDeSeguranca: não foi possível detectar o idioma —', err);
    return 'pt';
  }
}

export class RedeDeSeguranca extends Component<RedeDeSegurancaProps, RedeDeSegurancaState> {
  state: RedeDeSegurancaState = { erro: null };

  static getDerivedStateFromError(erro: Error): RedeDeSegurancaState {
    return { erro };
  }

  componentDidCatch(erro: Error, info: ErrorInfo): void {
    // O erro e o `componentStack` precisam chegar ao console (§4): hoje não há
    // telemetria externa, então o console é tudo o que existe para depurar.
    console.error(
      'RedeDeSeguranca: erro não tratado na árvore React —',
      erro,
      info.componentStack,
    );
  }

  private recarregar = (): void => {
    if (this.props.aoRecarregar) {
      this.props.aoRecarregar();
      return;
    }
    window.location.reload();
  };

  private abrirStatus = (): void => {
    if (this.props.aoIrParaStatus) {
      this.props.aoIrParaStatus();
      return;
    }
    window.location.href = '/status';
  };

  private recomecarDoZero = (): void => {
    try {
      localStorage.removeItem(CHAVE_DO_ESTADO_PERSISTIDO);
    } catch (err) {
      console.error('RedeDeSeguranca: falha ao limpar o estado salvo —', err);
    }
    this.recarregar();
  };

  render(): ReactNode {
    if (!this.state.erro) {
      return this.props.children;
    }

    const t = translations[idiomaSeguro()];
    const mensagem = this.state.erro.message?.trim();

    return (
      // `overflow-y-auto` com `min-h-full` no filho: quem rola não centra
      // diretamente no pai, senão o topo fica inalcançável em telas baixas (§4).
      <div
        className="fixed inset-0 z-50 overflow-y-auto"
        style={{
          background: `linear-gradient(180deg, ${varTema('fundoDe', 'escuro')} 0%, ${varTema('fundoPara', 'escuro')} 100%)`,
        }}
      >
        <div className="relative z-10 min-h-full flex items-center justify-center py-8">
          <div className="w-full max-w-md mx-4">
            <Painel perna={16} elevacao="alta">
              <div
                data-painel="erro-fatal"
                style={{
                  padding: ESPACO.xxl,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: ESPACO.xl,
                }}
              >
                <header style={{ display: 'flex', gap: ESPACO.md, alignItems: 'flex-start' }}>
                  <IconeAlerta
                    size={22}
                    style={{ flexShrink: 0, marginTop: 2, color: LATAO.base }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.xs, minWidth: 0 }}>
                    <Titulo como="h1" tamanho={TIPO.titulo}>
                      {t.erroInesperadoTitulo}
                    </Titulo>
                    <p style={{
                      margin: 0,
                      fontFamily: TIPO.familia.texto,
                      fontSize: TIPO.micro,
                      lineHeight: 1.5,
                      color: varTema('molduraTextoFraco'),
                    }}>
                      {t.erroInesperadoSubtitulo}
                    </p>
                  </div>
                </header>

                {mensagem && (
                  <Painel tom="vazado" perna={8} elevacao="nenhuma">
                    <div style={{
                      padding: ESPACO.md,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: ESPACO.xs,
                    }}>
                      <Rotulo>{t.erroDetalheRotulo}</Rotulo>
                      <p style={{
                        margin: 0,
                        fontFamily: TIPO.familia.texto,
                        fontSize: TIPO.micro,
                        lineHeight: 1.4,
                        color: varTema('molduraTextoFraco'),
                        overflowWrap: 'anywhere',
                      }}>
                        {mensagem}
                      </p>
                    </div>
                  </Painel>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.sm }}>
                  {/* O ÚNICO latão da tela: recarregar é a ação principal. */}
                  <Botao
                    tom="latao"
                    tamanho="grande"
                    esticar
                    onClick={this.recarregar}
                    data-acao-erro="recarregar"
                  >
                    {t.erroRecarregar}
                  </Botao>
                  <Botao
                    tom="neutro"
                    esticar
                    onClick={this.abrirStatus}
                    data-acao-erro="status"
                  >
                    {t.erroAbrirStatus}
                  </Botao>
                  <Botao
                    tom="fantasma"
                    esticar
                    onClick={this.recomecarDoZero}
                    data-acao-erro="recomecar"
                  >
                    {t.erroRecomecar}
                  </Botao>
                  <p style={{
                    margin: `${ESPACO.xs}px 0 0`,
                    fontFamily: TIPO.familia.texto,
                    fontSize: TIPO.micro,
                    lineHeight: 1.45,
                    color: varTema('molduraTextoFraco'),
                    textAlign: 'center',
                  }}>
                    {t.erroRecomecarDica}
                  </p>
                </div>
              </div>
            </Painel>
          </div>
        </div>
      </div>
    );
  }
}
