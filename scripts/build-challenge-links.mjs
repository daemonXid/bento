// Public challenges and the walkthroughs (/try/map/) share the built app and its CSP. Give each one its own
// title, preview and canonical URL so a pasted link asks the question immediately.
// After editing the questions run "node scripts/build-challenge-links.mjs --cards" (or --walks, after
// "npm run build:web", for the walkthroughs in atlas/toys.js) with Chromium installed. A normal web build only needs
// the committed PNGs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { changes, challengePath, nameOf } from '../src/atlas/changeChallenges.js';
import { TOYS, walkPath } from '../src/atlas/toys.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const images = path.join(root, 'site/media/challenges');
const walks = path.join(root, 'site/media/walkthroughs');
const dist = path.join(root, 'dist-web');
const esc = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const origin = 'https://takeitapart.app';
const filename = (item) => item.id + '.png';

if (process.argv.includes('--cards')) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch();
  const logo = fs.readFileSync(path.join(root, 'site/img/logo.svg'), 'utf8');
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  fs.mkdirSync(images, { recursive: true });
  try {
    for (const item of changes) {
      await page.setContent(`<!DOCTYPE html><meta charset="utf-8">
      <style>
        *{box-sizing:border-box}
        body{margin:0;padding:58px 72px 64px;height:630px;display:flex;flex-direction:column;justify-content:space-between;
          background:#fbf8f3;color:#1f1b16;font:600 34px/1.25 system-ui}
        header,header div,footer{display:flex;align-items:center;gap:14px}
        header,footer{justify-content:space-between}
        header svg{height:45px;width:45px}
        header span{font:600 26px ui-monospace,monospace;color:#6445d1;background:#eee8ff;padding:13px 21px;border-radius:15px}
        h1{font:750 86px/1.04 ui-rounded,system-ui;letter-spacing:-3px;text-wrap:balance;margin:0;max-width:1050px}
        footer{color:#63584e;font-size:27px}
        footer b{color:white;background:#23201b;font:650 30px/1.3 ui-rounded,system-ui;padding:19px 30px;border-radius:20px}
      </style>
      <header><div>${logo}Bento</div><span>${nameOf(item)} #${item.number}</span></header>
      <h1>${esc(item.title)}</h1>
      <footer><b>Try the challenge &nbsp; →</b>takeitapart.app</footer>`);
      if (
        await page
          .locator('h1')
          .evaluate((el) => el.offsetHeight > 273 || el.scrollWidth > el.clientWidth)
      )
        throw new Error('Check the preview for ' + item.id);
      await page.screenshot({ path: path.join(images, filename(item)) });
    }
  } finally {
    await browser.close();
  }
} else if (process.argv.includes('--walks')) {
  // the question, and the thing itself come apart, as /try draws it
  const { chromium } = await import('playwright-core');
  const { createServer } = await import('node:http');
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const server = createServer((req, res) => {
    const at = new URL(req.url, 'http://x').pathname.replace(/^\/try\//, '') || 'index.html';
    const file = path.join(dist, at);
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory())
      return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  }).listen(0);
  const base = `http://localhost:${/** @type {any} */ (server.address()).port}/try/`;
  const browser = await chromium.launch();
  const logo = fs.readFileSync(path.join(root, 'site/img/logo.svg'), 'utf8');
  fs.mkdirSync(walks, { recursive: true });
  try {
    const app = await browser.newPage({
      viewport: { width: 1280, height: 900 },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });
    // (nothing is counted, and it's the day they're all out)
    await app.route('**/rpc/**', (r) => r.abort());
    await app.clock.setFixedTime(new Date('2027-01-05T12:00:00'));
    const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    for (const toy of TOYS) {
      // (the map's own layers, on the streets of Paris)
      const own = path.join(root, `docs/media/${toy.id}-layers.png`);
      let art = fs.existsSync(own) ? fs.readFileSync(own) : null;
      if (!art) {
        await app.goto(`${base}?play=${toy.id}`);
        await app.locator('#root .fp .e5-go').waitFor();
        await app.addStyleTag({
          content:
            'body *{background-color:transparent!important}body{background:#fbf8f3!important}',
        });
        art = await app.locator('.e5-block').screenshot();
      }
      await card.setContent(`<!DOCTYPE html><meta charset="utf-8">
      <style>
        *{box-sizing:border-box}
        body{margin:0;height:630px;display:grid;grid-template-columns:600px 1fr;background:#fbf8f3;color:#1f1b16}
        div{display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;padding:56px 0 58px 64px}
        header{display:flex;align-items:center;gap:14px;font:700 34px ui-rounded,system-ui}
        header svg{height:48px;width:48px}
        h1{margin:0;font:600 72px/1.06 'Iowan Old Style','Source Serif 4',Georgia,serif;letter-spacing:-1.5px;text-wrap:balance}
        b{color:#fbf8f3;background:#1f1b16;font:650 29px/1 ui-rounded,system-ui;padding:21px 32px;border-radius:99px}
        small{position:absolute;right:26px;bottom:20px;font:500 17px system-ui;color:#655c53}
        img{place-self:center;max-width:${toy.id === 'map' ? 590 : 540}px;max-height:590px}
      </style>
      <div><header>${logo}bento</header><h1>${esc(toy.head)}</h1><b>Take it apart</b></div>
      <img src="data:image/png;base64,${art.toString('base64')}">
      ${toy.id === 'map' ? '<small>Paris streets © OpenStreetMap contributors</small>' : ''}`);
      if (await card.locator('h1').evaluate((el) => el.offsetHeight > 320))
        throw new Error('Check the preview for ' + toy.id);
      await card.screenshot({ path: path.join(walks, toy.id + '.png') });
    }
  } finally {
    await browser.close();
    server.close();
  }
} else {
  const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  /** /try's page with its own address, words and picture @param {{ url: string, title: string, desc: string, image: string }} page */
  const page = ({ url, title, desc, image }) => {
    const html = template
      // (that screen is /try's own: these open on their question)
      .replace(
        /<!-- Made by scripts\/build-first-paint[\s\S]*?<script src="\.\/first\.js"><\/script>/,
        '',
      )
      .replace(/(src|href)="\.\//g, '$1="/try/')
      .replace(/<title>.*?<\/title>/, `<title>${title} · Bento</title>`)
      .replace(/<meta name="description" [^>]*>/, `<meta name="description" content="${desc}" />`)
      .replace(
        /<meta property="og:title" [^>]*>/,
        `<meta property="og:title" content="${title}" />`,
      )
      .replace(
        /<meta property="og:description" [^>]*>/,
        `<meta property="og:description" content="${desc}" />`,
      )
      .replace(
        /<meta property="og:image" [^>]*>/,
        `<meta property="og:image" content="${origin}/media/${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${title}" />`,
      )
      .replaceAll(`"${origin}/try/"`, `"${url}"`);
    if (
      !html.includes(`href="${url}"`) ||
      !html.includes('src="/try/assets/') ||
      !html.includes(`content="${title}"`)
    )
      throw new Error('Missing tags for ' + url);
    const dir = path.join(dist, url.slice(`${origin}/try/`.length));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
  };
  for (const item of changes) {
    if (!fs.existsSync(path.join(images, filename(item))))
      throw new Error('Render the card for ' + item.id);
    page({
      url: origin + challengePath(item),
      title: esc(`${nameOf(item)} · ${item.title}`),
      desc: esc(item.prompt),
      image: `challenges/${filename(item)}`,
    });
  }
  for (const toy of TOYS) {
    if (!fs.existsSync(path.join(walks, toy.id + '.png')))
      throw new Error('Render the card for ' + toy.id);
    page({
      url: origin + walkPath(toy),
      title: esc(toy.head),
      desc: esc(`${toy.more} Take it apart, break it and fix it, right in your browser.`),
      image: `walkthroughs/${toy.id}.png`,
    });
  }
  console.log(`✓ ${changes.length} challenge links and ${TOYS.length} walkthroughs with previews`);
}
