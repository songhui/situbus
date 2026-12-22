import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { nearby, departures, searchStops, journeys, journeyUpdates } from './entur.js';

const assets = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/journey.js': ['journey.js', 'text/javascript; charset=utf-8'],
  '/journey-model.js': ['journey-model.js', 'text/javascript; charset=utf-8'],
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
    if (url.pathname === '/api/stops/search') {
      const text = (url.searchParams.get('q') || '').trim();
      if (text.length < 2 || text.length > 100) return sendJson(response, 400, { error: 'Enter a stop name (2–100 characters).' });
      return sendJson(response, 200, { stops: await searchStops(text) });
    }
    if (url.pathname === '/api/journeys') {
      const from = url.searchParams.get('from') || '';
      const to = url.searchParams.get('to') || '';
      const when = url.searchParams.get('when') || new Date().toISOString();
      if (![from, to].every(id => /^NSR:StopPlace:\d+$/.test(id)) || from === to || !Number.isFinite(Date.parse(when))) {
        return sendJson(response, 400, { error: 'Choose two different stops and a valid departure time.' });
      }
      return sendJson(response, 200, { journeys: await journeys(from, to, new Date(when).toISOString()) });
    }
    if (url.pathname === '/api/journey-updates') {
      const ids = url.searchParams.getAll('id');
      const dates = url.searchParams.getAll('date');
      const valid = ids.length > 0 && ids.length <= 12 && ids.length === dates.length
        && ids.every((id, index) => dates[index]
          ? /^RUT:ServiceJourney:[a-zA-Z0-9_-]{1,120}$/.test(id) && /^\d{4}-\d{2}-\d{2}$/.test(dates[index])
          : /^RUT:DatedServiceJourney:[a-zA-Z0-9_-]{1,120}$/.test(id));
      if (!valid) return sendJson(response, 400, { error: 'Invalid journey references.' });
      return sendJson(response, 200, await journeyUpdates(ids.map((id, index) => ({ id, date: dates[index] }))));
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
