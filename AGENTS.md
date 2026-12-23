# Then — Project Guide for Coding Agents

**Then** is a 100% offline, zero-permission, ad-free Android time calculator built for 12-hour AM/PM clarity and zero mental arithmetic.

## Core Requirements

Do not break these without explicit confirmation:

1. **12-hour time with AM/PM everywhere visible** (except the explicit `Convert → 24-Hour` translator). Never force mental 24-hour conversions.
2. **Zero mental arithmetic.** Always surface day rollovers (`same day`, `next day`, `previous day`, `2 days later`, etc.) and unobtrusive `midnight` / `noon` / `after midnight` / `after noon` cues alongside `12` (never replacing the number `12`).
3. **No ads, no analytics, no external libraries or remote fonts.** Everything is self-contained inline HTML/CSS/JS using system fonts.
4. **Zero Android permissions.** `AndroidManifest.xml` must never declare `INTERNET` or any other permission; Android itself enforces offline-only behavior.
5. **Default `+`/`−` steppers move by 1**, with customizable step sizes available in Settings (`1m / 5m / 10m / 15m` and `1h / 2h / 3h / 6h`).
6. **Clean OLED Carbon dark mode** (`#000000` background) with full-height phone ergonomics and automatic **Dynamic Gboard Compact Mode** when the soft keyboard opens.

## Architecture

- `app/src/main/assets/index.html` — complete UI, styling, persistence (`localStorage`), and calculation logic for all four modes (`Then`, `Between`, `Totals`, `Convert`), context-aware `i` guides, and Settings.
- `app/src/main/java/app/then/timeahead/MainActivity.java` — minimal Android `Activity` hosting a full-bleed `WebView` with Android 11+/15+ system bar/cutout/IME inset handling (`window.__setKeyboardOpen`) and a zero-permission native clipboard bridge (`ThenNative.copyText`).
- `app/src/main/AndroidManifest.xml` — zero-permission manifest (`singleTop`, `adjustResize`, `configChanges` including `density`).
- `app/src/main/res/` — OLED Carbon adaptive vector launcher icon (`mipmap-anydpi-v26/ic_launcher.xml`, `drawable/ic_launcher_*.xml`) plus fallback PNG mipmaps.
- `app/build.gradle.kts` — standard Gradle build (`namespace = "app.then.timeahead"`, `minSdk = 21`, `compileSdk = 35`, `targetSdk = 35`, zero external dependencies).
- `tests/verify.mjs` — Playwright end-to-end verification suite testing real browser math, all four modes, Arizona Time winter/summer DST sync, zero external network requests, phone layouts (`320px–480px`, `135%` font scale), and Gboard compact mode directly against `app/src/main/assets/index.html`.
- `.github/workflows/build-apk.yml` — runs `npm test`, builds the signed release APK, enforces zero permissions via `aapt2 dump permissions`, verifies the signature via `apksigner verify`, and publishes signed APKs to GitHub Releases.

## Signing & Releases

- Release signing credentials are kept strictly outside the repository and injected via environment variables (`KEYSTORE_FILE`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`) or GitHub Actions secrets.
- Never commit `.apk`, `.aab`, `.p12`, `.jks`, or `.keystore` files.
- Always increment `versionCode` for new releases so Android installs updates cleanly in place.

## Testing Expectations

For any change:
- Run `npm test` (Playwright against the real `app/src/main/assets/index.html`).
- Confirm all buttons remain visible and tappable across `320px–480px`, `135%` font scale, and Gboard compact mode.
- Confirm `aapt2 dump permissions` reports zero permissions on the built APK.
- Avoid `el.select()` on numeric input focus (which triggers Android's floating Cut/Copy/Paste toolbar); use the placeholder clear-on-focus pattern instead.
