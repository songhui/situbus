import { connections, journeyEvents, rideReference, referenceKey } from './journey-model.js';

const lockKey = 'situbus-oslo-locked-journey';
const detailKey = 'situbus-oslo-journey-detail';

function readStorage(storage, key) {
  try {
    return JSON.parse(window[storage].getItem(key)) || null;
  } catch {
    return null;
  }
}

function writeStorage(storage, key, value) {
  try {
    if (value === null) window[storage].removeItem(key);
    else window[storage].setItem(key, JSON.stringify(value));
  } catch {
    // The itinerary remains usable in memory if browser storage is unavailable.
  }
}

const minText = seconds => `${Math.ceil(Math.max(0, seconds) / 60)} min`;
const signedMinutes = seconds => {
  const absolute = Math.abs(seconds);
  const minutes = absolute < 120 ? `${Math.round(absolute)} sec` : `${Math.floor(absolute / 60)} min`;
  return seconds < 0 ? `−${minutes}` : minutes;
};

export function createJourneyUI({ screen, el, icon, button, heading, message, loading, attribution,
  getJson, nextTime, navigate, route, render }) {
  const fields = {
    from: { text: '', stop: null },
    to: { text: '', stop: null },
  };
  let results = null;
  let searching = false;
  let searchError = '';
  let searchVersion = 0;
  let selected = readStorage('sessionStorage', detailKey);
  let locked = readStorage('localStorage', lockKey);
  if (locked && (!Array.isArray(locked.journey?.legs) || !Array.isArray(locked.boarded))) locked = null;
  if (selected && !Array.isArray(selected.legs)) selected = null;
  let updates = null;
  let updatedAt = null;
  let updateError = '';
  let updating = false;
  let updateVersion = 0;
  let expanded = new Set();
  let searchFieldVersion = { from: 0, to: 0 };

  function saveLock() {
    writeStorage('localStorage', lockKey, locked);
  }

  function routeBadges(journey) {
    return el('div', 'journey-badges', journey.legs.filter(leg => leg.ride || leg.duration > 0).map(leg => {
      const badge = el('span', `journey-badge ${leg.ride ? leg.mode : 'walking'}`,
        [icon(leg.ride ? leg.mode : 'walk'), leg.ride ? leg.line : String(Math.ceil(leg.duration / 60))]);
      badge.title = leg.ride ? `${leg.mode} ${leg.line}` : `Walk ${minText(leg.duration)}`;
      return badge;
    }));
  }

  function selectJourney(journey) {
    selected = journey;
    writeStorage('sessionStorage', detailKey, selected);
    expanded = new Set();
    navigate('journey-detail');
  }

  function renderSummary(journey) {
    const rides = journey.legs.filter(leg => leg.ride);
    return button('journey-result panel', null, [
      el('div', 'journey-result-top', [
        el('strong', 'journey-time', `${nextTime(journey.start)} – ${nextTime(journey.end)}`),
        el('strong', 'journey-duration', minText(journey.duration)),
      ]),
      el('div', 'journey-result-bottom', [
        routeBadges(journey), el('span', 'chevron', [icon('chevron')]),
      ]),
      el('span', 'secondary', rides.length > 1 ? `${rides.length - 1} transfer${rides.length > 2 ? 's' : ''}` : 'Direct'),
    ], () => selectJourney(journey));
  }

  function resetResults() {
    if (searching) searchVersion++;
    searching = false;
    results = null;
    searchError = '';
    const resultArea = screen.querySelector('.journey-results');
    if (resultArea) resultArea.replaceChildren();
  }

  function stopField(key, label) {
    const state = fields[key];
    const input = el('input', 'journey-input');
    input.id = `journey-${key}`;
    input.value = state.text;
    input.placeholder = 'Search stops';
    input.autocomplete = 'off';
    input.setAttribute('autocapitalize', 'words');
    input.setAttribute('spellcheck', 'false');
    const fieldLabel = el('label', 'journey-label', label);
    fieldLabel.htmlFor = input.id;
    const list = el('div', 'stop-suggestions');
    let timer;

    function closeList() {
      searchFieldVersion[key]++;
      list.replaceChildren();
    }

    function choose(stop) {
      state.stop = stop;
      state.text = stop.name;
      input.value = stop.name;
      closeList();
      resetResults();
      screen.querySelector('.journey-search-button').disabled = !fields.from.stop || !fields.to.stop;
    }

    function requestSuggestions() {
      const text = input.value.trim();
      const version = ++searchFieldVersion[key];
      clearTimeout(timer);
      if (text.length < 2 || state.stop) {
        list.replaceChildren();
        return;
      }
      list.replaceChildren(el('p', 'suggestion-note', 'Searching…'));
      timer = setTimeout(async () => {
        try {
          const data = await getJson(`/api/stops/search?q=${encodeURIComponent(text)}`);
          if (version !== searchFieldVersion[key] || !list.isConnected) return;
          const suggestions = data.stops.map(stop => button('suggestion-button', null, [
            el('span', '', [el('strong', '', stop.name), el('small', 'secondary', stop.locality)]),
            icon('chevron'),
          ], () => choose(stop)));
          list.replaceChildren(...(suggestions.length ? suggestions : [el('p', 'suggestion-note', 'No matching Oslo or Akershus stops.')]));
        } catch {
          if (version === searchFieldVersion[key] && list.isConnected) list.replaceChildren(el('p', 'suggestion-note', 'Could not search stops. Try again.'));
        }
      }, 250);
    }

    input.addEventListener('input', () => {
      state.text = input.value;
      state.stop = null;
      resetResults();
      screen.querySelector('.journey-search-button').disabled = true;
      requestSuggestions();
    });
    input.addEventListener('focus', requestSuggestions);
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeList();
    });

    return el('div', 'journey-field', [
      el('div', 'journey-field-row', [fieldLabel, input,
        button('clear-stop', `Clear ${label.toLowerCase()} stop`, [icon('close')], () => {
          input.value = '';
          state.text = '';
          state.stop = null;
          closeList();
          resetResults();
          screen.querySelector('.journey-search-button').disabled = true;
          input.focus();
        })]),
      list,
    ]);
  }

  async function search() {
    if (!fields.from.stop || !fields.to.stop) return;
    if (fields.from.stop.id === fields.to.stop.id) {
      searchError = 'Choose two different stops.';
      render();
      return;
    }
    const version = ++searchVersion;
    searching = true;
    searchError = '';
    results = null;
    render();
    try {
      const query = new URLSearchParams({ from: fields.from.stop.id, to: fields.to.stop.id });
      const data = await getJson(`/api/journeys?${query}`);
      if (version !== searchVersion) return;
      results = data.journeys;
    } catch (error) {
      if (version !== searchVersion) return;
      searchError = error.message;
    } finally {
      if (version === searchVersion) {
        searching = false;
        if (route().tab === 'journey') render();
      }
    }
  }

  function renderSearch() {
    screen.append(el('header', 'page-header', [
      el('div', 'brand', [el('span', 'brand-mark', [icon('stop')]), 'situbus']),
      el('div', 'page-title', [el('h1', '', 'Journey')]),
    ]));
    if (locked) {
      screen.append(button('locked-resume panel', null, [
        el('span', 'location-symbol', [icon('lock')]),
        el('span', 'stop-info', [
          el('strong', '', 'Locked journey'),
          el('small', 'secondary', `${locked.journey.legs[0].from.name} → ${locked.journey.legs.at(-1).to.name}`),
        ]),
        icon('chevron'),
      ], () => navigate('journey-locked')));
    }
    const from = stopField('from', 'From');
    const to = stopField('to', 'To');
    const swap = button('icon-button swap-button', 'Swap origin and destination', [icon('swap')], () => {
      [fields.from, fields.to] = [fields.to, fields.from];
      resetResults();
      render();
    });
    const find = button('primary-button journey-search-button', null, ['Find journey', icon('chevron')], search);
    find.disabled = searching || !fields.from.stop || !fields.to.stop;
    screen.append(el('div', 'journey-search panel', [
      el('div', 'journey-inputs', [el('div', 'journey-fields', [from, to]), swap]),
      el('div', 'search-time', [icon('clock'), 'Depart now']),
      find,
    ]));
    const area = el('section', 'journey-results section');
    if (searching) area.append(loading('Finding journeys…'));
    else if (searchError) area.append(message(searchError, 'Try again', search));
    else if (results) {
      area.append(heading('Journey options', button('text-button', 'Refresh journey options', [icon('refresh'), 'Refresh'], search)));
      if (results.length) area.append(...results.map(renderSummary));
      else area.append(message('No upcoming Ruter journeys found for these stops.'));
    }
    screen.append(area, attribution());
  }

  function lockJourney() {
    if (!selected) return;
    locked = { journey: selected, boarded: [] };
    saveLock();
    updateVersion++;
    updates = null;
    updatedAt = null;
    updateError = '';
    updating = false;
    navigate('journey-locked');
  }

  function unlock() {
    selected = locked.journey;
    writeStorage('sessionStorage', detailKey, selected);
    locked = null;
    saveLock();
    updates = null;
    updatedAt = null;
    updateError = '';
    updating = false;
    updateVersion++;
    navigate('journey-detail');
  }

  async function refreshLocked() {
    if (!locked || updating || route().tab !== 'journey-locked') return;
    updating = true;
    const version = ++updateVersion;
    if (!updatedAt || Date.now() - Date.parse(updatedAt) > 45000 || updateError) render();
    const refs = new Map();
    for (const leg of locked.journey.legs.filter(leg => leg.ride)) {
      const ref = rideReference(leg);
      if (ref) refs.set(referenceKey(ref), ref);
    }
    const params = new URLSearchParams();
    for (const ref of refs.values()) {
      params.append('id', ref.id);
      params.append('date', ref.date);
    }
    try {
      if (!refs.size) throw new Error('Live tracking is unavailable for these vehicles.');
      const result = await getJson(`/api/journey-updates?${params}`);
      if (version !== updateVersion) return;
      updates = new Map([...refs.keys()].map((key, index) => [key, result.journeys[index]?.calls]));
      updatedAt = result.updatedAt;
      updateError = '';
    } catch (error) {
      if (version !== updateVersion) return;
      updateError = error.message;
    } finally {
      if (version === updateVersion) {
        updating = false;
        if (route().tab === 'journey-locked') render();
      }
    }
  }

  function eventLabel(event, stale = false) {
    if (event.cancelled) return 'Cancelled / skipped';
    if (event.unavailable) return 'Update unavailable';
    if (event.actual) return 'Actual';
    if (stale) return 'Last estimate';
    return event.live ? 'Live estimate' : 'Scheduled';
  }

  function eventTime(event, label, name, stale) {
    return el('div', 'transfer-time', [
      el('small', 'secondary', label),
      el('strong', '', nextTime(event.time)),
      el('span', 'secondary', name),
      el('small', event.cancelled ? 'event-alert' : 'event-source', eventLabel(event, stale)),
      ...(!stale && !event.actual && !event.cancelled && !event.unavailable && Date.parse(event.time) > Date.now()
        ? [el('small', 'event-countdown', `in ${minText((Date.parse(event.time) - Date.now()) / 1000)}`)] : []),
    ]);
  }

  function transferCard(connection, tracking, stale = false) {
    const { incoming, outgoing, walking, distance, margin, status, tone, showMargin, scheduled, changed } = connection;
    const item = el('article', `transfer-card panel transfer-${tone}`, [
      el('div', 'transfer-title', [
        el('span', 'transfer-status', status),
        el('span', 'secondary', incoming.to.name === outgoing.from.name ? incoming.to.name : `${incoming.to.name} → ${outgoing.from.name}`),
      ]),
      el('div', 'transfer-times', [
        eventTime(incoming.arr, `Line ${incoming.line} arrives`, incoming.arr.platform ? `Platform ${incoming.arr.platform}` : incoming.to.name, stale),
        el('span', 'transfer-arrow', [icon('chevron')]),
        eventTime(outgoing.dep, `Line ${outgoing.line} departs`, outgoing.dep.platform ? `Platform ${outgoing.dep.platform}` : outgoing.from.name, stale),
      ]),
      el('div', 'transfer-bottom', [
        el('span', '', [icon('walk'), `Walk ${walking ? minText(walking) : '0 min'}${distance ? ` · ${distance} m` : ''}`]),
        el('strong', 'transfer-margin', showMargin ? (margin < 0 ? `${signedMinutes(margin).slice(1)} short` : `${signedMinutes(margin)} spare`) : 'Check timing'),
      ]),
    ]);
    if (changed) item.append(el('p', 'transfer-note', 'Platform changed. The original walking time may no longer apply.'));
    else if (scheduled && showMargin) item.append(el('p', 'transfer-note', 'Includes scheduled times; live estimates are not available for both vehicles.'));
    if (tracking && locked.boarded.includes(outgoing.index)) item.classList.add('transfer-completed');
    return item;
  }

  function rideCard(leg, tracking, stale) {
    const card = el('article', `ride-card panel ride-${leg.mode}`);
    const eventRow = (point, event) => el('div', 'ride-event', [
      el('div', 'ride-time', [
        el('strong', '', nextTime(event.time)),
        el('small', event.cancelled ? 'event-alert' : 'secondary', eventLabel(event, stale)),
      ]),
      el('span', 'timeline-point'),
      el('div', 'ride-stop', [
        el('strong', '', point.name),
        ...(event.platform ? [el('small', 'secondary', `${leg.mode === 'metro' ? 'Track' : 'Platform'} ${event.platform}${event.platformChanged ? ' · changed' : ''}`)] : []),
      ]),
    ]);
    const title = el('div', 'ride-line', [
      el('span', `journey-badge ${leg.mode}`, [icon(leg.mode), leg.line]),
      el('strong', '', leg.destination),
    ]);
    card.append(eventRow(leg.from, leg.dep), title);
    if (leg.intermediate.length) {
      const details = el('details', 'ride-stops');
      details.open = expanded.has(leg.index);
      details.append(el('summary', '', `${leg.intermediate.length} intermediate stop${leg.intermediate.length > 1 ? 's' : ''}`),
        el('ul', '', leg.intermediate.map(name => el('li', '', name))));
      details.addEventListener('toggle', () => {
        if (details.open) expanded.add(leg.index);
        else expanded.delete(leg.index);
      });
      card.append(details);
    }
    card.append(eventRow(leg.to, leg.arr));
    if (tracking) {
      const boarded = locked.boarded.includes(leg.index);
      const toggle = button(`text-button boarded-button ${boarded ? 'is-boarded' : ''}`, null,
        [boarded ? icon('check') : icon('bus'), boarded ? 'Boarded · Undo' : "I'm on board"], () => {
          if (boarded) locked.boarded = locked.boarded.filter(index => index !== leg.index);
          else locked.boarded.push(leg.index);
          saveLock();
          render();
        });
      toggle.setAttribute('aria-pressed', String(boarded));
      card.append(toggle);
    }
    return card;
  }

  function renderDetail(tracking) {
    const journey = tracking ? locked?.journey : selected;
    if (!journey) {
      screen.append(message('Choose a journey to view its details.', 'Find journey', () => navigate('journey')));
      return;
    }
    const legs = journeyEvents(journey, tracking ? updates : null);
    const stale = tracking && (Boolean(updateError) || !updatedAt || Date.now() - Date.parse(updatedAt) > 45000);
    const transfers = connections(legs, { boarded: tracking ? locked.boarded : [], stale });
    const firstRide = legs.find(leg => leg.ride);
    const lastRide = legs.findLast(leg => leg.ride);
    const lastWalk = legs.slice(lastRide.index + 1).reduce((sum, leg) => sum + leg.duration * 1000, 0);
    const firstWalk = legs.slice(0, firstRide.index).reduce((sum, leg) => sum + leg.duration * 1000, 0);
    const endTime = tracking && !lastRide.arr.unavailable ? new Date(Date.parse(lastRide.arr.time) + lastWalk).toISOString() : journey.end;
    const startTime = tracking && !firstRide.dep.unavailable ? new Date(Date.parse(firstRide.dep.time) - firstWalk).toISOString() : journey.start;

    const back = button('back-button text-button', null, [icon('back'), 'Journeys'], () => navigate('journey'));
    screen.append(el('header', 'detail-header journey-detail-header', [
      el('div', 'detail-topline', [back, ...(tracking ? [button('icon-button', 'Refresh tracking', [icon('refresh')], refreshLocked)] : [])]),
      el('h1', 'journey-detail-title', tracking ? 'Locked journey' : 'Journey details'),
      el('h2', 'journey-detail-time', `${nextTime(startTime)} – ${nextTime(endTime)}`),
      routeBadges(journey),
    ]));
    if (tracking) {
      const active = transfers.find(transfer => !locked.boarded.includes(transfer.outgoing.index));
      const tracker = el('section', 'tracking-panel panel', [
        el('div', 'tracking-heading', [
          el('span', 'tracking-label', [icon('lock'), 'Tracking this journey']),
          button('text-button', null, ['Unlock'], unlock),
        ]),
        el('div', 'tracking-update', [
          el('span', `status-dot ${stale ? 'stale' : ''}`),
          updating ? 'Updating…' : updateError ? 'Update failed · last estimates' : updatedAt ? `Updated ${nextTime(updatedAt)}` : 'Waiting for live update',
        ]),
        el('p', 'secondary', 'Updates every 15 seconds on this screen. Mark each ride when you board.'),
      ]);
      if (active) tracker.append(el('p', 'next-transfer-label', `Next transfer at ${active.incoming.to.name}`));
      else tracker.append(el('p', 'next-transfer-label', `Destination · ${lastRide.to.name} · ${nextTime(lastRide.arr.time)}`));
      if (firstRide.dep.actual && !locked.boarded.includes(firstRide.index)) {
        tracker.append(el('p', 'transfer-note', `Line ${firstRide.line} has departed from ${firstRide.from.name}. Mark it boarded if you are on it.`));
      }
      screen.append(tracker);
      if (active) screen.append(transferCard(active, true, stale));
      if (updateError) screen.append(message(updateError, 'Try again', refreshLocked));
    } else {
      screen.append(button('primary-button lock-action', null, [icon('lock'), locked ? 'Replace locked journey' : 'Lock journey'], lockJourney));
      screen.append(el('p', 'lock-hint secondary', 'Follow the selected vehicles and check your transfer time in real time.'));
    }

    const timeline = el('section', 'journey-timeline section', [heading('Journey timeline')]);
    legs.forEach((leg, index) => {
      if (leg.ride) {
        timeline.append(rideCard(leg, tracking, stale));
        const connection = transfers.find(item => item.incoming.index === index);
        if (connection) timeline.append(transferCard(connection, tracking, stale));
      } else if ((index < firstRide.index || index > lastRide.index) && leg.duration > 0) {
        timeline.append(el('div', 'walk-card panel', [icon('walk'),
          el('strong', '', `Walk ${minText(leg.duration)}`),
          el('span', 'secondary', `${leg.distance} m`)]));
      }
    });
    screen.append(timeline, attribution());
  }

  function onRoute() {
    if (route().tab === 'journey-locked') refreshLocked();
  }

  return { renderSearch, renderDetail, onRoute, refreshLocked };
}
