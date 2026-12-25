import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { installNetworkGuard } from './lib/network-guard';
import './index.css';

// Install the local-only network guard before any React/MediaPipe code can run (ADR-0005).
// It is defence in depth on top of the strict CSP header served with the production build.
installNetworkGuard();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Élément racine #root introuvable.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
