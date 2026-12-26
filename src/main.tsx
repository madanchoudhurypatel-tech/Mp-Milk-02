import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register offline-first service worker safely
registerSW({
  immediate: true,
  onOfflineReady() {
    // App assets cached for offline use
  },
});

createRoot(document.getElementById('root')!).render(<App />);
