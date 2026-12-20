# Happy Campers · Campsite Booking & Management (POC)

A two-sided proof of concept for campsites, cabins and lodges. It handles **booking admin and visitor registration only**. Payments stay with whatever the campsite already uses.

| Demo | Who it's for | What it shows |
|---|---|---|
| `guest.html` | Visitors | Search by dates, party size and stay type; pick a site; register the lead guest, party and vehicle; get a reference; look up, check in online or cancel. |
| `manager.html` | Campsite staff | Today board (arrivals, departures, approvals, occupancy), tape-chart calendar, bookings list, visitor register with CSV export and erasure, sites and closures, Plan & billing, settings. |

## How it works

- Plain HTML, CSS and JavaScript. No build step, no framework, no server.
- Both halves share one "database" in the browser's `localStorage` (`js/store.js`), so a booking made on the guest site shows up in the manager console in the same browser.
- Sample data is generated relative to today, so the demo always looks live. Reset it from **Manager → Settings**.
- `js/pricing.js` is the subscription model: billed on the campsite's maximum occupancy, free up to 15 heads, then R1 per head per month for every head. **Manager → Plan & billing** shows it for the open sites.

## Run locally

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy

`.github/workflows/pages.yml` publishes the site to GitHub Pages on every push to `main`.
In the repository go to **Settings → Pages** and set **Source** to **GitHub Actions** if it isn't already.
GitHub Pages needs the repository to be public, or a paid GitHub plan for private repositories.

## Moving past the POC

`js/store.js` is the only file that touches storage. Swap its functions for calls to a real API (for example Supabase/Postgres with row-level security per campsite) and add staff sign-in, and the UI can stay as it is.
