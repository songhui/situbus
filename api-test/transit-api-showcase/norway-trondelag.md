# Trøndelag

Real-time public transport API examples for Trøndelag. Examples are illustrative, not captured live results.

```city
{
  "slug": "norway-trondelag",
  "source": "ATB",
  "sourceName": "AtB",
  "region": "Trøndelag",
  "stops": [
    {
      "name": "Trondheim S",
      "id": "NSR:StopPlace:41742"
    },
    {
      "name": "Prinsens gate",
      "id": "NSR:StopPlace:41613"
    },
    {
      "name": "Lerkendal",
      "id": "NSR:StopPlace:60257"
    }
  ],
  "notice": "AtB publishes all six standard real-time feeds shown here. Source feeds may also contain non-bus modes. No separate public AtB ad hoc feed is included.",
  "noticeUrl": "https://developer.entur.no/open-data/realtime",
  "coverageUrl": "https://developer.entur.no/open-data/realtime",
  "clientName": "situbus-api-showcase"
}
```

## Stop leaving time

Predicted departures, delays, skipped stops and cancellations.

### Trip Updates

The feed is downloaded for the source; the optional stop ID filter is applied after decoding.

| Field | Value |
| --- | --- |
| Standard | GTFS-RT |
| Content | Trip/stop predictions, delay, cancellations |
| Resolution | trip and stop |
| Coverage | Trøndelag (`ATB`); published |
| Limit | Full feed updated every 15 seconds; general Entur limits |
| Availability | Public |
| Access | Open via Entur; send ET-Client-Name. |

```request
{
  "id": "gtfs-trips",
  "method": "GET",
  "path": "/realtime/v1/gtfs-rt/trip-updates",
  "controls": [
    {
      "name": "source",
      "label": "Source"
    },
    {
      "name": "stopFilter",
      "label": "Stop ID filter"
    }
  ],
  "available": true,
  "query": {
    "datasource": "{{source}}"
  },
  "localStopFilter": "{{stopFilter}}"
}
```

```sample-json
{
  "header": {
    "version": "2.0",
    "timestamp": 1797762252
  },
  "matchingTripCount": 1,
  "trips": [
    {
      "id": "illustrative-trip",
      "trip": {
        "tripId": "example-trip",
        "routeId": "ATB:Line:20",
        "scheduleRelationship": 0
      },
      "timestamp": 1797762252,
      "delay": 120,
      "stops": [
        {
          "stopId": "NSR:Quay:12345",
          "stopSequence": 4,
          "departureTime": 1797762720,
          "departureDelay": 120,
          "arrivalTime": null,
          "arrivalDelay": null,
          "scheduleRelationship": 0
        }
      ]
    }
  ]
}
```

### Estimated Timetable

The standard SIRI-ET XML feed for estimated timetables.

| Field | Value |
| --- | --- |
| Standard | SIRI 2.0 Lite |
| Content | Estimated journey and stop times, cancellations |
| Resolution | journey and stop |
| Coverage | Trøndelag (`ATB`); published |
| Limit | 4 GET requests per minute; maxSize=8 in this demo |
| Availability | Public |
| Access | Open via Entur; send ET-Client-Name. |

```request
{
  "id": "siri-et",
  "method": "GET",
  "path": "/realtime/v1/rest/et",
  "controls": [
    {
      "name": "source",
      "label": "Source"
    }
  ],
  "available": true,
  "query": {
    "datasetId": "{{source}}",
    "maxSize": "8"
  }
}
```

```sample-xml
<?xml version="1.0"?><Siri xmlns="http://www.siri.org.uk/siri"><ServiceDelivery><EstimatedTimetableDelivery><EstimatedJourneyVersionFrame><EstimatedVehicleJourney><LineRef>ATB:Line:20</LineRef><EstimatedCalls><EstimatedCall><StopPointRef>NSR:Quay:12345</StopPointRef><ExpectedDepartureTime>2026-12-20T11:32:00+01:00</ExpectedDepartureTime></EstimatedCall></EstimatedCalls></EstimatedVehicleJourney></EstimatedJourneyVersionFrame></EstimatedTimetableDelivery></ServiceDelivery></Siri>
```

### Stop departure board

Entur’s stop-focused GraphQL view of the same real-time ecosystem.

| Field | Value |
| --- | --- |
| Standard | Entur GraphQL |
| Content | Next 12 departures, planned and expected time, real-time flag |
| Resolution | one stop |
| Coverage | Trøndelag (`ATB`); published |
| Limit | General Entur API limits |
| Availability | Public |
| Access | Open via Entur; send ET-Client-Name. |

```request
{
  "id": "departures",
  "method": "POST",
  "path": "/journey-planner/v3/graphql",
  "controls": [
    {
      "name": "stop",
      "label": "Stop"
    }
  ],
  "available": true,
  "graphql": "query Departures($stop: String!) { stopPlace(id: $stop) { id name estimatedCalls(numberOfDepartures: 12) { realtime cancellation aimedDepartureTime expectedDepartureTime destinationDisplay { frontText } serviceJourney { line { publicCode name } } } } }",
  "variables": {
    "stop": "{{stop}}"
  }
}
```

```sample-json
{
  "data": {
    "stopPlace": {
      "id": "NSR:StopPlace:41742",
      "name": "Trondheim S",
      "estimatedCalls": [
        {
          "realtime": true,
          "cancellation": false,
          "aimedDepartureTime": "2026-12-20T11:30:00+01:00",
          "expectedDepartureTime": "2026-12-20T11:32:00+01:00",
          "destinationDisplay": {
            "frontText": "Example destination"
          },
          "serviceJourney": {
            "line": {
              "publicCode": "20",
              "name": "Example line"
            }
          }
        }
      ]
    }
  }
}
```

## Bus location

Measured positions and vehicle status when the operator supplies them.

### Vehicle Positions

The standard protobuf feed of measured vehicle positions.

| Field | Value |
| --- | --- |
| Standard | GTFS-RT |
| Content | Vehicle coordinates, trip, speed and timestamp |
| Resolution | vehicle |
| Coverage | Trøndelag (`ATB`); published |
| Limit | Full feed updated every 15 seconds; general Entur limits |
| Availability | Public |
| Access | Open via Entur; send ET-Client-Name. |

```request
{
  "id": "gtfs-vehicles",
  "method": "GET",
  "path": "/realtime/v1/gtfs-rt/vehicle-positions",
  "controls": [
    {
      "name": "source",
      "label": "Source"
    }
  ],
  "available": true,
  "query": {
    "datasource": "{{source}}"
  }
}
```

```sample-json
{
  "header": {
    "version": "2.0",
    "timestamp": 1797762252
  },
  "entityCount": 1,
  "entities": [
    {
      "id": "illustrative-vehicle",
      "trip": {
        "tripId": "example-trip",
        "routeId": "ATB:Line:20"
      },
      "vehicle": {
        "id": "example-bus",
        "label": null
      },
      "position": {
        "latitude": 63.43049,
        "longitude": 10.39506,
        "bearing": 92,
        "speedMps": 7.2
      },
      "stopId": null,
      "timestamp": 1797762252
    }
  ]
}
```

### Vehicle Monitoring

The standard SIRI-VM XML feed of measured positions.

| Field | Value |
| --- | --- |
| Standard | SIRI 2.0 Lite |
| Content | Vehicle position and current journey status |
| Resolution | vehicle |
| Coverage | Trøndelag (`ATB`); published |
| Limit | 4 GET requests per minute; maxSize=8 in this demo |
| Availability | Public |
| Access | Open via Entur; send ET-Client-Name. |

```request
{
  "id": "siri-vm",
  "method": "GET",
  "path": "/realtime/v1/rest/vm",
  "controls": [
    {
      "name": "source",
      "label": "Source"
    }
  ],
  "available": true,
  "query": {
    "datasetId": "{{source}}",
    "maxSize": "8"
  }
}
```

```sample-xml
<?xml version="1.0"?><Siri xmlns="http://www.siri.org.uk/siri"><ServiceDelivery><VehicleMonitoringDelivery><VehicleActivity><MonitoredVehicleJourney><LineRef>ATB:Line:20</LineRef><VehicleRef>example-bus</VehicleRef><VehicleLocation><Latitude>63.43049</Latitude><Longitude>10.39506</Longitude></VehicleLocation></MonitoredVehicleJourney></VehicleActivity></VehicleMonitoringDelivery></ServiceDelivery></Siri>
```

### Focused vehicle query

A source-specific GraphQL view. Public line numbers are resolved to full line references first.

| Field | Value |
| --- | --- |
| Standard | Entur GraphQL |
| Content | Position, line, ID, destination, speed, delay, occupancy |
| Resolution | vehicle |
| Coverage | Trøndelag (`ATB`); published |
| Limit | General Entur API limits |
| Availability | Public |
| Access | Open via Entur; send ET-Client-Name. |

```request
{
  "id": "vehicles",
  "method": "POST",
  "path": "/realtime/v2/vehicles/graphql",
  "controls": [
    {
      "name": "source",
      "label": "Source"
    },
    {
      "name": "line",
      "label": "Line number / ref"
    },
    {
      "name": "vehicleId",
      "label": "Vehicle ID"
    },
    {
      "name": "mode",
      "label": "Mode"
    },
    {
      "name": "age",
      "label": "Max age"
    }
  ],
  "available": true,
  "graphql": "query Vehicles($source: String!, $lineRef: String, $vehicleId: String, $mode: VehicleModeEnumeration, $age: Duration) { vehicles(codespaceId: $source, lineRef: $lineRef, vehicleId: $vehicleId, mode: $mode, maxDataAge: $age) { vehicleId mode lastUpdated location { latitude longitude } line { lineRef lineName publicCode } serviceJourney { id } operator { name } destinationName speed bearing delay occupancyStatus vehicleStatus monitored inCongestion monitoredCall { stopPointRef vehicleAtStop } progressBetweenStops { percentage } } }",
  "variables": {
    "source": "{{source}}",
    "lineRef": "{{lineRef}}",
    "vehicleId": "{{vehicleId}}",
    "mode": "{{mode}}",
    "age": "{{age}}"
  },
  "lineLookupGraphql": "query Lines($source: String!) { lines(codespaceId: $source) { lineRef lineName publicCode } }"
}
```

```sample-json
{
  "data": {
    "vehicles": [
      {
        "vehicleId": "illustrative-bus",
        "mode": "BUS",
        "lastUpdated": "2026-12-20T10:24:12Z",
        "location": {
          "latitude": 63.43049,
          "longitude": 10.39506
        },
        "line": {
          "lineRef": "ATB:Line:20",
          "lineName": "Example line",
          "publicCode": "20"
        },
        "serviceJourney": {
          "id": "illustrative-journey"
        },
        "operator": {
          "name": "Example operator"
        },
        "destinationName": "Example destination",
        "speed": 7.2,
        "bearing": 92,
        "delay": 120,
        "occupancyStatus": "manySeatsAvailable",
        "vehicleStatus": "IN_PROGRESS",
        "monitored": true,
        "inCongestion": false,
        "monitoredCall": null,
        "progressBetweenStops": {
          "percentage": 42
        }
      }
    ]
  }
}
```

## Disruption / alert

Passenger-facing changes to routes, stops and services.

### Service Alerts

The standard protobuf feed for disruptions.

| Field | Value |
| --- | --- |
| Standard | GTFS-RT |
| Content | Alert text, affected routes and stops, active periods |
| Resolution | network, route or stop |
| Coverage | Trøndelag (`ATB`); published |
| Limit | Full feed updated every 15 seconds; general Entur limits |
| Availability | Public |
| Access | Open via Entur; send ET-Client-Name. |

```request
{
  "id": "gtfs-alerts",
  "method": "GET",
  "path": "/realtime/v1/gtfs-rt/alerts",
  "controls": [
    {
      "name": "source",
      "label": "Source"
    }
  ],
  "available": true,
  "query": {
    "datasource": "{{source}}"
  }
}
```

```sample-json
{
  "header": {
    "version": "2.0",
    "timestamp": 1797762252
  },
  "alertCount": 1,
  "alerts": [
    {
      "id": "illustrative-alert",
      "header": "Example: stop temporarily moved",
      "description": "Use the temporary stop nearby.",
      "cause": 10,
      "effect": 9,
      "severity": 2,
      "affected": [
        {
          "routeId": "ATB:Line:20",
          "stopId": "NSR:Quay:12345",
          "tripId": null
        }
      ],
      "activePeriods": [
        {
          "start": 1797760000,
          "end": 1797768000
        }
      ]
    }
  ]
}
```

### Situation Exchange

The standard SIRI-SX XML situation feed.

| Field | Value |
| --- | --- |
| Standard | SIRI 2.0 Lite |
| Content | Textual situations tied to lines, stops or departures |
| Resolution | network, route or stop |
| Coverage | Trøndelag (`ATB`); published |
| Limit | 4 GET requests per minute; maxSize=8 in this demo |
| Availability | Public |
| Access | Open via Entur; send ET-Client-Name. |

```request
{
  "id": "siri-sx",
  "method": "GET",
  "path": "/realtime/v1/rest/sx",
  "controls": [
    {
      "name": "source",
      "label": "Source"
    }
  ],
  "available": true,
  "query": {
    "datasetId": "{{source}}",
    "maxSize": "8"
  }
}
```

```sample-xml
<?xml version="1.0"?><Siri xmlns="http://www.siri.org.uk/siri"><ServiceDelivery><SituationExchangeDelivery><Situations><PtSituationElement><SituationNumber>example-1</SituationNumber><Summary>Example: stop temporarily moved</Summary><Description>Use the temporary stop nearby.</Description></PtSituationElement></Situations></SituationExchangeDelivery></ServiceDelivery></Siri>
```

### Active situations

A source-filtered GraphQL view for current situations.

| Field | Value |
| --- | --- |
| Standard | Entur GraphQL |
| Content | Active alert summary, description, severity and validity |
| Resolution | network, route or stop |
| Coverage | Trøndelag (`ATB`); published |
| Limit | General Entur API limits |
| Availability | Public |
| Access | Open via Entur; send ET-Client-Name. |

```request
{
  "id": "situations",
  "method": "POST",
  "path": "/journey-planner/v3/graphql",
  "controls": [
    {
      "name": "source",
      "label": "Source"
    }
  ],
  "available": true,
  "graphql": "query Situations($codespaces: [String]) { situations(codespaces: $codespaces) { id summary { value language } description { value language } severity reportType validityPeriods { startTime endTime } } }",
  "variables": {
    "codespaces": [
      "{{source}}"
    ]
  }
}
```

```sample-json
{
  "data": {
    "situations": [
      {
        "id": "illustrative-situation",
        "summary": [
          {
            "value": "Example: stop temporarily moved",
            "language": "en"
          }
        ],
        "description": [
          {
            "value": "Use the temporary stop nearby.",
            "language": "en"
          }
        ],
        "severity": "normal",
        "reportType": null,
        "validityPeriods": [
          {
            "startTime": "2026-12-20T10:24:12Z",
            "endTime": null
          }
        ]
      }
    ]
  }
}
```

