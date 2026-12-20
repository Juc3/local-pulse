# Optional Perigon local-news fallback

The app calls this only when its source lookups and saved local headlines produce no reported local news. Verified Perigon matches can fill the gap; otherwise the regional/state fallback runs. Only publisher headline links and dates are returned. This does not connect each visitor's account or expose an API key to the browser.

- Store `PERIGON_API_KEY` as a **server secret**, never in Git or a client bundle.
- Leave `PERIGON_MODE` unset on public until the workspace license permits public display and use. The test setting `private-evaluation` is additionally gated to the owner-only build and authenticated requests. `licensed-public` requires a workspace licensed for public use.
- The worker caches each city/state result for 15 minutes, collapses identical concurrent requests, and caps uncached attempts per instance. Set provider-side or persistent rate/budget limits before enabling public use; per-instance caps are not global caps.
- If not configured or the provider fails, no secrets or provider payload are exposed and the regional fallback still works.
