const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '../portal');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.TV_CHROME || undefined });
  try {
    for (const platform of ['desktop','mobile','pwa','tv']) {
      const tv = platform === 'tv', phone = ['mobile','pwa'].includes(platform);
      const page = await browser.newPage({
        viewport: {width: phone ? 360 : 1280, height: 800}, isMobile: phone, hasTouch: phone,
        userAgent: tv ? 'CineMATE-TV/1.0' : phone ? 'Android Mobile Chrome/138' : 'Chrome/138'
      });
      if (platform === 'pwa') await page.addInitScript(() => Object.defineProperty(navigator,'standalone',{value:true}));
      // Chromium's test driver silently discards /favicon.ico. Redirect that
      // single synthetic station icon to the same fixture as the other images.
      await page.addInitScript(() => {
        const prop = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
        Object.defineProperty(HTMLImageElement.prototype,'src',{...prop,set(value){
          prop.set.call(this, value === 'https://img.test/favicon.ico' ? 'https://img.test/icon.png' : value);
        }});
      });
      let downloads = 0, modules = 0;
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(5000);
      await page.route('**/*', async r => {
        const u = new URL(r.request().url());
        const headers = {'Access-Control-Allow-Origin':'*'};
        if (u.host === 'local.test') {
          if (u.pathname === '/') return r.fulfill({contentType:'text/html',body:'<body>Inicio</body>'});
          if (u.pathname === '/radio-logos.js') modules++;
          return r.fulfill({path:path.join(root,u.pathname)});
        }
        if (u.host === 'gist.githubusercontent.com')
          return r.fulfill({headers,body:tv?'':'https://audio.test/one\tRadio Uno\tChaco'});
        if (u.host === 'raw.githubusercontent.com') return r.fulfill({headers,body:''});
        if (u.host.endsWith('radio-browser.info')) {
          await new Promise(ok => setTimeout(ok,180));
          const item = {countrycode:'AR',state:'Chaco',lastcheckok:1};
          return r.fulfill({headers,json:[
            {...item,name:'Radio Uno',url:'https://audio.test/one',favicon:'https://img.test/one.png'},
            {...item,name:'Dos',url:'https://audio.test/two',favicon:'http://img.test/two.png'},
            {...item,name:'Tres',url:'https://audio.test/three',homepage:'https://img.test/'},
            {...item,name:'Cuatro',url:'https://audio.test/four'},
            {...item,name:'Cuatro',url:'https://audio.test/four',favicon:'https://img.test/four.png'}
          ]});
        }
        if (u.host === 'img.test' && u.protocol === 'https:') {
          downloads++;
          return r.fulfill({headers,contentType:'image/png',path:path.join(root,'cinemate-192.png')});
        }
        return r.abort();
      });
      async function open() {
        await page.goto('https://local.test/');
        await page.evaluate(async tv => (await import('/radios.js')).openRadio({tv}) && true,tv);
        await page.locator('.tune').nth(3).waitFor();
        await page.waitForFunction(count => {
          const dom = document.querySelector('dialog > div').shadowRoot;
          return [...dom.querySelectorAll('.art img')].filter(x=>x.naturalWidth>0).length===count;
        },tv?1:4);
      }
      await open();
      if (!tv) {
        await page.waitForFunction(async()=> (await (await caches.open('cm-radio-logos-v1')).keys()).length===4);
        assert.equal(downloads,4);
        await open();
        assert.equal(downloads,4);
      } else {
        assert.equal(modules,0);
        assert.deepEqual(await page.evaluate(()=>caches.keys()),[]);
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',platform,downloads);
      await page.close();
    }
  } finally {await browser.close()}
})();
