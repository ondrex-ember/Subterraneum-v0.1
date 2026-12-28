import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {WorldPreview} from './components/WorldPreview';
import './index.css';
import './ui-skins.css';
import './ui-sanctuary.css';

createRoot(document.getElementById('root')!).render(import.meta.env.DEV&&new URLSearchParams(location.search).get('worldPreview')==='1'?<WorldPreview/>:<App />);
