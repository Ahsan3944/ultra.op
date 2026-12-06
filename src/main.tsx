import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import RuntimeErrorBoundary from './RuntimeErrorBoundary';
import UltraOPStudio from './UltraOPStudio';
import CinemaSite from './CinemaSite';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('UltraOP root element was not found.');

const path = window.location.pathname.replace(/\/+$/, '') || '/';

if (path === '/blog' || path.startsWith('/blog/')) {
  window.location.replace('/journal/');
} else {
  createRoot(rootElement).render(
    <StrictMode>
      <RuntimeErrorBoundary>
        {['/', '/about', '/channels', '/live', '/work', '/community', '/contact', '/support', '/site-map', '/videos', '/pay', '/work-with-me', '/faq'].includes(path) ? <CinemaSite route={path} /> : <UltraOPStudio />}
      </RuntimeErrorBoundary>
    </StrictMode>
  );
}
