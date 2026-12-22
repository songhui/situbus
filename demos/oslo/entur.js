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

async function queryEntur(query, variables) {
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
  if (result.errors?.length || !result.data) {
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
