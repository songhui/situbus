import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { nearby, departures } from './entur.js';

const assets = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

function sendJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

function coordinate(value, min, max) {
  if (value === null || !value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET') return sendJson(response, 405, { error: 'Method not allowed' });
  const url = new URL(request.url, 'http://localhost');
  try {
    if (url.pathname === '/health') return sendJson(response, 200, { ok: true });
    if (url.pathname === '/api/nearby') {
      const latitude = coordinate(url.searchParams.get('lat'), -90, 90);
      const longitude = coordinate(url.searchParams.get('lon'), -180, 180);
      if (latitude === null || longitude === null) {
        return sendJson(response, 400, { error: 'Valid latitude and longitude are required.' });
      }
      return sendJson(response, 200, { stops: await nearby(latitude, longitude) });
    }
    if (url.pathname === '/api/departures') {
      const id = url.searchParams.get('stop') || '';
      if (!/^NSR:StopPlace:\d+$/.test(id)) {
        return sendJson(response, 400, { error: 'A valid stop ID is required.' });
      }
      const result = await departures(id);
      if (!result) return sendJson(response, 404, { error: 'This stop could not be found.' });
      return sendJson(response, 200, result);
    }
    if (Object.hasOwn(assets, url.pathname)) {
      const [file, type] = assets[url.pathname];
      const content = await readFile(new URL(`./public/${file}`, import.meta.url));
      response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
      return response.end(content);
    }
    sendJson(response, 404, { error: 'Not found' });
  } catch (error) {
    console.error(error.message);
    const isApi = url.pathname.startsWith('/api/');
    sendJson(response, isApi ? 502 : 500, {
      error: isApi ? 'Could not reach the transit service. Please try again.' : 'Server error.',
    });
  }
});

const port = Number(process.env.PORT || 8080);
server.listen(port, '0.0.0.0', () => console.log(`Oslo demo · http://localhost:${port}`));
