# Chrome Web Store listing

Everything needed to fill in the Developer Dashboard for version 1.3.0. Nothing has been submitted. Run the [manual test](../manual-test.md) before submitting.

## Decisions for you

1. **Name.** The listing title comes from the manifest: *Strava Segment Data*. Store reviewers can treat a third-party brand at the start of a name as implied endorsement. *Segment Data for Strava* is the usual safer pattern. To rename, change `extName` in both `_locales/*/messages.json` files. The description below already states that the project isn't affiliated with Strava.
2. **Strava's terms.** Section 19, *Proprietary Rights*, of the [Strava Terms of Service](https://www.strava.com/legal/terms) says that automated access to or collection of data from the Services, "such as browser extensions and crawlers—is prohibited", and that this applies "regardless of whether you are logged into a Strava account". The extension sends requests only when the user clicks, within the user's own session, but a public listing makes it visible. Strava could ask the store to remove it, or act on accounts that use it. The extension also reads web pages with no public API contract, so Strava can change them at any time. Decide whether to publish before going further.
3. **Data disclosures.** The suggested answers under [Privacy](#privacy) treat displaying the creator's public name as handling personal information. That's the cautious reading of the store's user data FAQ.
4. **Screenshots.** The five screenshots show the real card on a neutral stand-in page with fictional data. After the manual test, you can replace them with captures from strava.com, if you're comfortable showing Strava's interface and other athletes' names.

## Store listing tab

**Category:** Social Media & Networking. Strava is a social network for athletes. *Tools* is the alternative. Check the dashboard's current list.

**Language:** English. Add Russian under *Localize your listing*. The summary already comes from `_locales/ru`.

**Summary** (from the manifest, at most 132 characters):

> See who created a Strava segment and when, directly on its page. Copy the details or open the creator's profile.

**Description:**

```text
See who created a Strava segment and when, right on the segment page.

Strava Segment Data adds a small Segment info button to segment pages on strava.com. Select it to see:
• the athlete who created the segment, with a link to their profile
• the creation date and time in your time zone, and how long ago that was

Features
• Loads only when you ask, using the Strava session you're already signed in to
• Copy details: the segment link, the creator and the creation time (local and UTC) in one click
• Clear messages when you need to sign in, a segment is private or Strava limits requests. If a refresh fails, the last result stays available.
• Works with a keyboard and screen readers, in dark mode and in high-contrast mode
• English and Russian

Privacy
• No analytics, tracking or data collection
• Connects only to strava.com and Strava's image servers
• Stores nothing and asks for no permissions beyond Strava segment pages

Strava Segment Data is an independent, open-source project. It isn't affiliated with, endorsed or sponsored by Strava, Inc. It relies on Strava's web pages, so changes on strava.com can affect it.

Source code: https://github.com/artemiuss/Strava-Segment-Data
```

**Russian description:**

```text
Показывает, кто и когда создал сегмент Strava, прямо на странице сегмента.

Strava Segment Data добавляет на страницы сегментов strava.com небольшую кнопку «О сегменте». Нажмите её, чтобы увидеть:
• автора сегмента со ссылкой на его профиль
• дату и время создания в вашем часовом поясе и сколько времени прошло с тех пор

Возможности
• Загружает данные только по нажатию, в уже открытом сеансе Strava
• «Скопировать сведения»: ссылка на сегмент, автор и время создания (местное и UTC) одним нажатием
• Понятные сообщения, если нужно войти в аккаунт, сегмент закрыт или Strava ограничивает запросы. Если обновить сведения не удалось, прежний результат остаётся доступен.
• Работает с клавиатурой и программами чтения с экрана, в тёмной теме и в режиме высокой контрастности
• Английский и русский интерфейс

Конфиденциальность
• Без аналитики, отслеживания и сбора данных
• Обращается только к strava.com и серверам изображений Strava
• Ничего не сохраняет и не запрашивает разрешений, кроме доступа к страницам сегментов Strava

Strava Segment Data — независимый проект с открытым исходным кодом. Он не связан со Strava, Inc. и не одобрен ею. Расширение использует веб-страницы Strava, поэтому изменения на strava.com могут на него повлиять.

Исходный код: https://github.com/artemiuss/Strava-Segment-Data
```

**Graphic assets** (all in this folder, rendered by `npm run screenshots`):

| Asset | File | Size |
|---|---|---|
| Store icon | `icon-128.png`, the same file as `icons/128.png` | 128×128, 96×96 artwork with transparent padding |
| Screenshot 1 | `screenshot-1-card.png`: the card on a segment page | 1280×800 |
| Screenshot 2 | `screenshot-2-dark.png`: dark mode | 1280×800 |
| Screenshot 3 | `screenshot-3-copied.png`: Copy details | 1280×800 |
| Screenshot 4 | `screenshot-4-russian.png`: Russian interface | 1280×800 |
| Screenshot 5 | `screenshot-5-button.png`: the collapsed button | 1280×800 |
| Small promo tile | `promo-small.png` | 440×280 |

The screenshots are 24-bit PNGs without transparency. The marquee tile (1400×560) is optional and isn't included.

**Website:** https://github.com/artemiuss/Strava-Segment-Data. The manifest's `homepage_url` points there too.

**Support:** https://github.com/artemiuss/Strava-Segment-Data/issues

## Privacy tab

**Single purpose:**

> Shows who created the Strava segment you're viewing and when, on that segment's page.

**Permission justification.** The dashboard lists the content script's site access as a host permission:

> The extension adds a Segment info button to Strava segment pages (https://www.strava.com/segments/*). When the user selects it, the script reads the segment's creator and creation time from strava.com with the user's existing session and shows them on the page. It doesn't run on any other site, and it asks for no other permissions.

**Remote code:** No, I'm not using remote code. All JavaScript is in the package. The extension evaluates no remote code and loads no remote scripts.

**Data usage.** Suggested answers, for you to confirm:

- *Personally identifiable information*: **check**. The card shows the segment creator's public display name, profile photo and athlete ID, read from Strava.
- *Website content*: **check**. The extension reads the segment's history record and the creator's profile page.
- Everything else (health, financial, authentication, personal communications, location, web history, user activity): **leave unchecked**. The browser sends the Strava session cookie with each request, but the extension never reads it.
- Certify all three statements: the data isn't sold to third parties, isn't used or transferred for purposes unrelated to the single purpose, and isn't used to determine creditworthiness or for lending.

**Privacy policy URL:** https://github.com/artemiuss/Strava-Segment-Data/blob/main/docs/privacy.md. It's live after this branch is merged into `main`.

## Package

```sh
npm ci
npm test
npm run package
```

Upload `dist/strava-segment-data-1.3.0.zip`. The manifest is at the root of the ZIP, which holds only the runtime files. `tests/manifest.test.mjs` checks this in CI.

## After publishing

Add the store link to the README's Install section. Keep the GitHub ZIP for people who prefer to load the extension unpacked.
