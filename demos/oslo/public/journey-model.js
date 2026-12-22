export function rideReference(leg) {
  if (leg.datedId) return { id: leg.datedId, date: '' };
  if (leg.serviceId && leg.serviceDate) return { id: leg.serviceId, date: leg.serviceDate };
  return null;
}

export function referenceKey(ref) {
  return JSON.stringify([ref.id, ref.date]);
}

function matchCall(calls, original, type) {
  if (!original || !Array.isArray(calls)) return null;
  const aimed = type === 'departure' ? 'aimedDepartureTime' : 'aimedArrivalTime';
  const quay = original.scheduledQuay?.id || original.quay?.id;
  const atSamePlace = call => (call.scheduledQuay?.id || call.quay?.id) === quay;
  // A call's scheduled quay and aimed time distinguish repeated visits to the
  // same stop. The position additionally identifies the call in the itinerary.
  const matches = calls.filter(call => atSamePlace(call) && Date.parse(call[aimed]) === Date.parse(original[aimed]));
  return matches.find(call => call.stopPositionInPattern === original.stopPositionInPattern)
    || (matches.length === 1 ? matches[0] : null);
}

function event(call, fallback, type, updated, original) {
  const arrival = type === 'arrival';
  const actual = call?.[arrival ? 'actualArrivalTime' : 'actualDepartureTime'];
  const expected = call?.[arrival ? 'expectedArrivalTime' : 'expectedDepartureTime'];
  const aimed = call?.[arrival ? 'aimedArrivalTime' : 'aimedDepartureTime'];
  return {
    time: actual || expected || aimed || fallback,
    actual: Boolean(actual),
    live: Boolean(call?.realtime || actual),
    unavailable: updated && !call,
    cancelled: Boolean(call?.cancellation || (call && !(arrival ? call.forAlighting : call.forBoarding))),
    platform: call?.quay?.publicCode ?? original?.quay?.publicCode ?? '',
    platformChanged: Boolean(call && original?.quay?.id && call.quay?.id !== original.quay.id),
  };
}

export function journeyEvents(journey, updates = null) {
  return journey.legs.map((leg, index) => {
    if (!leg.ride) return { ...leg, index };
    const ref = rideReference(leg);
    const calls = ref && updates?.get(referenceKey(ref));
    const departure = updates ? matchCall(calls, leg.fromCall, 'departure') : leg.fromCall;
    const arrival = updates ? matchCall(calls, leg.toCall, 'arrival') : leg.toCall;
    return {
      ...leg, index,
      dep: event(departure, leg.start, 'departure', Boolean(updates), leg.fromCall),
      arr: event(arrival, leg.end, 'arrival', Boolean(updates), leg.toCall),
    };
  });
}

export function connections(legs, { boarded = [], stale = false, now = Date.now() } = {}) {
  const result = [];
  for (let i = 0; i < legs.length; i++) {
    const incoming = legs[i];
    if (!incoming.ride) continue;
    const nextIndex = legs.findIndex((leg, index) => index > i && leg.ride);
    if (nextIndex === -1) continue;
    const outgoing = legs[nextIndex];
    const walk = legs.slice(i + 1, nextIndex);
    const walking = walk.reduce((sum, leg) => sum + Number(leg.duration || 0), 0);
    const distance = walk.reduce((sum, leg) => sum + Number(leg.distance || 0), 0);
    const arrivalMs = Date.parse(incoming.arr.time);
    const departureMs = Date.parse(outgoing.dep.time);
    const gap = (departureMs - arrivalMs) / 1000;
    const margin = gap - walking;
    const changed = incoming.arr.platformChanged || outgoing.dep.platformChanged;
    const scheduled = !incoming.arr.live || !outgoing.dep.live;
    let status, tone;
    if (boarded.includes(outgoing.index)) {
      status = 'Boarded'; tone = 'neutral';
    } else if (incoming.arr.cancelled || outgoing.dep.cancelled) {
      status = 'Cancelled or stop skipped'; tone = 'danger';
    } else if (stale || incoming.arr.unavailable || outgoing.dep.unavailable || !Number.isFinite(margin)) {
      status = 'Timing unavailable'; tone = 'neutral';
    } else if (outgoing.dep.actual && departureMs <= now) {
      status = 'Connection departed'; tone = 'danger';
    } else if (changed) {
      status = 'Platform changed'; tone = 'warning';
    } else if (margin < 0) {
      status = 'Likely missed'; tone = 'danger';
    } else if (departureMs <= now) {
      status = 'Estimated departure passed'; tone = 'warning';
    } else if (margin < 120) {
      status = 'Tight connection'; tone = 'warning';
    } else if (departureMs - now < 120000) {
      status = 'Connection departs soon'; tone = 'warning';
    } else {
      status = scheduled ? 'Scheduled connection' : 'Time to transfer'; tone = scheduled ? 'neutral' : 'good';
    }
    result.push({ incoming, outgoing, walking, distance, gap, margin, changed, scheduled, status, tone,
      showMargin: Number.isFinite(margin) && !stale && !changed && !incoming.arr.unavailable && !outgoing.dep.unavailable
        && !incoming.arr.cancelled && !outgoing.dep.cancelled,
    });
  }
  return result;
}
