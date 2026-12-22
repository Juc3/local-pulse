# Local Pulse 0.0.5

Current build: steady pull-to-refresh, return to the same story after reading, clearer News Scout coverage, and selectable hourly forecasts.

Run npm test, then npm run dev (Node.js 22+). GitHub hosts source, not the live app. This snapshot omits private deployment IDs, owner-only demo access and any secrets.

## Version history

- [0.0.1](https://github.com/Juc3/local-pulse/tree/v0.0.1)
- [0.0.2](https://github.com/Juc3/local-pulse/tree/versions/0.0.2)
- [0.0.3](https://github.com/Juc3/local-pulse/tree/versions/0.0.3)
- [0.0.3 B](https://github.com/Juc3/local-pulse/tree/versions/0.0.3-b)
- [0.0.4](https://github.com/Juc3/local-pulse/tree/versions/0.0.4)
- [0.0.5](https://github.com/Juc3/local-pulse/tree/versions/0.0.5) · [Changes](CHANGELOG.md#005--feed-and-forecast-polish)
- [0.0.4 B (final)](https://github.com/Juc3/local-pulse/tree/versions/0.0.4-b) — separate Motion Lab test.

US location search, NWS point forecasts and alerts, Open-Meteo backup conditions, Wikidata radius search, Google News RSS. Area data is cached in memory up to 12 hours and searches up to 60 seconds per running worker. Coverage is approximate. Up to 20 nearby and large community names plus the entered city and 16 outlet domains are searched. Feed is limited to 600 unique normalized titles. Categories are heuristic. Sources combine indexed publishers and discovered outlets. Alerts are point-specific and may be unavailable. Auto refresh operates while open. No background tracking or push notifications.

Signal update · December 2026
The local copy uses Census TIGER/Line 2025 roads for Craighead County and simplified Arkansas legislative district polygons in the Jonesboro region. The regional directory uses Arkansas Legislature member records and the Jonesboro council list dated July 2025. Refresh these records after elections. Check an address with official sources. Ten sourced 2026 collision locations form the starting set. Article scans add candidate intersections filtered by a browser classifier, geocoding and radius checks. The map is an incomplete news sample. Dates for extracted articles use publication dates. Radar frames come from RainViewer and the week from Open-Meteo. Google Routes requires a server-side GOOGLE_ROUTES_API_KEY, incurs per-route billing when enabled, and samples eight directional Jonesboro segments. No Google key is bundled.

## v0.0.3 private test
Use `?fullPreview=1&previewArea=live&localTools=1`. Your Daily Report opens from Home; Before You Leave opens from Traffic. Before You Leave checks city-level weather, alerts, and reported closures for a saved destination, with route navigation handed off to a maps app. Your Daily Report checks the forecast, NWS alerts, road reports, headlines and local event listings when opened. The report excludes out-of-radius events. Destination and follow settings are browser-local. The additional Home tools are enabled in this private test link.

News Scout looks up the visitor's selected area against simplified U.S. Census county outlines from [us-atlas](https://github.com/topojson/us-atlas) (ISC license included), falling back to the Census Geocoder, matches its county to a source directory, and pulls current headlines directly from publishers' RSS feeds independently of the general news search. The directory is a snapshot of factual outlet names, feed URLs, and county codes from [Local Rags RSS](https://github.com/jaytimm/local-rags-rss) (August 2026 run), which builds on [3DLNews](https://github.com/wm-newslab/3DLNews). No archived articles are bundled. Direct publisher coverage varies by county; the general search remains available. This path stores no addresses or accounts and sends approximate coordinates to the Census Geocoder.

Supplemental broadcast sources are selected by coordinates from newsroom and owner directories (Gray Media, Nexstar, TEGNA and first-party station sites), with 2025 US Census Gazetteer place centroids. Source directory entries are leads; only reachable, recent, location-qualified stories enter the feed.
