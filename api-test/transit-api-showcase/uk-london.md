# London

London bus arrival predictions and disruptions come from Transport for London (TfL). Measured vehicle positions are distributed by the Department for Transport's Bus Open Data Service (BODS). All samples below are illustrative.

```city
{
  "slug": "uk-london",
  "source": "TFLO",
  "sourceName": "TfL / BODS",
  "region": "London",
  "country": "United Kingdom",
  "timezone": "Europe/London",
  "credentials": [
    {
      "provider": "bods",
      "label": "BODS API key",
      "required": true,
      "description": "Required for both live vehicle-position feeds (GTFS-RT and SIRI-VM). Create a free data consumer account, then copy your key from Account Settings.",
      "registrationUrl": "https://data.bus-data.dft.gov.uk/account/signup/",
      "registrationLabel": "Register for a free BODS key"
    },
    {
      "provider": "tfl",
      "label": "TfL API key",
      "required": false,
      "description": "Optional for live arrivals and disruptions. Registered access is recommended and offers higher request limits.",
      "registrationUrl": "https://api-portal.tfl.gov.uk/",
      "registrationLabel": "Register for a TfL key"
    }
  ],
  "stops": [
    {"name": "Balgonie Road (GA)", "id": "490005183E"},
    {"name": "Valley Road (westbound)", "id": "490013999N"}
  ],
  "notice": "TfL provides live arrival predictions and disruption data. BODS distributes London vehicle positions in GTFS-RT and SIRI-VM under operator code TFLO. Register for a free BODS data consumer API key to run the location examples. TfL recommends registration and supports limited anonymous access. Standardized London trip updates and service alerts have not been confirmed.",
  "noticeUrl": "https://www.gov.uk/guidance/find-and-use-bus-open-data",
  "coverageUrl": "https://tfl.gov.uk/info-for/open-data-users/our-open-data",
  "attribution": "Powered by TfL Open Data · Contains public sector information licensed under the Open Government Licence",
  "licenseUrl": "https://tfl.gov.uk/corporate/terms-and-conditions/transport-data-service"
}
```

## Stop leaving time

Predictions for when buses reach a stop. For London, TfL's arrival predictions are the available passenger-facing countdown data.

### Trip Updates

GTFS-RT defines trip and stop predictions, cancellations, and delays. BODS publishes vehicle locations, but a London GTFS-RT Trip Updates feed has not been confirmed.

| Field | Value |
| --- | --- |
| Standard | GTFS-RT |
| Content | Expected stop events, delay, cancellations |
| Resolution | Trip and stop |
| Coverage | London feed unconfirmed |
| Limit | Not applicable |
| Availability | Unconfirmed |
| Access | Ask TfL or BODS whether a London Trip Updates feed is available. Use TfL Live Arrivals for current predictions. |

```request
{"id":"gtfs-trips","method":"GET","path":"","controls":[],"available":false,"documentation":"https://www.gov.uk/government/publications/bus-open-data-implementation-guide/bus-open-data-implementation-guide"}
```

### Estimated Timetable / Stop Monitoring

SIRI-ET and SIRI-SM can express real-time schedule and stop predictions. A public London ET or SM endpoint has not been confirmed.

| Field | Value |
| --- | --- |
| Standard | SIRI ET / SM |
| Content | Expected arrival and departure times |
| Resolution | Journey or stop |
| Coverage | London feed unconfirmed |
| Limit | Not applicable |
| Availability | Unconfirmed |
| Access | Ask TfL about access to standardized predictions. The public TfL Unified API supplies arrival countdowns. |

```request
{"id":"siri-et","method":"GET","path":"","controls":[],"available":false,"documentation":"https://tfl.gov.uk/info-for/open-data-users/our-open-data"}
```

### TfL Live Arrivals

Choose a NaPTAN/ATCO bus stop ID and optionally a public bus line. Predictions indicate arrival at the stop, including expected arrival and seconds until arrival.

| Field | Value |
| --- | --- |
| Standard | TfL Unified API REST / JSON |
| Content | Stop, bus line, vehicle ID, destination and predicted arrival |
| Resolution | Stop and vehicle |
| Coverage | TfL London bus network |
| Limit | TfL lists 30-second data updates; API rate limits apply |
| Availability | Public |
| Access | Limited anonymous access; free registration recommended at https://api-portal.tfl.gov.uk/ |

```request
{
  "id": "tfl-arrivals",
  "provider": "tfl",
  "method": "GET",
  "path": "/StopPoint/{{stop}}/Arrivals",
  "pathWithLine": "/Line/{{line}}/Arrivals/{{stop}}",
  "controls": [
    {"name":"stop","label":"Bus stop"},
    {"name":"line","label":"Bus line (optional)","placeholder":"e.g. 179"}
  ],
  "available": true,
  "documentation": "https://content.tfl.gov.uk/example-api-requests.pdf"
}
```

```sample-json
[
  {"id":"illustrative-arrival","lineId":"179","lineName":"179","vehicleId":"EXAMPLE1","naptanId":"490005183E","stationName":"Balgonie Road","destinationName":"Ilford","expectedArrival":"2026-12-20T11:33:00Z","timeToStation":180,"modeName":"bus"}
]
```

## Bus location

Measured positions reported by bus equipment. BODS provides both standardized formats.

### Vehicle Positions

GTFS-RT protobuf positions from BODS, with a geographic filter and optional exact GTFS route ID. A bounding box can include non-TfL buses near London.

| Field | Value |
| --- | --- |
| Standard | GTFS-RT |
| Content | Vehicle coordinates, timestamp, route and trip references, bearing when present |
| Resolution | Vehicle |
| Coverage | England, filtered to the selected London area |
| Limit | Vehicle source updates typically every 10–30 seconds; follow BODS fair-use limits |
| Availability | Public with free BODS API key |
| Access | Register at https://data.bus-data.dft.gov.uk/api/ and enter your BODS API key at the top of the showcase. |

```request
{
  "id": "bods-vehicles",
  "provider": "bods",
  "method": "GET",
  "path": "/api/v1/gtfsrtdatafeed/",
  "query": {"boundingBox":"{{boundingBox}}","routeId":"{{routeId}}"},
  "controls": [
    {"name":"boundingBox","label":"Area (west, south, east, north)","options":[{"value":"-0.20,51.48,-0.06,51.55","label":"Central London"},{"value":"-0.54,51.26,0.27,51.75","label":"Greater London area"}]},
    {"name":"routeId","label":"GTFS route ID (optional)","placeholder":"Exact GTFS route ID"}
  ],
  "available": true,
  "documentation": "https://data.bus-data.dft.gov.uk/api/"
}
```

```sample-json
{
  "header":{"version":"2.0","timestamp":1797762252},
  "entityCount":1,
  "entities":[{"id":"illustrative-position","trip":{"tripId":"example-trip","routeId":"example-route"},"vehicle":{"id":"EXAMPLE1","label":"Example bus"},"position":{"latitude":51.5074,"longitude":-0.1278,"bearing":90,"speedMps":null},"timestamp":1797762252}]
}
```

### Vehicle Monitoring

BODS SIRI-VM returns vehicle activities in XML. TFLO is the national operator code for TfL. The internal line reference may differ from the displayed bus number. The demo applies the public line filter using PublishedLineName after retrieval.

| Field | Value |
| --- | --- |
| Standard | SIRI-VM 2.0 |
| Content | Vehicle position, vehicle reference, published line, operator, destination and observation time |
| Resolution | Vehicle |
| Coverage | England; operator defaults to TFLO |
| Limit | Source updates at least every 30 seconds under BODS guidance |
| Availability | Public with free BODS API key |
| Access | Register at https://data.bus-data.dft.gov.uk/api/ and enter your BODS API key at the top of the showcase. |

```request
{
  "id":"bods-siri-vm",
  "provider":"bods",
  "method":"GET",
  "path":"/api/v1/datafeed/",
  "query":{"operatorRef":"{{operator}}","vehicleRef":"{{vehicleId}}"},
  "controls":[
    {"name":"operator","label":"Operator code","default":"TFLO","placeholder":"TFLO"},
    {"name":"line","label":"Public bus line (local filter)","placeholder":"e.g. 24"},
    {"name":"vehicleId","label":"Vehicle reference (optional)","placeholder":"Exact VehicleRef"}
  ],
  "localLineFilter":"{{line}}",
  "available":true,
  "documentation":"https://www.gov.uk/government/publications/technical-guidance-publishing-location-data-using-the-bus-open-data-service-siri-vm/technical-guidance-siri-vm"
}
```

```sample-xml
<?xml version="1.0" encoding="UTF-8"?>
<Siri xmlns="http://www.siri.org.uk/siri">
  <ServiceDelivery><VehicleMonitoringDelivery>
    <VehicleActivity>
      <RecordedAtTime>2026-12-20T10:24:12Z</RecordedAtTime>
      <MonitoredVehicleJourney>
        <LineRef>example-line-ref</LineRef>
        <PublishedLineName>24</PublishedLineName>
        <OperatorRef>TFLO</OperatorRef>
        <DestinationName>Example destination</DestinationName>
        <VehicleRef>EXAMPLE1</VehicleRef>
        <VehicleLocation><Longitude>-0.1278</Longitude><Latitude>51.5074</Latitude></VehicleLocation>
      </MonitoredVehicleJourney>
    </VehicleActivity>
  </VehicleMonitoringDelivery></ServiceDelivery>
</Siri>
```

## Disruption / alert

Passenger-facing changes to bus routes and stops. TfL provides route status and stop disruption data.

### Service Alerts

A London GTFS-RT Service Alerts feed has not been confirmed.

| Field | Value |
| --- | --- |
| Standard | GTFS-RT |
| Content | Service alerts, affected stops and routes, validity |
| Resolution | Network, line or stop |
| Coverage | London feed unconfirmed |
| Limit | Not applicable |
| Availability | Unconfirmed |
| Access | Ask TfL or BODS about a public London GTFS-RT alerts feed. |

```request
{"id":"gtfs-alerts","method":"GET","path":"","controls":[],"available":false,"documentation":"https://www.gov.uk/guidance/find-and-use-bus-open-data"}
```

### Situation Exchange

England has a national SIRI-SX disruption service. Complete TfL bus coverage has not been verified, so this card is informational until the London feed and access conditions can be verified.

| Field | Value |
| --- | --- |
| Standard | SIRI-SX |
| Content | Disruption messages, affected services and stops, validity |
| Resolution | Network, line or stop |
| Coverage | National service; TfL completeness unconfirmed |
| Limit | Depends on disruption feed |
| Availability | London coverage unconfirmed |
| Access | Consult the DfT disruption data service or BODS for consumer access and TfL coverage. |

```request
{"id":"siri-sx","method":"GET","path":"","controls":[],"available":false,"documentation":"https://disruption-data.dft.gov.uk/contact"}
```

### TfL Line Status

Retrieve one bus line's current status and disruption details.

| Field | Value |
| --- | --- |
| Standard | TfL Unified API REST / JSON |
| Content | Line status, severity, disruption reasoning |
| Resolution | Bus line |
| Coverage | TfL London bus network |
| Limit | TfL API rate limits apply |
| Availability | Public |
| Access | Limited anonymous access; free TfL registration recommended. |

```request
{"id":"tfl-line-status","provider":"tfl","method":"GET","path":"/Line/{{line}}/Status","query":{"detail":"true"},"controls":[{"name":"line","label":"Bus line","default":"24"}],"available":true,"documentation":"https://content.tfl.gov.uk/example-api-requests.pdf"}
```

```sample-json
[
  {"id":"24","name":"24","modeName":"bus","lineStatuses":[{"statusSeverity":6,"statusSeverityDescription":"Severe delays","reason":"Illustrative disruption: roadworks on the route."}]}
]
```

### TfL Stop Disruptions

Retrieve disruptions affecting a selected physical bus stop. An empty array is a valid result when no disruption is reported.

| Field | Value |
| --- | --- |
| Standard | TfL Unified API REST / JSON |
| Content | Disrupted stop, description, validity and concerned lines |
| Resolution | NaPTAN/ATCO bus stop |
| Coverage | TfL London bus network |
| Limit | TfL API rate limits apply |
| Availability | Public |
| Access | Limited anonymous access; free TfL registration recommended. |

```request
{"id":"tfl-stop-disruptions","provider":"tfl","method":"GET","path":"/StopPoint/{{stop}}/Disruption","controls":[{"name":"stop","label":"Bus stop"}],"available":true,"documentation":"https://api-portal.tfl.gov.uk/"}
```

```sample-json
[
  {"atcoCode":"490005183E","commonName":"Balgonie Road","description":"Illustrative disruption: stop temporarily closed.","type":"Closure","mode":"bus","fromDate":"2026-12-20T09:00:00Z","toDate":"2026-12-20T13:00:00Z","concernedLines":[{"id":"179","direction":"inbound"}]}
]
```
