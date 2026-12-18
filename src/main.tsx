import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/estilos/tokens.css';
import './ui/estilos/base.css';
import './ui/estilos/componentes.css';
import { App } from './App';
import { registrarServiceWorker } from './pwa';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Elemento raiz não encontrado.');

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registrarServiceWorker();
