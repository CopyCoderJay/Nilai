import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/hind-madurai/400.css';
import '@fontsource/hind-madurai/500.css';
import '@fontsource/hind-madurai/600.css';
import './styles/tokens.css';
import './styles/ui.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';

createRoot(document.getElementById('root')!).render(<App />);
