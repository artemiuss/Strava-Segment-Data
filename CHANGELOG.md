# Changelog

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
