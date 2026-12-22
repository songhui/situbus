const endpoint = 'https://api.entur.io/journey-planner/v3/graphql';
const modes = ['metro', 'tram', 'bus'];
const lineFields = 'id publicCode name transportMode';
const stopFields = `id name latitude longitude quays { lines { id transportMode } }`;

const nearbyQuery = `
  query Nearby($latitude: Float!, $longitude: Float!) {
    nearest(latitude: $latitude, longitude: $longitude, maximumDistance: 2000,
      maximumResults: 40, filterByPlaceTypes: [stopPlace],
      filterByModes: [bus, metro, tram], filterByInUse: true) {
      edges {
        node {
          distance
          place { ... on StopPlace { ${stopFields} } }
        }
      }
    }
  }
`;

const departuresQuery = `
  query Departures($stop: String!) {
    stopPlace(id: $stop) {
      ${stopFields}
      estimatedCalls(numberOfDepartures: 200, timeRange: 28800,
        numberOfDeparturesPerLineAndDestinationDisplay: 4,
        filters: [{select: [{authorities: ["RUT:Authority:RUT"],
          transportModes: [{transportMode: bus}, {transportMode: metro}, {transportMode: tram}]}]}]) {
        realtime cancellation forBoarding
        aimedDepartureTime expectedDepartureTime
        destinationDisplay { frontText }
        quay { id publicCode }
        serviceJourney { line { ${lineFields} } }
      }
    }
  }
`;

async function queryEntur(query, variables, { allowPartial = false } = {}) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'ET-Client-Name': process.env.ET_CLIENT_NAME || 'situbus-oslo-demo',
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`Entur HTTP ${response.status}`);
  const result = await response.json();
  if (result.errors?.some(error => !allowPartial || !error.path) || !result.data) {
    throw new Error(result.errors?.map(error => error.message).join('; ') || 'Empty Entur response');
  }
  return result.data;
}

function isRuterLine(line) {
  return line?.id?.startsWith('RUT:Line:') && modes.includes(line.transportMode);
}

function normalizeStop(stop) {
  const lines = (stop.quays || []).flatMap(quay => quay?.lines || []);
  const servedModes = new Set(lines.filter(isRuterLine).map(line => line.transportMode));
  return {
    id: stop.id,
    name: stop.name,
    latitude: stop.latitude,
    longitude: stop.longitude,
    modes: modes.filter(mode => servedModes.has(mode)),
  };
}

export async function nearby(latitude, longitude) {
  const data = await queryEntur(nearbyQuery, { latitude, longitude });
  const stops = new Map();
  for (const { node } of data.nearest.edges) {
    if (!node?.place?.id || !Number.isFinite(node.distance)) continue;
    const stop = { ...normalizeStop(node.place), distance: Math.round(node.distance) };
    if (!stop.modes.length) continue;
    if (!stops.has(stop.id) || stops.get(stop.id).distance > stop.distance) {
      stops.set(stop.id, stop);
    }
  }
  return [...stops.values()].sort((a, b) => a.distance - b.distance).slice(0, 12);
}

export async function departures(id) {
  const data = await queryEntur(departuresQuery, { stop: id });
  if (!data.stopPlace) return null;

  const stop = normalizeStop(data.stopPlace);
  const calls = [];
  for (const call of data.stopPlace.estimatedCalls) {
    const line = call.serviceJourney?.line;
    if (!isRuterLine(line) || call.cancellation || !call.forBoarding) continue;
    const expected = call.expectedDepartureTime || call.aimedDepartureTime;
    if (!Number.isFinite(Date.parse(expected))) continue;
    calls.push({
      lineId: line.id,
      line: line.publicCode || line.name || '?',
      mode: line.transportMode,
      destination: call.destinationDisplay?.frontText || line.name || 'Unknown destination',
      quayId: call.quay.id,
      platform: call.quay.publicCode || '',
      expected,
      aimed: call.aimedDepartureTime,
      realtime: call.realtime === true,
    });
  }
  calls.sort((a, b) => Date.parse(a.expected) - Date.parse(b.expected));
  return { stop, calls, updatedAt: new Date().toISOString() };
}

const journeyPlace = 'name quay { id publicCode stopPlace { id name } }';
const journeyCall = `
  stopPositionInPattern realtime cancellation forBoarding forAlighting
  aimedDepartureTime expectedDepartureTime actualDepartureTime
  aimedArrivalTime expectedArrivalTime actualArrivalTime
  quay { id publicCode stopPlace { id name } }
  scheduledQuay { id }
`;

const searchJourneyQuery = `
  query Journeys($from: Location!, $to: Location!, $when: DateTime!) {
    trip(from: $from, to: $to, dateTime: $when, numTripPatterns: 8,
      modes: {transportModes: [{transportMode: metro}, {transportMode: tram}, {transportMode: bus}]},
      whiteListed: {authorities: ["RUT:Authority:RUT"]}) {
      tripPatterns {
        expectedStartTime expectedEndTime duration
        legs {
          mode ride duration distance aimedStartTime expectedStartTime aimedEndTime expectedEndTime realtime
          serviceDate line { ${lineFields} }
          serviceJourney { id }
          datedServiceJourney { id }
          fromPlace { ${journeyPlace} }
          toPlace { ${journeyPlace} }
          fromEstimatedCall { ${journeyCall} destinationDisplay { frontText } }
          toEstimatedCall { ${journeyCall} }
          intermediateQuays { name }
        }
      }
    }
  }
`;

export async function searchStops(text) {
  const params = new URLSearchParams({
    text, layers: 'venue', size: '12',
    'focus.point.lat': '59.911', 'focus.point.lon': '10.750',
  });
  const response = await fetch(`https://api.entur.io/geocoder/v2/autocomplete?${params}`, {
    headers: { 'ET-Client-Name': process.env.ET_CLIENT_NAME || 'situbus-oslo-demo' },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`Entur geocoder HTTP ${response.status}`);
  const data = await response.json();
  const matches = new Map();
  for (const { properties } of data.features || []) {
    if (!/^NSR:StopPlace:\d+$/.test(properties.id)) continue;
    if (!['Oslo', 'Akershus'].includes(properties.county)) continue;
    matches.set(properties.id, {
      id: properties.id, name: properties.name,
      locality: properties.locality || properties.county,
    });
  }
  return [...matches.values()];
}

function normalizePlace(place) {
  return {
    name: place.quay?.stopPlace?.name || place.name || 'Stop',
    quayId: place.quay?.id || null,
    platform: place.quay?.publicCode || '',
  };
}

function normalizeJourneyLeg(leg) {
  return {
    mode: leg.mode, ride: leg.ride,
    duration: leg.duration, distance: Math.round(leg.distance),
    aimedStart: leg.aimedStartTime, start: leg.expectedStartTime,
    aimedEnd: leg.aimedEndTime, end: leg.expectedEndTime,
    realtime: leg.realtime,
    from: normalizePlace(leg.fromPlace), to: normalizePlace(leg.toPlace),
    line: leg.line?.publicCode || leg.line?.name || '',
    destination: leg.fromEstimatedCall?.destinationDisplay?.frontText || leg.line?.name || '',
    datedId: leg.datedServiceJourney?.id || null,
    serviceId: leg.serviceJourney?.id || null, serviceDate: leg.serviceDate,
    fromCall: leg.fromEstimatedCall, toCall: leg.toEstimatedCall,
    intermediate: leg.intermediateQuays.map(quay => quay.name),
  };
}

export async function journeys(from, to, when) {
  const data = await queryEntur(searchJourneyQuery, {
    from: { place: from }, to: { place: to }, when,
  });
  return data.trip.tripPatterns
    .filter(pattern => pattern.legs.some(leg => leg.ride)
      && pattern.legs.every(leg => !leg.ride || isRuterLine(leg.line)))
    .map(pattern => ({
      start: pattern.expectedStartTime, end: pattern.expectedEndTime, duration: pattern.duration,
      legs: pattern.legs.map(normalizeJourneyLeg),
    }))
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

// Query each selected dated journey independently of the routing engine. The
// routing engine might discard the original itinerary after a missed transfer.
export async function journeyUpdates(references) {
  const variables = {};
  const definitions = [];
  const fields = references.map((ref, index) => {
    const id = `id${index}`;
    variables[id] = ref.id;
    definitions.push(`$${id}: String!`);
    let selection = `datedServiceJourney(id: $${id}) { estimatedCalls { ${journeyCall} } }`;
    if (ref.date) {
      const date = `date${index}`;
      definitions.push(`$${date}: Date!`);
      variables[date] = ref.date;
      selection = `serviceJourney(id: $${id}) { estimatedCalls(date: $${date}) { ${journeyCall} } }`;
    }
    return `j${index}: ${selection}`;
  });
  // Keep partial responses so a missing or cancelled trip cannot hide updates
  // for other vehicles in the locked itinerary.
  const data = await queryEntur(
    `query Updates(${definitions.join(', ')}) { ${fields.join('\n')} }`, variables, { allowPartial: true },
  );
  return {
    journeys: references.map((_, index) => ({
      calls: data[`j${index}`]?.estimatedCalls ?? null,
    })),
    updatedAt: new Date().toISOString(),
  };
}
