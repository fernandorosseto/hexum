import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import './index.css'
import App from './App.tsx'
import { StatusPage } from './ui/StatusPage.tsx'
import { RedeDeSeguranca } from './ui/RedeDeSeguranca.tsx'
import { ehRotaDeStatus } from './ui/rotaDeStatus.ts'
import { aplicarModoDeAnimacao } from './art/motion.ts'
import { aplicarTema, aplicarIdioma } from './art/tema.ts'
import { aplicarCursores } from './art/cursores.ts'
import { useGameStore } from './store/gameStore.ts'

// Marca o <html> antes do primeiro render: é o que a regra de CSS lê para
// zerar `animation` e `transition` no jogo inteiro. Ver `art/motion.ts`.
aplicarModoDeAnimacao()

// E o tema + idioma, pelo mesmo caminho: `data-tema`, variáveis `--tema-*` e
// `<html lang>` antes do primeiro render. Ver `art/tema.ts`.
aplicarTema()
aplicarIdioma(useGameStore.getState().language)

// E os cursores do mouse: SVGs vetoriais gerados dos tokens, escritos em
// `--cursor-*` para cobrir todas as telas sem mexer nos componentes.
aplicarCursores()

// A JANELA DE INSPEÇÃO — só com os emuladores ligados.
//
// `npm run pvp` precisa comparar o estado de DOIS navegadores, e o que importa
// (a semente que montou a partida, a mão de cada um) não aparece no DOM: cada
// cliente desenha só a própria mão. Sem isto o teste conseguiria no máximo
// conferir que as duas telas mostram as mesmas seis peças — e a formação
// inicial é fixa, então isso passaria mesmo com as sementes divergindo.
//
// Fica atrás do MESMO interruptor do emulador, que nunca é ligado em build de
// produção: um bundle que caísse aqui já estaria falando com `127.0.0.1`.
if (import.meta.env.VITE_FIREBASE_EMULADOR === '1') {
  (window as unknown as { __hexum?: unknown }).__hexum = {
    estado: () => useGameStore.getState(),
  }
}

// `prefers-reduced-motion` tinha METADE do caminho: a regra de `index.css`
// zera `animation` e `transition`, que é tudo que o CSS controla — e nenhum
// dos efeitos novos é CSS. Baque, corte, projétil e conjuração são
// framer-motion, que anima estilo inline por JS e não passa por media query.
// `reducedMotion="user"` é o outro lado do mesmo interruptor: a biblioteca
// corta transform e layout por conta própria e deixa a opacidade, então quem
// pede menos movimento vê o efeito aparecer e sumir, sem o voo.
// `/status` é diagnóstico, não jogo: ele responde POR QUE o online não está
// dando, para a pessoa ler sozinha em vez de mandar print. Entra aqui, e não
// no `App`, porque não tem nada a ver com `currentView` — e fica DENTRO do
// mesmo `MotionConfig`, senão quem pede menos movimento veria a única tela do
// jogo que ignora o pedido.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <RedeDeSeguranca>
        {ehRotaDeStatus(window.location.pathname) ? <StatusPage /> : <App />}
      </RedeDeSeguranca>
    </MotionConfig>
  </StrictMode>,
)
