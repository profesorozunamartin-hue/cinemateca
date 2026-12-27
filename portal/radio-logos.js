// Web only. Keep the directory's HTTPS and host restrictions for every candidate.
import { secure, normalize } from './radio-directory.js';

function https(value) {
  return secure(String(value || '').trim().replace(/^http:\/\//i, 'https://'));
}
function nameKey(row) {
  return row.code + '|' + normalize(row.name).replace(/^radio /, '');
}

// Preserve the original audio, ordering and identity, even for duplicate listings.
export function enrich(stations, sources) {
  const byStream = new Map(), byName = new Map();
  for (const row of sources) {
    const direct = https(row.logo);
    const site = https(row.homepage);
    const icon = site ? new URL('/favicon.ico', site).href : '';
    if (!direct && !icon) continue;
    const key = nameKey(row);
    const entry = { direct, icon, state: normalize(row.state) };
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(entry);
    const url = secure(row.url);
    if (url) {
      if (!byStream.has(url)) byStream.set(url, []);
      byStream.get(url).push(entry);
    }
  }
  for (const station of stations) {
    const exact = [station.url, ...station.alternates].flatMap(url => byStream.get(url) || []);
    const named = (byName.get(nameKey(station)) || []).filter(row =>
      !row.state || !station.state || row.state === normalize(station.state));
    const matches = [...exact, ...named];
    station.icons = [...new Set([secure(station.logo), ...matches.map(x => x.direct),
      ...matches.map(x => x.icon)].filter(Boolean))].slice(0, 5);
    station.logo = station.icons[0] || '';
  }
  return stations;
}

const storage = 'cm-radio-logos-v1';
let writes = Promise.resolve();
function persist(cache, key, url, img) {
  if (!cache) return;
  // Opaque cross-origin images cannot be read into a canvas. Retain their
  // working URL and let the browser manage the HTTP copy.
  let pixels = '';
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 128 / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    pixels = canvas.toDataURL('image/png');
  } catch {}
  const record = { url, pixels, time: Date.now() };
  writes = writes.then(async () => {
    await cache.put(key, Response.json(record));
    const keys = await cache.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - 128))) await cache.delete(old);
  }).catch(() => {});
}

function picture(src, cors) {
  return new Promise(resolve => {
    const img = new Image();
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    if (cors) img.crossOrigin = 'anonymous';
    const finish = result => {
      clearTimeout(timer);
      img.onerror = img.onload = null;
      resolve(result);
    };
    const timer = setTimeout(() => { img.removeAttribute('src'); finish(null); }, 3500);
    img.onload = () => finish(img.naturalWidth >= 8 && img.naturalHeight >= 8 ? img : null);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

export function webLogos(grid) {
  let store;
  try { store = caches.open(storage).catch(() => null); } catch {}
  const pending = new Set(), jobs = new WeakMap();
  let busy = 0;
  async function show(art, job) {
    const { key, urls } = job;
    const active = () => grid.isConnected && grid.contains(art) && jobs.get(art) === job;
    const cache = await store;
    let saved;
    try {
      const hit = await cache?.match(key);
      if (hit) saved = await hit.json();
    } catch {}
    if (!active()) return;
    const prior = secure(saved?.url);
    const fresh = prior && Date.now() - saved.time < 14 * 86400000;
    if (fresh && saved.pixels?.startsWith('data:image/png;base64,')) {
      const img = await picture(saved.pixels, false);
      if (!active()) return;
      if (img) {
        art.replaceChildren(img);
        if (!urls.length || urls.includes(prior)) return;
      }
    }
    for (const url of new Set([...urls, fresh && prior].filter(Boolean))) {
      if (!active()) return;
      const cors = cache && !(fresh && prior === url && !saved.pixels);
      let img = await picture(url, cors);
      if (!img && cors && active()) img = await picture(url, false);
      if (!img || !active()) continue;
      art.replaceChildren(img);
      if (!fresh || prior !== url || cors) persist(cache, key, url, img);
      return;
    }
  }
  function pump() {
    while (busy < 4 && pending.size) {
      const art = pending.values().next().value;
      pending.delete(art);
      if (!grid.contains(art)) continue;
      busy++;
      show(art, jobs.get(art)).catch(() => {}).finally(() => { busy--; pump(); });
    }
  }
  const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      pending.add(entry.target);
    }
    pump();
  }, { rootMargin: '180px' });
  function attach(art, station) {
    const urls = [...new Set([station.logo, ...(Array.isArray(station.icons) ? station.icons : [])]
      .map(https).filter(Boolean))].slice(0, 5);
    if (jobs.get(art)?.urls.join() === urls.join()) return;
    const key = '/__radio-logo/' + encodeURIComponent(station.id);
    jobs.set(art, { key, urls });
    if (observer) observer.observe(art);
    else { pending.add(art); queueMicrotask(pump); }
  }
  return { attach, reset() { observer?.disconnect(); pending.clear(); } };
}
