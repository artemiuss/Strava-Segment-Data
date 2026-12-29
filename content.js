(() => {
  const widgetId = 'strava-segment-data-widget';
  const icon = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="${path}"/></svg>`;
  const mark = `<svg class="mark" viewBox="0 0 32 26" aria-hidden="true">
    <path d="M4 22 12 11 17 16 28 4" fill="none" stroke="#ff8147"
      stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>
    <g fill="white"><circle cx="4" cy="22" r="3"/><circle cx="28" cy="4" r="3"/></g></svg>`;

  // Only static UI goes into this template. All response text is inserted as text.
  const layout = `
    <style>
      :host {
        all: initial !important; position: fixed !important; right: 16px !important;
        bottom: 16px !important; z-index: 2147483646 !important;
        font: 14px/1.4 system-ui, sans-serif !important; color: #102138 !important;
      }
      * { box-sizing: border-box; }
      [hidden] { display: none !important; }
      button, a { font: inherit; color: inherit; border: 0; background: none;
        padding: 0; text-decoration: none; border-radius: 8px; }
      button, a[href] { cursor: pointer; }
      :focus-visible { outline: 3px solid #ff8147; outline-offset: 2px; }
      svg { width: 18px; height: 18px; flex: none; }
      .mark { width: 28px; height: 24px; margin-right: 10px; }
      .row, button { display: flex; align-items: center; }
      #open, header { color: #fff; background: #0e1b2d; font-size: 15px; font-weight: 650; }
      #open, section { box-shadow: 0 10px 30px #0e1b2d29, 0 2px 6px #0e1b2d12; }
      #open { height: 46px; padding: 0 16px; border-radius: 24px; gap: 4px; }
      #open:hover { background: #213750; }
      #open svg:last-child { margin-left: 8px; color: #becbdc; }
      section { width: min(338px, 100vw - 32px); max-height: calc(100vh - 32px);
        overflow: auto; border-radius: 16px; background: white; }
      header { padding: 12px 12px 12px 20px; }
      header button { width: 32px; height: 32px; justify-content: center; color: #d0d9e5; }
      header button:hover { background: #ffffff20; }
      header span { flex: 1; }
      #message { margin: 0; padding: 18px 20px; color: #43536b; overflow-wrap: anywhere; }
      #message:empty { display: none; }
      #message.busy::before { content: ""; display: inline-block; margin-right: 10px;
        width: 10px; height: 10px; border: 2px solid #ffdac9; border-top-color: #d4480c;
        border-radius: 50%; vertical-align: -2px; animation: spin 1s linear infinite; }
      @keyframes spin { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { #message.busy::before { animation: none; } }
      #details { padding: 2px 20px; }
      #details .row { gap: 14px; padding: 16px 0; }
      #details .row + .row { border-top: 1px solid #e7ebf0; }
      .badge { display: grid; place-items: center; flex: none; width: 44px; height: 44px;
        color: #435a76; background: #edf2f8; border-radius: 50%; overflow: hidden; }
      #avatar { color: #a13e13; background: #ffeadf; font-size: 16px; font-weight: 700; }
      .badge svg { width: 21px; height: 21px; }
      img { width: 100%; height: 100%; object-fit: cover; }
      small { display: block; color: #596b82; font-size: 11px; letter-spacing: 1.2px;
        font-weight: 650; text-transform: uppercase; margin-bottom: 3px; }
      strong { font-size: 16px; font-weight: 650; overflow-wrap: anywhere; }
      #creator[href]:hover strong { text-decoration: underline; }
      #creator:not([href]) .external { display: none; }
      .external svg { width: 16px; height: 16px; color: #b7410c; vertical-align: -2px; }
      #time { color: #536780; white-space: nowrap; font-size: 13px; }
      #action { margin: 0 20px 18px; width: calc(100% - 40px); padding: 10px;
        gap: 8px; justify-content: center; background: #edf2f8; font-weight: 600; }
      #action:hover { background: #dee8f5; }
    </style>
    <button id="open" type="button" aria-expanded="false" aria-controls="panel">
      ${mark} Segment info ${icon('m6 15 6-6 6 6')}
    </button>
    <section id="panel" aria-label="Segment info" hidden>
      <header class="row">
        ${mark}<span>Segment info</span>
        <button id="refresh" type="button" title="Refresh" aria-label="Refresh">
          ${icon('M20 11a8 8 0 1 0-2 6M20 4v7h-7')}
        </button>
        <button id="close" type="button" title="Collapse (Esc)" aria-label="Collapse">
          ${icon('m6 9 6 6 6-6')}
        </button>
      </header>
      <p id="message" role="status"></p>
      <div id="details" aria-live="polite" hidden>
        <a id="creator" class="row" target="_blank" rel="noopener noreferrer">
          <span class="badge" id="avatar" aria-hidden="true"></span>
          <span><small>Created by</small><strong id="name" dir="auto"></strong>
            <span class="external">${icon('M6 18 18 6M7 6h11v11')}</span></span>
        </a>
        <div class="row">
          <span class="badge">${icon('M7 3v4m10-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z')}</span>
          <span><small>Created on</small><strong id="date"></strong> <span id="time"></span></span>
        </div>
      </div>
      <button id="action" type="button" hidden>
        ${icon('M9 9h11v12H9zM5 15H3V3h11v2')}<span aria-live="polite"></span>
      </button>
    </section>`;

  function mount(id) {
    const host = document.createElement('div');
    host.id = widgetId;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = layout;
    const get = selector => root.querySelector(selector);
    const open = get('#open');
    const panel = get('#panel');
    const refresh = get('#refresh');
    const close = get('#close');
    const action = get('#action');
    const label = get('#action span');
    const message = get('#message');
    const details = get('#details');
    const controller = new AbortController();
    const { signal } = controller;
    let busy = false;
    let summary;
    let feedbackTimer;

    function render({ date, athleteId }, profile) {
      const name = profile?.name || (athleteId ? 'Athlete #' + athleteId : 'Unavailable');
      const creator = get('#creator');
      creator.removeAttribute('href');
      if (athleteId) creator.href = location.origin + '/athletes/' + athleteId;
      get('#name').textContent = name;

      const avatar = get('#avatar');
      const initials = profile?.name.split(' ').slice(0, 2).map(word => [...word][0]).join('').toUpperCase() || '?';
      avatar.textContent = initials;
      if (profile?.avatar) {
        const image = document.createElement('img');
        image.alt = '';
        image.referrerPolicy = 'no-referrer';
        image.onerror = () => image.replaceWith(initials);
        image.src = profile.avatar;
        avatar.replaceChildren(image);
      }

      const day = date?.toLocaleDateString(navigator.language, { dateStyle: 'long' }) || 'Unavailable';
      const time = date?.toLocaleTimeString(navigator.language, { timeStyle: 'short' }) || '';
      get('#date').textContent = day;
      get('#time').textContent = time;
      const lines = [location.origin + '/segments/' + id];
      if (athleteId) lines.push('Created by: ' + name + ' (' + creator.href + ')');
      if (date) lines.push('Created on: ' + day + ' ' + time + ' (' + Intl.DateTimeFormat().resolvedOptions().timeZone + ')');
      summary = lines.join('\n');
    }

    async function load() {
      if (busy) return;
      busy = true;
      clearTimeout(feedbackTimer);
      refresh.hidden = action.hidden = true;
      message.className = 'busy';
      message.textContent = 'Loading segment…';
      try {
        const data = await segmentData.history(id, signal);
        if (signal.aborted) return;
        let profile = null;
        if (data.athleteId) {
          message.textContent = 'Loading creator…';
          // Keep a short gap between requests and skip the profile on navigation.
          await new Promise(resolve => setTimeout(resolve, 1000));
          if (signal.aborted) return;
          profile = await segmentData.profile(data.athleteId, signal).catch(() => null);
        }
        if (signal.aborted) return;
        render(data, profile);
        message.textContent = '';
      } catch (error) {
        if (signal.aborted) return;
        if (error instanceof segmentData.AccessError) {
          summary = null;
          get('#creator').removeAttribute('href');
          for (const key of ['#name', '#avatar', '#date', '#time']) get(key).replaceChildren();
        }
        if (error.name === 'TimeoutError') message.textContent = 'Strava took too long to respond.';
        else if (error instanceof SyntaxError) message.textContent = 'Could not read the segment data.';
        else if (error instanceof TypeError) message.textContent = 'Check your connection and try again.';
        else message.textContent = error.message;
        if (summary) message.textContent += ' Showing previous details.';
      } finally {
        busy = false;
        message.className = '';
        details.hidden = refresh.hidden = !summary;
        action.hidden = false;
        get('#action svg').style.display = summary ? '' : 'none';
        label.textContent = summary ? 'Copy details' : 'Try again';
      }
    }

    function collapse() {
      panel.hidden = true;
      open.hidden = false;
      open.setAttribute('aria-expanded', 'false');
      open.focus({ preventScroll: true });
    }

    open.onclick = () => {
      open.hidden = true;
      open.setAttribute('aria-expanded', 'true');
      panel.hidden = false;
      close.focus({ preventScroll: true });
      if (!summary && message.textContent === '') load();
    };
    close.onclick = collapse;
    root.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) {
        event.stopPropagation();
        collapse();
      }
    });
    function reload() {
      close.focus({ preventScroll: true });
      load();
    }
    refresh.onclick = reload;
    action.onclick = async event => {
      if (busy || !event.isTrusted) return;
      if (!summary) return reload();
      const text = summary;
      let feedback;
      try {
        await navigator.clipboard.writeText(text);
        feedback = 'Copied!';
      } catch {
        feedback = 'Clipboard unavailable';
      }
      if (signal.aborted || busy || summary !== text) return;
      label.textContent = feedback;
      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(() => { label.textContent = 'Copy details'; }, 2000);
    };
    document.body.append(host);
    return { id, host, dispose() {
      controller.abort();
      clearTimeout(feedbackTimer);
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
