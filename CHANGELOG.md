# Changelog

## 1.3.0

- Keep a known creator name and photo when a refresh can't reload the creator's profile. Previously a timeout, network error or rate limit replaced the name with *Athlete #ID* and removed it from the copied details.
- Show the names of pro athletes. Strava redirects their profiles to `/pros/<id>`, which the card used to treat as a sign-in problem.
- Read creator names from Strava's current profile page layout as well as the classic one.
- Accept creation times with a space instead of `T`, without a time zone, or as Unix time, as version 1.1 did. Dates before 2008 or in the future show as unavailable.
- After a rate limit, pause **Try again** and **Refresh** for as long as Strava asks, one minute by default, with a countdown. The pause also covers other segments opened in the same tab.
- Copy details through a fallback when a page blocks the Clipboard API. The copied text now includes the creation time in UTC and uses plain spaces.
- Show the creation time with its time zone and how long ago it was. Hovering over it shows the UTC time.
- Show the card in Russian when Chrome uses Russian.
- Add dark mode, high-contrast support, loading placeholders and color-coded messages. Hide the card when printing.
- Improve accessibility: focus outlines now have at least 3:1 contrast, screen readers announce results and copy feedback, and the creator link says it opens in a new tab.
- Use a 128 px icon with the padding the Chrome Web Store asks for.
- Add a manual test for a signed-in session, a privacy policy and Chrome Web Store listing materials.

## 1.2.1

- Keep the previous details and copy action after a temporary refresh failure. A message identifies the displayed result as the previous one.
- Clear the previous details when segment history requires sign-in or the segment becomes inaccessible.
- Reject impossible calendar dates such as February 31 instead of showing a different day.

## 1.2.0

First packaged GitHub release, following the unpacked extension version 1.1.

- Open a compact creator card on demand, refresh it and collapse it with **Esc**.
- Copy the segment URL, creator link and local creation time with the time zone.
- Keep the creation date visible when a creator profile fails to load. Show initials when an image is unavailable.
- Handle expired sessions, rate limits, incomplete data and navigation between segments.
- Remove the background worker, broad host access and the `tabs`, `activeTab`, `scripting` and `storage` permissions.
- Add Chromium tests, screenshots and a ZIP package with a SHA-256 checksum.
