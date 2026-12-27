import { countries, directory, secure } from './radio-directory.js';

const sections = {
  ar: 'Argentina',
  chaco: 'Chaco',
  world: 'Países',
  genre: 'Géneros',
  sport: 'Deportes',
  news: 'Noticias',
  fav: '★ Favoritas',
  top: 'Más escuchadas',
  search: 'Buscar',
};
const genres = {
  rock: 'Rock',
  pop: 'Pop',
  folklore: 'Folklore',
  cumbia: 'Cumbia',
  chamame: 'Chamamé',
  tango: 'Tango',
  jazz: 'Jazz',
  classical: 'Clásica',
  electronic: 'Electrónica',
  reggae: 'Reggae',
  salsa: 'Salsa',
  metal: 'Metal',
  ambient: 'Ambient',
  'hip hop': 'Hip hop',
};
const failed = new Map();
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
let current;
export function openRadio({ profile = '', tv = false, returnTo, onClose } = {}) {
  if (current) return current;
  const dialog = el('dialog');
  dialog.setAttribute('aria-label', 'Radios del Mundo');
  dialog.style.cssText =
    'position:fixed!important;inset:0!important;margin:0!important;padding:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;background:#101114!important;border:0!important;overflow:hidden!important;display:block!important;transform:none!important;opacity:1!important';
  const host = el('div');
  dialog.append(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
 <link rel="stylesheet" href="/radios.css?v=mobile2">
 <main>
  <header><button id="exit" aria-label="Volver a CineMATE">‹</button>
  <h1>Radios del Mundo</h1>
  <form><input type="search" aria-label="Buscar emisora" maxlength="80" placeholder="Buscar emisora" autocomplete="off"><button aria-label="Buscar" type="submit">⌕</button></form>
  <div class="brand"><img src="/mate-transparent-icon.webp" width="80" height="87" alt=""><span>Cine<b>MATE</b></span></div></header>
  <nav aria-label="Explorar radios"></nav>
  <section><div id="heading"><h2></h2><span role="status" id="status"></span></div>
   <div id="keys" hidden></div><div id="grid"></div>
   <button id="more" hidden>Mostrar más</button>
   <details><summary>Créditos</summary><p>Radio Browser · IPRD · Radios Argentinas (camammoli) · OpenStations de niftyopen, CC BY 4.0 · github.com/niftyopen/OpenStations · Listas filtradas y combinadas</p></details>
  </section>
  <footer hidden><span class="wave" aria-hidden="true">▂▅▇▃▆</span><div><strong></strong><span id="state" role="status"></span></div>
   <button id="star"></button><button id="toggle"></button><button id="stop" aria-label="Detener">■</button></footer>
 </main>`;
  host.style.visibility = 'hidden';
  const style = root.querySelector('link');
  style.onload = () => {
    host.style.visibility = '';
    if (!closed)
      focus(
        tv && grid.firstChild ? grid.firstChild.querySelector('button') || grid.firstChild : nav.firstChild,
      );
  };
  style.onerror = () => {
    close();
    returnTo?.setAttribute('title', 'Volvé a intentar abrir Radios');
  };
  const $ = (s) => root.querySelector(s),
    grid = $('#grid'),
    input = $('input'),
    nav = $('nav'),
    more = $('#more'),
    status = $('#status'),
    keys = $('#keys');
  const artwork = tv ? null : import('./radio-logos.js')
    .then(({ webLogos, enrich }) => ({ ...webLogos(grid), enrich })).catch(() => null);
  let logos;
  const favKey = 'cm-radios:v1:' + encodeURIComponent(profile || 'guest');
  let saved = [];
  try {
    saved = JSON.parse(localStorage.getItem(favKey) || '[]').filter(
      (x) => x && secure(x.url) && x.id && Array.isArray(x.alternates),
    );
  } catch {}
  let labels;
  try {
    labels = new Intl.DisplayNames(['es'], { type: 'region' });
  } catch {}
  const region = (code) => (code && labels ? labels.of(code) : code);
  const hls = !!new Audio().canPlayType('application/vnd.apple.mpegurl');
  let request,
    mode = 'ar',
    value = '',
    offset = 0,
    rows = [],
    selected,
    audio,
    timer,
    closed = false,
    editing = false;
  const button = (text, fn, parent) => {
    const b = el('button', text);
    b.type = 'button';
    b.onclick = fn;
    parent.append(b);
    return b;
  };
  const focus = (node) => {
    node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const favorite = (id) => saved.some((x) => x.id === id);
  function stars() {
    for (const b of grid.querySelectorAll('.favorite')) {
      const yes = favorite(b.station.id);
      b.textContent = yes ? '★' : '☆';
      b.setAttribute('aria-pressed', yes);
      b.setAttribute(
        'aria-label',
        (yes ? 'Quitar de favoritas ' : 'Agregar a favoritas ') + b.station.name,
      );
    }
    if (selected) {
      $('#star').textContent = favorite(selected.id) ? '★' : '☆';
      $('#star').setAttribute('aria-label', 'Favorita');
      $('#star').setAttribute('aria-pressed', favorite(selected.id));
    }
  }
  function save(station) {
    saved = favorite(station.id) ? saved.filter((x) => x.id !== station.id) : [station, ...saved];
    try {
      localStorage.setItem(favKey, JSON.stringify(saved));
    } catch {
      status.textContent = 'Favoritas disponibles solo en esta sesión';
    }
    stars();
    if (mode === 'fav') {
      load('fav');
      focus(grid.querySelector('button') || nav.querySelector('[aria-pressed=true]'));
    }
  }
  function release() {
    clearTimeout(timer);
    const old = audio;
    audio = null;
    if (old) {
      old.pause();
      old.removeAttribute('src');
      old.load();
    }
  }
  function mark() {
    for (const b of grid.querySelectorAll('.tune'))
      b.setAttribute('aria-current', b.station.id === selected?.id);
  }
  function stop() {
    release();
    selected = null;
    $('footer').hidden = true;
    mark();
  }
  function play(station, index = 0) {
    release();
    selected = station;
    $('footer').hidden = false;
    $('strong').textContent = station.name;
    stars();
    mark();
    const urls = [station.url, ...station.alternates].map(secure).filter(Boolean);
    const state = $('#state'),
      toggle = $('#toggle');
    state.textContent = 'Conectando…';
    toggle.textContent = 'Pausar';
    const a = (audio = new Audio());
    function fail() {
      if (audio !== a) return;
      if (index + 1 < urls.length) {
        play(station, index + 1);
        return;
      }
      release();
      failed.set(station.id, Date.now() + 600000);
      state.textContent = 'Sin señal. Probá otra emisora.';
      toggle.textContent = 'Reintentar';
      if (mode !== 'fav') {
        const target = [...grid.querySelectorAll('.tune')].find((b) => b.station.id === station.id);
        if (target?.parentElement.contains(root.activeElement)) focus(toggle);
        target?.parentElement.remove();
      }
    }
    function wait() {
      if (audio !== a) return;
      clearTimeout(timer);
      timer = setTimeout(fail, 16000);
    }
    a.onplaying = () => {
      if (audio === a) {
        clearTimeout(timer);
        failed.delete(station.id);
        state.textContent = 'En vivo';
        toggle.textContent = 'Pausar';
      }
    };
    a.onwaiting = wait;
    a.onerror = fail;
    a.onended = fail;
    a.onpause = () => {
      if (audio === a) {
        clearTimeout(timer);
        state.textContent = 'En pausa';
        toggle.textContent = 'Escuchar';
      }
    };
    if (!urls.length) {
      fail();
      return;
    }
    a.src = urls[index];
    wait();
    a.play().catch((e) => {
      if (audio !== a || e.name === 'AbortError') return;
      if (e.name === 'NotAllowedError') {
        release();
        state.textContent = 'Elegí Escuchar para empezar';
        toggle.textContent = 'Escuchar';
      } else fail();
    });
  }
  $('#toggle').onclick = () => {
    if (audio && !audio.paused) audio.pause();
    else if (selected) play(selected);
  };
  $('#stop').onclick = () => {
    stop();
    focus(nav.querySelector('[aria-pressed=true]'));
  };
  $('#star').onclick = () => save(selected);
  function render(items) {
    const part = document.createDocumentFragment();
    for (const x of items) {
      if (mode !== 'fav' && failed.get(x.id) > Date.now()) continue;
      const card = el('article'),
        tune = button('', () => play(x), card);
      tune.className = 'tune';
      tune.station = x;
      const art = el('span', '♪', 'art');
      if (logos) logos.attach(art, x);
      else if (secure(x.logo)) {
        const img = el('img');
        img.alt = '';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => img.remove();
        img.src = x.logo;
        art.append(img);
      }
      const meta = el('div');
      meta.append(
        el('b', x.name),
        el(
          'span',
          [x.state, region(x.code), x.tags?.split(/[,;]/)[0]].filter(Boolean).join(' · ') ||
            'Radio en vivo',
        ),
      );
      tune.append(art, meta);
      const fav = button('', () => save(x), card);
      fav.className = 'favorite';
      fav.station = x;
      part.append(card);
    }
    grid.append(part);
    stars();
    mark();
  }
  function keyboard() {
    editing = true;
    keys.hidden = false;
    if (!keys.childElementCount)
      for (const c of [...'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789', 'Espacio', 'Borrar', 'Buscar']) {
        button(
          c,
          () => {
            if (c === 'Buscar') {
              search();
              return;
            }
            input.value =
              c === 'Borrar'
                ? input.value.slice(0, -1)
                : (input.value + (c === 'Espacio' ? ' ' : c)).slice(0, 80);
          },
          keys,
        );
      }
    focus(keys.firstChild);
  }
  function search() {
    const q = input.value.trim();
    if (q) load('search', q);
    else if (tv) keyboard();
    else input.focus();
  }
  $('form').onsubmit = (e) => {
    e.preventDefault();
    search();
  };
  if (tv) {
    input.readOnly = true;
    input.onclick = keyboard;
  }
  for (const [id, title] of Object.entries(sections)) {
    const b = button(title, () => (id === 'search' ? (tv ? keyboard() : input.focus()) : load(id)), nav);
    b.dataset.mode = id;
  }
  async function load(next, arg = '', append = false) {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    keys.hidden = true;
    editing = false;
    mode = next;
    value = arg;
    if (!append) {
      logos?.reset();
      grid.replaceChildren();
      rows = [];
      offset = 0;
      $('section').scrollTop = 0;
    }
    more.hidden = true;
    status.textContent = '';
    grid.setAttribute('aria-busy', 'true');
    grid.setAttribute('aria-label', 'Buscando emisoras');
    grid.classList.toggle('options', !arg && ['world', 'genre'].includes(next));
    for (const b of nav.children) b.setAttribute('aria-pressed', b.dataset.mode === next);
    $('h2').textContent =
      next === 'world' && arg
        ? region(arg)
        : next === 'genre' && arg
          ? genres[arg]
          : next === 'search'
            ? 'Resultados para «' + arg + '»'
            : sections[next];
    const first = grid.children.length;
    try {
      if (grid.classList.contains('options')) {
        let entries = Object.entries(genres);
        if (next === 'world') {
          let codes;
          try {
            codes = await countries(signal);
          } catch {
            codes = 'AR BR BO CL CO CU EC ES US FR IT MX PY PE UY VE'.split(' ');
          }
          if (signal.aborted) return;
          entries = codes.map((c) => [c, region(c)]).sort((a, b) => a[1].localeCompare(b[1], 'es'));
        }
        for (const [code, title] of entries) button(title, () => load(next, code), grid);
        status.textContent = '';
      } else {
        if (artwork && !logos) logos = await Promise.race([
          artwork, new Promise(resolve => setTimeout(resolve, 1800, null)),
        ]);
        if (signal.aborted) return;
        const onFirst = (initial) => {
          if (signal.aborted || append) return;
          rows.push(...initial);
          render(initial);
          grid.setAttribute('aria-busy', 'false');
          grid.removeAttribute('aria-label');
          if (tv && root.activeElement === nav.querySelector('[aria-pressed=true]'))
            focus(grid.querySelector('button'));
        };
        const result =
          next === 'fav'
            ? { rows: saved }
            : await directory({ mode: next, value: arg, offset, signal, hls, onFirst, enrich: logos?.enrich });
        if (signal.aborted) return;
        // Preserve focus and active audio when a later directory adds alternatives.
        if (!append && rows.length) {
          const incoming = new Map(result.rows.map(x => [x.id, x]));
          const cards = logos && new Map([...grid.querySelectorAll('.tune')].map(b => [b.station, b.querySelector('.art')]));
          const streams = new Map();
          if (logos) for (const row of result.rows) {
            for (const url of [row.url, ...row.alternates]) streams.set(url, row);
          }
          for (const x of rows) {
            const match = incoming.get(x.id);
            const image = logos && (match || streams.get(x.url));
            if (image?.icons && cards.has(x)) {
              x.icons = [...new Set([...image.icons, ...(x.icons || [])])];
              x.logo = x.icons[0] || '';
              logos.attach(cards.get(x), x);
            }
            if (match) x.alternates = [...new Set([...x.alternates, match.url, ...match.alternates])].filter(url => url !== x.url);
          }
        }
        const ids = new Set(rows.flatMap((x) => [x.id, x.url, ...x.alternates]));
        const fresh = result.rows.filter((x) => !ids.has(x.id) && !ids.has(x.url));
        rows.push(...fresh);
        // Keep the first TV render small even when local feeds contain hundreds of entries.
        const initialCount = append ? 0 : grid.children.length;
        let start = 0, firstBatch = true;
        function batch() {
          const before = grid.children.length;
          const end = firstBatch ? 48 - initialCount : start + 48;
          const moved = !firstBatch;
          firstBatch = false;
          if (end > start) render(fresh.slice(start, end));
          start = end;
          more.hidden = start >= fresh.length && !result.more;
          more.textContent = 'Mostrar más';
          more.onclick =
            start < fresh.length
              ? batch
              : () => {
                  offset += 100;
                  load(next, arg, true);
                };
          if (moved) {
            const firstNew = grid.children[before];
            focus(
              firstNew?.querySelector('button') ||
                firstNew ||
                (!more.hidden ? more : nav.querySelector('[aria-pressed=true]')),
            );
          }
        }
        batch();
        status.textContent = grid.children.length
          ? result.partial
            ? 'Listado parcial'
            : ''
          : next === 'fav'
            ? 'Marcá una estrella para guardar una radio.'
            : 'Sin emisoras disponibles.';
      }
    } catch {
      if (signal.aborted) return;
      status.textContent = 'No se pudo cargar la lista.';
      more.hidden = false;
      more.textContent = 'Reintentar';
      more.onclick = () => load(next, arg, append);
    }
    grid.setAttribute('aria-busy', 'false');
    grid.removeAttribute('aria-label');
    if (
      (tv || append) &&
      (root.activeElement == null ||
        root.activeElement === more ||
        keys.contains(root.activeElement) ||
        root.activeElement === input ||
        append ||
        nav.querySelector('[aria-pressed=true]') === root.activeElement)
    ) {
      const card = grid.children[first];
      focus(
        card?.querySelector('button') ||
          card ||
          (!more.hidden ? more : nav.querySelector('[aria-pressed=true]')),
      );
    }
  }
  function close() {
    if (closed) return;
    closed = true;
    logos?.reset();
    request?.abort();
    stop();
    current = null;
    window.removeEventListener('pagehide', close);
    dialog.close();
    dialog.remove();
    returnTo?.focus({ preventScroll: true });
    onClose?.();
  }
  function back() {
    if (editing) {
      keys.hidden = true;
      editing = false;
      focus(input);
    } else if (value && (mode === 'world' || mode === 'genre')) load(mode);
    else close();
    return true;
  }
  function key(k) {
    const active = root.activeElement;
    if (k === 'stop') {
      stop();
      focus(nav.firstChild);
      return true;
    }
    if (k === 'playPause' || k === 'play' || k === 'pause') {
      if (
        selected &&
        (k === 'playPause' ||
          (k === 'pause' && audio && !audio.paused) ||
          (k === 'play' && (!audio || audio.paused)))
      )
        $('#toggle').click();
      return true;
    }
    if (k === 'ok') {
      active?.click();
      return true;
    }
    if (k === 'menu') {
      focus(nav.firstChild);
      return true;
    }
    if (k === 'down' && $('footer').contains(active)) return true;
    if (k === 'up' && $('footer').contains(active)) {
      focus(grid.querySelector('button') || nav.firstChild);
      return true;
    }
    if (k === 'down' && active === more && selected) {
      focus($('#toggle'));
      return true;
    }
    if (!active) {
      focus($('#exit'));
      return true;
    }
    if (k === 'up' && nav.contains(active)) {
      focus(input);
      return true;
    }
    if (k === 'down' && $('header').contains(active)) {
      focus(nav.querySelector('[aria-pressed=true]'));
      return true;
    }
    if (k === 'down' && nav.contains(active)) {
      if (editing) focus(keys.firstChild);
      else focus(grid.querySelector('button') || (!more.hidden ? more : $('#exit')));
      return true;
    }
    if (k === 'up' && grid.contains(active)) {
      const row = active.closest('article') || active;
      if (row.offsetTop === grid.firstElementChild.offsetTop) {
        focus(editing ? keys.lastChild : nav.querySelector('[aria-pressed=true]'));
        return true;
      }
    }
    if (k === 'left' && grid.contains(active) && active.matches('.tune,.options>button')) {
      const row = active.closest('article') || active;
      if (row.offsetLeft === grid.firstElementChild.offsetLeft) {
        focus(nav.querySelector('[aria-pressed=true]'));
        return true;
      }
    }
    if (k === 'right' && grid.contains(active) && selected && active.matches('.favorite')) {
      const next = active.parentElement.nextElementSibling;
      if (!next || next.offsetTop !== active.parentElement.offsetTop) {
        focus($('#toggle'));
        return true;
      }
    }
    if (k === 'down' && grid.contains(active) && selected) {
      const row = active.closest('article') || active;
      if (row.getBoundingClientRect().bottom >= $('section').getBoundingClientRect().bottom - 8) {
        const next = [...grid.children].find(
          (b) => b.offsetTop > row.offsetTop && b.offsetLeft === row.offsetLeft,
        );
        if (next) {
          focus(next.querySelector(active.matches('.favorite') ? '.favorite' : 'button') || next);
          return true;
        }
      }
    }
    const vertical = k === 'up' || k === 'down',
      sign = k === 'up' || k === 'left' ? -1 : 1;
    const pos = (b) => {
      const r = b.getBoundingClientRect();
      return vertical ? [r.y + r.height / 2, r.x + r.width / 2] : [r.x + r.width / 2, r.y + r.height / 2];
    };
    const [x, y] = pos(active);
    let best = Infinity,
      target;
    for (const b of root.querySelectorAll('button,input')) {
      if (!b.getClientRects().length) continue;
      if (vertical && grid.contains(active) && b.closest('footer') && k === 'up') continue;
      if (
        !vertical &&
        b.closest('nav,header,section,footer') !== active.closest('nav,header,section,footer')
      )
        continue;
      const [u, v] = pos(b),
        distance = (u - x) * sign,
        side = Math.abs(v - y);
      if (distance < 5 || (!vertical && side > 35)) continue;
      if (vertical && grid.contains(active) && grid.contains(b) && Math.abs(distance) < 15) continue;
      const score = distance + side * 3;
      if (score < best) {
        best = score;
        target = b;
      }
    }
    focus(target);
    return true;
  }
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      back();
      return;
    }
    if (!tv) return;
    const command = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      Enter: 'ok',
    }[e.key];
    if (command) {
      e.preventDefault();
      if (!e.repeat || command !== 'ok') key(command);
    }
  });
  dialog.oncancel = (e) => {
    e.preventDefault();
    back();
  };
  $('#exit').onclick = close;
  window.addEventListener('pagehide', close);
  document.body.append(dialog);
  dialog.showModal();
  current = { back, key, close };
  focus(nav.firstChild);
  load('ar');
  return current;
}
