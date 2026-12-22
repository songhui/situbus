import { createJourneyUI } from './journey.js';

const screen = document.querySelector('#screen');
const tabs = document.querySelector('#tabs');
const center = { latitude: 59.911, longitude: 10.750 };
const modeNames = { metro: 'Metro', tram: 'Tram', bus: 'Bus' };
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit',
});
const dateClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Oslo', weekday: 'short', day: 'numeric', month: 'short',
});
const iconPaths = {
  location: '<path d="m21 3-6.5 18-3.6-7.9L3 9.5 21 3Z"/>',
  pin: '<path d="M20 10c0 6-8 11-8 11s-8-5-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  star: '<path d="m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.2-.9L12 3Z"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',
  bus: '<rect x="4" y="3" width="16" height="16" rx="4"/><path d="M4 12h16M8 19v2m8-2v2M8 16h.01M16 16h.01"/>',
  metro: '<circle cx="12" cy="12" r="9"/><path d="M8 8h8m-4 0v9"/>',
  tram: '<rect x="6" y="5" width="12" height="14" rx="4"/><path d="M6 12h12m-8-7 5-3m-6 17-2 2m8-2 2 2M9 16h.01M15 16h.01"/>',
  stop: '<path d="M4 20h16M8 20v-5m8 5v-5"/><rect x="3" y="3" width="18" height="12" rx="3"/><path d="M7 7h10m-10 4h6"/>',
  journey: '<circle cx="6" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M9 5h6a3.5 3.5 0 0 1 0 7H9a3.5 3.5 0 0 0 0 7h6"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="m13 8-3 5 4 3 2 5m-6-8-3 6m6-11 3 4 3 1m-6-5-4 2-2 3"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5h4"/>',
  swap: '<path d="M8 20V4m-4 4 4-4 4 4m4-4v16m-4-4 4 4 4-4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};

function el(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (typeof content === 'string') element.textContent = content;
  else if (content) element.append(...content);
  return element;
}

function icon(name) {
  const node = el('span', 'icon');
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name]}</svg>`;
  return node;
}

function button(className, label, children, action) {
  const node = el('button', className, children);
  node.type = 'button';
  if (label) node.setAttribute('aria-label', label);
  node.addEventListener('click', action);
  return node;
}

function loadFavorites() {
  try {
    const list = JSON.parse(localStorage.getItem('situbus-oslo-favorites') || '[]');
    return Array.isArray(list) ? list.filter(stop => stop?.id && stop?.name && Array.isArray(stop.modes)) : [];
  } catch {
    return [];
  }
}

let favorites = loadFavorites();
let nearbyStops = [];
let coordinates = center;
let locationLabel = 'Central Oslo';
let locationMessage = '';
let locating = false;
let nearbyLoading = false;
let nearbyError = '';
let nearbyRequest = 0;
let locationRequest = 0;
let boardRequest = 0;
let board = null;
let boardLoading = false;
let boardError = '';
let activeStop = null;
let currentMode = 'all';
let lastList = 'stops';
let hasLoadedNearby = false;
let showAllNearby = false;

function route() {
  const hash = location.hash.slice(1);
  if (hash.startsWith('stop=')) {
    const id = new URLSearchParams(hash).get('stop');
    if (/^NSR:StopPlace:\d+$/.test(id || '')) return { tab: 'detail', id };
  }
  if (['journey', 'journey-detail', 'journey-locked'].includes(hash)) return { tab: hash, id: null };
  return { tab: hash === 'favorites' ? 'favorites' : 'stops', id: null };
}

function navigate(tab, stopId) {
  const hash = tab === 'detail' ? `stop=${encodeURIComponent(stopId)}` : tab === 'stops' ? '' : tab;
  if (location.hash.slice(1) !== hash) location.hash = hash;
  else render();
}

function saved(id) {
  return favorites.some(stop => stop.id === id);
}

function toggleFavorite(stop) {
  if (saved(stop.id)) favorites = favorites.filter(item => item.id !== stop.id);
  else {
    const { id, name, latitude, longitude, modes } = stop;
    favorites = [...favorites, { id, name, latitude, longitude, modes }];
  }
  try {
    localStorage.setItem('situbus-oslo-favorites', JSON.stringify(favorites));
  } catch {
    // Favorites remain available for this session if storage is disabled.
  }
  render();
}

async function getJson(path) {
  const response = await fetch(path, { cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

async function loadNearby() {
  const request = ++nearbyRequest;
  nearbyLoading = true;
  nearbyError = '';
  if (route().tab === 'stops') render();
  try {
    const params = new URLSearchParams({ lat: coordinates.latitude, lon: coordinates.longitude });
    const data = await getJson(`/api/nearby?${params}`);
    if (request !== nearbyRequest) return;
    nearbyStops = data.stops;
    hasLoadedNearby = true;
  } catch (error) {
    if (request !== nearbyRequest) return;
    nearbyError = error.message;
  } finally {
    if (request === nearbyRequest) {
      nearbyLoading = false;
      if (route().tab === 'stops') render();
    }
  }
}

function setPosition(position, label) {
  coordinates = position;
  locationLabel = label;
  nearbyStops = [];
  showAllNearby = false;
  hasLoadedNearby = false;
  loadNearby();
}

function locate() {
  if (!navigator.geolocation || !window.isSecureContext) {
    locationMessage = 'Location requires an HTTPS connection or localhost.';
    render();
    return;
  }
  locating = true;
  locationMessage = '';
  const request = ++locationRequest;
  render();
  navigator.geolocation.getCurrentPosition(position => {
    if (request !== locationRequest) return;
    locating = false;
    setPosition({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    }, 'Your location');
  }, error => {
    if (request !== locationRequest) return;
    locating = false;
    locationMessage = error.code === 1
      ? 'Location access is off. Enable it in your browser settings to use nearby stops.'
      : 'Could not get your location. You can still browse central Oslo.';
    if (route().tab === 'stops') render();
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
}

async function loadBoard(id, refresh = false) {
  if (refresh && boardLoading) return;
  const request = ++boardRequest;
  boardLoading = true;
  boardError = '';
  if (!refresh) render();
  try {
    const data = await getJson(`/api/departures?stop=${encodeURIComponent(id)}`);
    if (request !== boardRequest || route().id !== id) return;
    board = data;
  } catch (error) {
    if (request !== boardRequest || route().id !== id) return;
    boardError = error.message;
  } finally {
    if (request === boardRequest && route().id === id) {
      boardLoading = false;
      render();
    }
  }
}

function modeBadge(mode) {
  const badge = el('span', `mode-badge ${mode}`, [icon(mode)]);
  badge.title = modeNames[mode];
  badge.setAttribute('role', 'img');
  badge.setAttribute('aria-label', modeNames[mode]);
  return badge;
}

function distanceText(distance) {
  if (!Number.isFinite(distance)) return '';
  return distance >= 1000 ? `${(distance / 1000).toFixed(1)} km away` : `${Math.round(distance / 10) * 10} m away`;
}

function stopList(stops) {
  return el('div', 'stop-list panel', stops.map(stop => {
    const known = nearbyStops.find(item => item.id === stop.id);
    const details = distanceText(known?.distance ?? stop.distance) || stop.modes.map(mode => modeNames[mode]).join(' · ');
    const info = el('span', 'stop-info', [
      el('strong', 'stop-name', stop.name),
      el('small', 'secondary', details),
    ]);
    const icons = el('span', 'mode-icons', stop.modes.filter(mode => modeNames[mode]).map(modeBadge));
    const open = button('stop-open', `Departures from ${stop.name}`, [
      info, icons, el('span', 'chevron', [icon('chevron')]),
    ], () => navigate('detail', stop.id));
    const favorite = button(`star-button ${saved(stop.id) ? 'is-saved' : ''}`,
      `${saved(stop.id) ? 'Remove' : 'Save'} ${stop.name} ${saved(stop.id) ? 'from' : 'to'} favorites`,
      [icon('star')], () => toggleFavorite(stop));
    favorite.setAttribute('aria-pressed', String(saved(stop.id)));
    return el('div', 'stop-row', [open, favorite]);
  }));
}

function heading(title, trailing) {
  return el('div', 'section-heading', [el('h2', '', title), ...(trailing ? [trailing] : [])]);
}

function message(text, actionLabel, action) {
  const panel = el('div', 'message panel', [el('p', '', text)]);
  if (action) panel.append(button('text-button', null, [actionLabel], action));
  return panel;
}

function loading(text) {
  const panel = el('div', 'message panel loading', [el('span', 'spinner'), el('p', '', text)]);
  panel.setAttribute('role', 'status');
  return panel;
}

function attribution() {
  const link = el('a', '', 'Entur');
  link.href = 'https://developer.entur.no/docs/open-services/journey-planner';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return el('footer', 'attribution', ['Data from Ruter via ', link, ' · ', 'NLOD']);
}

function favoritesSection(fullPage) {
  const container = el('section', 'section', [
    heading(fullPage ? 'Saved stops' : 'Favorites', fullPage ? null : button('text-button', null,
      ['See all', icon('chevron')], () => navigate('favorites'))),
  ]);
  if (favorites.length) container.append(stopList(favorites));
  else {
    container.append(el('div', 'empty-favorites panel', [
      el('div', 'empty-icon', [icon('star')]),
      el('div', 'empty-copy', [
        el('strong', '', 'Your regular stops'),
        el('p', 'secondary', 'Tap the star next to any stop to save it here.'),
      ]),
    ]));
    if (fullPage) container.append(button('primary-button', null, ['Find nearby stops'], () => navigate('stops')));
  }
  return container;
}

function renderList(tab) {
  const title = tab === 'favorites' ? 'Favorites' : 'Oslo';
  const header = el('header', 'page-header', [
    el('div', 'brand', [el('span', 'brand-mark', [icon('stop')]), 'situbus']),
    el('div', 'page-title', [el('h1', '', title)]),
  ]);
  screen.append(header);
  if (tab === 'favorites') {
    screen.append(favoritesSection(true), attribution());
    return;
  }

  const location = el('div', 'location-panel', [
    el('div', 'location-symbol', [icon('pin')]),
    el('div', 'location-info', [
      el('small', 'secondary', 'Nearby location'),
      el('strong', '', locationLabel),
    ]),
    button('location-button', null, [icon('location'), locating ? 'Locating…' : 'Locate me'], locate),
  ]);
  location.lastElementChild.disabled = locating;
  screen.append(location);
  if (locationMessage) screen.append(el('p', 'location-note', locationMessage));
  if (coordinates !== center) {
    screen.append(button('text-button center-button', null, ['Use central Oslo'], () => {
      locationRequest++;
      locating = false;
      locationMessage = '';
      setPosition(center, 'Central Oslo');
    }));
  }

  const refresh = button('text-button', 'Refresh nearby stops', [icon('refresh'), 'Refresh'], loadNearby);
  refresh.disabled = nearbyLoading;
  const nearbySection = el('section', 'section', [heading('Nearby stops', refresh)]);
  if (nearbyLoading && !nearbyStops.length) nearbySection.append(loading('Finding nearby stops…'));
  else if (nearbyStops.length) {
    nearbySection.append(stopList(showAllNearby ? nearbyStops : nearbyStops.slice(0, 3)));
    if (nearbyStops.length > 3) {
      nearbySection.append(button('text-button show-stops', null,
        [showAllNearby ? 'Show fewer stops' : `Show all ${nearbyStops.length} stops`], () => {
          showAllNearby = !showAllNearby;
          render();
        }));
    }
  }
  else if (!nearbyError && hasLoadedNearby) nearbySection.append(message('No Ruter stops found within 2 km.'));
  if (nearbyError) {
    const text = nearbyStops.length ? `Last results shown. ${nearbyError}` : nearbyError;
    nearbySection.append(message(text, 'Try again', loadNearby));
  }

  screen.append(nearbySection, favoritesSection(false), attribution());
}

function remaining(expected) {
  const milliseconds = Date.parse(expected) - Date.now();
  if (milliseconds <= 0) return 'Due';
  return `${Math.ceil(milliseconds / 60000)} min`;
}

function formatTime(value) {
  const date = new Date(value);
  return clock.format(date);
}

function nextTime(value) {
  const today = dateClock.format(new Date());
  const date = new Date(value);
  const time = clock.format(date);
  return dateClock.format(date) === today ? time : `${dateClock.format(date)} ${time}`;
}

function groupCalls(calls) {
  const platforms = new Map();
  for (const call of calls) {
    if (Date.parse(call.expected) < Date.now() - 30000) continue;
    const platformKey = JSON.stringify([call.mode, call.quayId]);
    if (!platforms.has(platformKey)) platforms.set(platformKey, { mode: call.mode, platform: call.platform, routes: new Map() });
    const routes = platforms.get(platformKey).routes;
    const routeKey = JSON.stringify([call.lineId, call.destination]);
    if (!routes.has(routeKey)) routes.set(routeKey, []);
    routes.get(routeKey).push(call);
  }
  const order = Object.keys(modeNames);
  return [...platforms.values()].sort((a, b) => order.indexOf(a.mode) - order.indexOf(b.mode)
    || a.platform.localeCompare(b.platform, 'en', { numeric: true }));
}

function departureCard(calls) {
  const [first, ...rest] = calls;
  const status = el('span', `departure-status ${first.realtime ? 'real-time' : ''}`, [
    el('span', 'status-dot'), first.realtime ? 'Live' : 'Scheduled',
  ]);
  const countdown = el('strong', 'countdown', remaining(first.expected));
  countdown.dataset.expected = first.expected;
  const time = el('div', 'arrival-time', [countdown, status]);
  const main = el('div', 'departure-main', [
    el('span', `line-badge ${first.mode}`, first.line),
    el('div', 'destination', [el('strong', '', first.destination), el('small', 'secondary', formatTime(first.expected))]),
    time,
  ]);
  const card = el('article', 'departure-card panel', [main]);
  if (rest.length) {
    card.append(el('div', 'next-times', [
      el('span', 'secondary', 'Next'),
      ...rest.slice(0, 3).map(call => el('span', 'next-time', nextTime(call.expected))),
    ]));
  }
  return card;
}

function renderDetail(id) {
  const stop = board?.stop || nearbyStops.find(stop => stop.id === id) || favorites.find(stop => stop.id === id);
  const back = button('back-button text-button', null, [icon('back'), lastList === 'favorites' ? 'Favorites' : 'Stops'], () => navigate(lastList));
  const refresh = button('icon-button', 'Refresh departures', [icon('refresh')], () => loadBoard(id, true));
  refresh.disabled = boardLoading;
  const controls = [refresh];
  if (stop) {
    const favorite = button(`icon-button ${saved(id) ? 'is-saved' : ''}`, saved(id) ? 'Remove from favorites' : 'Save to favorites',
      [icon('star')], () => toggleFavorite(stop));
    favorite.setAttribute('aria-pressed', String(saved(id)));
    controls.unshift(favorite);
  }
  screen.append(el('header', 'detail-header', [
    el('div', 'detail-topline', [back, el('div', 'header-actions', controls)]),
    el('h1', '', stop?.name || 'Departures'),
    el('p', 'page-subtitle', 'Departures'),
  ]));

  if (!board) {
    screen.append(boardError ? message(boardError, 'Try again', () => loadBoard(id)) : loading('Loading departures…'), attribution());
    return;
  }

  const available = [...new Set([...board.stop.modes, ...board.calls.map(call => call.mode)])];
  const filters = [['all', 'All'], ...Object.entries(modeNames).filter(([mode]) => available.includes(mode))];
  if (currentMode !== 'all' && !available.includes(currentMode)) currentMode = 'all';
  screen.append(el('div', 'filter-list', filters.map(([mode, label]) => {
    const filter = button(`filter-button ${currentMode === mode ? 'selected' : ''}`, null, [
      ...(mode === 'all' ? [] : [icon(mode)]), label,
    ], () => {
      currentMode = mode;
      render();
    });
    filter.setAttribute('aria-pressed', String(currentMode === mode));
    return filter;
  })));

  screen.append(el('div', 'board-status', [
    el('span', 'update-indicator', [el('span', `status-dot ${boardError ? 'stale' : ''}`),
      boardError ? 'Update failed · Last results shown' : `Updated ${formatTime(board.updatedAt)}`]),
    el('span', 'secondary', 'Oslo time'),
  ]));
  if (boardError) screen.append(message(boardError, 'Try again', () => loadBoard(id, true)));

  const groups = groupCalls(board.calls.filter(call => currentMode === 'all' || currentMode === call.mode));
  if (!groups.length) screen.append(message('No upcoming departures found in the next 8 hours.'));
  for (const group of groups) {
    const label = `${modeNames[group.mode]} · ${group.platform ? (group.mode === 'metro' ? 'Track ' : 'Platform ') + group.platform : 'Departures'}`;
    const cards = [...group.routes.values()].sort((a, b) => Date.parse(a[0].expected) - Date.parse(b[0].expected)).map(departureCard);
    screen.append(el('section', 'platform-section', [heading(label), ...cards]));
  }
  screen.append(attribution());
}

function render() {
  const current = route();
  screen.replaceChildren();
  if (current.tab === 'detail') renderDetail(current.id);
  else if (current.tab === 'journey') journeyUI.renderSearch();
  else if (current.tab === 'journey-detail' || current.tab === 'journey-locked') journeyUI.renderDetail(current.tab === 'journey-locked');
  else renderList(current.tab);
  const selected = current.tab === 'detail' ? lastList : current.tab.startsWith('journey') ? 'journey' : current.tab;
  tabs.replaceChildren(...[
    ['stops', 'Stops', 'stop'], ['journey', 'Journey', 'journey'], ['favorites', 'Favorites', 'star'],
  ].map(([tab, title, symbol]) => {
    const tabButton = button(`tab-button ${selected === tab ? 'active' : ''}`, title,
      [icon(symbol), el('span', '', title)], () => navigate(tab));
    if (selected === tab) tabButton.setAttribute('aria-current', 'page');
    return tabButton;
  }));
}

function onRoute() {
  const current = route();
  if (current.tab === 'detail') {
    if (activeStop !== current.id) {
      activeStop = current.id;
      currentMode = 'all';
      board = null;
      loadBoard(current.id);
    } else render();
  } else {
    activeStop = null;
    boardRequest++;
    boardLoading = false;
    board = null;
    if (current.tab === 'stops' || current.tab === 'favorites') lastList = current.tab;
    render();
    journeyUI.onRoute();
    if (current.tab === 'stops' && !hasLoadedNearby && !nearbyLoading && !nearbyError) loadNearby();
  }
  window.scrollTo(0, 0);
}

const journeyUI = createJourneyUI({ screen, el, icon, button, heading, message, loading, attribution,
  getJson, nextTime, navigate, route, render });
window.addEventListener('hashchange', onRoute);
onRoute();
if (navigator.permissions && window.isSecureContext && navigator.geolocation) {
  navigator.permissions.query({ name: 'geolocation' }).then(permission => {
    if (permission.state === 'granted' && route().tab === 'stops' && coordinates === center && !locating) locate();
  }).catch(() => {});
}

setInterval(() => {
  const current = route();
  if (current.tab === 'detail' && !document.hidden) loadBoard(current.id, true);
}, 30000);
setInterval(() => {
  if (!document.hidden) journeyUI.refreshLocked();
}, 15000);
setInterval(() => {
  for (const node of document.querySelectorAll('[data-expected]')) node.textContent = remaining(node.dataset.expected);
}, 5000);
document.addEventListener('visibilitychange', () => {
  const current = route();
  if (!document.hidden && current.tab === 'detail') loadBoard(current.id, true);
  if (!document.hidden) journeyUI.refreshLocked();
});
