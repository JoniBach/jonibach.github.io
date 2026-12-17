// Build index.html from site.json: every word goes into the HTML, so the page
// reads without scripts and in search engines, and with scripts it draws
// itself in dots.
//
//   node build.mjs          (needs Chrome, and playwright-core: npm i --no-save playwright-core)
//
// It serves this folder, builds the site in a browser with dotSite(), checks
// it with the WCAG audit, and writes what site.toHTML() returns.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const require = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url);
const { chromium } = require('playwright-core');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
  if (path === '/blank') {
    response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><html lang="en"><title>build</title><body>');
    return;
  }
  try {
    const body = await readFile(join(root, path));
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;

const DESCRIPTION =
  'James Crook: front end developer in Bristol. Tools, design systems and 3D for the browser, made in the open. A portfolio drawn entirely in dots.';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (error) => console.error('page error:', error.message));
await page.exposeFunction('resize', (width) => page.setViewportSize({ width, height: 800 }));
await page.goto(`${base}/blank`);
const { html, failures } = await page.evaluate(async () => {
  const { dotSite, defineBlock } = await import('/dot/dot-site.js');
  await import('/dot/dot-snake.js');
  await import('/dot/dot-bubbles.js');
  // { "type": "bubbles", "text": "...", "labels": "..." }: a button that plays a bubble shooter on the page.
  defineBlock('bubbles', (block) => {
    const game = Object.assign(document.createElement('dot-bubbles'), { textContent: block.text ?? 'Shoot this page' });
    game.setAttribute('page', '');
    if (block.labels) game.setAttribute('labels', block.labels);
    return game;
  });
  // { "type": "snake", "text": "..." }: a button that lets a snake loose to eat the page.
  defineBlock('snake', (block) => Object.assign(document.createElement('dot-snake'), { textContent: block.text ?? 'Eat this page' }));
  const { audit } = await import('/dot/dot-audit.js');
  const json = await (await fetch('/site.json')).json();
  const site = dotSite(document.body, json, { hash: false });
  const failures = [];
  // Check every page as a wide window and as a phone.
  for (const width of [1280, 390]) {
    await window.resize(width);
    for (const name of site.pages) {
      site.go(name);
      await new Promise((done) => setTimeout(done, 500));
      for (const failure of audit(site.element).failures) {
        failures.push(`${name} at ${width}: ${failure.criterion} ${failure.message} ${failure.where.join(', ')}`);
      }
    }
  }
  site.go(json.start);
  await new Promise((done) => setTimeout(done, 200));
  return { html: site.toHTML({ scripts: './dot/' }), failures };
});
await browser.close();
server.close();
if (failures.length) {
  console.error(`The audit found ${failures.length} faults:\n${failures.join('\n')}`);
  process.exit(1);
}

const head =
  `<meta name="description" content="${DESCRIPTION}">\n` +
  '<meta property="og:title" content="James Crook">\n' +
  `<meta property="og:description" content="${DESCRIPTION}">\n` +
  '<meta property="og:type" content="website">\n' +
  '<meta property="og:url" content="https://jonibach.github.io/">\n' +
  '<meta property="og:image" content="https://jonibach.github.io/assets/james.jpg">\n' +
  '<meta name="theme-color" content="#000000">\n' +
  '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 8 8%22%3E%3Crect width=%228%22 height=%228%22/%3E%3Cg fill=%22%23fff%22%3E%3Ccircle cx=%222%22 cy=%222%22 r=%22.8%22/%3E%3Ccircle cx=%224%22 cy=%222%22 r=%22.8%22/%3E%3Ccircle cx=%226%22 cy=%222%22 r=%22.8%22/%3E%3Ccircle cx=%224%22 cy=%224%22 r=%22.8%22/%3E%3Ccircle cx=%222%22 cy=%226%22 r=%22.8%22/%3E%3Ccircle cx=%224%22 cy=%226%22 r=%22.8%22/%3E%3C/g%3E%3C/svg%3E">\n' +
  // Without scripts the real words show as ordinary text.
  '<noscript><style>body{background:#000;color:#fff;font:18px/1.6 system-ui,sans-serif;max-width:40em;margin:2em auto;padding:0 1em}a{color:#fff}section[hidden]{display:block}</style></noscript>\n';
const scripts =
  '<script type="module" src="./dot/dot-snake.js"></script>\n<script type="module" src="./dot/dot-bubbles.js"></script>\n';
await writeFile(join(root, 'index.html'), html.replace('</head>', `${head}${scripts}</head>`));
console.log(`index.html written: ${html.length} characters, audit clean at AAA on every page.`);
