import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { aplicarModoDeAnimacao } from './art/motion.ts'

// Marca o <html> antes do primeiro render: é o que a regra de CSS lê para
// zerar `animation` e `transition` no jogo inteiro. Ver `art/motion.ts`.
aplicarModoDeAnimacao()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
