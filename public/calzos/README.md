# CalzOS

An advert-free, fully customisable smart TV home screen by Calz88.

This is the **web version**. It runs in any modern browser at `calz88.co.uk/calzos/` and works with a TV remote's arrow keys, OK and Back buttons, as well as a keyboard, mouse or touchscreen. The longer-term plan is a real launcher for Android TV and Fire TV (see [Native launcher roadmap](#native-launcher-roadmap)).

No frameworks, no build step, no dependencies, no backend, no tracking.

---

## What's in it

| Area | What works today |
|---|---|
| **Sidebar** | Profile chip, then Home, Search, Live TV, Saved and Settings. Remote-navigable; the current screen is highlighted with a white pill. |
| **Hero banner** | Multiple slides, dots, autoplay, Left/Right to change slide, OK runs the slide's button. Ships with CalzOS's own slides, never adverts. Users can switch it off, reorder or edit slides, add their own photos (uploaded or from a URL), add message slides, or add a live **Today** card (time, weather, next fixture, next calendar event). |
| **Your Apps** | Brand-coloured tiles in a 3/4/5-column grid or a single row. Options (hold OK, right-click, Menu key or `O`): open, pin to front, move, wide tile, rename, custom tile image, add to folder, app info, hide. **Reorder Apps** button: OK picks up, arrows move, OK drops, Back cancels. Mouse drag-and-drop any time; touch drag in reorder mode. |
| **Folders** | Create from an app's options or Add Apps; open, rename, ungroup, move apps in or out. |
| **Website shortcuts** | Any website as a tile with its own name and colour; editable and deletable. |
| **Search** | On-screen keyboard plus typing. Finds apps (on Home or not), TV programmes in the next ~30 hours, folders, saved links, channels, inputs and settings. |
| **Live TV** (modelled on TV Launcher) | Four views: **Live Channels** (a card per channel with what's on now, programme artwork, time left and what's next), **Now & Next**, a full **Guide** grid for 24 hours, and a **Watchlist**. OK on a channel watches it live (BBC channels go straight to iPlayer); hold OK for the programme page, favourites, hide and channel options. **Programme pages** show artwork, details, other airings, Add to Watchlist, **Add every airing** (auto-add) and Add to calendar. **Favourites** get their own filter and the Home row; **hidden** channels stay in Channels to show again. **Reminders** pop up when Watchlist programmes start (and as system notifications if allowed) while CalzOS is open. Add **NOW, discovery+ and HBO Max** (TNT Sports) channel packages, all with listings. 18 TV regions. Search finds programmes in the listings. |
| **Inputs** | HDMI 1–4, renameable per TV. Not in the sidebar (switching needs the launcher); the screen is kept for the launcher build. |
| **Saved** | Pinned apps and saved links (add, edit, open, delete, or turn a link into a Home tile). |
| **Add Apps** | Opened from Settings › Home screen › Add apps (not in the sidebar or on Home). Catalogue of 25 services grouped by category, plus hidden apps, website shortcuts, new folder, and installed apps (launcher only). |
| **Widgets** | Clock, weather (Open-Meteo), football fixtures and results (TheSportsDB, default Leeds United), calendar (local events) and network status. |
| **Settings** | Theme (dark or light), accent colour, wallpapers (presets, your photo, an image URL or a solid colour, with a dim control), motion, remote hints, banner and slides, layout, tile size, app names, where websites open, hidden apps, clock format, widgets, profiles, this-TV and sync options, backup and import as JSON, reset, and About. |
| **Profiles** | Unlimited local profiles, each with its own apps, layout, banner, widgets, look, shortcuts, saved links and calendar. A "Who's watching?" picker, plus first-run setup (or "Continue as Guest"). |
| **Four TVs** | Each TV has an ID, a name and a TV number (1–4). In **Shared** mode it follows the profile; in **Customise this TV** mode it keeps its own look and layout per profile. Backups move everything between TVs. |
| **Loading and full screen** | Animated loading screen. Full-screen button or the `F` key; the cursor hides after 3 s in full screen. Open `?demo` for a full-screen demo prompt. |

### Honesty rules the code follows

- **No invented data.** Widgets show real API results, a clear loading state, or the exact error. A cached result is labelled with its age ("Cached", "last updated 2 hr ago").
- **No fake buttons.** Anything a browser can't do (start installed apps, switch HDMI, use the tuner, list installed apps) explains why when selected and is labelled **Launcher**/**TV app**. Every control in Settings changes something real.
- **No logos bundled.** Tiles use brand colours and the service name in type. To use official logos, put the files in `assets/tiles/` named after each app's ID (e.g. `netflix.png`). They then appear on every TV automatically; see `assets/tiles/README.md`. A tile's own **Tile image…** option overrides this for one profile.
- **No personal data in the code.** The first profile is created by the user. Weather has no default location, and CalzOS never asks for the browser's location.

---

## Project structure

```
calzos/
├── index.html              Shell markup, loading screen, inline SVG icon sprite, CSP
├── manifest.webmanifest    Install / full-screen metadata
├── css/
│   └── calzos.css          All styles. 1rem = 16px at 1080p and scales with the screen
├── js/
│   ├── main.js             Boot sequence
│   ├── version.js
│   ├── core/
│   │   ├── store.js        State, persistence, per-TV mode, change events
│   │   ├── defaults.js     Default settings, profile and TV records
│   │   ├── media.js        IndexedDB store for photos (wallpapers, slides, tile art)
│   │   ├── sync.js         Export/import, merge rules, SyncAdapter contract
│   │   ├── format.js       Dates and times (en-GB)
│   │   └── util.js         DOM helper (CSP-safe), icons, small utilities
│   ├── platform/
│   │   ├── index.js        Picks the web or native platform
│   │   ├── web.js          What a browser can honestly do
│   │   └── native.js       Bridge contract for the future Android TV/Fire TV wrapper
│   ├── services/           TV guide, Open-Meteo, TheSportsDB, network status
│   ├── data/catalog.js     App catalogue, package IDs and default inputs
│   ├── data/channels.js    Live TV lineup, stream links, TV regions and listings IDs
│   ├── workers/xmltv.js    Background XMLTV parser for the TV guide
│   ├── ui/                 Focus engine, overlays, shell, hero, tiles, widgets, theme, tv (live TV pieces)
│   └── views/              Home, Search, Live TV, Inputs, Saved, Add Apps, Settings, Profiles
└── assets/
    ├── calzos-mark.svg
    └── art/                Original hero artwork (SVG)
```

All paths are relative, so the folder works from any subdirectory (`/calzos/`, `/tv/`, or the root of its own domain).

---

## Run it locally

ES modules need a web server; opening `index.html` from disk won't work.

```bash
cd calz88            # the site root that contains calzos/
python3 -m http.server 8080
# open http://localhost:8080/calzos/
```

Add `?fast` to skip the loading animation and `?demo` for the full-screen prompt.

## Deploy to Cloudflare Pages

CalzOS is plain static files inside the calz88.co.uk site, so it deploys with everything else.

1. Keep the `calzos/` folder in the site root (next to `index.html`, `_headers` and `_redirects`).
2. **Headers:** the site-wide CSP in `_headers` is detached for `/calzos/*`, because CalzOS sets its own stricter-but-different policy in a `<meta>` tag. It needs to reach `api.open-meteo.com`, `geocoding-api.open-meteo.com`, `www.thesportsdb.com`, `awk.epgsky.com` (TV listings) and `raw.githubusercontent.com` (backup listings), and to show `blob:`/`https:` images for user photos. `X-Frame-Options: DENY` and the other site headers still apply.
3. **Redirect:** `/tv` → `/calzos/` (in `_redirects`).
4. Deploy as usual: either push to the Git repo connected to Pages (no build command; output directory = the site root), or upload the folder with Wrangler:
   ```bash
   npx wrangler pages deploy . --project-name calz88
   ```
5. Open `https://calz88.co.uk/calzos/` on the TV's browser (Silk on Fire TV, or any Chromium browser on Android TV), then press **Full screen**.

**Updating:** JS and CSS are cached for 5 minutes (`must-revalidate`), so a new deploy reaches TVs quickly without renaming files. Bump `js/version.js` with each release.

**Browser support:** current Chromium (including Fire TV Silk and Android TV WebView), Safari 16.4+, Firefox 115+. The stylesheet uses `color-mix()` and `:has()`.

---

## Data model

Stored in `localStorage` under `calzos:v1`; photos are stored in IndexedDB (`calzos` → `media`).

```jsonc
{
  "schema": 1,
  "device": {                       // this TV only, never synced over another TV
    "id": "tv_…", "name": "Living room", "slot": 1,
    "mode": "shared" | "custom",
    "inputs": [{ "id": "hdmi1", "name": "HDMI 1", "label": "Sky Q" }],
    "local": { "<profileId>": { "settings": {…}, "home": {…} } }   // only in custom mode
  },
  "activeProfileId": "pr_…",
  "order": ["pr_…"],
  "profiles": {
    "pr_…": {
      "id", "name", "color", "createdAt", "updatedAt", "rev",
      "settings": { "theme", "accent", "wallpaper", "hero": { "slides": […] }, "layout", "tileSize", "clock", "widgets", … },
      "home": { "items": [{ "kind": "app", "id": "netflix" }, { "kind": "folder", "id", "name", "items": [] }], "pinned": [], "hidden": [], "wide": [] },
      "custom": { "web_…": { "name", "url", "color" } },
      "renamed": {}, "tileArt": {}, "saved": [], "channels": [], "calendar": []
    }
  }
}
```

- Photos are referenced as `"media:<id>"`; a backup can include them as data URLs.
- Every profile carries `updatedAt` and `rev` so it can be merged per record.
- `migrate()` in `store.js` fills in new keys on load, so older saves keep working as features are added.

## Syncing four TVs

**Today:** on one TV go to **Settings › Backup & reset › Download** (or **Show text** on TVs without downloads), then use **Import** on the others. **Replace** copies everything except the TV's own name, number and inputs; **Merge** keeps the newest version of each profile.

**Later (optional server):** implement the `SyncAdapter` in `js/core/sync.js`:

```js
pull(sinceTs)  -> { profiles, deletedProfileIds, serverTime }
push({ deviceId, profiles, deletedProfileIds }) -> { ok, serverTime }
```

A Cloudflare Worker with a D1 table (`profiles(id, household, json, updated_at, rev)`) is enough. Use `mergeProfiles()` for last-writer-wins. `state.device` is never pulled, so each TV keeps its own inputs and, in custom mode, its own look. Pair TVs with a short household code; there is no need for accounts. Add the Worker's origin to `connect-src` in the CSP.

---

## Native launcher roadmap

The web version deliberately doesn't pretend to do what browsers can't. The UI checks `platform.capabilities` and labels everything, so the same code gains features when it runs inside a native wrapper.

**Phase 2: Android TV / Fire TV wrapper (recommended next step)**

1. A small Kotlin app with a Leanback `HOME` intent filter (`android.intent.category.HOME` + `LEANBACK_LAUNCHER`) and one full-screen `WebView` that loads the bundled CalzOS files from `assets/` (works offline) or from `calz88.co.uk/calzos/`.
2. Expose `window.CalzOSNative` with `addJavascriptInterface`, following the contract in `js/platform/native.js`:
   - `installedApps()`: `PackageManager.queryIntentActivities` for `LEANBACK_LAUNCHER`, returning labels and banners (real, legitimately installed app art).
   - `launchApp(pkg)`: `getLeanbackLaunchIntentForPackage(pkg)`, falling back to `getLaunchIntentForPackage(pkg)`.
   - `openSystemSettings()`: `Settings.ACTION_SETTINGS`.
   - `switchInput(id)`: `TvInputManager` and `TvContract.buildChannelUriForPassthroughInput()`, which only works on TVs whose firmware exposes HDMI inputs to apps. Fire TV sticks have no HDMI inputs to switch.
3. Map the remote's Menu key (`KEYCODE_MENU`) to the JS options action, and Back to `history.back()`.
4. Check the catalogue's package IDs on each TV with `adb shell pm list packages` (they're marked as candidates).

**Things the launcher should not do:** remove, disable or modify manufacturer firmware or system apps. On Fire TV, Amazon's own home screen can't be properly replaced; CalzOS would open as an app (and can be set as a favourite). On Google TV / Android TV, a third-party launcher can be chosen as the Home app on many models, but some manufacturers restrict this. CalzOS should never attempt workarounds beyond what the device officially allows.

**Phase 3:** sync server (above), live tuner channels via `TvContract` where available, local network device discovery (mDNS/DLNA) for Plex servers and casting targets, and per-TV parental controls.

---

## Third-party services

- **Open-Meteo**: weather and place search. Free, no key, no account. CalzOS sends only the coordinates of the place you pick.
- **Sky's TV guide** (`awk.epgsky.com`): TV listings, by default. Sky's public guide feed allows cross-origin requests, so each TV reads it directly: no server, no account, no GitHub. CalzOS asks only for the channels in your lineup (Sky service IDs in `js/data/channels.js`, checked against Sky's UK channel list and, for regional ITV1, against each region's local news), for yesterday, today and tomorrow, in batches of 20. That's about eight small requests, refreshed every 3 hours. Programme artwork comes from `images.metadata.sky.com`. This is an unofficial use of a public feed: Sky could change or close it without notice, which is why there's an automatic fallback.
- **Freeview-EPG** ([github.com/dp247/Freeview-EPG](https://github.com/dp247/Freeview-EPG)): the fallback, and an option in **Settings › Live TV guide**. A free XMLTV file (~20 MB) built twice a day, served from `raw.githubusercontent.com`, parsed in a Web Worker (`js/workers/xmltv.js`). It covers Freeview channels only. You can also point CalzOS at any other XMLTV file.
- **TheSportsDB**: fixtures and results. Uses the free public test key `123` by default, which is rate-limited and not a live-score feed; add your own key in **Settings › Widgets**.

App names are trademarks of their owners and are used only to label shortcuts. CalzOS isn't affiliated with or endorsed by any of these services.
