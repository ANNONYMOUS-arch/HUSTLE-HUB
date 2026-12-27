import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createServerApp } from './src/server/app.ts';

function resolveServerPort(): number {
  if (process.env.NODE_ENV === 'production') {
    return Number(process.env.PORT || 3000);
  }
  return Number(process.env.APP_PORT || process.env.DEFAULT_APP_PORT || 3000);
}

async function startServer() {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const isProduction = nodeEnv === 'production';
  const port = resolveServerPort();

  let viteMiddleware;
  let renderDevHtml;
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    viteMiddleware = vite.middlewares;
    const indexHtmlPath = path.resolve(process.cwd(), 'index.html');
    renderDevHtml = async (url: string) => {
      const template = fs.readFileSync(indexHtmlPath, 'utf-8');
      return vite.transformIndexHtml(url, template);
    };
  }

  const app = createServerApp({
    nodeEnv,
    distDir: path.resolve(process.cwd(), 'dist'),
    viteMiddleware,
    renderDevHtml,
  });

  app.listen(port, '0.0.0.0', () => {
    console.log(`HUSTLE HUB server listening on http://0.0.0.0:${port} (${nodeEnv})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HUSTLE HUB server:', err);
  process.exit(1);
});
