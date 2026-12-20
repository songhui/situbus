# Transit API showcase

[City and API comparison](summary.md)

A small, dependency-free Node application demonstrating real-time feeds in three categories: stop leaving time, bus location, and disruptions/alerts. The page reads [Trøndelag](norway-trondelag.md), [Oslo](norway-oslo.md), [London](uk-london.md), or [Sofia](bg-sofia.md) metadata at load time. The city selector reloads the chosen Markdown catalog. Illustrative examples and live responses are labeled separately. The local server makes API requests and supplies provider credentials.

## Run

```sh
docker compose up --build
```

Open <http://localhost:3000>. To use another port or client identifier:

```sh
PORT=8080 ET_CLIENT_NAME=situbus-api-showcase docker compose up --build
```

With Node 20 or newer, `node server.js` also works directly. No package installation is required.

Open `?city=norway-oslo`, `?city=uk-london`, or `?city=bg-sofia` to select a city directly. The dropdown is populated from `norway-*.md`, `uk-*.md`, and `bg-*.md` files in this directory.

## London credentials

Select London and enter your own keys in the **API access** section. The TfL key is optional, while the BODS key is required for both vehicle position feeds. Register through the [TfL developer portal](https://api-portal.tfl.gov.uk/) or [BODS developer portal](https://data.bus-data.dft.gov.uk/account/signup/). Keys remain in the current page's password inputs until you reload or leave the page. They are sent in a request header to the showcase server, which forwards only the selected provider's key. The displayed request URL excludes credentials. The server no longer uses shared TfL or BODS environment keys. All illustrative examples work without credentials.

## Catalog format

Each city Markdown file uses `#` for the city, `##` for the three data categories, and `###` for individual APIs. Prose and a small table describe content, resolution, coverage, limits, and access. A fenced `city` JSON block defines the source and suggested stops. Its optional `credentials` array defines the provider, label, whether a user key is required, account instructions, and registration link for the top-of-page inputs. Each API has a fenced `request` JSON block containing the **actual HTTP path, query parameters or GraphQL query, variables, controls, and availability** used by the page and server. `sample-json` or `sample-xml` blocks hold illustrative responses. The server checks request paths against provider endpoint allowlists.

## Client identifier

Entur requires `ET-Client-Name` in the form `<company>-<application>`. Their [client identification guidance](https://developer.entur.no/docs/getting-started#client-identification-et-client-name) asks for an application identifier. The default is `situbus-api-showcase`. Set `ET_CLIENT_NAME` to a different identifier if needed. The public Entur APIs shown here do not need an API key.

## Notes

- AtB (`ATB`) covers Trøndelag. Other dropdown sources are included to explore availability; a listed SIRI-VM source does not necessarily have a GTFS-RT position feed. Ruter (`RUT`) currently does not publish vehicle positions through Entur.
- The SIRI Lite endpoint allows **4 requests per minute**. The GTFS-RT full feed is updated every **15 seconds**. General Entur API limits can change; see the [official documentation](https://developer.entur.no/open-data/realtime) and [terms](https://developer.entur.no/terms-of-service).
- The GTFS-RT reader decodes a useful subset of Trip Updates, Vehicle Positions and Service Alerts and shows at most the first 100 entities. It does not expose every field of the protobuf specification. The stop ID filter for Trip Updates is applied after downloading the full feed.
- Sample results are fictional examples for layout demonstration; press **Run request** for current data. Live upstream failures are shown as errors.
- Oslo's three vehicle-position cards remain visible and explain that `RUT` does not publish those standard feeds through Entur. Ruter's [vehicle platform documentation](https://adt.transhub.io/latest/asyncapi/) describes partner access; it does not grant public read access.
- Sofia's three GTFS-RT feeds are public and require no API key. Optional exact GTFS ID filters run after the feed download. Bulgaria's national catalog lists SIRI representations, which have informational cards until their direct access details are verified. See [Sofia Traffic data](https://sofiatraffic.bg/en/info-center/gtfs-danni).

### Vehicle Positions filters

The first panel can filter by line, exact vehicle ID, transport mode, and maximum update age. Enter a public line number such as `20`; the server first calls `lines(codespaceId: "ATB")` and resolves that number to a full `lineRef` before requesting vehicles. You can also enter a full reference such as `ATB:Line:20` directly. A vehicle ID is an exact identifier from a previous response, rather than a public bus number. The response asks for line, trip, operator, destination, speed, delay, occupancy, and stop progress in addition to location; individual fields may be absent in the provider's data. These fields and filters come from Entur's [published GraphQL schema](https://github.com/entur/vehicle-positions/blob/main/src/main/resources/graphql/vehicle-updates.graphqls).
