# Local Pulse

Current version: **0.0.1** (development preview).

Local Pulse is a mobile-first dashboard for U.S. local news, weather, alerts, and traffic. [Open the live app](https://local-pulse-public.freshbunch13.chatgpt.site).

## Run locally

Use Node.js 22 or later and Bash. There are no npm dependencies to install.

```sh
npm test
npm run dev
```

Open http://127.0.0.1:3000. Use `npm run build` again after changes before restarting the local server.

- `ui/` contains the web app.
- `worker/index.js` serves the UI and live-data API.
- `region.json` contains the regional seed data.
- [CHANGELOG.md](CHANGELOG.md) records release changes.

GitHub hosts the source, not the live app. The live-data endpoints require a Worker-compatible runtime or the included Node.js development server; this is not a standalone GitHub Pages build.

Weather and alert coverage can vary. The traffic view embeds Waze reports rather than ranking congestion. The crash map is a partial news sample, not a complete crash record. The in-app reader shows what publishers make available in their feeds; some articles only have excerpts. Use official sources for urgent information.
