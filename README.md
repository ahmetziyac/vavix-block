# Vavix Block — Anti Anti-AdBlock + Comprehensive Ad/Tracker Blocker

A Manifest V3 Chrome extension that does two jobs at once:

1. **Comprehensive blocking** — **26,287 network rules** compiled from EasyList, EasyPrivacy, uBlock Filters, a Turkish list, Peter Lowe, Badware/URLhaus, Annoyances (cookies, social, notifications, widgets) and AdGuard Spyware-URL: ads, trackers, pop-unders, social widgets, push-notification prompts and cookie consent banners (CMPs) are blocked, and tracking parameters are stripped from URLs.
2. **Anti anti-adblock** — neutralizes the "blocker detected → show a wall" mechanism sites use, and removes "AdBlock Detected" / "Reklam Engelleyici Tespit Edildi" walls. Works fine alongside DNS-based blockers.

## Install (Chrome / Edge / Brave)

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this folder (the one containing `manifest.json`).
4. **Vavix Block** appears in your toolbar — pin it if you like.

> Requires Chrome 118+. If a page was already showing a "Refresh" prompt before you installed, reload it once.

## How it works (9 layers)

| Layer | File | What it does |
|---|---|---|
| 1. Filter lists | `lists/*.json` | uBlock Origin Lite's official MV3 compilations: easylist, easyprivacy, annoyances (cookies/overlays/social/notifications/others/widgets), ublock-filters, tur, pgl, ublock-badware, urlhaus, adguard-spyware-url (strips tracking params from URLs). |
| 2. Detection-proof redirects | `rules.json` | Requests to ~72 known ad/detection servers are redirected to neutral resources — the "ads.js failed to load → blocker present!" check *succeeds* instead. Priority 11-12 beats list blocks (10). |
| 3. In-page network patch | `inject.js` | Runs in the page's own context (MAIN world): `fetch()` and `XMLHttpRequest` are wrapped so detection URLs get fake 200 responses. |
| 4. Cosmetic hiding | `background.js` + `lists/cosmetic/` | uBOL generic + per-site specific element-hiding CSS injected via `chrome.scripting.insertCSS` (USER origin) — thousands of host-specific rules via binary-search hostname matching. Ad-bait elements are re-shown at 1px *after* the cosmetics so detection baits stay visible. |
| 5. First-party banner hunter | `content.js` | Banner ads served from a site's *own* domain can't be caught by filter lists; the shortener/gambling link + banner-sized-image pattern is scored and hidden, and its redirect is cut. |
| 6. Bait elements | `content.js` | Sites check hidden `.adsbox`-style divs for `offsetHeight === 0`; baits are kept 1px visible. Containers holding real players are exempt. |
| 7. Global variables | `inject.js` | `window.canRunAds`, `adblockDetected` and friends always report "ads allowed". |
| 8. Cookie banners (CMP) | `content.js` | CMP banners are hidden both via CMP-specific CSS roots and a JS sweep (only fixed overlays); scroll locks are released. |
| 9. Wall cleanup | `content.js` | If a warning popup still appears, its text is matched in 11+ languages, the box and its backdrop are removed, and re-added ones are caught by a MutationObserver. |

Extras: pop-under networks can't open background tabs; `neutered.js` + `web_accessible_resources/` provide uBO's harmless stubs (GPT, adsbygoogle, apstag, nofab…) so redirected ad scripts never throw.

## Video & pre-roll ads

- **Pre-roll killer** (`content.js`): VAST-style players (streamcorecdn etc.) play ads through the main `<video>` element — ads are detected by short duration + ad markers, muted instantly and seeked to the end at second 0 (countdown never waited for). If the player fights back, playback is 16x'd; when the movie starts, mute/speed are restored.
- **YouTube**: player data pruning (`ytInitialPlayerResponse` trap + `JSON.parse` patch), ad telemetry endpoints blocked, skip buttons auto-clicked, the "Ad blockers are not allowed on YouTube" dialog auto-removed, and Google's consent wall auto-rejected ("Reject all").
- Google's "before you continue" consent wall is dismissed automatically — no cookies accepted.

## Social feed ads (Facebook / Instagram / X / Reddit / LinkedIn / TikTok)

1. Cosmetic CSS for each platform's promoted-content markers.
2. JS sweep matches "Sponsored / Sponsorlu / Promoted / Reklam…" in aria-labels or leaf spans and hides the feed item — language-independent exact match, re-scanned on infinite scroll.

## The popup

- **Shield dial** — protection status at a glance; the arc ignites when on.
- **This site** — per-site switch with a live "removed in this tab" counter.
- **Protection on all sites** — the master switch.
- **Reload page** — one click to apply changes.
- **Allowed sites** — sites you've disabled, one click to re-enable.
- UI is localized in **30 languages** (RTL included) via `chrome.i18n`; badge counts blocked popups per tab.
- **Self-healing**: on browser start and every extension update, stale `data-aab-hidden` elements left by older versions in long-lived SPA tabs (Gmail etc.) are automatically reverted.

## Troubleshooting

**Videos/popups broken on a site:** reload the extension (`chrome://extensions` → ↻), then Ctrl+F5 the page. If it's still off, turn **This site** off in the popup — that fully disables all layers for the site — and file an issue with the site name.

**Full screen shows black while audio plays:** the fullscreen video guard now reverts anything hiding the player within a second.

**Ads still visible:** if the badge counter is climbing, the extension is working and that banner uses a new pattern — open an issue with the site and the banner's class name.

## Development

```
node tools/make_i18n.js        # (re)generate the 30 locales
node tools/validate.js        # manifest, rulesets, icons, syntax
node tools/test_rules.js      # DNR regex patterns
node tools/test_cosmetics.js  # cosmetic hostname matching
node tools/test_content_load.js
node tools/build_rules.js     # recompile lists from tools/list_src
node tools/build_cosmetics.js
powershell -File tools/gen_icons.ps1          # regenerate icons from tools/logo_src.png
node tools/make_release.js    # build dist/vavix-block-vX.Y.Z.zip for the store
```

CI (`.github/workflows/ci.yml`) runs the test suite on every push. No dependencies — Node 20+ and a Chromium 118+ browser are enough.

## Publishing to the Chrome Web Store

1. `node tools/make_release.js` → `dist/vavix-block-vX.Y.Z.zip` (runtime files only, manifest at zip root, all locales + rulesets verified).
2. Upload the zip at [chrome.google.com/webstore/devconsole](https://chrome.google.com/webstore/devconsole) ("New item").
3. Listing: category *Privacy & Security*, screenshots 1280×800 + promo tile 440×280, link this repository as the source code.
4. Privacy tab: single purpose — "block ads, trackers and cookie banners on visited sites and remove anti-adblock walls; no data is collected; all filtering happens on-device." Permission rationale examples are in `CONTRIBUTING.md`.

## Files

```
manifest.json   → MV3 manifest (Chrome 118+; 15 rulesets + scripting)
rules.json      → 72 detection/redirect rules (priority 11-12)
lists/          → 26,287 network rules (uBOL MV3 compilations)
lists/cosmetic/ → uBOL element-hiding data: generic CSS + 44k host-specific rules
inject.js       → MAIN world: fetch/XHR patch + global variables
content.js      → wall cleanup + CMP hiding + banner hunter + bait CSS + pre-roll killer
background.js   → badge counter + switch sync + cosmetic CSS injection + stale-heal
neutered.js     → safe stubs (Proxy-based) for redirected ad scripts
web_accessible_resources/ → uBO neutral resources
popup.html/js   → the popup UI (30 languages, RTL)
icons/          → golden V medal icons (gen_icons.ps1)
tools/          → build/verify/test/release scripts
```

## Licenses & attribution

This project is licensed under **GPL-3.0** (see `LICENSE`).

| Component | Source | License |
|---|---|---|
| EasyList, EasyPrivacy, Annoyances | uBlock Origin Lite MV3 compilations | CC BY-SA 4.0 |
| uBlock Filters | uBlock Origin Lite | GPL-3.0 |
| Turkish list (tur) | uBlock Origin Lite | same as uBOL |
| AdGuard Spyware-URL | AdguardFilters | see source repo |
| URLhaus badware | abuse.ch URLhaus | see abuse.ch terms |
| Peter Lowe's ad servers | pgl.yoyo.org | CC BY-SA 3.0 |
| Neutral resources (stubs) | uBOL `web_accessible_resources` | same as uBOL (GPL-3.0) |
| Anti-anti-adblock layers, UI, build tooling | this project | GPL-3.0 |

Filter data keeps its upstream licenses; lists are compiled from `tools/list_src/` with `tools/build_rules.js` / `tools/build_cosmetics.js`.

## Bot-detection compatibility

Heavily protected sites (Cloudflare, DataDome, PerimeterX…) verify browser function integrity. Every patch in `inject.js` is wrapped in a `Proxy`, so `fetch.name`, `fetch.toString()` and friends still return native-looking values; XHR state is tracked in a `WeakMap` instead of writing to instances, and global flags are Symbol-keyed.

## A note on responsibility

Many sites survive on ads. If a site you visit regularly is usable with the blocker, consider adding it to **Allowed sites** to support its creators. 🙂
