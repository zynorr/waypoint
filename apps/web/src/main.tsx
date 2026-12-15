import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initDataSource } from './lib/api';

// Resolve the data source before the first paint, so no page renders against the
// wrong source and then swaps. If the probe throws, the fallback is the recorded
// snapshot — the app still starts.
initDataSource().finally(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});

