import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connections, journeyEvents, referenceKey, rideReference } from '../public/journey-model.js';

const date = (hours, minutes, seconds = 0) =>
  new Date(Date.UTC(2026, 11, 22, hours, minutes, seconds)).toISOString();
const call = (position, quay, time, changed = {}) => ({
  stopPositionInPattern: position, quay: { id: quay, publicCode: '1' },
  scheduledQuay: { id: quay }, realtime: true, cancellation: false, forBoarding: true,
  forAlighting: true, aimedArrivalTime: time, expectedArrivalTime: time,
  aimedDepartureTime: time, expectedDepartureTime: time, ...changed,
});
const firstFrom = call(1, 'A', date(22, 50));
const firstTo = call(2, 'B', date(23, 0));
const secondFrom = call(1, 'C', date(23, 4));
const secondTo = call(2, 'D', date(23, 20));
const first = { ride: true, datedId: 'first', fromCall: firstFrom, toCall: firstTo, start: date(22, 50), end: date(23, 0) };
const second = { ride: true, datedId: 'second', fromCall: secondFrom, toCall: secondTo, start: date(23, 4), end: date(23, 20) };
const journey = { legs: [first, { ride: false, duration: 120, distance: 150 }, second] };
const now = Date.parse(date(22, 55));

function refresh(firstCalls, secondCalls) {
  return new Map([[referenceKey(rideReference(first)), firstCalls], [referenceKey(rideReference(second)), secondCalls]]);
}

test('original connection allows four minutes minus two minutes of walking', () => {
  const [transfer] = connections(journeyEvents(journey), { now });
  assert.equal(transfer.margin, 120);
  assert.equal(transfer.status, 'Time to transfer');
});

test('incoming delay can make the originally selected transfer impossible', () => {
  const late = { ...firstTo, expectedArrivalTime: date(23, 5) };
  const events = journeyEvents(journey, refresh([firstFrom, late], [secondFrom, secondTo]));
  const [transfer] = connections(events, { now });
  assert.equal(transfer.margin, -180);
  assert.equal(transfer.status, 'Likely missed');
});

test('actual arrival supersedes a predicted time; cancelled or missing calls block a safe rating', () => {
  const actual = { ...firstTo, actualArrivalTime: date(23, 1, 30), expectedArrivalTime: date(23, 0) };
  const events = journeyEvents(journey, refresh([firstFrom, actual], [secondFrom, secondTo]));
  assert.equal(connections(events, { now })[0].margin, 30);
  assert.equal(connections(events, { now })[0].status, 'Tight connection');
  const cancelled = journeyEvents(journey, refresh([firstFrom, actual], [{ ...secondFrom, cancellation: true }, secondTo]));
  assert.equal(connections(cancelled, { now })[0].status, 'Cancelled or stop skipped');
  const unavailable = journeyEvents(journey, refresh([firstFrom, actual], null));
  assert.equal(connections(unavailable, { now })[0].status, 'Timing unavailable');
});

test('a changed platform or stale update does not report a reassuring margin', () => {
  const changed = { ...secondFrom, quay: { id: 'NEW', publicCode: '3' } };
  const events = journeyEvents(journey, refresh([firstFrom, firstTo], [changed, secondTo]));
  const [transfer] = connections(events, { now });
  assert.equal(transfer.status, 'Platform changed');
  assert.equal(transfer.showMargin, false);
  const stale = connections(events, { now, stale: true })[0];
  assert.equal(stale.status, 'Timing unavailable');
  assert.equal(stale.showMargin, false);
});

test('actual departure and manual boarding update transfer state', () => {
  const events = journeyEvents(journey, refresh([firstFrom, firstTo], [{ ...secondFrom, actualDepartureTime: date(23, 4) }, secondTo]));
  const departed = connections(events, { now: Date.parse(date(23, 5)) })[0];
  assert.equal(departed.status, 'Connection departed');
  const boarded = connections(events, { now: Date.parse(date(23, 5)), boarded: [2] })[0];
  assert.equal(boarded.status, 'Boarded');
});
