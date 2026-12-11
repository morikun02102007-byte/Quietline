import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthSessionProvider } from './context/AuthSessionContext.tsx';
import { SettingsProvider } from './context/SettingsContext.tsx';
import './index.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <AuthSessionProvider>
        <App />
      </AuthSessionProvider>
    </SettingsProvider>
  </StrictMode>
);
