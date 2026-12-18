# Eureka! Chemistry — Store Release Guide

The game is one web bundle (`eureka.html`, `data.js`, `icons.js`, fonts, art, music)
wrapped with Capacitor 8 for Google Play and the App Store. `server.js` is only
needed for the optional online features (cloud sync, bug reports, web push).

| | |
|---|---|
| App ID / bundle ID | `com.artificerstudios.eureka` |
| Store name | Eureka! Chemistry |
| Home-screen name | Eureka! |
| Version | 1.0.0 (Android `versionCode 1`, iOS build `1`) |

## 1. Build the web bundle

```bash
npm install
EUREKA_API_URL=https://<your deployed server> npm run build:www
```

- `EUREKA_API_URL` is the https origin where `server.js` is deployed. It is baked
  into the app so the store builds can reach cloud sync and bug reports.
- Leave it unset and those two settings rows are hidden. The game is fully
  playable offline either way, so this is a safe way to ship a first build.
- The script fails if the page references a file that is not in the bundle.
- PowerShell: `$env:EUREKA_API_URL = 'https://...'; npm run build:www`

## 2. Android (Google Play)

Requires JDK 21 and the Android SDK.

```bash
npm run build:android          # build:www + cap sync android
cd android
./gradlew bundleRelease        # → app/build/outputs/bundle/release/app-release.aab
```

**Signing (once).** Create an upload key *outside the repo* and enrol in Play App Signing:

```bash
keytool -genkey -v -keystore ~/keys/eureka-upload.jks -alias eureka -keyalg RSA -keysize 2048 -validity 10000
jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore ~/keys/eureka-upload.jks app/build/outputs/bundle/release/app-release.aab eureka
```

Keystores and `keystore.properties` are gitignored. Back the key and its
passwords up somewhere off this machine — without them you cannot update the app.

**Check on a real phone before uploading:** the hardware Back button closes
dialogs and returns to the Lab (then leaves the app); the header clears the
status bar and the bottom nav clears the gesture bar; music stops when the app
goes to the background; dragging tiles out of a full (scrolling) tray works by
press-and-hold.

## 3. iOS (App Store) — on a Mac

Requires Xcode 26 or newer.

```bash
npm install
npm run build:ios              # build:www + cap sync ios
npx cap open ios
```

In Xcode: select the **App** target → Signing & Capabilities → pick your team →
Product → Archive → Distribute App → App Store Connect.

- **Never run `cap sync ios` on Windows and commit the result.** It writes
  Windows backslash paths into `ios/App/CapApp-SPM/Package.swift`, which will
  not compile on a Mac. (This was the state of the repo before; it is fixed.)
- The app is iPhone-only (`TARGETED_DEVICE_FAMILY = 1`) and portrait-only, so
  no iPad screenshots are needed. iPads run it in compatibility mode.
- `ITSAppUsesNonExemptEncryption` is set to false (HTTPS only), so there is no
  export-compliance question on upload.
- Not verified here (no Mac): that the project builds and launches. Capacitor 8
  uses the classic app lifecycle; if you build with an SDK newer than iOS 26,
  check Capacitor's release notes for UIScene support first.

## 4. Store listings

**Privacy policy URL:** `https://<your deployed server>/privacy` (the same page
ships inside the app under Settings). Confirm the contact email in
`privacy.html` before publishing.

**Category:** Education (secondary: Games → Puzzle/Trivia). Do **not** choose
Apple's Kids category or Google's "Designed for Families" unless you remove
cloud sync and bug reports — both programmes restrict any data leaving the device.

**Age rating.** Answer the questionnaires honestly; the Danger Zone covers
poisons, explosives, radiation and war history (no violence shown), and a few
facts mention alcohol and laughing gas. Expect roughly Apple 9+ / Google
Everyone 10+. It will not rate 4+.

**Data safety (Google) / App Privacy (Apple).** No ads, no analytics, no
tracking, no accounts. Data collected only when the player opts in, never
linked to identity, purpose "app functionality", encrypted in transit:

| What | When | Google type | Apple type |
|---|---|---|---|
| List of discovered items under a random 8-char code | Cloud Sync | App activity → Other actions | Gameplay Content |
| Typed report text | Bug report | App activity → Other user-generated content | Other User Content |
| App version, user agent, screen size | Bug report | App info & performance → Diagnostics | Other Diagnostic Data |

If you ship without `EUREKA_API_URL`, the app collects nothing at all.

**Assets still to make:** phone screenshots (Apple 6.9": 1320×2868; Google: at
least 2), Google feature graphic 1024×500. Store icon: `icons/icon-512x512.png`
(Google); Apple takes it from the build.

**Short description:** Discover elements, combine molecules, and learn chemistry through play!

**Full description:**

```
Eureka! Chemistry is a hands-on discovery game. Start with hydrogen, oxygen,
carbon and nitrogen, combine them on your lab bench, and work your way across
the periodic table.

- 270 things to discover: 75 elements plus molecules, compounds and materials
- A real science fact, with a sense of humour, for every discovery
- The Danger Zone: learn why some chemicals demand respect
- Dr. Rocket, your lab assistant, with hints when you are stuck
- Flash cards and two quiz games built from the elements you have found
- Works offline. No ads. No in-app purchases. No account.
```

**App Review notes (Apple):** "Educational chemistry game. Fully playable
offline with no account. Tap an element in the tray to place it, drag one onto
another to combine. Cloud Sync (Settings) is optional and anonymous."

## 5. Updating

1. Bump the version in three places: `APP_VERSION` in `eureka.html`,
   `versionCode` + `versionName` in `android/app/build.gradle`, and
   Version/Build in Xcode. `versionCode` and the iOS build number must go up on
   every upload.
2. `npm run build:android` / `npm run build:ios`, then build and upload as above.

Icons and splash screens were generated from `images/Dr. Rocket.png` (source
art — it is deliberately not copied into the app bundle).
