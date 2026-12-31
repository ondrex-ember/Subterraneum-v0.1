import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {WorldPreview} from './components/WorldPreview';
import './assets/fonts/fonts.css';
import './index.css';
import {refreshOffline} from './game/offlineStore';
import './ui-skins.css';
import './ui-sanctuary.css';

createRoot(document.getElementById('root')!).render(import.meta.env.DEV&&new URLSearchParams(location.search).get('worldPreview')==='1'?<WorldPreview/>:<App />);

// Only the built, top-level game registers the scoped worker. The editor and
// Scriptorium iframe continue to use their existing startup path.
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.top === window.self) {
  const base = new URL(import.meta.env.BASE_URL, document.baseURI);
  const register = () => {
    void navigator.serviceWorker.register(new URL('sw.js', base), { scope: base.href })
      .catch((error) => console.warn('Subterraneum PWA:', error));
    void refreshOffline();
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
