import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-600.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import './index.css';
import { App } from './app/App';
import { useSettings } from './app/settings';

void useSettings.getState().load();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Service worker (offline). Registered after first render so it never delays the app.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void import('virtual:pwa-register').then(({ registerSW }) =>
      registerSW({
        immediate: true,
        // Auto-update: look for a new deploy when the app is reopened or every 15 minutes,
        // but never during a running test (the update reloads the page).
        onRegisteredSW(_url, reg) {
          if (!reg) return;
          const check = () => {
            if (document.visibilityState !== 'visible') return;
            if (window.location.pathname.includes('/test/')) return;
            void reg.update().catch(() => undefined);
          };
          document.addEventListener('visibilitychange', check);
          window.addEventListener('focus', check);
          setInterval(check, 15 * 60 * 1000);
        },
      }),
    );
  });
}
