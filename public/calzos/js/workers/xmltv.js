/*
 * XMLTV parser worker (classic worker, no imports, so it runs on older TV browsers).
 *
 * In:  { url, ids: [xmltv channel ids], from: ms, to: ms }
 * Out: { ok: true, fetchedAt, channels: [{ id, name }], progs: { id: [[start, stop, title, desc, ep, img, movie]] } }
 *      { ok: false, error }
 *
 * The file is ~20 MB, so it's scanned with indexOf rather than DOMParser:
 * this is several times faster and uses far less memory on a TV stick.
 */
self.onmessage = async (e) => {
  const { url, ids, from, to } = e.data;
  try {
    const res = await fetch(url, { cache: 'no-cache', credentials: 'omit' });
    if (!res.ok) throw new Error('Listings server answered ' + res.status);
    const xml = await res.text();
    self.postMessage(parse(xml, new Set(ids), from, to));
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    self.postMessage({ ok: false, error: /fetch|network/i.test(msg) ? "Couldn't download the TV listings" : msg });
  }
};

function decode(s) {
  if (s.indexOf('&') < 0) return s;
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, c) => {
    if (c[0] === '#') return String.fromCodePoint(c[1] === 'x' || c[1] === 'X' ? parseInt(c.slice(2), 16) : parseInt(c.slice(1), 10));
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[c.toLowerCase()];
  });
}

// "20261117213000 +0000" → ms
function xmltvTime(s) {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-])?(\d{2})?(\d{2})?/.exec(s);
  if (!m) return NaN;
  let t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  if (m[7]) t -= (m[7] === '-' ? -1 : 1) * ((+m[8]) * 60 + (+m[9])) * 60000;
  return t;
}

function attr(tag, name) {
  const i = tag.indexOf(name + '="');
  if (i < 0) return null;
  const j = tag.indexOf('"', i + name.length + 2);
  return tag.slice(i + name.length + 2, j);
}

function inner(block, tag) {
  const i = block.indexOf('<' + tag);
  if (i < 0) return '';
  const s = block.indexOf('>', i) + 1;
  const e = block.indexOf('</' + tag + '>', s);
  return e < 0 ? '' : decode(block.slice(s, e).trim());
}

function parse(xml, wanted, from, to) {
  const channels = [];
  const progs = {};
  // Channels
  let i = 0;
  while ((i = xml.indexOf('<channel ', i)) >= 0) {
    const end = xml.indexOf('</channel>', i);
    if (end < 0) break;
    const block = xml.slice(i, end);
    const id = attr(block, 'id');
    const name = inner(block, 'display-name');
    if (id && !/radio|^BBCR|\.(qa|kr|sg|ng|in|jp|tr|fr)$/i.test(id)) channels.push({ id, name: name || id });
    i = end;
  }
  // Programmes
  i = 0;
  while ((i = xml.indexOf('<programme ', i)) >= 0) {
    const tagEnd = xml.indexOf('>', i);
    const tag = xml.slice(i, tagEnd);
    const ch = attr(tag, 'channel');
    const close = xml.indexOf('</programme>', tagEnd);
    if (close < 0) break;
    if (wanted.has(ch)) {
      const start = xmltvTime(attr(tag, 'start') || '');
      const stop = xmltvTime(attr(tag, 'stop') || '');
      if (stop > from && start < to) {
        const block = xml.slice(tagEnd + 1, close);
        let ep = '';
        const on = block.indexOf('system="onscreen"');
        if (on >= 0) { const s = block.indexOf('>', on) + 1; ep = block.slice(s, block.indexOf('<', s)).trim(); }
        let img = '';
        const ic = block.indexOf('<icon ');
        if (ic >= 0) { const src = attr(block.slice(ic, block.indexOf('>', ic)), 'src'); if (src && /^https:\/\//.test(src)) img = decode(src); }
        const movie = /<category[^>]*>\s*(Movie|Film)\s*</i.test(block) ? 1 : 0;
        (progs[ch] || (progs[ch] = [])).push([start, stop, inner(block, 'title'), inner(block, 'desc').slice(0, 400), ep, img, movie]);
      }
    }
    i = close + 12;
  }
  for (const k in progs) progs[k].sort((a, b) => a[0] - b[0]);
  channels.sort((a, b) => a.name.localeCompare(b.name));
  return { ok: true, fetchedAt: Date.now(), channels, progs };
}
