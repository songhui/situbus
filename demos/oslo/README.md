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
