import { readFileSync } from 'node:fs';
import { SITE_ORIGIN } from './seo-config.mjs';

const key = readFileSync(new URL('./indexnow-key.txt', import.meta.url), 'utf8').trim();
const sitemap = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
if (!/^[a-z0-9]{32}$/i.test(key) || !urlList.length ||
    urlList.some(url => new URL(url).origin !== SITE_ORIGIN)) {
  throw new Error('Invalid IndexNow key or sitemap');
}
const payload = {
  host: new URL(SITE_ORIGIN).host,
  key,
  keyLocation: SITE_ORIGIN + '/' + key + '.txt',
  urlList
};
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--dry-run') {
  console.log('Dry run:', urlList.length, 'URLs');
  console.log(JSON.stringify(payload, null, 2));
} else if (!args.length) {
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000)
  });
  console.log('IndexNow HTTP', response.status, urlList.length, 'URLs');
  if (![200, 202].includes(response.status)) {
    console.error(await response.text());
    process.exitCode = 1;
  }
} else {
  throw new Error('Usage: node tools/submit_indexnow.mjs [--dry-run]');
}
