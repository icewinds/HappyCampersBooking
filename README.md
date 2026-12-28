# Campelo · Campsite Booking & Management (POC)

A proof of concept for campsites, cabins and lodges. It handles **booking admin and visitor registration only**. Payments stay with whatever the campsite already uses.

| Demo | Who it's for | What it shows |
|---|---|---|
| `guest.html` | Visitors | Search by dates and party size; filter by stay type and amenities; pick from a list or an interactive site map; register the lead guest, party and vehicles with inline validation; get a reference and calendar file; look up, check in online or cancel; add extras such as hot tubs, kayaks and firewood; optionally sign in with Google, Facebook (both simulated) or email to have details filled in and see all bookings. |
| `manager.html` | Campsite staff | Quick find (press `/`) for bookings, guests and number plates; today board with fast check-in, one car at a time for groups; tape-chart calendar with drag to move and undo; bookings list; visitor register with CSV export and erasure; sites and closures; extras with prices and stock; Plan & billing; settings. |
| `admin.html` | The owners of Campelo | Every campsite in one place: visits, bookings across campsites, onboarding stages with a setup checklist, and statistics on growth, income and stays. Mostly sample figures, see below. |

## How it works

- Plain HTML, CSS and JavaScript. No build step, no framework, no server.
- Both halves share one "database" in the browser's `localStorage` (`js/store.js`), so a booking made on the guest site shows up in the manager console in the same browser.
- Sample data is generated relative to today, so the demo always looks live. Reset it from **Manager → Settings**.
- Extras (**Manager → Extras**) are charged per night, per day on days the guest picks, or once per item. Stock is checked for each day, so a campsite can't hire out more than it has. Guests pay at the site. `js/extras.js` is the picker both halves share.
- Guest accounts are optional. They live in the same `localStorage`, so an account works only in the browser it was made in. Passwords are salted and hashed (PBKDF2), but with no server this shows the flow and isn't real security. A booking joins an account when it's made signed in, or when the guest gives its reference. It is never matched by email alone, because the demo can't verify who owns an address.
- **Continue with Google** and **Continue with Facebook** are simulated. They open a page on this site, marked as a demo, where you pick a made-up person. Nothing is sent to Google or Facebook, and the page must never ask for or imitate their credentials. An email that already has an account keeps its one way to sign in.
- `js/pricing.js` is the subscription model: free for campsites that can hold up to 20 campers, then a flat R300 a month whatever the size or bookings. **Manager → Plan & billing** shows it for the open sites.
- The owners' admin shows the demo campsite's real demo bookings next to made-up campsites (`js/platform.js`). `js/usage.js` counts visits, but only in the browser they're made in: there is no server to collect anyone else's. Counts hold no personal data. The page has no sign-in, so keep real prospects and private notes out of the code. Onboarding changes are saved in the browser they're made in.

## Design

The look follows the Campelo brand guidelines (draft 1, December 2026). Forest leads and orange acts, with gold for highlights and lake for links and confirmed bookings, on canvas cream. Type is IBM Plex Sans throughout, on a 14px base (15px on phones), bold for headlines.

The logo is a tick that turns into a tent. `HC_ART.logo()` in `js/art.js` draws the two versions the site uses, and `assets/` holds them as files with the browser icon. On forest, use the gold and cream version. Never recolour, tilt or stretch it. In pictures, the mark is the tent.

The demo campsite is called Small Field Camp and is made up. Code names (`HC`, `happy-campers-*` storage keys) and the repository keep the old product name, so saved demo data and links still work.

Pages were checked with the [Impeccable](https://impeccable.style) detector (`npx impeccable detect http://localhost:8000/manager.html`).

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

`js/store.js` is the only file that touches storage. Swap its functions for calls to a real API (for example Supabase/Postgres with row-level security per campsite) and add staff sign-in, move guest sign-in to the server (with email verification, password reset, and real Google and Facebook sign-in in place of `demoSocialSignIn`), and the UI can stay as it is.

## Campsite finder (find.html)

Guests pick a starting town or share their location, set a minimum and maximum drive time, and see campsites closest first. The other listings are real Western Cape campsites shown as **demo listings only**: they are not partners, show no booking button, and link to Google Maps. Drive times are estimates (straight-line distance x 1.3 at 80 km/h); a production version would use a routing service.
