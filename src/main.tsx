import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LabStockProvider } from './context/LabStockContext';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LabStockProvider>
      <App />
    </LabStockProvider>
  </StrictMode>,
);
