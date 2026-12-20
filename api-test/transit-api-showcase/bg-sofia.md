# Sofia

Sofia Municipality and the Urban Mobility Centre publish real-time public transport data through public GTFS Realtime APIs. The feeds may contain buses, trolleybuses and trams. All examples below are illustrative.

```city
{
  "slug": "bg-sofia",
  "source": "SOFIA",
  "sourceName": "Sofia Urban Mobility Centre",
  "region": "Sofia",
  "country": "Bulgaria",
  "timezone": "Europe/Sofia",
  "stops": [],
  "notice": "Sofia publishes all three GTFS-RT feeds free of charge, without registration, under CC BY 4.0. The Bulgarian National Access Point also lists SIRI Estimated Timetable, Vehicle Monitoring and Situation Exchange for Sofia. Its developer guidance describes registration and API keys; the direct SIRI request paths and access conditions for these feeds have not yet been verified. Public GTFS-RT feeds can be queried without keys.",
  "noticeUrl": "https://sipbg.gov.bg/bgnap/portal/en/catalog/650438a1-1ae4-4cc4-a70e-614e3e7ec5e2",
  "coverageUrl": "https://sofiatraffic.bg/en/info-center/gtfs-danni",
  "attribution": "Data: Sofia Municipality and Urban Mobility Centre · CC BY 4.0 · decoded for display",
  "licenseUrl": "https://www.sofia.bg/en/transport-data"
}
```

## Stop leaving time

Live stop-time predictions and service changes from the Sofia GTFS-RT trip feed. Match exact stop and route IDs to the [static GTFS dataset](https://gtfs.sofiatraffic.bg/api/v1/static) for names, modes and schedules.

### Trip Updates

Download the full source feed. Optional exact GTFS stop and route ID filters apply to the decoded response; predictions may be timestamps or delays relative to the static timetable.

| Field | Value |
| --- | --- |
| Standard | GTFS-RT |
| Content | Trip references, stop-level expected times, delays and cancellations |
| Resolution | Trip and stop |
| Coverage | Sofia public transport, including surface modes |
| Limit | Provider update interval and rate limit not documented in cited sources; manual requests |
| Availability | Public |
| Access | Free and no API key; CC BY 4.0 with attribution. |

```request
{
  "id":"gtfs-trips",
  "provider":"sofia",
  "method":"GET",
  "path":"/api/v1/trip-updates",
  "controls":[
    {"name":"stopFilter","label":"GTFS stop ID (optional)","placeholder":"Exact stop_id"},
    {"name":"routeId","label":"GTFS route ID (optional)","placeholder":"Exact route_id"}
  ],
  "localStopFilter":"{{stopFilter}}",
  "localRouteFilter":"{{routeId}}",
  "available":true,
  "documentation":"https://sofiatraffic.bg/en/info-center/gtfs-danni"
}
```

```sample-json
{
  "header":{"version":"2.0","timestamp":1797762252},
  "matchingTripCount":1,
  "trips":[
    {"id":"illustrative-trip","trip":{"tripId":"example-trip","routeId":"example-route","scheduleRelationship":0},"timestamp":1797762252,"delay":120,"stops":[{"stopId":"example-stop","stopSequence":4,"departureTime":1797762720,"departureDelay":120,"arrivalTime":1797762690,"arrivalDelay":120,"scheduleRelationship":0}]}
  ]
}
```

### Estimated Timetable

The Bulgarian National Access Point catalog lists SIRI ET for Sofia. Direct API details and access for this feed need verification before adding live requests.

| Field | Value |
| --- | --- |
| Standard | SIRI ET |
| Content | Estimated journey and stop times |
| Resolution | Journey and stop |
| Coverage | Sofia listed in the national catalog |
| Limit | Unconfirmed |
| Availability | Listed; direct endpoint unverified |
| Access | See the national catalog and its developer guidance, which describes registration and obtaining an API key. |

```request
{"id":"siri-et","method":"GET","path":"","controls":[],"available":false,"documentation":"https://sipbg.gov.bg/bgnap/portal/en/catalog/650438a1-1ae4-4cc4-a70e-614e3e7ec5e2"}
```

## Bus location

Vehicle positioning reports from the city-wide GTFS-RT feed. The route identifier can be joined to routes.txt in static GTFS to select buses by transport mode.

### Vehicle Positions

Download the source feed and optionally filter by exact route ID and vehicle ID. The browser displays coordinates and observation times; the JSON pane contains the decoded fields.

| Field | Value |
| --- | --- |
| Standard | GTFS-RT |
| Content | Reported coordinates, timestamp, trip and vehicle reference, bearing and speed when supplied |
| Resolution | Individual vehicle |
| Coverage | Sofia buses, trolleybuses and trams |
| Limit | Provider update interval and rate limit not documented in cited sources; manual requests |
| Availability | Public |
| Access | Free and no API key; CC BY 4.0 with attribution. |

```request
{
  "id":"gtfs-vehicles",
  "provider":"sofia",
  "method":"GET",
  "path":"/api/v1/vehicle-positions",
  "controls":[
    {"name":"routeId","label":"GTFS route ID (optional)","placeholder":"Exact route_id"},
    {"name":"vehicleId","label":"Vehicle ID (optional)","placeholder":"Exact vehicle.id"}
  ],
  "localRouteFilter":"{{routeId}}",
  "localVehicleFilter":"{{vehicleId}}",
  "available":true,
  "documentation":"https://sofiatraffic.bg/en/info-center/gtfs-danni"
}
```

```sample-json
{
  "header":{"version":"2.0","timestamp":1797762252},
  "entityCount":2,
  "entities":[
    {"id":"illustrative-vehicle-1","trip":{"tripId":"example-trip-1","routeId":"example-route"},"vehicle":{"id":"example-bus-1","label":null},"position":{"latitude":42.6977,"longitude":23.3219,"bearing":80,"speedMps":null},"stopId":null,"timestamp":1797762252},
    {"id":"illustrative-vehicle-2","trip":{"tripId":"example-trip-2","routeId":"another-route"},"vehicle":{"id":"example-bus-2","label":null},"position":{"latitude":42.6895,"longitude":23.3325,"bearing":120,"speedMps":null},"stopId":null,"timestamp":1797762252}
  ]
}
```

### Vehicle Monitoring

The national catalog lists Sofia SIRI VM. Its direct API path and access terms have not been confirmed.

| Field | Value |
| --- | --- |
| Standard | SIRI VM |
| Content | Vehicle positions and journey status |
| Resolution | Individual vehicle |
| Coverage | Sofia listed in the national catalog |
| Limit | Unconfirmed |
| Availability | Listed; direct endpoint unverified |
| Access | Consult the national catalog and developer instructions for obtaining access. |

```request
{"id":"siri-vm","method":"GET","path":"","controls":[],"available":false,"documentation":"https://sipbg.gov.bg/bgnap/portal/en/catalog/650438a1-1ae4-4cc4-a70e-614e3e7ec5e2"}
```

## Disruption / alert

Passenger-facing notices on service changes. A response without alerts can be valid.

### Service Alerts

The public GTFS-RT alerts feed includes disruption text, affected entities and validity periods when supplied. Optional route and stop ID filters select alerts explicitly naming those IDs.

| Field | Value |
| --- | --- |
| Standard | GTFS-RT |
| Content | Service notices, cause/effect, affected stops and routes, active periods |
| Resolution | Network, route, trip or stop |
| Coverage | Sofia public transport |
| Limit | Provider update interval and rate limit not documented in cited sources; manual requests |
| Availability | Public |
| Access | Free and no API key; CC BY 4.0 with attribution. |

```request
{
  "id":"gtfs-alerts",
  "provider":"sofia",
  "method":"GET",
  "path":"/api/v1/alerts",
  "controls":[
    {"name":"routeId","label":"GTFS route ID (optional)","placeholder":"Exact route_id"},
    {"name":"stopFilter","label":"GTFS stop ID (optional)","placeholder":"Exact stop_id"}
  ],
  "localRouteFilter":"{{routeId}}",
  "localStopFilter":"{{stopFilter}}",
  "available":true,
  "documentation":"https://sofiatraffic.bg/en/info-center/gtfs-danni"
}
```

```sample-json
{
  "header":{"version":"2.0","timestamp":1797762252},
  "alertCount":1,
  "alerts":[
    {"id":"illustrative-alert","header":"Example: stop temporarily moved","description":"Use the nearby temporary stop.","cause":10,"effect":9,"severity":2,"affected":[{"routeId":"example-route","stopId":"example-stop","tripId":null}],"activePeriods":[{"start":1797760000,"end":1797768000}]}
  ]
}
```

### Situation Exchange

The national catalog lists Sofia SIRI SX as another representation of disruption data. The direct request and access requirements are unverified.

| Field | Value |
| --- | --- |
| Standard | SIRI SX |
| Content | Service disruptions and affected entities |
| Resolution | Network, route, journey or stop |
| Coverage | Sofia listed in the national catalog |
| Limit | Unconfirmed |
| Availability | Listed; direct endpoint unverified |
| Access | Consult the national catalog and developer instructions for obtaining access. |

```request
{"id":"siri-sx","method":"GET","path":"","controls":[],"available":false,"documentation":"https://sipbg.gov.bg/bgnap/portal/en/catalog/650438a1-1ae4-4cc4-a70e-614e3e7ec5e2"}
```
