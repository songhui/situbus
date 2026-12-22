# Oslo stops demo

A mobile-first web app for finding nearby Ruter stops and viewing departures. The frontend is plain HTML, CSS and JavaScript, served by a dependency-free Node.js backend.

## Run

From this directory, start the container:

```sh
docker compose up --build
```

Open http://localhost:8080. To choose another host port, run `OSLO_PORT=8090 docker compose up --build`.

For local development with Node.js 22 or newer:

```sh
npm start
```

`PORT=8090 npm start` changes the local port.

On a phone on the same network, open the computer's LAN address and the selected port. For example, `http://192.168.1.100:8080`. For the **Locate me** button to work on a real phone, serve the app over HTTPS (e.g. via a trusted HTTPS reverse proxy) and grant the browser location permission. Otherwise the app starts with central Oslo. On iOS Safari, Share → Add to Home Screen provides a standalone app-like experience.

## Features

- Nearby Ruter stops, sorted by walking distance, with bus, tram and metro modes.
- Favorites saved in browser local storage.
- Departure screen grouped by mode, platform, line and destination.
- Upcoming departure countdowns and up to three following departure times, with real-time and scheduled labels.
- Auto-refresh every 30 seconds while the departure screen is visible, plus manual refresh. Times use Oslo's time zone.
- Light and dark appearance follows the device's settings.

## Data

The backend calls Entur's [Journey Planner v3 API](https://developer.entur.no/docs/open-services/journey-planner) and identifies itself with the `ET-Client-Name` header. Set `ET_CLIENT_NAME` to your own application identifier for deployment. No API key is required.

The nearby GraphQL query finds stop places within 2 km and checks their quay lines for Ruter's `RUT` codespace. The departure query fetches up to 200 calls over an eight-hour window for the same Ruter modes. The API may return fewer calls, particularly late at night. Cancelled and non-boardable calls are excluded. Real-time estimates and times depend on the data Ruter provides to Entur.

The web app sends only the selected location or stop ID to its backend for these queries. Data is licensed under [NLOD](https://data.norge.no/nlod/en/2.0).

## Journey planner and locked transfer tracking

The Journey tab supports autocomplete for stops in Oslo and Akershus, using Entur Geocoder, and searches for Ruter public transport journeys departing now. Tap a result to see the ride timeline, platforms, walking links and planned transfer margins.

On a journey's detail screen, **Lock journey** saves the selected itinerary locally. The locked screen refreshes the actual and expected arrival and departure times for each original vehicle every 15 seconds while it is open and visible. It uses Entur's dated service journey IDs (or a service journey ID and service date when needed), so a routing re-search cannot silently substitute another departure.

The estimated transfer margin is the connecting vehicle's departure time minus the incoming vehicle's arrival time minus the original walking duration. Less than two minutes is marked tight, a negative margin is marked likely missed, and missing or stale estimates, skipped stops, cancellation and changed platforms are flagged. Mark rides boarded manually for progress. Return to the Journey tab to reopen the saved itinerary, or unlock it when finished.

Live estimates depend on Ruter's available data. A platform change can invalidate the walking duration, and Safari can suspend updates in the background or while the phone is locked. Tracking uses the supplied transit estimates; it does not receive physical vehicle GPS coordinates or send push notifications.
