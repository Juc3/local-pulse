# Local Pulse 0.0.3 B

Night Signal experiment: outlook, local calendar and device-local Reading list.

Run npm test, then npm run dev (Node.js 22+). GitHub hosts source, not the live app. This snapshot omits private deployment IDs, owner-only demo access and any secrets.

US location search, NWS point forecasts and alerts, Open-Meteo backup conditions, Wikidata radius search, Google News RSS. Area data is cached in memory up to 12 hours and searches up to 60 seconds per running worker. Coverage is approximate. Up to 20 nearby and large community names plus the entered city and 16 outlet domains are searched. Feed is limited to 600 unique normalized titles. Categories are heuristic. Sources combine indexed publishers and discovered outlets. Alerts are point-specific and may be unavailable. Auto refresh operates while open. No background tracking or push notifications.

Signal update · December 2026
The local copy uses Census TIGER/Line 2025 roads for Craighead County and simplified Arkansas legislative district polygons in the Jonesboro region. The regional directory uses Arkansas Legislature member records and the Jonesboro council list dated July 2025. Refresh these records after elections. Check an address with official sources. Ten sourced 2026 collision locations form the starting set. Article scans add candidate intersections filtered by a browser classifier, geocoding and radius checks. The map is an incomplete news sample. Dates for extracted articles use publication dates. Radar frames come from RainViewer and the week from Open-Meteo. Google Routes requires a server-side GOOGLE_ROUTES_API_KEY, incurs per-route billing when enabled, and samples eight directional Jonesboro segments. No Google key is bundled.

## v0.0.3 private test
Use `?fullPreview=1&previewArea=live&localTools=1`. Your Daily Report opens from Home; Before You Leave opens from Traffic. Before You Leave checks city-level weather, alerts, and reported closures for a saved destination, with route navigation handed off to a maps app. Your Daily Report checks the forecast, NWS alerts, road reports, headlines and local event listings when opened. The report excludes out-of-radius events. Destination and follow settings are browser-local. The additional Home tools are enabled in this private test link.

### Experimental 0.0.3 B: Night Signal

This is a private fork of the original Local Pulse 0.0.3. The original deployment is independent. Night Signal adds a local weather dashboard, a 12-hour Open-Meteo outlook, a live upcoming-events card, and a device-only Reading list. It stores story links and short feed excerpts, not full offline articles. No source API keys, saved device data, or external account connections are copied into the new deployment. Restaurant ratings require separate configuration and are not enabled here.
