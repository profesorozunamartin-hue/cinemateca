const { chromium } = require('playwright'),
  fs = require('fs'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.TV_CHROME || undefined,
    args: ['--disable-gpu'],
  });
  // Local PCM silence exercises HTMLAudioElement without contacting public stations.
  const wav = Buffer.alloc(44 + 8000 * 20, 128);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  try {
    for (let platform of ['desktop', 'mobile', 'pwa', 'tv']) {
      const tv = platform === 'tv',
        mobile = ['mobile', 'pwa'].includes(platform);
      let p = await browser.newPage({
        viewport: { width: mobile ? 360 : 1280, height: mobile ? 780 : 720 },
        isMobile: mobile,
        hasTouch: mobile,
        userAgent: tv ? 'CineMATE-TV/1.0' : mobile ? 'Android Mobile Chrome/138' : 'Chrome/138',
      });
      p.setDefaultTimeout(4200);
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      if (platform === 'pwa')
        await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
      let calls = 0;
      await p.route('**/*', async (r) => {
        const u = new URL(r.request().url()),
          file = 'portal' + u.pathname;
        const json = (data) => r.fulfill({ json: data, headers: { 'Access-Control-Allow-Origin': '*' } });
        if (u.hostname.endsWith('radio-browser.info')) {
          calls++;
          if (u.pathname.endsWith('countries')) return json([{ iso_3166_1: 'AR' }, { iso_3166_1: 'BR' }]);
          return json([
            {
              name: 'FM Uno',
              countrycode: 'AR',
              state: 'Chaco',
              url: 'https://audio.test/live',
              lastcheckok: 1,
            },
            { name: 'Copia', url: 'https://audio.test/live', lastcheckok: 1 },
            { name: 'FM Dos', url: 'https://audio.test/test', lastcheckok: 1 },
            { name: 'Caída', url: 'https://audio.test/down', lastcheckok: 0 },
          ]);
        }
        if (u.hostname === 'audio.test') return r.fulfill({ body: wav, contentType: 'audio/wav' });
        if (u.hostname !== 'local.test') return r.abort();
        if (u.pathname === '/api/sala')
          return json(
            Array.from({ length: 20 }, (_, id) => ({
              id: String(id),
              title: 'Obra ' + id,
              genre: 'Drama',
              wide: '/mate-transparent-icon.webp',
              poster: '/mate-transparent-icon.webp',
            })),
          );
        if (u.pathname.startsWith('/api/')) return json({ ok: true, movies: [] });
        if (!tv && u.pathname === '/index.html') {
          let html = fs
            .readFileSync(file, 'utf8')
            .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (t) =>
              /src="\/(tv-nav|web-app|collections)\.js/.test(t) ? t : '',
            );
          return r.fulfill({ body: html, contentType: 'text/html' });
        }
        return fs.existsSync(file) && fs.statSync(file).isFile() ? r.fulfill({ path: file }) : r.abort();
      });
      await p.goto('https://local.test/' + (tv ? 'sala-tv' : 'index') + '.html');
      await p.waitForTimeout(250);
      const launcher = p.locator(tv ? '#rail button:last-child' : '.cm-radios');
      assert(await launcher.isVisible());
      assert.equal(calls, 0);
      const press = (k) => p.evaluate((k) => (k === 'back' ? cmAndroidTVBack() : cmAndroidTVKey(k)), k);
      if (tv) {
        await p.locator('#rail button').nth(-2).focus();
        await press('down');
        await press('ok');
      } else await launcher.click();
      await p.locator('.tune').first().waitFor();
      const brand = p.locator('dialog[open] .brand');
      assert.equal(await brand.textContent(), 'CineMATE');
      assert.equal(await brand.locator('img').getAttribute('src'), '/mate-transparent-icon.webp');
      assert.equal(await brand.locator('b').evaluate((b) => getComputedStyle(b).color), 'rgb(214, 183, 124)');
      assert.equal(await p.locator('.tune').count(), 2);
      await p.waitForTimeout(150);
      if (tv) {
        await press('ok');
      } else await p.locator('.tune').first().click();
      await p.getByText('En vivo', { exact: true }).filter({ visible: true }).first().waitFor();
      await p.locator('.favorite').first().click();
      await p.locator('[data-mode=fav]').click();
      assert.equal(await p.locator('.tune').count(), 1);
      await p.locator('#toggle').last().click();
      await p.getByText('En pausa', { exact: true }).waitFor();
      await p.locator('#toggle').last().click();
      await p.locator('[data-mode=genre]').click();
      await p.locator('#grid button').first().click();
      await p.locator('.tune').first().waitFor();
      if (tv) {
        await p.locator('[data-mode=search]').click();
        await press('ok');
        await press('right');
        await press('ok');
        assert.equal(await p.locator('dialog[open] input').inputValue(), 'AB');
        await press('back');
      } else {
        await p.locator('dialog[open] input').fill('Uno');
        await p.locator('dialog[open] input').press('Enter');
        await p.getByText('Resultados para «Uno»').waitFor();
      }
      await p.locator('[data-mode=world]').click();
      await p.locator('#grid button').first().click();
      await p.locator('.tune').first().waitFor();
      if (tv) {
        await press('back');
        await p.locator('#grid.options').waitFor();
        await press('back');
      } else {
        await p.keyboard.press('Escape');
        await p.keyboard.press('Escape');
      }
      await p.locator('dialog[aria-label="Radios del Mundo"]').waitFor({ state: 'detached' });
      assert.equal(await launcher.evaluate((b) => document.activeElement === b), true);
      assert.deepEqual(errors, []);
      console.log('PASS', platform);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
