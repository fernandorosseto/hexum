// ============================================================
//  ui/AvisoDeAbandono.tsx
//  Faixa no rodapé avisando que o adversário saiu ou parou de responder no PvP.
//
//  Mora na faixa do rodapé (nunca no meio do tabuleiro, onde comeria cliques
//  no celular — §4) e oferece ao jogador a decisão explícita de esperar ou
//  encerrar a partida.
// ============================================================
import React from 'react';
import { IconeAlerta } from '../art/Icone';
import { ESPACO, LATAO, TIPO } from '../art/tokens';
import { varTema } from '../art/tema';
import { useGameStore } from '../store/gameStore';
import { Painel } from './Painel';
import { Botao } from './Botao';
import { Rotulo } from './Tipografia';
import { translations } from './translations';

export const AvisoDeAbandono: React.FC = () => {
  const isPvP = useGameStore(s => s.isPvP);
  const isMatchStarted = useGameStore(s => s.isMatchStarted);
  const currentPhase = useGameStore(s => s.currentPhase);
  const situacao = useGameStore(s => s.situacaoAdversario);
  const language = useGameStore(s => s.language);
  const esperarAdversario = useGameStore(s => s.esperarAdversario);
  const encerrarPorAbandono = useGameStore(s => s.encerrarPorAbandono);

  if (!isPvP || !isMatchStarted || currentPhase === 'GAME_OVER' || situacao === 'presente') {
    return null;
  }

  const t = translations[language];
  const podeEncerrar = situacao === 'confirmado' || situacao === 'saiu';

  const titulo =
    situacao === 'saiu' ? t.abandonoSaiuTitulo
      : situacao === 'confirmado' ? t.abandonoConfirmadoTitulo
        : t.abandonoSuspeitoTitulo;

  const descricao =
    situacao === 'saiu' ? t.abandonoSaiuDesc
      : situacao === 'confirmado' ? t.abandonoConfirmadoDesc
        : t.abandonoSuspeitoDesc;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-3 pointer-events-none"
      style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="w-full max-w-md pointer-events-auto" data-abandono={situacao}>
        <Painel perna={12} elevacao="alta">
          <div style={{
            padding: ESPACO.lg,
            display: 'flex',
            flexDirection: 'column',
            gap: ESPACO.md,
          }}>
            <div style={{ display: 'flex', gap: ESPACO.md, alignItems: 'flex-start' }}>
              <IconeAlerta
                size={20}
                style={{ flexShrink: 0, marginTop: 2, color: LATAO.base }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.xs, minWidth: 0 }}>
                <Rotulo>{titulo}</Rotulo>
                <p style={{
                  margin: 0,
                  fontFamily: TIPO.familia.texto,
                  fontSize: TIPO.micro,
                  lineHeight: 1.45,
                  color: varTema('molduraTextoFraco'),
                }}>
                  {descricao}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: ESPACO.sm }}>
              <Botao
                tom={podeEncerrar ? 'neutro' : 'fantasma'}
                tamanho="pequeno"
                onClick={esperarAdversario}
                data-acao-abandono="esperar"
              >
                {t.abandonoEsperar}
              </Botao>
              {podeEncerrar && (
                <Botao
                  tom="latao"
                  tamanho="pequeno"
                  onClick={encerrarPorAbandono}
                  data-acao-abandono="encerrar"
                >
                  {t.abandonoEncerrar}
                </Botao>
              )}
            </div>
          </div>
        </Painel>
      </div>
    </div>
  );
};
