# Real-time public transport APIs — city comparison

This document summarizes the four cities and regions currently included in the Situbus API showcase. All four provide public real-time passenger information, but their published formats and vehicle-position coverage differ.

The comparison covers three categories:

- **Stop leaving time:** predicted arrivals and departures, schedule deviations, trip cancellations, and skipped stops where supplied.
- **Bus location:** reported vehicle coordinates, vehicle and trip identifiers, timestamps, and additional fields such as speed or occupancy where supplied.
- **Disruption / alert:** passenger-facing notices, affected routes and stops, and validity periods.

## Summary by city

- **Trøndelag, Norway (including Trondheim)** — AtB (`ATB`) supplies all three GTFS-RT feeds and all three corresponding SIRI feeds through Entur. Entur also provides GraphQL interfaces for stop departures, vehicle positions and disruptions. These nine interfaces are supported by the showcase and require no API key. Entur requires an application identification header.
- **Oslo, Norway** — Ruter (`RUT`) supplies real-time timetable updates and service alerts in GTFS-RT and SIRI, alongside Entur's GraphQL views. Ruter's measured vehicle positions are unavailable through Entur. Ruter operates a separate vehicle platform that can be discussed with its technical support team for partner access. Six of the nine showcase cards support live requests.
- **London, United Kingdom** — TfL's Unified API supplies arrival predictions and service disruptions. The UK Bus Open Data Service (BODS) supplies vehicle positions in GTFS-RT and SIRI-VM. BODS requires a free personal API key, while TfL supports limited anonymous requests with a free key available for registered access. Five of nine showcase cards support live requests; standardized London prediction and alert feeds remain unconfirmed.
- **Sofia, Bulgaria** — The Urban Mobility Centre publishes all three GTFS-RT feeds free of charge without registration. Bulgaria's national access point also lists SIRI ET, VM and SX for Sofia. Their direct callable endpoints and feed-specific access conditions still need verification. Three of six showcase cards support live requests.

The showcase supports **23 live API examples** among 33 cards across four city catalogs. This count includes multiple interfaces representing the same source data. The remaining cards explain unavailable or unverified feeds.

## API and standard comparison

| Data category | Standard / API | Information supplied | Trøndelag (AtB) | Oslo (Ruter) | London (TfL / BODS) | Sofia (UMC) |
| --- | --- | --- | --- | --- | --- | --- |
| Stop leaving time | **GTFS-RT Trip Updates** | Predicted arrival/departure, delay, trip or stop changes | Free, no key¹ | Free, no key¹ | Unconfirmed | Free, no key |
| Stop leaving time | **SIRI Estimated Timetable (ET)** | Predicted journey and stop timetable updates | Free, no key¹ | Free, no key¹ | Unconfirmed² | Listed; direct access unverified³ |
| Stop leaving time | Entur Journey Planner GraphQL | Stop departures with planned/expected times and real-time flags | Free, no key¹ | Free, no key¹ | — | — |
| Stop leaving time | TfL Unified API Arrivals (REST/JSON) | Arrival predictions by stop or route, vehicle ID and destination | — | — | Free, key optional⁴ | — |
| Bus location | **GTFS-RT Vehicle Positions** | Vehicle coordinates, timestamps and route/trip references | Free, no key¹ | Unavailable for `RUT` | Free key required (BODS)⁵ | Free, no key |
| Bus location | **SIRI Vehicle Monitoring (VM)** | Vehicle coordinates, journey, line and monitored status | Free, no key¹ | Unavailable for `RUT` | Free key required (BODS)⁵ | Listed; direct access unverified³ |
| Bus location | Entur Vehicle Positions GraphQL | Vehicle, route, destination, position, delay, and optional occupancy | Free, no key¹ | Unavailable for `RUT` | — | — |
| Disruption / alert | **GTFS-RT Service Alerts** | Notices, affected stops/routes, cause/effect and periods | Free, no key¹ | Free, no key¹ | Unconfirmed | Free, no key |
| Disruption / alert | **SIRI Situation Exchange (SX)** | Disruption messages, affected services/stops and validity | Free, no key¹ | Free, no key¹ | National feed exists; TfL coverage unconfirmed | Listed; direct access unverified³ |
| Disruption / alert | Entur Journey Planner GraphQL | Active situations, summary, severity and validity period | Free, no key¹ | Free, no key¹ | — | — |
| Disruption / alert | TfL Line Status (REST/JSON) | Service status, severity and disruption reasons by line | — | — | Free, key optional⁴ | — |
| Disruption / alert | TfL Stop Disruptions (REST/JSON) | Stop disruption description, validity and affected lines | — | — | Free, key optional⁴ | — |

**Table notes**

1. Entur APIs are open and use `ET-Client-Name` for application identification. This is a client identifier, not a secret key. GTFS-RT datasets are documented as updating every 15 seconds; SIRI Lite GET requests are limited to four per minute. Other API rate limits apply.
2. No public London SIRI ET or Stop Monitoring (SM) prediction endpoint has been confirmed in this catalog.
3. Sofia's SIRI representations are listed by Bulgaria's national access point. Its developer instructions describe registration and API keys; the showcase does not yet have a verified request path for these particular feeds.
4. TfL supports limited anonymous access. Registration for a free API key is recommended for higher request limits. Its published schedule gives a 30-second refresh interval for live bus arrivals.
5. BODS requires a free data consumer API key for the live position API examples. Its SIRI-VM view defaults to operator `TFLO` for TfL; the GTFS-RT view uses a geographic filter and can include other operators in the selected area.

Cells marked **—** indicate an interface that does not belong to that city in the current showcase. **Unconfirmed** means the relevant public feed has not been verified. **Unavailable** indicates a documented coverage gap.

## Category coverage at a glance

| City or region | Stop leaving time | Bus location | Disruption / alert | Live API cards | Required API key |
| --- | --- | --- | --- | ---: | --- |
| [Trøndelag](norway-trondelag.md) | GTFS-RT, SIRI, GraphQL | GTFS-RT, SIRI, GraphQL | GTFS-RT, SIRI, GraphQL | 9 / 9 | No |
| [Oslo](norway-oslo.md) | GTFS-RT, SIRI, GraphQL | Public positions unavailable | GTFS-RT, SIRI, GraphQL | 6 / 9 | No; location feed unavailable |
| [London](uk-london.md) | TfL REST | BODS GTFS-RT and SIRI | TfL REST | 5 / 9 | Free BODS key for location only |
| [Sofia](bg-sofia.md) | GTFS-RT | GTFS-RT | GTFS-RT | 3 / 6 | No |

## Findings for Situbus

GTFS-RT Vehicle Positions provides a common GPS interface for Trøndelag, London and Sofia. Oslo remains a documented gap for measured positions. GTFS-RT also provides the common stop prediction and disruption formats in Trøndelag, Oslo and Sofia, while London uses TfL-specific JSON APIs for these categories.

SIRI offers another standard vehicle-position representation in Trøndelag and London, and standardized predictions and alerts in both Norwegian catalogs. Entur's GraphQL APIs are useful for targeted queries but are specific to Entur's services.

All currently supported feeds are free to access; only the BODS feeds require a personal API key. The showcase generates provider registration instructions and key fields from each city's Markdown catalog. Users supply their own keys for the current page session.

The GTFS-RT feeds can include other modes of public transport alongside buses. Consumers should use the associated static timetable data to resolve route/stop IDs and identify bus routes. Optional fields are subject to provider reporting. Feed availability is distinct from data availability for individual trips, vehicles or stops at a particular time.

This comparison describes the current showcase implementation and documented feed availability. Its request templates and decoders have been checked against illustrative responses. Live upstream responses have not been independently verified in the development environment.

## Provider documentation

- Norway — [Entur real-time feed availability and API reference](https://developer.entur.no/open-data/realtime), [Entur vehicle position API](https://developer.entur.org/pages-real-time-vehicle/), [Ruter vehicle platform access](https://adt.transhub.io/latest/asyncapi/).
- United Kingdom — [TfL open data](https://tfl.gov.uk/info-for/open-data-users/our-open-data), [TfL API portal](https://api-portal.tfl.gov.uk/), [DfT Bus Open Data Service](https://www.gov.uk/guidance/find-and-use-bus-open-data), [BODS location data technical guidance](https://www.gov.uk/government/publications/technical-guidance-publishing-location-data-using-the-bus-open-data-service-siri-vm/technical-guidance-siri-vm), [BODS data consumer registration](https://data.bus-data.dft.gov.uk/account/signup/).
- Bulgaria — [Sofia Traffic open data](https://sofiatraffic.bg/en/info-center/gtfs-danni), [Sofia municipality data and licence](https://www.sofia.bg/en/transport-data), [Bulgarian national access point Sofia catalog](https://sipbg.gov.bg/bgnap/portal/en/catalog/650438a1-1ae4-4cc4-a70e-614e3e7ec5e2), [national access point developer instructions](https://sipbg.gov.bg/bgnap/portal/en/instructions).
- Standard — [GTFS Realtime specification](https://gtfs.org/documentation/realtime/reference/), [SIRI documentation](https://transmodel-cen.eu/index.php/siri/).
