import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { initSupabaseConfig } from './services/supabaseClient';

const rootEl = document.getElementById('root')!;

// Auto-recover transparently if a mobile/desktop browser holds a stale HTML shell after a new deploy
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const key = 'mendaraa_chunk_reload_at';
    const last = Number(sessionStorage.getItem(key) || '0');
    if (Date.now() - last > 10_000) {
      sessionStorage.setItem(key, String(Date.now()));
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

initSupabaseConfig().finally(() => {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
