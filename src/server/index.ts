import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { wardrobe } from './wardrobe.ts';
import { ServiceError } from './providers.ts';

const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
]);
export async function handleRequest(request: IncomingMessage, response: ServerResponse) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy', "default-src 'self'; img-src https://upload.wikimedia.org https://images.pexels.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  response.setHeader('Cache-Control', 'no-store');
  const send = (status: number, body: unknown) => {
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(body));
  };
  try {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (request.method !== 'GET') {
      response.setHeader('Allow', 'GET');
      return send(405, { message: 'Use GET for this endpoint.' });
    }
    if (url.pathname === '/api/wardrobe') {
      return send(200, await wardrobe(url.searchParams, process.env.PEXELS_API_KEY));
    }
    const asset = assets.get(url.pathname);
    if (!asset) return send(404, { message: 'Page not found.' });
    const [file, type] = asset;
    const content = await readFile(new URL(`../client/${file}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': type });
    response.end(content);
  } catch (error) {
    if (error instanceof ServiceError) return send(error.status, { code: error.code, message: error.message });
    send(500, { code: 'internal_error', message: 'Something went wrong. Please try again.' });
  }
}

if (import.meta.main) {
  const port = Number(process.env.PORT || 3000);
  createServer(handleRequest).listen(port, '127.0.0.1', () => {
    console.log(`Weather Wardrobe is running at http://localhost:${port}`);
  });
}
