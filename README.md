# Strava Segment Data

[![Checks](https://github.com/artemiuss/Strava-Segment-Data/actions/workflows/checks.yml/badge.svg)](https://github.com/artemiuss/Strava-Segment-Data/actions/workflows/checks.yml)
[![Release](https://img.shields.io/github/v/release/artemiuss/Strava-Segment-Data)](https://github.com/artemiuss/Strava-Segment-Data/releases/latest)

See who created a Strava segment and when. This Chrome extension adds a small **Segment info** button to the bottom right of the segment page.

<img src="docs/button.png" width="237" alt="Collapsed Segment info button">

<p>
  <img src="docs/card.png" width="376" alt="Card with the creator linked to their profile, the local creation date and time, and a Copy details button">
  <img src="docs/card-dark.png" width="376" alt="The same card in dark mode">
</p>

*Screenshots from Chromium using fictional test data.*

## Install

1. Download `strava-segment-data-<version>.zip` from the [latest release](https://github.com/artemiuss/Strava-Segment-Data/releases/latest). Extract it to a folder you plan to keep.
2. Open `chrome://extensions` in Chrome 116 or newer and turn on **Developer mode**.
3. Select **Load unpacked** and choose the extracted folder containing `manifest.json`.
4. Sign in to Strava and open or reload a segment page such as `https://www.strava.com/segments/12345`.

To update, replace the contents of the same folder with the new release, select **Reload** on the extension card and refresh open segment pages.

## Use

- Select **Segment info** to load the creator and creation time. The time appears in your browser's language and time zone, followed by how long ago that was. Hover over it for the UTC time.
- Select the creator to open their profile in a new tab. If Strava only provides an athlete ID, the link still works.
- **Copy details** copies the clean segment URL, the creator with a profile link, and the creation time with your time zone and in UTC.
- Collapse the card with the down arrow or **Esc** while it has focus. Reopening it reuses the result. Use **Refresh** to fetch new data. If a temporary error interrupts a refresh, the card marks the result as the previous one and keeps it available to copy.
- If Strava limits requests, **Try again** and **Refresh** pause for as long as Strava asks, one minute by default, with a countdown. Until the page reloads, the pause also applies to other segments opened in the tab.
- The card follows Chrome's language (English or Russian) and your system's dark mode. It works with the keyboard, screen readers and high-contrast mode.

## Privacy and limitations

The extension runs on `https://www.strava.com/segments/*` and shows the button on numeric segment pages. Selecting the button requests the segment's history and, when an athlete ID is available, the creator's profile page using your existing Strava session. If Strava redirects the profile, as its public pages do for pro athletes, the extension requests `/pros/<id>` instead. Profile photos load from Strava's image servers. The extension has no analytics, background worker or storage. It writes to the clipboard only when you select **Copy details**. Read the full [privacy policy](docs/privacy.md).

This independent project uses unofficial Strava web pages. It isn't affiliated with Strava. Changes to the site or profile visibility can limit the information shown. A missing profile leaves the creation date intact. If you see a sign-in message, sign in and retry. When something fails, the browser's developer console shows a note starting with `[Strava Segment Data]`, with the HTTP status or field names but no personal data.

## Development

Use Node.js 22 and npm. The packaging script also uses Bash, `zip`, `unzip` and `sha256sum`.

```sh
npm ci
npx playwright install --with-deps --no-shell chromium
npm test
npm run package
npm run screenshots
```

The tests load the unpacked extension in Chromium. Playwright intercepts the page, history, profile and image requests, so the suite needs no Strava credentials. It covers keyboard use, a strict page CSP with Trusted Types, a blocked Clipboard API and the Russian interface. Node tests check date parsing, the manifest and the translations without a browser.

`npm run package` builds a ZIP and a SHA-256 checksum in `dist/`. GitHub Actions extracts the ZIP and runs the same tests against its contents. `npm run screenshots` renders the README images, the [Chrome Web Store assets](docs/store/listing.md) and `icons/128.png` from the extension. Add `--states <folder>` to also render every state of the card for review.

Only a signed-in check on a real segment can confirm Strava's current response format. Follow the [manual test](docs/manual-test.md).

[Release history](CHANGELOG.md)
