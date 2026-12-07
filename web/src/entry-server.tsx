import React from 'react';
import ReactDOMServer from 'react-dom/server';
import App from './App';

export { ROUTES, buildHeadTags, normalizePathname } from './seo/routes';

export function render(urlPath: string): string {
  return ReactDOMServer.renderToString(
    <React.StrictMode>
      <App initialPath={urlPath} />
    </React.StrictMode>,
  );
}
