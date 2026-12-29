(() => {
  const widgetId = 'strava-segment-data-widget';
  const locale = navigator.language;
  const keys = ['lang', 'title', 'refresh', 'collapse', 'collapseHint', 'createdBy', 'createdOn',
    'newTab', 'athlete', 'unavailable', 'loadingSegment', 'loadingCreator', 'loaded', 'copy', 'copied',
    'copiedLong', 'copyFailed', 'copyFailedLong', 'tryAgain', 'waitFor', 'previous', 'signin', 'html',
    'private', 'rate', 'server', 'timeout', 'network', 'format', 'empty', 'profileRate', 'profileFailed',
    'profileStale'];
  // Read every string once. An orphaned script keeps working after an extension update.
  const strings = Object.fromEntries(keys.map(key => {
    try {
      return [key, chrome.i18n.getMessage(key)];
    } catch {
      return [key, ''];
    }
  }));
  const t = (key, values = {}) => (strings[key] || key).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
  const escape = value => value.replace(/[&<>"]/g, char => '&#' + char.charCodeAt(0) + ';');
  const text = key => escape(t(key));

  // Shared by every card in this tab so that navigation does not bypass a rate limit.
  let cooldownUntil = 0;

  const icon = (path, name = '') => `<svg class="${name}" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
    aria-hidden="true"><path d="${path}"/></svg>`;
  const paths = {
    up: 'm6 15 6-6 6 6',
    down: 'm6 9 6 6 6-6',
    refresh: 'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
    external: 'M7 17 17 7M8 7h9v9',
    calendar: 'M7 3v4m10-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
    copy: 'M9 9h11v12H9zM5 15H3V3h11v2',
    check: 'm5 12.5 4.5 4.5L19 7',
    alert: 'M12 8v5m0 3.5v.01M10.3 3.9 2.4 17.5a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
    person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0'
  };
  const mark = `<svg class="mark" viewBox="0 0 32 26" aria-hidden="true">
    <path d="M4 22 12 11 17 16 28 4" fill="none" stroke="#ff8147"
      stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>
    <g fill="#fff"><circle cx="4" cy="22" r="3"/><circle cx="28" cy="4" r="3"/></g></svg>`;

  const css = `
    :host {
      all: initial !important; display: block !important; position: fixed !important;
      right: 16px !important; bottom: 16px !important; z-index: 2147483646 !important;
    }
    @media print { :host { display: none !important; } }
    .ui {
      --bg: #fff; --fg: #102138; --muted: #536780; --line: #e4e9f0; --chip: #edf2f8;
      --chip-fg: #435a76; --chip-hover: #dee8f5; --head: #0e1b2d; --head-hover: #ffffff1f;
      --avatar: #ffeadf; --avatar-fg: #a13e13; --link: #b7410c; --focus: #c2410c;
      --warn: #fff4dc; --warn-fg: #6b4300; --error: #fdecea; --error-fg: #9c1f15;
      --ok: #e2f5e9; --ok-fg: #17633a; --skeleton: #e4e9f0; --shadow: #0e1b2d2e;
      font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: var(--fg); text-align: start; -webkit-font-smoothing: antialiased;
    }
    @media (prefers-color-scheme: dark) {
      .ui {
        --bg: #172130; --fg: #e8eef6; --muted: #a9b6c8; --line: #2a3749; --chip: #223048;
        --chip-fg: #c5d2e2; --chip-hover: #2c3c58; --head: #0b131f; --head-hover: #ffffff1a;
        --avatar: #4d2b1c; --avatar-fg: #ffc4a6; --link: #ff9f70; --focus: #ff9f70;
        --warn: #3a2d10; --warn-fg: #ffd98f; --error: #3f1b1b; --error-fg: #ffb4ab;
        --ok: #163a27; --ok-fg: #9fe6b9; --skeleton: #26354a; --shadow: #00000085;
      }
    }
    * { box-sizing: border-box; }
    [hidden] { display: none !important; }
    button, a { font: inherit; color: inherit; border: 0; background: none; padding: 0; margin: 0;
      text-decoration: none; border-radius: 8px; }
    button:not([aria-disabled="true"]), a[href] { cursor: pointer; }
    :focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
    svg { width: 18px; height: 18px; flex: none; }
    .row, button { display: flex; align-items: center; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%);
      white-space: nowrap; }
    .mark { width: 26px; height: 22px; }

    #open { gap: 10px; height: 44px; padding: 0 14px; border-radius: 22px; color: #fff;
      background: var(--head); font-size: 15px; font-weight: 650;
      box-shadow: 0 8px 24px var(--shadow), 0 1px 4px #0e1b2d1f; }
    #open:hover { background: #1d3049; }
    #open svg:last-child { color: #b8c6d8; }
    #open:focus-visible { outline: 3px solid #c2410c; outline-offset: 3px; }

    section { width: min(344px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto;
      border-radius: 16px; background: var(--bg); animation: rise .16s ease-out;
      box-shadow: 0 12px 32px var(--shadow), 0 2px 6px #0e1b2d14; }
    @keyframes rise { from { opacity: 0; transform: translateY(6px); } }
    header { gap: 10px; padding: 10px 10px 10px 18px; color: #fff; background: var(--head); }
    h2 { flex: 1; margin: 0; font-size: 15px; font-weight: 650; }
    header button { justify-content: center; width: 34px; height: 34px; color: #c9d4e2; }
    header button:hover:not([aria-disabled="true"]) { color: #fff; background: var(--head-hover); }
    header :focus-visible { outline-color: #ffb08a; outline-offset: 0; }
    #refresh.busy svg { animation: spin 1s linear infinite; }

    .notice { gap: 10px; align-items: flex-start; margin: 14px 18px 2px; padding: 10px 12px;
      border-radius: 10px; color: var(--muted); background: var(--chip); font-size: 13px; }
    .notice.warning { color: var(--warn-fg); background: var(--warn); }
    .notice.error { color: var(--error-fg); background: var(--error); }
    .notice p { margin: 0; overflow-wrap: anywhere; }
    .notice svg { width: 17px; height: 17px; }
    .notice:not(.loading) .spinner, .notice.loading svg { display: none; }
    .spinner { flex: none; width: 14px; height: 14px; margin: 2px 2px 0; border-radius: 50%;
      border: 2px solid currentColor; border-top-color: transparent; animation: spin .9s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }

    .body { padding: 2px 18px 18px; }
    .item { gap: 14px; padding: 14px 0; }
    .item + .item { border-top: 1px solid var(--line); }
    .badge { position: relative; display: grid; place-items: center; flex: none; width: 44px;
      height: 44px; border-radius: 50%; overflow: hidden; color: var(--chip-fg); background: var(--chip); }
    .badge svg { width: 21px; height: 21px; }
    #avatar { color: var(--avatar-fg); background: var(--avatar); font-size: 16px; font-weight: 700; }
    #avatar.initials .person, #avatar:not(.initials) #initials { display: none; }
    #avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .text { flex: 1; min-width: 0; }
    small { display: block; margin-bottom: 2px; color: var(--muted); font-size: 11px;
      font-weight: 650; letter-spacing: 1px; text-transform: uppercase; }
    strong { display: block; font-size: 16px; font-weight: 650; overflow-wrap: anywhere; }
    /* Inline, so a right-to-left name keeps the card's alignment. */
    #name { display: inline; }
    .meta { display: block; margin-top: 1px; color: var(--muted); font-size: 13px; }
    #creator[href]:hover strong { text-decoration: underline; text-underline-offset: 3px; }
    #creator .external { color: var(--link); }
    #creator:not([href]) .external, #creator:not([href]) .sr { display: none; }

    .skeleton { animation: pulse 1.4s ease-in-out infinite; }
    .skeleton .badge, .bar { background: var(--skeleton); }
    .bar { display: block; width: 40%; height: 10px; border-radius: 5px; }
    .bar + .bar { width: 72%; height: 15px; margin-top: 8px; }
    .item + .item .bar + .bar { width: 60%; }
    @keyframes pulse { 50% { opacity: .5; } }

    #action { justify-content: center; gap: 8px; width: 100%; min-height: 42px; margin-top: 4px;
      padding: 10px 12px; color: var(--fg); background: var(--chip); font-weight: 600; }
    #action:hover:not([aria-disabled="true"]) { background: var(--chip-hover); }
    #action.primary { color: #fff; background: #c2410c; }
    #action.primary:hover:not([aria-disabled="true"]) { background: #a33609; }
    #action.done { color: var(--ok-fg); background: var(--ok); }
    #action svg { display: none; }
    #action[data-icon="copy"] .copy, #action[data-icon="check"] .check,
    #action[data-icon="retry"] .retry { display: block; }
    [aria-disabled="true"] { opacity: .55; }
    #action.primary[aria-disabled="true"] { color: var(--muted); background: var(--chip); opacity: 1; }
    .clip { position: fixed; top: 0; left: 0; width: 1px; height: 1px; opacity: 0; }

    @media (prefers-reduced-motion: reduce) {
      section, .skeleton, .spinner, #refresh.busy svg { animation: none; }
    }
    @media (forced-colors: active) {
      #open, section, .notice, #action, .badge { border: 1px solid CanvasText; }
      header { border-bottom: 1px solid CanvasText; }
      .skeleton .badge, .bar { background: GrayText; }
      :focus-visible, #open:focus-visible, header :focus-visible { outline-color: Highlight; }
      .mark g { fill: CanvasText; }
    }`;

  // Only static UI and extension strings go into this template. Strava data is inserted as text.
  const layout = `<style>${css}</style>
    <div class="ui">
      <button id="open" type="button" aria-expanded="false" aria-controls="panel">
        ${mark}<span>${text('title')}</span>${icon(paths.up)}
      </button>
      <section id="panel" aria-labelledby="heading" hidden>
        <header class="row">
          ${mark}<h2 id="heading">${text('title')}</h2>
          <button id="refresh" type="button" title="${text('refresh')}" aria-label="${text('refresh')}"
            hidden>${icon(paths.refresh)}</button>
          <button id="close" type="button" title="${text('collapseHint')}" aria-label="${text('collapse')}"
            aria-keyshortcuts="Escape">${icon(paths.down)}</button>
        </header>
        <div id="notice" class="notice row" hidden>
          <span class="spinner" aria-hidden="true"></span>${icon(paths.alert)}<p id="message"></p>
        </div>
        <div class="body">
          <div id="skeleton" class="skeleton" aria-hidden="true" hidden>
            <div class="row item"><span class="badge"></span>
              <span class="text"><span class="bar"></span><span class="bar"></span></span></div>
            <div class="row item"><span class="badge"></span>
              <span class="text"><span class="bar"></span><span class="bar"></span></span></div>
          </div>
          <div id="details" hidden>
            <a id="creator" class="row item" target="_blank" rel="noopener noreferrer">
              <span class="badge" id="avatar" aria-hidden="true"><span id="initials" dir="auto"></span>${icon(paths.person, 'person')}</span>
              <span class="text"><small>${text('createdBy')}</small><strong id="name" dir="auto"></strong></span>
              <span class="external">${icon(paths.external)}</span><span class="sr">(${text('newTab')})</span>
            </a>
            <div class="row item">
              <span class="badge" aria-hidden="true">${icon(paths.calendar)}</span>
              <span class="text"><small>${text('createdOn')}</small><time id="when"><strong
                id="date"></strong><span class="meta"><span id="time"></span><span id="ago"></span></span></time></span>
            </div>
          </div>
          <button id="action" type="button" hidden>${icon(paths.copy, 'copy')}${icon(paths.check, 'check')}${
            icon(paths.refresh, 'retry')}<span id="label"></span></button>
        </div>
        <p id="live" class="sr" role="status"></p>
      </section>
    </div>`;

  const segmenter = new Intl.Segmenter(locale, { granularity: 'grapheme' });
  function initials(name = '') {
    return name.split(' ')
      .map(word => [...segmenter.segment(word)].map(part => part.segment).find(part => /[\p{L}\p{N}]/u.test(part)))
      .filter(Boolean).slice(0, 2).join('').toLocaleUpperCase(locale);
  }

  function ago(date, now = Date.now()) {
    const seconds = (date - now) / 1000;
    const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400],
      ['hour', 3600], ['minute', 60]];
    for (const [unit, size] of units) {
      if (Math.abs(seconds) >= size) return format.format(Math.trunc(seconds / size), unit);
    }
    return format.format(0, 'second');
  }

  const utc = date => date.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  const clock = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const waiting = () => Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
  const temporary = error => !(error instanceof segmentData.RequestError) || ['rate', 'server'].includes(error.code);

  function problem(error) {
    if (error?.name === 'TimeoutError') return 'timeout';
    if (error instanceof SyntaxError) return 'format';
    if (!(error instanceof segmentData.RequestError)) return 'network';
    return { redirect: 'signin', signin: 'signin', html: 'html', unavailable: 'private', rate: 'rate',
      empty: 'empty' }[error.code] ?? 'server';
  }

  function mount(id) {
    const host = document.createElement('div');
    host.id = widgetId;
    host.lang = t('lang');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = layout;
    const get = selector => root.querySelector(selector);
    const open = get('#open');
    const panel = get('#panel');
    const refresh = get('#refresh');
    const close = get('#close');
    const notice = get('#notice');
    const message = get('#message');
    const action = get('#action');
    const live = get('#live');
    const controller = new AbortController();
    const { signal } = controller;
    let busy = false;
    let step = 'loadingSegment';
    let result = null;
    // The note above the details: { kind: 'warning' | 'error', text, rate }.
    let note = null;
    let feedback = null;
    let feedbackTimer;
    let tickTimer;
    let liveTimer;

    const disabled = element => element.getAttribute('aria-disabled') === 'true';
    const disable = (element, value) => value
      ? element.setAttribute('aria-disabled', 'true')
      : element.removeAttribute('aria-disabled');

    function announce(value) {
      clearTimeout(liveTimer);
      live.textContent = '';
      liveTimer = setTimeout(() => { live.textContent = value; }, 120);
    }

    // Brings every control in line with the current state.
    function update() {
      const wait = waiting();
      clearTimeout(tickTimer);
      if (wait > 0 && !panel.hidden) tickTimer = setTimeout(update, (cooldownUntil - Date.now()) % 1000 || 1000);

      notice.hidden = !busy && !note;
      notice.className = 'notice row ' + (busy ? 'loading' : note?.kind ?? '');
      message.textContent = busy ? t(step)
        : note ? note.text + (note.rate && wait > 0 ? ' ' + t('waitFor', { time: clock(wait) }) : '') : '';

      get('#skeleton').hidden = !(busy && !result);
      get('#details').hidden = !result;
      get('#details').setAttribute('aria-busy', String(busy));
      refresh.hidden = !result;
      refresh.classList.toggle('busy', busy);
      disable(refresh, busy || wait > 0);

      action.hidden = busy && !result;
      disable(action, result ? busy : wait > 0);
      action.className = result ? (feedback === 'copied' ? 'done' : '') : 'primary';
      action.dataset.icon = result ? (feedback === 'copied' ? 'check' : 'copy') : 'retry';
      get('#label').textContent = !result ? t('tryAgain')
        : t({ copied: 'copied', failed: 'copyFailed' }[feedback] ?? 'copy');
    }

    function summarize(data, profile) {
      const name = profile?.name || (data.athleteId ? t('athlete', { id: data.athleteId }) : t('unavailable'));
      const link = data.athleteId ? location.origin + '/athletes/' + data.athleteId : null;
      const day = data.date?.toLocaleDateString(locale, { dateStyle: 'long' });
      const lines = [location.origin + '/segments/' + id];
      if (link) lines.push(t('createdBy') + ': ' + name + ' (' + link + ')');
      if (data.date) {
        const time = data.date.toLocaleTimeString(locale, { timeStyle: 'short' });
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        lines.push(t('createdOn') + ': ' + day + ' ' + time + ' (' + zone + '), ' + utc(data.date));
      }
      // Plain spaces paste reliably into any app.
      const summary = lines.join('\n').replace(/[\u00a0\u202f]/g, ' ');
      return { data, profile, name, link, day, summary };
    }

    function render() {
      const { data, profile, name, link, day } = result;
      const creator = get('#creator');
      if (link) creator.href = link;
      else creator.removeAttribute('href');
      get('#name').textContent = name;

      const avatar = get('#avatar');
      const letters = initials(profile?.name);
      avatar.querySelector('img')?.remove();
      get('#initials').textContent = letters;
      avatar.classList.toggle('initials', Boolean(letters));
      if (profile?.avatar) {
        const image = document.createElement('img');
        image.alt = '';
        image.referrerPolicy = 'no-referrer';
        image.onerror = () => image.remove();
        image.src = profile.avatar;
        avatar.append(image);
      }

      const when = get('#when');
      const date = get('#date');
      date.textContent = day ?? t('unavailable');
      // Dates follow the browser's locale, which can differ from the card's language.
      if (data.date) date.lang = locale;
      else date.removeAttribute('lang');
      get('#time').textContent = data.date?.toLocaleTimeString(locale,
        { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) ?? '';
      get('#ago').textContent = data.date ? ' · ' + ago(data.date) : '';
      if (data.date) {
        when.dateTime = data.date.toISOString();
        when.title = utc(data.date);
      } else {
        when.removeAttribute('datetime');
        when.removeAttribute('title');
      }
    }

    function cooldown(seconds) {
      cooldownUntil = Math.max(cooldownUntil, Date.now() + seconds * 1000);
    }

    async function load() {
      if (busy) return;
      if (waiting() > 0) {
        // Strava asked to wait. Don't send anything until the cooldown ends.
        note = { kind: result ? 'warning' : 'error', text: t('rate') + (result ? ' ' + t('previous') : ''), rate: true };
        return update();
      }
      busy = true;
      step = 'loadingSegment';
      note = null;
      feedback = null;
      clearTimeout(feedbackTimer);
      announce(t('loadingSegment'));
      update();
      try {
        const data = await segmentData.history(id, signal);
        if (signal.aborted) return;
        let profile = null;
        let warning = null;
        if (data.athleteId) {
          step = 'loadingCreator';
          update();
          // Keep a short gap between requests and skip the profile on navigation.
          await new Promise(resolve => setTimeout(resolve, 1000));
          if (signal.aborted) return;
          try {
            profile = await segmentData.profile(data.athleteId, signal);
          } catch (error) {
            if (signal.aborted) return;
            if (error.code === 'rate') cooldown(error.retryAfter);
            // A private or missing profile is final. Anything else may pass, so keep what we knew.
            if (temporary(error)) {
              profile = result?.data.athleteId === data.athleteId ? result.profile : null;
              warning = {
                kind: 'warning',
                text: t(profile ? 'profileStale' : error.code === 'rate' ? 'profileRate' : 'profileFailed'),
                rate: error.code === 'rate'
              };
            }
          }
        }
        if (signal.aborted) return;
        result = summarize(data, profile);
        note = warning;
        render();
        announce([t('loaded'), t('createdBy') + ': ' + result.name + '.',
          data.date ? t('createdOn') + ': ' + result.day + '.' : '', warning?.text ?? ''].join(' ').trim());
      } catch (error) {
        if (signal.aborted) return;
        if (error.code === 'rate') cooldown(error.retryAfter);
        if (error.access) result = null;
        const key = problem(error);
        note = { kind: result ? 'warning' : 'error', text: t(key) + (result ? ' ' + t('previous') : ''), rate: key === 'rate' };
        announce(note.text);
      } finally {
        busy = false;
        update();
      }
    }

    // Some pages block the Clipboard API with a permissions policy. execCommand still works there.
    function fallbackCopy(value) {
      const area = document.createElement('textarea');
      area.className = 'clip';
      area.value = value;
      area.readOnly = true;
      area.tabIndex = -1;
      area.setAttribute('aria-hidden', 'true');
      get('.ui').append(area);
      area.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      area.remove();
      action.focus({ preventScroll: true });
      return copied;
    }

    async function copy() {
      const value = result.summary;
      let copied = true;
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        copied = fallbackCopy(value);
      }
      if (signal.aborted || busy || result?.summary !== value) return;
      feedback = copied ? 'copied' : 'failed';
      announce(t(copied ? 'copiedLong' : 'copyFailedLong'));
      update();
      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(() => {
        feedback = null;
        update();
      }, 2000);
    }

    function collapse() {
      panel.hidden = true;
      open.hidden = false;
      open.setAttribute('aria-expanded', 'false');
      open.focus({ preventScroll: true });
      update();
    }

    open.onclick = () => {
      open.hidden = true;
      open.setAttribute('aria-expanded', 'true');
      panel.hidden = false;
      close.focus({ preventScroll: true });
      if (!result && !busy && !note) load();
      else update();
    };
    close.onclick = collapse;
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) {
        event.stopPropagation();
        collapse();
      }
    });
    refresh.onclick = () => {
      if (!disabled(refresh)) load();
    };
    action.onclick = event => {
      if (!event.isTrusted || disabled(action)) return;
      if (result) return copy();
      // The button hides while loading. Keep focus inside the card.
      close.focus({ preventScroll: true });
      load();
    };
    document.body.append(host);
    return { id, host, dispose() {
      controller.abort();
      clearTimeout(feedbackTimer);
      clearTimeout(tickTimer);
      clearTimeout(liveTimer);
      host.remove();
    } };
  }

  let widget;
  function sync() {
    const id = segmentData.currentId();
    if (widget?.id === id && widget.host.isConnected) return;
    widget?.dispose();
    widget = id && !document.getElementById(widgetId) ? mount(id) : null;
  }

  window.navigation?.addEventListener('currententrychange', sync);
  window.addEventListener('pageshow', sync);
  window.addEventListener('popstate', sync);
  sync();
})();
