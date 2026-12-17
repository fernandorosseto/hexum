// ============================================================
//  ui/LoginPage.tsx
//  Página de login/registro — exibida antes do MainMenu
//  Requer autenticação para acessar o jogo
//
//  A 7.6 trocou o âmbar do Tailwind (`from-amber-600 to-amber-500`, o halo
//  `rgba(245,158,11,0.45)`, as duas auras `blur-[120px]`) pelo LATÃO de
//  verdade, que é uma cor só e vem dos tokens. Os emoji ⚔️ 🛡️ ⏳ ⚠️ viraram
//  desenho. A ÚNICA cor literal que fica nesta tela é a do logotipo do
//  Google: marca de terceiro se reproduz como a marca manda, e recolorir
//  seria o erro oposto.
// ============================================================

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { registerWithEmail, loginWithEmail, loginWithGoogle } from '../firebase/auth';
import { useGameStore } from '../store/gameStore';
import { translations } from './translations';
import { Fundo } from '../art/Fundo';
import { Logotipo } from '../art/Logotipo';
import { Painel } from './Painel';
import { Botao } from './Botao';
import { Abas } from './Abas';
import { Campo } from './Campo';
import { Titulo, Rotulo } from './Tipografia';
import { IconeAlerta, IconePorta, IconeEscudo } from '../art/Icone';
import { corteCss, LATAO, TIPO, ESPACO, ELEVACAO } from '../art/tokens';
import { varTema } from '../art/tema';

type AuthTab = 'login' | 'register';

interface LoginPageProps {
  onAuthenticated: () => void;
}

/** Código de erro do Firebase Auth, quando houver. */
function authErrorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';
}

export const LoginPage: React.FC<LoginPageProps> = ({ onAuthenticated }) => {
  const [tab, setTab] = useState<AuthTab>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const language = useGameStore(state => state.language);
  const setLanguage = useGameStore(state => state.setLanguage);
  const t = translations[language];

  const clearError = () => setError('');

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (tab === 'register') {
        if (!displayName.trim()) {
          setError(t.errorEmptyName);
          setLoading(false);
          return;
        }
        await registerWithEmail(email, password, displayName.trim());
      } else {
        await loginWithEmail(email, password);
      }
      onAuthenticated();
    } catch (err) {
      const msg: Record<string, string> = {
        'auth/email-already-in-use': t.authEmailInUse,
        'auth/invalid-email': t.authInvalidEmail,
        'auth/weak-password': t.authWeakPassword,
        'auth/user-not-found': t.authUserNotFound,
        'auth/wrong-password': t.authWrongPassword,
        'auth/invalid-credential': t.authInvalidCredential,
      };
      setError(msg[authErrorCode(err)] ?? t.authUnexpected);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
      onAuthenticated();
    } catch {
      setError(t.failedGoogle);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto py-8">
      <Fundo tema="escuro" />

      <div className="absolute top-4 right-4 z-50">
        <button
          onClick={() => setLanguage(language === 'pt' ? 'en' : 'pt')}
          aria-label={t.language}
          style={{
            padding: `${ESPACO.xs}px ${ESPACO.md}px`,
            clipPath: corteCss(6),
            border: 'none', cursor: 'pointer',
            background: varTema('molduraAlta'), color: varTema('molduraTexto'),
            fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
            fontWeight: TIPO.peso.display, letterSpacing: TIPO.rastreio.largo,
          }}
        >
          {language === 'pt' ? 'PT' : 'EN'}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md mx-4 flex flex-col items-center"
        style={{ gap: ESPACO.xl }}
      >
        {/*
          Era `assets/hexum.png`, 8,9 MB de pintura raster servidos antes do
          primeiro clique da tela de entrada. Hoje é o lockup vetorial
          (`art/Logotipo.tsx`), que vem no bundle e escala em qualquer tela.
        */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1, duration: 0.5 }}
        >
          <Logotipo
            className="w-56 md:w-72"
            style={{ filter: `drop-shadow(${ELEVACAO.alta})` }}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.45 }}
          className="w-full"
        >
          <Painel perna={16} elevacao="alta">
            <div style={{ padding: `${ESPACO.xl}px ${ESPACO.xl}px ${ESPACO.xxl}px` }}>
              <div style={{ textAlign: 'center', marginBottom: ESPACO.xl }}>
                <Titulo como="h1" tamanho={TIPO.titulo}>
                  {tab === 'login' ? t.enterBattle : t.joinCombat}
                </Titulo>
                <div style={{ marginTop: ESPACO.xs }}>
                  <Rotulo tamanho={10}>
                    {tab === 'login' ? t.loginDesc : t.registerDesc}
                  </Rotulo>
                </div>
              </div>

              <Abas
                nome={t.login}
                valor={tab}
                aoTrocar={(id: AuthTab) => { setTab(id); clearError(); }}
                style={{ marginBottom: ESPACO.xl }}
                opcoes={[
                  { id: 'login', rotulo: t.login, icone: <IconePorta size={14} /> },
                  { id: 'register', rotulo: t.register, icone: <IconeEscudo size={14} /> },
                ]}
              />

              <form
                onSubmit={handleEmailSubmit}
                style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.md }}
              >
                <AnimatePresence mode="wait">
                  {tab === 'register' && (
                    <motion.div
                      key="name-field"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Campo
                        type="text"
                        placeholder={t.playerNamePlaceholder}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <Campo
                  type="email"
                  placeholder={t.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <Campo
                  type="password"
                  placeholder={t.passwordPlaceholder}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />

                <AnimatePresence>
                  {error && (
                    <motion.p
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: ESPACO.sm, margin: 0,
                        fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
                        fontWeight: TIPO.peso.forte, color: LATAO.claro,
                      }}
                    >
                      <IconeAlerta size={14} /> {error}
                    </motion.p>
                  )}
                </AnimatePresence>

                <Botao type="submit" tom="latao" tamanho="grande" esticar disabled={loading}>
                  {loading
                    ? t.pleaseWait
                    : tab === 'login' ? t.enterBattle : t.createAccount}
                </Botao>

                <div className="flex items-center" style={{ gap: ESPACO.md }}>
                  <div className="flex-1" style={{ height: 1, background: varTema('molduraAresta') }} />
                  <Rotulo tamanho={10}>{t.or}</Rotulo>
                  <div className="flex-1" style={{ height: 1, background: varTema('molduraAresta') }} />
                </div>

                <Botao
                  type="button"
                  tom="neutro"
                  tamanho="grande"
                  esticar
                  onClick={handleGoogle}
                  disabled={loading}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: ESPACO.md }}
                >
                  {/* A marca do Google é de TERCEIRO: reproduz-se nas cores
                      dela, e é a única cor literal desta tela. */}
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
                    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
                    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
                    <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
                    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
                  </svg>
                  {t.continueWithGoogle}
                </Botao>
              </form>
            </div>
          </Painel>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <Rotulo tamanho={10}>{t.copyright}</Rotulo>
        </motion.div>
      </motion.div>
    </div>
  );
};
