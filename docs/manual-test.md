# Manual test with a Strava account

The automated tests replay Strava's responses as they are expected to look. Only a signed-in session can confirm them. The whole check takes about 20 minutes. Work in your usual Chrome profile, where you're already signed in to Strava.

## Set up

1. Build the release and extract it into the folder Chrome loads the extension from. On WSL with Chrome on Windows, use a Windows folder, for example under `/mnt/c/Users/<you>/`:

   ```sh
   npm ci && npm run package
   unzip -o dist/strava-segment-data-1.3.0.zip -d /mnt/c/Users/<you>/strava-segment-data
   ```

2. Open `chrome://extensions`, turn on **Developer mode**, select **Load unpacked** and choose the extracted folder. If 1.2.1 is installed from another folder, turn it off so that only one card appears.
3. Reload open Strava tabs. Content scripts don't reach tabs opened before the update.
4. Open DevTools (F12) on the Strava tab. In **Console**, type `Strava Segment Data` in the filter box. The extension logs failures there without names or IDs.

Throughout, note anything that looks wrong and take a screenshot of the card.

## 1. Navigation (most important)

The script loads when Chrome opens a `/segments/<id>` page. If Strava switches to a segment page without a full page load, the button doesn't appear. Check each path, and if the button is missing, reload the page. If it then appears, write down which path failed.

- [ ] Open a segment page from the address bar. The **Segment info** button appears at the bottom right.
- [ ] From one of your activities, select a segment name in the segment list.
- [ ] From **Dashboard → Segments → Starred**, or your profile, open a starred segment.
- [ ] From **Explore → Segment Explore** (`/segments/explore`), open a segment from the list or the map.
- [ ] From a route page that lists segments, open one.
- [ ] Open a segment, then go **Back** and **Forward** between two segments. The card resets for each segment.

## 2. Response format

On any segment page, paste this into the DevTools console. Chrome may ask you to type `allow pasting` first. The snippet sends the same two requests as the extension. It prints only status codes, field names, formats and yes/no answers, plus an error message if a request fails, so the result is safe to share. Copy the table into your report.

```js
(async () => {
  const shape = v => typeof v === 'string' ? v.slice(0, 40).replace(/\d/g, '9').replace(/\p{L}/gu, 'a') : typeof v;
  const keys = v => v && typeof v === 'object' ? Object.keys(v).sort().join(', ') : String(v);
  const get = (path, type) => fetch(path, { credentials: 'same-origin', redirect: 'manual', cache: 'no-store',
    headers: { Accept: type } });
  const status = response => response.type === 'opaqueredirect' ? 'redirect' : response.status;
  const id = location.pathname.match(/^\/segments\/(\d+)/)?.[1];
  const out = {};
  try {
    const history = await get(`/athlete/segments/${id}/history`, 'application/json');
    out.historyStatus = status(history);
    out.historyType = history.headers.get('content-type');
    const data = await history.json().catch(() => null);
    out.payloadKeys = keys(data);
    out.segmentKeys = keys(data?.segment);
    out.createdAt = shape(data?.segment?.created_at);
    out.createdById = typeof data?.segment?.created_by_id;
    out.nameFields = [...new Set(JSON.stringify(data ?? {}).match(/"\w*(name|athlete)\w*":/gi) ?? [])].join(' ') || 'none';
    const athlete = data?.segment?.created_by_id;
    if (athlete) {
      await new Promise(done => setTimeout(done, 1000));
      let page = await get(`/athletes/${athlete}`, 'text/html');
      out.profileStatus = status(page);
      if (page.type === 'opaqueredirect') {
        page = await get(`/pros/${athlete}`, 'text/html');
        out.proStatus = status(page);
      }
      if (page.ok) {
        const doc = new DOMParser().parseFromString(await page.text(), 'text/html');
        const next = (() => { try { return JSON.parse(doc.getElementById('__NEXT_DATA__')?.textContent); } catch { return null; } })();
        out.classicName = Boolean(doc.querySelector('h1.athlete-name, h1[data-testid="athlete-name"]'));
        out.schemaPerson = [...doc.querySelectorAll('script[type="application/ld+json"]')].some(s => /"Person"/.test(s.textContent));
        out.nextAthlete = keys(next?.props?.pageProps?.athlete);
        out.ogImageIsPhoto = /\/pictures\/athletes\//.test(doc.querySelector('meta[property="og:image"]')?.content ?? '');
      }
    }
  } catch (error) {
    out.error = error.name + ': ' + error.message;
  } finally {
    console.table(out);
  }
})();
```

What the results mean:

| Field | Expected | If different |
|---|---|---|
| `historyStatus` | `200` | `redirect` means the session wasn't used. Report it. |
| `createdAt` | `9999-99-99a99:99:99a` or similar | Any other shape: the date may show as *Unavailable*. |
| `createdById` | `number` or `string` | `undefined`: the creator can't be shown. |
| `nameFields` | Field names only, such as the segment's own `"name":` | A field such as `"created_by_name":` could make the profile request unnecessary. |
| `profileStatus` | `200` | `redirect`: the creator may be a pro athlete. The snippet then tries `/pros/…` and adds `proStatus`. With `proStatus` `200` and a name found below, pro creators work. |
| `classicName`, `schemaPerson`, `nextAthlete` | At least one is `true` or lists fields | All `false` or `undefined`: names will show as *Athlete #…*. |
| `error` | Absent | The snippet stopped early. Report the message. |

## 3. Main flow

- [ ] Select **Segment info**. The card shows a loading line, then the creator and the creation date.
- [ ] The creator's name and photo (or initials) match the profile that opens when you select the name. The profile opens in a new tab.
- [ ] The time is in your time zone, with its abbreviation (for example `MSK` or `GMT+3`), followed by how long ago that was.
- [ ] Select **Copy details** and paste into a text editor. You get three lines: the segment link, `Created by: Name (profile link)` and `Created on: date time (your time zone), YYYY-MM-DD HH:MM UTC`. The UTC time matches the local time.
- [ ] Collapse with the arrow or **Esc**, then reopen. No new loading appears.
- [ ] Select **Refresh**. The details stay visible while it loads.

## 4. Different creators

- [ ] A segment you created yourself.
- [ ] A segment from 2009–2012 and a recent one.
- [ ] A segment whose creator has no profile photo. Initials appear.
- [ ] A segment whose creator has a private profile, if you find one. Expect either the name or *Athlete #…* with a working link, and no error.
- [ ] If any creator shows as *Athlete #…* but their profile has a name, note whether the profile URL becomes `/pros/…`.

## 5. Error messages

These are safe to trigger. Don't try to trigger Strava's rate limit on purpose.

- [ ] Sign out of Strava in another tab, then select **Refresh**. The card asks you to sign in and hides the old details. Sign in again and select **Try again**.
- [ ] In DevTools, open **Network**, set throttling to **Offline** and select **Refresh**. The card says to check your connection and keeps the previous details. Go back online and refresh.
- [ ] If you ever see *Too many requests to Strava*, note the countdown's starting value. Anything other than `1:00` means Strava sent `Retry-After`.

## 6. Appearance on the real page

- [ ] The button and card don't cover anything important at the bottom right, such as a cookie banner, a help button or a sticky footer. Check with the browser window both wide and narrow.
- [ ] With your system in dark mode, the card turns dark.
- [ ] At 200% zoom, the card fits on screen and scrolls if needed.
- [ ] Keyboard only: press Tab until the button is focused (it comes last on the page), then press Enter. Tab moves through the creator link and Copy details. Esc closes the card.
- [ ] Optional: start Chrome with Russian as its language (`--lang=ru`). The card switches to Russian.
- [ ] Optional: open a segment with `?hl=de-DE` at the end of the URL. The Strava page changes language and the card still works.

## Report

Send back:

1. The table from section 2.
2. The navigation paths from section 1 where the button was missing.
3. Lines from the console filtered by `Strava Segment Data`.
4. Screenshots of anything that looked wrong, with the page URL path (for example `/segments/<id>`) but without other people's names if you plan to share them publicly.
