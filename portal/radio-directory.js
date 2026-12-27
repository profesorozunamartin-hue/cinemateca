// Only fetch directory metadata. Audio is opened by the listener's browser.
const mirrors = ['all', 'de1', 'fi1'].map((host) => 'https://' + host + '.api.radio-browser.info/json/');
const gist =
  'https://gist.githubusercontent.com/camammoli/21ce6e3ba07486bcd16a28cda967f0d9/raw/radios_argentinas_mammoli.txt';
const open = 'https://niftyopen.github.io/OpenStations/stations.json';
const iprd = 'https://raw.githubusercontent.com/iprd-org/iprd/main/streams/';
// Small fallback for Chaco if a directory times out. Streams checked 2026-12-27.
const chacoBackup = [
  ['Radio Provincia del Chaco 101.5', 'https://debred5.ecomchaco.com.ar:8443/radioecom'],
  ['Radio Del Puerto 92.1. Barranqueras Chaco', 'https://streaming.escuchanosonline.com:7106/stream'],
  ['LRA 26 Radio Nacional Resistencia', 'https://sa.mp3.icecast.magma.edge-access.net/sc_rad26'],
  ['Radio Facundo Quiroga 99.5 FM', 'https://01.solumedia.com.ar:9038/stream'],
  ['Radio Mitre Resistencia 90.7 FM', 'https://01.solumedia.com.ar:9068/stream'],
  ['Radio 10 Resistencia FM 92.9', 'https://01.solumedia.com.ar:9066/stream'],
  ['Fm Gualamba Resistencia', 'https://ssl.radiosnethosting.com/?port=9072'],
  [
    'La Radio 104.7 FM. Resistencia Chaco. Julio Wajcman',
    'https://server.laradio.online/proxy/laradio1047',
  ],
  ['Radio Croma 87.5 FM Resistencia', 'https://stream.zeno.fm/zmfc8fg22yzuv'],
  ['Radio UPCP', 'https://stream.zeno.fm/sdehum3c3v8uv'],
].map(([name, url]) => ({ name, url, code: 'AR', state: 'Chaco' }));
const cache = new Map();
export const normalize = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
export function secure(value) {
  try {
    const u = new URL(value);
    if (
      u.protocol !== 'https:' ||
      u.username ||
      u.password ||
      !u.hostname.includes('.') ||
      /^(localhost$|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)|\.(local|internal|localhost)$/.test(
        u.hostname,
      )
    )
      return '';
    u.hash = '';
    return u.href;
  } catch {
    return '';
  }
}
async function read(url, signal, plain = false, timeout = 5500) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < 900000) return hit.data;
  const abort = new AbortController(),
    stop = () => abort.abort();
  if (signal.aborted) throw Error('cancel');
  signal.addEventListener('abort', stop, { once: true });
  const timer = setTimeout(stop, timeout);
  try {
    const res = await fetch(url, {
      signal: abort.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-cache',
    });
    if (!res.ok) throw Error('source');
    const data = plain ? await res.text() : await res.json();
    if (cache.size >= 24) cache.delete(cache.keys().next().value);
    cache.set(url, { at: Date.now(), data });
    return data;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
async function browser(path, signal) {
  // Share one time budget across the fallback mirrors.
  const group = new AbortController();
  const stop = () => group.abort();
  if (signal.aborted) throw Error('cancel');
  signal.addEventListener('abort', stop, { once: true });
  const timer = setTimeout(stop, 5500);
  try {
    return await queryMirrors(path, group.signal);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
async function queryMirrors(path, signal) {
  for (const base of mirrors) {
    try {
      const data = await read(base + path, signal, false, base === mirrors[0] ? 2500 : 1800);
      if (Array.isArray(data)) return data;
    } catch (e) {
      if (signal.aborted) throw e;
    }
  }
  throw Error('directory');
}
export async function countries(signal) {
  const list = await browser('countries?hidebroken=true', signal);
  return list.map((x) => x.iso_3166_1).filter((x) => /^[A-Z]{2}$/.test(x));
}
function local(text) {
  return text.split(/\r?\n/).flatMap((line) => {
    const [url, name, state] = line.split('\t');
    if (!name || !state || /uruguay/i.test(state)) return [];
    return [{ url, name, state, code: 'AR' }];
  });
}
function playlist(text, code) {
  let info = '';
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('#EXTINF:')) info = line;
    else if (info && line.startsWith('https://')) {
      rows.push({
        code,
        url: line,
        name: info.slice(info.indexOf(',') + 1),
        logo: info.match(/tvg-logo="([^"]+)"/)?.[1],
        tags: info.match(/group-title="([^"]+)"/)?.[1],
      });
      info = '';
    }
  }
  return rows;
}
export function merge(rows, hls) {
  const urls = new Set(),
    names = new Map();
  for (const row of rows) {
    const url = secure(row.url),
      name = String(row.name || '')
        .replace(/\s+/g, ' ')
        .replace(/[. ]+versi[oó]n \d+$/i, '')
        .trim()
        .slice(0, 130);
    if (
      !url ||
      !name ||
      urls.has(url) ||
      (!hls && (/\.m3u8(?:$|\?)/i.test(url) || row.hls)) ||
      /\.(m3u|pls)(?:$|\?)/i.test(url)
    )
      continue;
    const code = /^[A-Z]{2}$/.test(row.code) ? row.code : '';
    // The same Resistencia station is listed under two names by the local sources.
    if (/^https:\/\/ssl\.radiosnethosting\.com\/(?:index\.php)?\?port=9122/.test(url)) continue; // HTML, not audio
    const id =
      code === 'AR' && /\bgualamba\b/i.test(name) && /resistencia/i.test(name)
        ? 'AR|gualamba|chaco'
        : code + '|' + normalize(name) + '|' + normalize(row.state);
    urls.add(url);
    if (names.has(id)) {
      names.get(id).alternates.push(url);
      continue;
    }
    names.set(id, {
      id,
      code,
      name,
      url,
      logo: secure(row.logo),
      state: String(row.state || '').slice(0, 65),
      tags: String(row.tags || '').slice(0, 120),
      alternates: [],
    });
  }
  return [...names.values()];
}
export async function directory({ mode, value, signal, offset = 0, hls = false, onFirst, enrich }) {
  const code = mode === 'world' ? value : ['ar', 'chaco'].includes(mode) ? 'AR' : '';
  const params = new URLSearchParams({
    hidebroken: 'true',
    order: 'clickcount',
    reverse: 'true',
    limit: '100',
    offset: String(offset),
  });
  if (code) params.set('countrycode', code);
  if (mode === 'chaco') params.set('state', 'Chaco');
  if (mode === 'search') params.set('name', value);
  if (mode === 'genre') params.set('tag', value);
  const tags = mode === 'news' ? ['news', 'noticias'] : mode === 'sport' ? ['sports', 'deportes'] : [''];
  // Radio Browser matches all tagList entries. Query each language separately instead.
  const tasks = [];
  for (const tag of tags) {
    const query = new URLSearchParams(params);
    if (tag) query.set('tag', tag);
    tasks.push(
      browser('stations/search?' + query, signal).then((items) => ({
        more: items.length === 100,
        rows: items
          .filter((x) => Number(x.lastcheckok) === 1)
          .map((x) => ({
            url: secure(x.url_resolved) || x.url,
            code: x.countrycode,
            state: x.state,
            name: x.name,
            tags: x.tags,
            logo: x.favicon,
            ...(enrich ? { homepage: x.homepage } : {}),
            hls: Number(x.hls) === 1,
          })),
      })),
    );
  }
  if (!offset) {
    const filter = (rows) => ({
      rows: rows.filter((x) => {
        if (mode === 'chaco') return /\bchaco\b/.test(normalize(x.state + ' ' + x.name));
        if (code) return x.code === code;
        if (mode === 'search') return normalize(x.name).includes(normalize(value));
        if (mode === 'genre') return normalize(x.tags).includes(normalize(value));
        if (mode === 'news') return /news|noticias/i.test(x.tags || x.name);
        if (mode === 'sport') return /sports|deportes/i.test(x.tags || x.name);
        return false;
      }),
    });
    if (code === 'AR' || mode === 'search')
      tasks.push(read(gist, signal, true).then((t) => filter(local(t))));
    if (code && /^[A-Z]{2}$/.test(code)) {
      const slug = code.toLowerCase();
      tasks.push(
        read(iprd + slug + '/' + slug + '.m3u', signal, true).then((t) => filter(playlist(t, code))),
      );
    }
    if (['world', 'genre', 'search', 'news', 'sport'].includes(mode))
      tasks.push(
        read(open, signal).then((d) =>
          filter(
            d.stations.map((x) => ({
              name: x.name,
              url: x.streamURL,
              code: x.country,
              tags: x.genre,
              logo: x.artworkURL,
            })),
          ),
        ),
      );
  }
  // Let the first usable source paint while the remaining directories finish.
  let shown = false;
  if (onFirst && !offset && tasks.length > 1) {
    for (const task of tasks) task.then(({ rows }) => {
      if (shown || signal.aborted || !rows.length) return;
      const initial = merge(rows, hls).slice(0, 48);
      if (!initial.length) return;
      shown = true;
      onFirst(enrich ? enrich(initial, rows) : initial);
    }).catch(() => {});
  }
  const results = await Promise.allSettled(tasks);
  const good = results.filter((x) => x.status === 'fulfilled').map((x) => x.value);
  if (!offset && mode === 'chaco' && good.length < tasks.length) good.push({ rows: chacoBackup });
  if (!good.length || (!good.some((x) => x.rows.length) && results[0].status === 'rejected'))
    throw Error('offline');
  const sources = good.flatMap((x) => x.rows);
  const stations = merge(sources, hls);
  return {
    rows: enrich ? enrich(stations, sources) : stations,
    more: good.some((x) => x.more),
    partial:
      results.some((x) => x.status === 'rejected' && mode === 'chaco') || results[0].status === 'rejected',
  };
}
