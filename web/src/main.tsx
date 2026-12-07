import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

const container = document.getElementById('root');

if (container) {
  const hasPrerendered =
    container.innerHTML.trim().length > 0 && !container.innerHTML.includes('<!--APP_HTML-->');

  if (hasPrerendered) {
    hydrateRoot(
      container,
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  } else {
    createRoot(container).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  }
}
