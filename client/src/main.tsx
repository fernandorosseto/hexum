import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import './index.css'
import App from './App.tsx'
import { aplicarModoDeAnimacao } from './art/motion.ts'
import { aplicarTema } from './art/tema.ts'
import { aplicarCursores } from './art/cursores.ts'

// Marca o <html> antes do primeiro render: é o que a regra de CSS lê para
// zerar `animation` e `transition` no jogo inteiro. Ver `art/motion.ts`.
aplicarModoDeAnimacao()

// E o tema, pelo mesmo caminho: `data-tema` mais as variáveis `--tema-*`, que
// é como o CSS e as classes utilitárias leem os tokens. Ver `art/tema.ts`.
aplicarTema()

// E os cursores do mouse: SVGs vetoriais gerados dos tokens, escritos em
// `--cursor-*` para cobrir todas as telas sem mexer nos componentes.
aplicarCursores()

// `prefers-reduced-motion` tinha METADE do caminho: a regra de `index.css`
// zera `animation` e `transition`, que é tudo que o CSS controla — e nenhum
// dos efeitos novos é CSS. Baque, corte, projétil e conjuração são
// framer-motion, que anima estilo inline por JS e não passa por media query.
// `reducedMotion="user"` é o outro lado do mesmo interruptor: a biblioteca
// corta transform e layout por conta própria e deixa a opacidade, então quem
// pede menos movimento vê o efeito aparecer e sumir, sem o voo.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
)
