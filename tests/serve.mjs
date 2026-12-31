/** A tiny static server for the game: used by the browser tests, and by `npm start`. */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = fileURLToPath(new URL('../game', import.meta.url));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };

/** Serves the game to this computer only. Port 0 takes any that is free. */
export function serve(port = 0) {
  const server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = path.join(ROOT, pathname === '/' ? 'index.html' : pathname);
    fs.readFile(file, (error, data) => {
      response.writeHead(error ? 404 : 200, { 'content-type': TYPES[path.extname(file)] || 'text/plain' });
      response.end(data);
    });
  });
  return new Promise((done, fail) => {
    server.on('error', fail);
    server.listen(port, 'localhost', () => done({ url: `http://localhost:${server.address().port}/`, close: () => server.close() }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serve(+(process.env.PORT ?? 8080));
  console.log(`Ninjutsu Survivor is running at ${url} (Ctrl+C to stop)`);
}
