# Strava Segment Data

[![Checks](https://github.com/artemiuss/Strava-Segment-Data/actions/workflows/checks.yml/badge.svg)](https://github.com/artemiuss/Strava-Segment-Data/actions/workflows/checks.yml)
[![Release](https://img.shields.io/github/v/release/artemiuss/Strava-Segment-Data)](https://github.com/artemiuss/Strava-Segment-Data/releases/latest)

See who created a Strava segment and when. This Chrome extension adds a small **Segment info** button to the bottom right of the segment page.

<p>
  <img src="docs/button.png" width="249" alt="Collapsed Segment info button" align="top">
  <img src="docs/card.png" width="370" alt="Expanded card with a link to the creator, a local creation date and time, and a Copy details button" align="top">
</p>

*Screenshots from Chromium using fictional test data.*

## Install

1. Download `strava-segment-data-<version>.zip` from the [latest release](https://github.com/artemiuss/Strava-Segment-Data/releases/latest). Extract it to a folder you plan to keep.
2. Open `chrome://extensions` in Chrome 116 or newer and enable **Developer mode**.
3. Select **Load unpacked** and choose the extracted folder containing `manifest.json`.
4. Sign in to Strava and open or reload a segment page such as `https://www.strava.com/segments/12345`.

To update, replace the contents of the same folder with the new release, click **Reload** on the extension card and refresh open segment pages.

## Use

- Click **Segment info** to load the creator and creation time. Times use your browser’s locale and time zone.
- Select the creator to open their profile in a new tab. If Strava only provides an athlete ID, the link still works.
- **Copy details** copies the clean segment URL, the available creator information and the creation time with its time zone.
- Collapse the card with the down arrow or **Esc** while it has focus. Reopening it reuses the result. Use **Refresh** to fetch new data. If a temporary error interrupts a refresh, the card labels the previous result and keeps it available to copy.

## Privacy and limitations

The extension runs on `https://www.strava.com/segments/*` and shows the button on numeric segment pages. Clicking the button requests segment history and, when an athlete ID is available, the athlete page using your existing Strava session. Profile photos may load from Strava’s image CDN. The extension has no analytics, background worker or persistent storage. It writes to the clipboard only when you click **Copy details**.

This independent project uses unofficial Strava web endpoints. Changes to the site or profile visibility can limit the information shown. A missing profile leaves the creation date intact. If you see a sign-in message, sign in and retry. If Strava limits requests, wait a few minutes before retrying.

## Development

Use Node.js 22 and npm. The packaging script also uses Bash, `zip`, `unzip` and `sha256sum`.

```sh
npm ci
npx playwright install --with-deps --no-shell chromium
npm test
npm run package
```

The tests load the unpacked extension in Chromium. Playwright intercepts the page, history, profile and image requests, so the suite needs no Strava credentials. Set `SCREENSHOT_DIR=docs` when running the tests to update the screenshots.

The build produces a ZIP and a SHA-256 checksum in `dist/`. GitHub Actions extracts the ZIP and runs the same browser tests against its contents. Only a signed-in check on a real segment can confirm Strava’s current response format.

[Release history](CHANGELOG.md)
