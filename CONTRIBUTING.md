# Contributing to Vavix Block

Thanks for your interest! Please read this file before opening a PR.

## Development setup

- Any machine with Node.js 20+ and a Chromium 118+ browser. No dependencies.
- Clone the repo, then load the folder in `chrome://extensions` →
  **Developer mode** → **Load unpacked**.

## Before making changes

All tests must be green:

```
node tools/validate.js          # manifest, rulesets, icons, syntax
node tools/test_rules.js        # DNR regex patterns
node tools/test_cosmetics.js    # cosmetic hostname matching
node tools/test_content_load.js # content/inject/popup/background load
node tools/make_i18n.js         # 30-locale integrity
```

CI runs these automatically on every push and pull request.

## Where to change what

| Goal | Where |
|---|---|
| Add a detection/wall phrase | `content.js` → `PHRASES` |
| Hide a site's ads (CSS) | `tools/list_src/…` sources → `node tools/build_cosmetics.js` |
| Network blocking rules (DNR) | `tools/list_src/…` → `node tools/build_rules.js`, or `rules.json` for custom rules |
| Neutral redirect targets | `rules.json` + `neutered.js` (stub) |
| UI strings (30 languages) | the translation table in `tools/make_i18n.js` → `node tools/make_i18n.js` |
| Icons | `tools/logo_src.png` → `powershell -File tools/gen_icons.ps1` |
| Store package | `node tools/make_release.js` (Windows/PowerShell for zipping) |

## Ground rules

1. **Evidence-based changes:** include which site was broken and, ideally, a
   screenshot. Don't break the false-positive guards covered by `tools/test_*`.
2. **No personal data** in commits (email contents, account names, etc.).
3. **License:** contributions are accepted under the project's license
   (GPL-3.0); opening a PR means you agree to those terms.
4. Bump `manifest.json`'s version only as part of a release.

Permission rationale templates (useful for the Chrome Web Store privacy tab):

- `<all_urls>`: "The blocker must see page requests on every site to filter
  ads and trackers — the same permission model as uBlock Origin Lite. No page
  content is sent anywhere."
- `declarativeNetRequest`: "Filter lists (EasyList etc.) are enforced through
  Chrome's declarativeNetRequest API — compiled, privacy-preserving request
  filtering without interception."
- `scripting`: "Injects cosmetic element-hiding CSS into the current page."
- `storage`: "Stores the user's per-site on/off preferences locally. Nothing is
  synced or uploaded."
