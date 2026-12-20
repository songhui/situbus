import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseCatalog } from './public/catalog.js';
import { renderSummary } from './markdown.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const clientName = process.env.ET_CLIENT_NAME || 'situbus-api-showcase';
const upstream = 'https://api.entur.io';
const paths = { '/': ['public/index.html', 'text/html'], '/app.js': ['public/app.js', 'text/javascript'], '/style.css': ['public/style.css', 'text/css'], '/vehicle.css': ['public/vehicle.css', 'text/css'], '/atlas.css': ['public/atlas.css', 'text/css'], '/catalog.js': ['public/catalog.js', 'text/javascript'], '/summary.css': ['public/summary.css', 'text/css'], '/summary.md': ['summary.md', 'text/markdown'] };

function send(res, status, data, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(type === 'application/json' ? JSON.stringify(data) : data);
}

function safeId(value, pattern, fallback) {
  return typeof value === 'string' && pattern.test(value) ? value : fallback;
}

async function fetchEntur(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'ET-Client-Name': clientName, ...options.headers },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error(`Entur returned HTTP ${response.status}${response.status === 429 ? ' (rate limit)' : ''}`);
  return response;
}

function fields(buffer) {
  let i = 0;
  const out = [];
  while (i < buffer.length) {
    let key; [key, i] = varint(buffer, i);
    const number = Number(key >> 3n), wire = Number(key & 7n);
    if (!number) throw new Error('Invalid protobuf field');
    let value;
    if (wire === 0) [value, i] = varint(buffer, i);
    else if (wire === 1) { value = buffer.subarray(i, i + 8); i += 8; }
    else if (wire === 2) { let length; [length, i] = varint(buffer, i); value = buffer.subarray(i, i + Number(length)); i += Number(length); }
    else if (wire === 5) { value = buffer.subarray(i, i + 4); i += 4; }
    else throw new Error(`Unsupported protobuf wire type ${wire}`);
    if (i > buffer.length) throw new Error('Truncated protobuf response');
    out.push({ number, wire, value });
  }
  return out;
}

function varint(buffer, start) {
  let value = 0n, shift = 0n, i = start;
  for (; i < buffer.length && i - start < 10; i++) {
    const byte = buffer[i];
    value |= BigInt(byte & 127) << shift;
    if (!(byte & 128)) return [value, i + 1];
    shift += 7n;
  }
  throw new Error('Invalid protobuf varint');
}

const first = (items, number) => items.find(x => x.number === number)?.value;
const string = value => value?.toString('utf8') ?? null;
const float = value => value?.readFloatLE(0) ?? null;
const numeric = value => value == null ? null : Number(value);

function decodeVehicleFeed(buffer, { routeId = '', vehicleId = '' } = {}) {
  const feed = fields(buffer);
  const header = fields(first(feed, 1) || Buffer.alloc(0));
  const entities = feed.filter(x => x.number === 2).map(item => {
    const entity = fields(item.value);
    const vehicleBytes = first(entity, 4);
    if (!vehicleBytes) return null;
    const vehicle = fields(vehicleBytes);
    const trip = fields(first(vehicle, 1) || Buffer.alloc(0));
    const position = fields(first(vehicle, 2) || Buffer.alloc(0));
    const descriptor = fields(first(vehicle, 8) || Buffer.alloc(0));
    return {
      id: string(first(entity, 1)),
      trip: { tripId: string(first(trip, 1)), routeId: string(first(trip, 5)) },
      vehicle: { id: string(first(descriptor, 1)), label: string(first(descriptor, 2)) },
      position: { latitude: float(first(position, 1)), longitude: float(first(position, 2)), bearing: float(first(position, 3)), speedMps: float(first(position, 5)) },
      stopId: string(first(vehicle, 7)),
      timestamp: numeric(first(vehicle, 5))
    };
  }).filter(entity => entity && (!routeId || entity.trip.routeId === routeId) && (!vehicleId || entity.vehicle.id === vehicleId));
  return { header: { version: string(first(header, 1)), timestamp: numeric(first(header, 3)) }, entityCount: entities.length, entities: entities.slice(0, 100), note: entities.length > 100 ? 'Showing first 100 entities' : undefined };
}

function feedHeader(feed) {
  const header = fields(first(feed, 1) || Buffer.alloc(0));
  return { version: string(first(header, 1)), timestamp: numeric(first(header, 3)) };
}

function signed32(value) { return value == null ? null : Number(BigInt.asIntN(32, value)); }
function nested(items, number) { return fields(first(items, number) || Buffer.alloc(0)); }
function translated(items, number) {
  const translations = nested(items, number).filter(x => x.number === 1).map(x => {
    const translation = fields(x.value);
    return { text: string(first(translation, 1)), language: string(first(translation, 2)) };
  });
  return translations.find(x => x.language === 'en')?.text || translations[0]?.text || null;
}
function decodeTripFeed(buffer, stopFilter = '', routeId = '') {
  const feed = fields(buffer);
  const updates = feed.filter(x => x.number === 2).map(item => {
    const entity = fields(item.value);
    const bytes = first(entity, 3);
    if (!bytes) return null;
    const update = fields(bytes), trip = nested(update, 1);
    const stops = update.filter(x => x.number === 2).map(x => {
      const stop = fields(x.value), departure = nested(stop, 3), arrival = nested(stop, 2);
      return { stopId: string(first(stop, 4)), stopSequence: numeric(first(stop, 1)), departureTime: numeric(first(departure, 2)), departureDelay: signed32(first(departure, 1)), arrivalTime: numeric(first(arrival, 2)), arrivalDelay: signed32(first(arrival, 1)), scheduleRelationship: numeric(first(stop, 5)) };
    });
    return { id: string(first(entity, 1)), trip: { tripId: string(first(trip, 1)), routeId: string(first(trip, 5)), scheduleRelationship: numeric(first(trip, 4)) }, timestamp: numeric(first(update, 4)), delay: signed32(first(update, 5)), stops: stopFilter ? stops.filter(x => x.stopId === stopFilter) : stops.slice(0, 20) };
  }).filter(Boolean).filter(x => (!stopFilter || x.stops.length) && (!routeId || x.trip.routeId === routeId));
  return { header: feedHeader(feed), matchingTripCount: updates.length, trips: updates.slice(0, 100), note: 'Decoded subset of GTFS-RT. Stop filtering is applied after downloading the complete source feed.' };
}
function decodeAlertsFeed(buffer, { routeId = '', stopFilter = '' } = {}) {
  const feed = fields(buffer);
  const alerts = feed.filter(x => x.number === 2).map(item => {
    const entity = fields(item.value), bytes = first(entity, 5);
    if (!bytes) return null;
    const alert = fields(bytes);
    const affected = alert.filter(x => x.number === 5).map(x => { const selector = fields(x.value); return { routeId: string(first(selector, 2)), stopId: string(first(selector, 5)), tripId: string(first(nested(selector, 4), 1)) }; });
    if ((routeId || stopFilter) && !affected.some(item => (!routeId || item.routeId === routeId) && (!stopFilter || item.stopId === stopFilter))) return null;
    return { id: string(first(entity, 1)), header: translated(alert, 10), description: translated(alert, 11), cause: numeric(first(alert, 6)), effect: numeric(first(alert, 7)), severity: numeric(first(alert, 14)), affected: affected.slice(0, 30), activePeriods: alert.filter(x => x.number === 1).map(x => { const period = fields(x.value); return { start: numeric(first(period, 1)), end: numeric(first(period, 2)) }; }) };
  }).filter(Boolean);
  return { header: feedHeader(feed), alertCount: alerts.length, alerts: alerts.slice(0, 100), note: 'Decoded subset of GTFS-RT; numerical cause/effect codes follow the GTFS-RT specification.' };
}

async function citySlugs() {
  return (await readdir(root)).filter(name => /^(norway|uk|bg)-[a-z0-9-]+\.md$/.test(name)).map(name => name.slice(0, -3)).sort();
}
const expectedPaths = {
  'gtfs-trips': '/realtime/v1/gtfs-rt/trip-updates',
  'siri-et': '/realtime/v1/rest/et',
  departures: '/journey-planner/v3/graphql',
  'gtfs-vehicles': '/realtime/v1/gtfs-rt/vehicle-positions',
  'siri-vm': '/realtime/v1/rest/vm',
  vehicles: '/realtime/v2/vehicles/graphql',
  'gtfs-alerts': '/realtime/v1/gtfs-rt/alerts',
  'siri-sx': '/realtime/v1/rest/sx',
  situations: '/journey-planner/v3/graphql'
};
async function loadCity(slug) {
  if (!(await citySlugs()).includes(slug)) throw new Error('Unknown city');
  return parseCatalog(await readFile(path.join(root, `${slug}.md`), 'utf8'));
}
function substitute(value, params) {
  if (typeof value === 'string') {
    const match = value.match(/^{{([A-Za-z]+)}}$/);
    return match ? params[match[1]] ?? null : value;
  }
  if (Array.isArray(value)) return value.map(item => substitute(item, params));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, substitute(item, params)]));
  return value;
}

const londonPaths = {
  'tfl-arrivals': ['tfl', '/StopPoint/{{stop}}/Arrivals', '/Line/{{line}}/Arrivals/{{stop}}'],
  'tfl-line-status': ['tfl', '/Line/{{line}}/Status'],
  'tfl-stop-disruptions': ['tfl', '/StopPoint/{{stop}}/Disruption'],
  'bods-vehicles': ['bods', '/api/v1/gtfsrtdatafeed/'],
  'bods-siri-vm': ['bods', '/api/v1/datafeed/']
};

async function handleLondonApi(api, catalog, search, suppliedKey) {
  const config = api.request;
  const [provider, ...allowedPaths] = londonPaths[config.id] || [];
  if (provider !== config.provider || !allowedPaths.includes(config.path)) throw new Error('Request path is not allowed');
  const params = {};
  for (const field of config.controls) {
    const value = search.get(field.name) ?? field.default ?? field.options?.[0]?.value ?? (field.name === 'stop' ? catalog.stops[0].id : '');
    if (field.name === 'stop' && !catalog.stops.some(stop => stop.id === value)) throw new Error('Stop is not in this city catalog');
    if (field.options && !field.options.some(option => option.value === value)) throw new Error('Invalid geographic area');
    if (!field.options && !/^[a-zA-Z0-9:_-]{0,100}$/.test(value)) throw new Error(`Invalid ${field.label}`);
    params[field.name] = value;
  }
  const template = params.line && config.pathWithLine ? config.pathWithLine : config.path;
  if (!allowedPaths.includes(template)) throw new Error('Request path is not allowed');
  if (template.includes('{{line}}') && !params.line) throw new Error('Enter a bus line');
  const endpoint = new URL(template.replace(/{{([A-Za-z]+)}}/g, (_, key) => encodeURIComponent(params[key] || '')), provider === 'tfl' ? 'https://api.tfl.gov.uk' : 'https://data.bus-data.dft.gov.uk');
  for (const [key, value] of Object.entries(substitute(config.query || {}, params))) {
    if (value) endpoint.searchParams.set(key, value);
  }
  const request = { method: 'GET', url: endpoint.href, localLineFilter: config.localLineFilter ? params.line : null };
  const credential = catalog.credentials?.find(item => item.provider === provider);
  const key = typeof suppliedKey === 'string' ? suppliedKey.trim() : '';
  if (key.length > 512 || /[\s\x00-\x1f\x7f]/.test(key)) throw new Error('Invalid API key format');
  if (credential?.required && !key) throw new Error(`${credential.label} is required. Enter your own key at the top of the page.`);
  if (key) endpoint.searchParams.set(provider === 'tfl' ? 'app_key' : 'api_key', key);
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(20000), redirect: 'error' });
  if (!response.ok) throw new Error(`${provider.toUpperCase()} returned HTTP ${response.status}`);
  if (config.id === 'bods-vehicles') return { request, data: decodeVehicleFeed(Buffer.from(await response.arrayBuffer())), format: 'protobuf decoded to JSON' };
  if (config.id === 'bods-siri-vm') return { request, data: await response.text(), format: 'xml' };
  return { request, data: await response.json() };
}

const sofiaPaths = {
  'gtfs-trips': '/api/v1/trip-updates',
  'gtfs-vehicles': '/api/v1/vehicle-positions',
  'gtfs-alerts': '/api/v1/alerts'
};

async function handleSofiaApi(config, search) {
  if (config.method !== 'GET' || config.path !== sofiaPaths[config.id]) throw new Error('Request path is not allowed');
  const filters = {};
  for (const field of config.controls) {
    const value = search.get(field.name)?.trim() || '';
    if (value.length > 150 || /[\x00-\x1f\x7f]/.test(value)) throw new Error(`Invalid ${field.label}`);
    if (value) filters[field.name] = value;
  }
  const request = { method: 'GET', url: `https://gtfs.sofiatraffic.bg${config.path}`, localFilters: filters };
  const response = await fetch(request.url, { signal: AbortSignal.timeout(20000), redirect: 'error' });
  if (!response.ok) throw new Error(`Sofia Traffic returned HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const data = config.id === 'gtfs-trips' ? decodeTripFeed(bytes, filters.stopFilter, filters.routeId)
    : config.id === 'gtfs-vehicles' ? decodeVehicleFeed(bytes, filters) : decodeAlertsFeed(bytes, filters);
  return { request, data, format: 'protobuf decoded to JSON' };
}
export async function handleApi(url, suppliedKey) {
  const slug = safeId(url.searchParams.get('city'), /^(norway|uk|bg)-[a-z0-9-]+$/, 'norway-trondelag');
  const catalog = await loadCity(slug);
  const id = url.pathname.slice('/api/'.length);
  const api = catalog.categories.flatMap(category => category.apis).find(item => item.request.id === id);
  if (!api) return null;
  const config = api.request;
  if (!config.available) throw new Error(api.metadata.access || 'This feed is not publicly available for this city');
  if (config.provider === 'sofia') return handleSofiaApi(config, url.searchParams);
  if (config.provider) return handleLondonApi(api, catalog, url.searchParams, suppliedKey);
  if (config.path !== expectedPaths[id]) throw new Error('Request path is not allowed');
  const params = {
    source: catalog.source,
    stop: safeId(url.searchParams.get('stop'), /^NSR:StopPlace:\d+$/, catalog.stops[0].id),
    stopFilter: safeId(url.searchParams.get('stopFilter'), /^NSR:(StopPlace|Quay):\d+$/, ''),
    lineRef: null,
    vehicleId: null,
    mode: safeId(url.searchParams.get('mode'), /^(BUS|COACH|TRAM|FERRY|RAIL|METRO)$/, 'BUS'),
    age: safeId(url.searchParams.get('age'), /^(PT1M|PT5M|PT15M)$/, 'PT5M')
  };
  if (!catalog.stops.some(item => item.id === params.stop)) throw new Error('Stop is not in this city catalog');
  const rawLine = url.searchParams.get('line')?.trim() || '';
  const rawVehicle = url.searchParams.get('vehicleId')?.trim() || '';
  if (rawLine && !/^[A-Za-z0-9:_-]{1,80}$/.test(rawLine)) throw new Error('Invalid line code or reference');
  if (rawVehicle && !/^[A-Za-z0-9:_-]{1,100}$/.test(rawVehicle)) throw new Error('Invalid vehicle ID');
  params.lineRef = rawLine || null;
  params.vehicleId = rawVehicle || null;
  let lookup;
  const endpoint = `${upstream}${config.path}`;
  if (id === 'vehicles' && rawLine && !rawLine.includes(':')) {
    if (!config.lineLookupGraphql) throw new Error('Line lookup query missing from city catalog');
    lookup = { method: 'POST', url: endpoint, body: { query: config.lineLookupGraphql, variables: { source: params.source } } };
    const response = await fetchEntur(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lookup.body) });
    const data = await response.json();
    if (data.errors?.length) throw new Error(data.errors[0].message);
    const match = data.data?.lines?.find(line => line.publicCode?.toLowerCase() === rawLine.toLowerCase());
    if (!match) throw new Error(`No line with public code “${rawLine}” found in ${params.source}`);
    params.lineRef = match.lineRef;
  }
  if (config.method === 'POST' && typeof config.graphql === 'string') {
    const request = { method: 'POST', url: endpoint, body: { query: config.graphql, variables: substitute(config.variables, params) } };
    const response = await fetchEntur(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request.body) });
    return { request, lookup, data: await response.json() };
  }
  if (config.method === 'GET' && config.query) {
    const query = new URLSearchParams(substitute(config.query, params));
    const request = { method: 'GET', url: `${endpoint}?${query}` };
    const response = await fetchEntur(request.url);
    if (id.startsWith('siri-')) return { request, data: await response.text(), format: 'xml' };
    const bytes = Buffer.from(await response.arrayBuffer());
    const data = id === 'gtfs-trips' ? decodeTripFeed(bytes, params.stopFilter) : id === 'gtfs-vehicles' ? decodeVehicleFeed(bytes) : decodeAlertsFeed(bytes);
    return { request, data, format: 'protobuf decoded to JSON' };
  }
  throw new Error('Unsupported catalog request');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  try {
    if (req.method === 'GET' && url.pathname === '/summary') {
      const markdown = await readFile(path.join(root, 'summary.md'), 'utf8');
      return send(res, 200, renderSummary(markdown), 'text/html');
    }
    if (req.method === 'GET' && url.pathname === '/api/cities') {
      const cities = await Promise.all((await citySlugs()).map(async slug => ({ slug, title: (await loadCity(slug)).title })));
      return send(res, 200, cities);
    }
    if (req.method === 'GET' && url.pathname.startsWith('/api/')) {
      const result = await handleApi(url, req.headers['x-showcase-api-key']);
      return result ? send(res, 200, result) : send(res, 404, { error: 'Unknown API' });
    }
    if (req.method === 'GET' && /^\/(norway|uk|bg)-[a-z0-9-]+\.md$/.test(url.pathname)) {
      const slug = url.pathname.slice(1, -3);
      if (!(await citySlugs()).includes(slug)) return send(res, 404, { error: 'Unknown city' });
      return send(res, 200, await readFile(path.join(root, `${slug}.md`), 'utf8'), 'text/markdown');
    }
    if (req.method === 'GET' && paths[url.pathname]) {
      const [file, type] = paths[url.pathname];
      return send(res, 200, await readFile(path.join(root, file), 'utf8'), type);
    }
    send(res, 404, { error: 'Not found' });
  } catch (error) {
    send(res, 502, { error: error.message || 'Upstream request failed' });
  }
});
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(port, '0.0.0.0', () => console.log(`Showcase listening on http://0.0.0.0:${port}`));
}
