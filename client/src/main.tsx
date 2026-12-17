import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { aplicarModoDeAnimacao } from './art/motion.ts'
import { aplicarTema } from './art/tema.ts'

// Marca o <html> antes do primeiro render: é o que a regra de CSS lê para
// zerar `animation` e `transition` no jogo inteiro. Ver `art/motion.ts`.
aplicarModoDeAnimacao()

// E o tema, pelo mesmo caminho: `data-tema` mais as variáveis `--tema-*`, que
// é como o CSS e as classes utilitárias leem os tokens. Ver `art/tema.ts`.
aplicarTema()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
