// Both requests stay on the current Strava origin and use the browser's session.
const segmentData = (() => {
  class AccessError extends Error {}

  const numericId = value => {
    if (Number.isSafeInteger(value)) value = String(value);
    return typeof value === 'string' && /^[1-9]\d*$/.test(value) ? value : null;
  };

  function currentId() {
    return location.pathname.match(/^\/segments\/([1-9]\d*)\/?$/)?.[1] ?? null;
  }

  function timestamp(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
    // JavaScript normalizes dates such as February 31 into the next month.
    const calendar = value.slice(0, 10);
    const midnight = new Date(calendar + 'T00:00:00Z');
    if (Number.isNaN(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== calendar) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  async function request(path, signal, type) {
    const response = await fetch(new URL(path, location.origin), {
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      credentials: 'same-origin',
      redirect: 'manual',
      cache: 'no-store',
      headers: { Accept: type === 'json' ? 'application/json' : 'text/html' }
    });
    if (response.type === 'opaqueredirect' || response.status === 401) {
      throw new AccessError('Sign in to Strava, then try again.');
    }
    if (response.status === 403 || response.status === 404) {
      throw new AccessError('This segment is private or unavailable.');
    }
    if (response.status === 429) throw new Error('Too many requests. Wait a few minutes and try again.');
    if (!response.ok) throw new Error('Strava could not load this segment. Try again later.');
    if (type === 'text') return response.text();
    if (response.headers.get('content-type')?.includes('text/html')) {
      throw new AccessError('Check that you’re signed in to Strava, then try again.');
    }
    return response.json();
  }

  async function history(id, signal) {
    if (numericId(id) === null) throw new Error('Invalid segment ID.');
    const payload = await request('/athlete/segments/' + id + '/history', signal, 'json');
    const date = timestamp(payload?.segment?.created_at);
    const athleteId = numericId(payload?.segment?.created_by_id);
    if (!date && !athleteId) throw new Error('Strava returned no creator or creation date for this segment.');
    return { date, athleteId };
  }

  function avatarUrl(value) {
    if (!value) return null;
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

  async function profile(id, signal) {
    if (!numericId(id)) throw new Error('Invalid athlete ID.');
    const html = await request('/athletes/' + id, signal, 'text');
    // Template contents are inert. Never insert remote markup into the page.
    const template = document.createElement('template');
    template.innerHTML = html;
    const doc = template.content;
    const name = doc.querySelector('h1.athlete-name, h1[data-testid="athlete-name"]')
      ?.textContent.replace(/\s+/g, ' ').trim();
    if (!name) return null;
    const image = doc.querySelector('meta[property="og:image"]')?.content;
    let avatar = avatarUrl(image);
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

  return { currentId, history, profile, AccessError };
})();
