// ============================================================
//  ui/StatusPage.tsx — a rota `/status`
//
//  O que ela responde: POR QUE o jogo online não está dando, sem ninguém
//  precisar abrir o console nem mandar print.
//
//  Até aqui o caminho era: a pessoa clica em "Jogar com um amigo", vê um
//  aviso, tira foto da tela e manda. Os motivos já existiam como DADO
//  (`firebase/diagnosticoPvp.ts`) — o que faltava era um lugar onde ela
//  pudesse lê-los sozinha, incluindo o fato que só se descobria abrindo o
//  painel do deploy: COM QUAL projeto do Firebase este build fala. Apontar
//  para o projeto errado tem exatamente o mesmo sintoma de regra errada.
//
//  As verificações de cima são de graça (leem configuração e sessão). A última
//  ESCREVE no banco, e por isso fica atrás de botão: um link de `/status`
//  passado para meia dúzia de pessoas não pode queimar cota a cada visita.
//
//  A situação de cada linha sai de `ui/statusDoSistema.ts`; aqui é só desenho.
// ============================================================
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { sortearSemente, compromissoDe } from 'shared';
import { Fundo } from '../art/Fundo';
import { IconeConfere, IconeRecusa, IconeAlerta } from '../art/Icone';
import { ESPACO, TIPO, LATAO } from '../art/tokens';
import { varTema } from '../art/tema';
import { Painel } from './Painel';
import { Botao } from './Botao';
import { Titulo, Rotulo } from './Tipografia';
import { Girando } from './Girando';
import { translations } from './translations';
import { useGameStore } from '../store/gameStore';
import { useAuth } from '../hooks/useAuth';
import {
  isFirebaseConfigured,
  credenciaisFaltando,
  projectIdConfigurado,
  usarEmulador,
} from '../firebase/firebaseConfig';
import { testarEscritaDeSala } from '../firebase/firestore';
import { motivoDaFalha } from '../firebase/diagnosticoPvp';
import {
  verificacoesDoStatus,
  podeTestarSala,
  tudoCerto,
  type Situacao,
  type Verificacao,
  type EstadoDaSala,
} from './statusDoSistema';

/**
 * O sinal é FORMA (`art/Icone.tsx`): V, X e triângulo sobrevivem a
 * `grayscale(1)` e a quem não separa verde de vermelho. A cor só reforça, e
 * segue a regra da casa — urgência é LATÃO, o resto é `moldura*`. Não existe
 * verde de sucesso no projeto, e esta página não ia ser a primeira a inventar.
 */
const Sinal: React.FC<{ situacao: Situacao }> = ({ situacao }) => {
  const caixa: React.CSSProperties = { flexShrink: 0, marginTop: 2 };

  switch (situacao) {
    case 'verificando':
      return <span style={caixa}><Girando size={20} /></span>;
    case 'ok':
      return <IconeConfere size={20} style={{ ...caixa, color: varTema('molduraTexto') }} />;
    case 'naoTestado':
      return <IconeAlerta size={20} style={{ ...caixa, color: varTema('molduraTextoFraco') }} />;
    case 'aviso':
      return <IconeAlerta size={20} style={{ ...caixa, color: LATAO.base }} />;
    case 'falhou':
      return <IconeRecusa size={20} style={{ ...caixa, color: LATAO.base }} />;
  }
};

export const StatusPage: React.FC = () => {
  const language = useGameStore(s => s.language);
  const t = translations[language];
  const { user, loading: autenticando, sessaoReal } = useAuth();

  const [sala, setSala] = useState<EstadoDaSala>({ situacao: 'naoTestado' });

  const entrada = {
    firebaseConfigurado: isFirebaseConfigured,
    projectId: projectIdConfigurado,
    usarEmulador,
    autenticando,
    sessaoReal,
    sala,
  };

  const linhas = verificacoesDoStatus(entrada);
  const passouEmTudo = tudoCerto(linhas);
  const podeTestar = podeTestarSala(entrada) && !!user;

  const testarSala = async () => {
    if (!user) return;
    setSala({ situacao: 'verificando' });
    try {
      // O mesmo compromisso de 64 hex que a sala de verdade publica: a regra
      // confere o TAMANHO, então uma sonda com valor curto seria recusada por
      // "permissão negada" e mentiria sobre a causa.
      const compromisso = await compromissoDe(sortearSemente());
      await testarEscritaDeSala(user.uid, compromisso);
      setSala({ situacao: 'ok' });
    } catch (err) {
      // `catch {}` sem `err` aqui é defeito (§4): o erro original, com a
      // mensagem do Firebase, também tem que chegar ao console.
      console.error('status: a sonda de sala falhou —', err);
      setSala({ situacao: 'falhou', motivo: motivoDaFalha(err) });
    }
  };

  /** O texto da linha, já com o que precisa ser interpolado. */
  const detalheDe = (v: Verificacao): string => {
    const frase = t[v.detalhe];
    if (v.chave === 'credenciais' && v.situacao === 'falhou') {
      return `${frase} ${credenciaisFaltando.join(', ')}`;
    }
    if (v.chave === 'projeto' && projectIdConfigurado) {
      return `${projectIdConfigurado} — ${frase}`;
    }
    return frase;
  };

  return (
    // `overflow-y-auto` com `justify-center` manda para CIMA o que não cabe e
    // deixa o topo inalcançável — daí o `min-h-full` no filho, que é o padrão
    // do projeto para tudo que rola (§4).
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <Fundo tema="escuro" />
      <div className="relative z-10 min-h-full flex items-center justify-center py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md mx-4"
        >
          <Painel perna={16} elevacao="alta">
            <div
              data-painel="status"
              data-tudo-certo={passouEmTudo}
              style={{
                padding: ESPACO.xxl,
                display: 'flex',
                flexDirection: 'column',
                gap: ESPACO.xl,
              }}
            >
              <header style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.xs }}>
                <Titulo como="h1" tamanho={TIPO.titulo}>{t.statusTitulo}</Titulo>
                <span style={{
                  fontFamily: TIPO.familia.texto,
                  fontSize: TIPO.micro,
                  color: varTema('molduraTextoFraco'),
                }}>
                  {passouEmTudo ? t.statusTudoCerto : t.statusSubtitulo}
                </span>
              </header>

              <ul style={{
                listStyle: 'none', margin: 0, padding: 0,
                display: 'flex', flexDirection: 'column', gap: ESPACO.lg,
              }}>
                {linhas.map(v => (
                  <li
                    key={v.chave}
                    data-verificacao={v.chave}
                    data-situacao={v.situacao}
                    style={{ display: 'flex', gap: ESPACO.md, alignItems: 'flex-start' }}
                  >
                    <Sinal situacao={v.situacao} />
                    <div style={{ minWidth: 0 }}>
                      <Rotulo>{t[v.rotulo]}</Rotulo>
                      <p style={{
                        margin: `${ESPACO.xs}px 0 0`,
                        fontFamily: TIPO.familia.texto,
                        fontSize: TIPO.micro,
                        lineHeight: 1.5,
                        color: varTema('molduraTextoFraco'),
                        overflowWrap: 'anywhere',
                      }}>
                        {detalheDe(v)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              <div style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.sm }}>
                {/* O ÚNICO latão da tela: numa tela, só uma ação é a ação. */}
                <Botao
                  tom="latao"
                  tamanho="grande"
                  esticar
                  disabled={!podeTestar}
                  onClick={testarSala}
                  data-testar-sala=""
                >
                  {sala.situacao === 'verificando' ? t.statusTestando : t.statusTestarSala}
                </Botao>
                <Botao tom="fantasma" esticar onClick={() => { window.location.href = '/'; }}>
                  {t.statusVoltar}
                </Botao>
              </div>
            </div>
          </Painel>
        </motion.div>
      </div>
    </div>
  );
};
