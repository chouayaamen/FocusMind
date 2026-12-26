import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import App from './App';
import { installNetworkGuard } from './lib/network-guard';
import './index.css';

// Install the local-only network guard before any React/MediaPipe code can run (ADR-0005).
// Cloud authentication is limited to the exact configured Supabase origin (AUTH_ARCHITECTURE §6).
installNetworkGuard();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
