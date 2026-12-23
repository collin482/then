# Then

> **Download for Android:** [**Get the Latest Signed APK →**](https://github.com/collin482/then/releases/latest)

**Then** is a clean, 100% offline, ad-free OLED dark-mode Android time calculator built for 12-hour AM/PM clarity—no mental rollover math past 60 minutes, 60 seconds, 12 o'clock, or midnight.

> **Note — Personal Project Shared As-Is:** I built **Then** for my own everyday use as a vibe-coded, AI-assisted project (built with Antigravity / Gemini, originally started with Claude). I'm putting it out here publicly under the 0BSD license in case anyone else finds it handy, strictly **as-is**—I'm not a full-time app maintainer and generally won't be responding to bug reports or feature requests. Feel free to fork it and make it your own!

---

## Installing on Android

Because **Then** is distributed directly from GitHub Releases rather than the Play Store:

1. Tap [**Get the Latest Signed APK →**](https://github.com/collin482/then/releases/latest) on your Android phone.
2. Under **Assets**, tap the `Then-v….apk` file to download it.
3. Open the downloaded file to install. If Android asks, allow your browser to **"Install unknown apps"** (a standard one-time Android prompt for apps outside the Play Store).
   - Future updates signed with the same release key install smoothly right on top without losing your settings.

---

## What It Does

Four plain-English modes in a simple bottom bar—each with a built-in **`i`** guide right in the top corner:

- **Then** — *"What time will it be?"*
  Add or subtract hours and minutes from any 12-hour time, track the live clock minute by minute, chain multiple steps with **`+ Next step →`** (with a full multi-line step log), clear duration in one tap, and tap the Result to copy.
- **Between** — *"How long between two times?"*
  Find the exact hours and minutes between `From` and `To` (automatically handles overnight/midnight spans) with an optional **`Split evenly ÷`** divider.
- **Totals** — *"Add up minutes & seconds"*
  Add up durations across the 59-second barrier, multiply repeating intervals (`Repeat N times`), stack multiple items in a list, and see what clock time you'll finish if starting now.
- **Convert** — *"Translate time formats"*
  - **24-Hour:** Translate `00:00–23:59` into normal 12-hour AM/PM time.
  - **Decimals:** Convert decimal hours (`2.4 hrs → 2 hr 24 min`) or raw minutes (`148 min → 2 hr 28 min`).
  - **Time Zone:** 100% offline timezone converter with automatic Daylight Saving Time, live offset badges, **`⇄ Swap`** direction toggle, live *"Right now in [Zone]"* readout, and an automatic **Arizona Time** winter/summer sync indicator for users in Arizona.

### Everyday Ergonomics
- **Noon & Midnight learning cues:** Whenever a time hits the `12` o'clock hour, `AM`/`PM` and the Result note gently show `midnight`, `noon`, `after midnight`, or `after noon` alongside `12` (never replacing `12`), and vanish for hours `1–11`.
- **True OLED Carbon dark mode** (`#000000` background) with automatic **Dynamic Keyboard Compact Mode** so your live Result and inputs stay visible together while typing.
- **Customizable `+`/`−` step sizes** via the top-right **`⚙`** Settings menu, with automatic local state saving when you switch apps.

---

## Privacy & Offline Guarantee

- **Zero Android permissions:** `AndroidManifest.xml` declares **no permissions at all**—not even `INTERNET`. Android itself blocks network access, verified automatically on every build with `aapt2 dump permissions`.
- **No ads, no trackers, no third-party SDKs.**

## Building From Source

Requires **JDK 17**, **Gradle 8.9**, and **Android SDK (API 35)**:

```bash
npm install
npx playwright install chromium
npm test
gradle :app:assembleDebug
```

## License

Released under the [0BSD (Zero-Clause BSD) License](LICENSE)—free to use, modify, and share with no attribution required.
