// Requests stay on the current Strava origin and use the browser's session.
const segmentData = (() => {
  // Failures carry a code. The card turns codes into messages.
  class RequestError extends Error {
    constructor(code, response) {
      super(code);
      this.name = 'RequestError';
      this.code = code;
      this.status = response?.status;
      if (code === 'rate') this.retryAfter = retryAfter(response?.headers?.get('retry-after'));
    }

    // Sign-in, redirects and missing pages make earlier results unreliable.
    get access() {
      return ['signin', 'redirect', 'unavailable', 'html'].includes(this.code);
    }
  }

  // Diagnostics describe formats and field names only, never values.
  const warn = (...details) => console.warn('[Strava Segment Data]', ...details);
  const shape = value => typeof value === 'string'
    ? JSON.stringify(value.slice(0, 40).replace(/\d/g, '9').replace(/\p{L}/gu, 'a'))
    : typeof value;

  const numericId = value => {
    if (Number.isSafeInteger(value)) value = String(value);
    return typeof value === 'string' && /^[1-9]\d*$/.test(value) ? value : null;
  };

  function currentId() {
    return location.pathname.match(/^\/segments\/([1-9]\d*)\/?$/)?.[1] ?? null;
  }

  // Seconds to wait after HTTP 429. Uses Retry-After when Strava sends it.
  function retryAfter(header, now = Date.now()) {
    let seconds = 60;
    if (/^\s*\d+\s*$/.test(header ?? '')) seconds = Number(header);
    else if (header && !Number.isNaN(Date.parse(header))) seconds = Math.ceil((Date.parse(header) - now) / 1000);
    return Math.min(Math.max(seconds, 1), 900);
  }

  // Strava has hosted segments since 2009. Anything earlier, or in the future, is invalid.
  const earliest = Date.UTC(2008, 0, 1);
  const pattern = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?\s*(Z|UTC|GMT|[+-]\d{2}(?::?\d{2})?)?$/i;

  // Accepts ISO 8601, Rails-style times and Unix time. A time without a zone is UTC.
  function timestamp(value, now = Date.now()) {
    let time = NaN;
    if (typeof value === 'number' && Number.isFinite(value)) {
      time = value < 1e11 ? value * 1000 : value;
    } else if (typeof value === 'string') {
      const parts = value.trim().match(pattern);
      if (!parts) return null;
      const [, year, month, day, hour, minute, second = '0', fraction = '', zone = 'Z'] = parts;
      const [y, mo, d, h, mi, s] = [year, month, day, hour, minute, second].map(Number);
      if (h > 23 || mi > 59 || s > 59) return null;
      const utc = Date.UTC(y, mo - 1, d, h, mi, s, Number(fraction.slice(0, 3).padEnd(3, '0')));
      // Date.UTC rolls February 31 into March. Reject days that do not exist.
      const check = new Date(utc);
      if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
      const [, sign = '+', hours = '0', minutes = '0'] = zone.match(/^([+-])(\d{2}):?(\d{2})?$/) ?? [];
      if (Number(hours) > 23 || Number(minutes) > 59) return null;
      time = utc - (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * 60000;
    }
    return time >= earliest && time <= now + 86400000 ? new Date(time) : null;
  }

  async function request(path, signal, type) {
    const response = await fetch(new URL(path, location.origin), {
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      credentials: 'same-origin',
      redirect: 'manual',
      cache: 'no-store',
      headers: { Accept: type === 'json' ? 'application/json' : 'text/html' }
    });
    let code = null;
    if (response.type === 'opaqueredirect') code = 'redirect';
    else if (response.status === 401) code = 'signin';
    else if ([403, 404, 410].includes(response.status)) code = 'unavailable';
    else if (response.status === 429) code = 'rate';
    else if (!response.ok) code = 'server';
    else if (type === 'json' && response.headers.get('content-type')?.includes('text/html')) code = 'html';
    if (code) {
      warn(type === 'json' ? 'segment history' : 'creator profile', 'request failed:',
        response.type === 'opaqueredirect' ? 'redirect' : 'HTTP ' + response.status);
      throw new RequestError(code, response);
    }
    return type === 'text' ? response.text() : response.json();
  }

  async function history(id, signal) {
    if (numericId(id) === null) throw new RequestError('invalid');
    const payload = await request('/athlete/segments/' + id + '/history', signal, 'json');
    const segment = payload?.segment;
    const date = timestamp(segment?.created_at);
    const athleteId = numericId(segment?.created_by_id);
    if (!date && segment?.created_at != null) warn('unusable created_at value shaped like', shape(segment.created_at));
    if (!date && !athleteId) {
      warn('segment history has no creator or creation time. Fields:',
        Object.keys(payload ?? {}).join(', '), '/ segment:', Object.keys(segment ?? {}).join(', '));
      throw new RequestError('empty');
    }
    return { date, athleteId };
  }

  function avatarUrl(value) {
    if (typeof value !== 'string' || !value) return null;
    try {
      const url = new URL(value, location.origin);
      const allowed = ['www.strava.com', 'dgalywyr863hv.cloudfront.net', 'd3nn82uaxijpm6.cloudfront.net'];
      if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
          allowed.includes(url.hostname) && url.pathname.includes('/pictures/athletes/')) {
        return url.href;
      }
    } catch { /* An invalid avatar must not hide the name. */ }
    return null;
  }

  const clean = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';

  function json(element) {
    try {
      return JSON.parse(element?.textContent ?? '');
    } catch {
      return null;
    }
  }

  // Reads the creator's name and photo from a profile page. Ignores data about other athletes.
  function parseProfile(doc, id) {
    const own = url => {
      try {
        return new RegExp('^/(athletes|pros)/' + id + '/?$').test(new URL(url, location.origin).pathname);
      } catch {
        return false;
      }
    };
    // Classic profile page.
    const heading = clean(doc.querySelector('h1.athlete-name, h1[data-testid="athlete-name"]')?.textContent);
    // Schema.org data on the current Next.js profile page.
    const person = [...doc.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap(json).flatMap(item => item?.['@graph'] ?? [item])
      .find(item => item?.['@type'] === 'Person' && own(item.url));
    // Next.js page data.
    const next = json(doc.querySelector('script#__NEXT_DATA__'))?.props?.pageProps?.athlete;
    const athlete = next && String(next.id) === id ? next : null;
    const name = heading || clean(person?.name) || clean([athlete?.firstName, athlete?.lastName].map(clean).join(' '));
    if (!name) return null;

    let avatar = avatarUrl(doc.querySelector('meta[property="og:image"]')?.content) ||
      avatarUrl(typeof person?.image === 'object' ? person.image?.url : person?.image) ||
      (athlete?.hasDefaultProfileImage ? null : avatarUrl(athlete?.profileImageUrl));
    if (!avatar) {
      for (const el of doc.querySelectorAll('.page.container [src], .page.container [style], .page.container [data-src]')) {
        const src = el.getAttribute('src') || el.getAttribute('data-src');
        const background = el.getAttribute('style')?.match(/https:\/\/[^"'\s)]+large\.jpg/)?.[0];
        avatar = avatarUrl(src?.includes('large.jpg') ? src : background);
        if (avatar) break;
      }
    }
    return { name, avatar };
  }

  async function profile(id, signal) {
    if (!numericId(id)) throw new RequestError('invalid');
    let html;
    try {
      html = await request('/athletes/' + id, signal, 'text');
    } catch (error) {
      // Strava redirects pro athletes from /athletes/ID to /pros/ID.
      if (error.code !== 'redirect') throw error;
      html = await request('/pros/' + id, signal, 'text');
    }
    // Template contents are inert. Never insert remote markup into the page.
    const template = document.createElement('template');
    template.innerHTML = html;
    const result = parseProfile(template.content, id);
    if (!result) warn('the creator profile page has no recognizable name');
    return result;
  }

  return { currentId, history, profile, timestamp, retryAfter, RequestError };
})();
