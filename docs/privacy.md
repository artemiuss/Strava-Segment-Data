# Privacy policy

*Strava Segment Data, version 1.3.0 and later. Last updated December 29, 2026.*

Strava Segment Data is a browser extension that shows who created a Strava segment and when, on the segment's page. This policy describes the data it handles. The extension collects no data for its developer and shares none with third parties.

## What the extension reads

The extension runs only on `https://www.strava.com/segments/*` pages. It does nothing until you select **Segment info**. Then it requests two pages from `www.strava.com` with your existing Strava session, as the Strava page itself would:

1. The segment's history record, to read the creator's athlete ID and the creation time.
2. The creator's profile page, to read their display name and the address of their profile photo. If Strava redirects the profile, as it does for pro athletes on its public pages, the extension requests `/pros/<id>` instead.

If the creator has a profile photo, your browser then loads it from Strava's servers (`www.strava.com`, `dgalywyr863hv.cloudfront.net` or `d3nn82uaxijpm6.cloudfront.net`) without sending the page address. Photos from any other address are ignored.

The extension reads only the fields it shows. It doesn't read your cookies, password or any other account data.

## What happens to the data

- It is shown on the page and kept in memory until you leave or close the page.
- It is not stored. The extension uses no extension storage, cookies, local storage or databases.
- It is not sent anywhere else. There is no developer server, analytics, advertising, tracking or error reporting.
- The extension writes the segment link, creator and creation time to the clipboard only when you select **Copy details**. It never reads the clipboard.
- When something fails, the extension writes a short note to the browser's developer console, such as an HTTP status or the field names of a response. These notes never include names, IDs or dates, and they stay on your computer.

## Permissions

The extension asks for no permissions beyond running its script on Strava segment pages. It has no background process, and all its code is included in the package. It loads no remote code.

## Third parties

The requests go to Strava under your account, so Strava's own [privacy policy](https://www.strava.com/legal/privacy) applies to them. Strava Segment Data is an independent project. It isn't affiliated with, endorsed or sponsored by Strava, Inc.

## Changes and contact

Changes to this policy are published in this file with a new date. Report questions or problems in the project's [GitHub issues](https://github.com/artemiuss/Strava-Segment-Data/issues).
