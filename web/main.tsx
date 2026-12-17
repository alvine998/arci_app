import { createRoot } from 'react-dom/client';
import App from '../App';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/plus-jakarta-sans';
import './web.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<App />);
}
