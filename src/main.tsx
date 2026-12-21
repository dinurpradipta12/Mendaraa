import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { initSupabaseConfig } from './services/supabaseClient';

const rootEl = document.getElementById('root')!;

initSupabaseConfig().finally(() => {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
