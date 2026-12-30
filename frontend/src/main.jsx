import { createRoot } from 'react-dom/client';
import './styles.css';
import './tailwind.css';
import App from './App.jsx';
import { boot } from './lib/settingsStore.js';

// Saved settings (approval limits, access, users, catalogue…) are applied before anything renders.
boot();

createRoot(document.getElementById('root')).render(<App />);
