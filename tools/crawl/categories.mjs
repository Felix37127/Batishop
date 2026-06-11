// ─────────────────────────────────────────────────────────────
// BATISHOP — listing produits PAR CATÉGORIE via l'API front
// markeplay (searchmode "urlresults"). Donne l'appartenance
// produit↔catégorie exacte + prix/images des premiers items.
// Sortie : out/<site>-catmap.json (reprise incrémentale)
// Usage : node tools/crawl/categories.mjs bricobros buymore
// ─────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const UA = 'Mozilla/5.0 (compatible; BatishopBot/1.0; +https://batishop.example/bot)';
const API = 'https://feapi-cors-001.markeplay.com/data/3.0/contents/getresults';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RICH_SAMPLES = 18; // items enrichis (prix/image) par catégorie

const args = process.argv.slice(2);
const REFRESH_RICH = args.includes('--refresh-rich');
const targets = args.filter((a) => !a.startsWith('--')).length
  ? args.filter((a) => !a.startsWith('--'))
  : ['bricobros', 'buymore'];

const priceOf = (it) =>
  it.promoprice?.fullprice || it.regularprice?.fullprice || it.textprice || '';

async function apiPage(base, pageUrl, tries = 3) {
  const body = {
    searchmode: 'urlresults',
    sessionid: 'ScV3' + Math.random().toString(36).slice(2, 12),
    token: null,
    clientdata: { clienturl: pageUrl, referrer: base, navigator: { useragent: UA, language: 'it' } },
    jsondata: JSON.stringify({ url: pageUrl, baseurl: base + '/' }),
  };
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: base, Referer: pageUrl, 'User-Agent': UA },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      if (j.esit !== true) throw new Error('esit=false ' + (j.message || ''));
      return j;
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(900 * (i + 1));
    }
  }
}

for (const id of targets) {
  const site = JSON.parse(readFileSync(join(OUT, `${id}.json`), 'utf8'));
  const base = site.base;
  const outPath = join(OUT, `${id}-catmap.json`);
  const catmap = existsSync(outPath) ? JSON.parse(readFileSync(outPath, 'utf8')) : { site: id, base, categories: {} };
  const save = () => writeFileSync(outPath, JSON.stringify(catmap));

  // feuilles = catégories sans sous-catégorie (les parents listent rarement en direct)
  const paths = site.categories.map((c) => new URL(c.url).pathname);
  const stripped = paths.map((p) => p.replace(/-[A-Z0-9]{8}-c$/i, ''));
  const isLeaf = (idx) => !stripped.some((s, j) => j !== idx && s.startsWith(stripped[idx] + '/'));
  const cats = site.categories.filter((_, i) => isLeaf(i));
  let todo = cats.filter((c) => !catmap.categories[c.id] || catmap.categories[c.id].error);
  if (REFRESH_RICH) {
    // re-visite p=1 des cats déjà OK pour réparer les échantillons (prix)
    todo = cats.filter((c) => catmap.categories[c.id] && !catmap.categories[c.id].error && (catmap.categories[c.id].products || []).length);
  }
  console.log(`▶ ${id}${REFRESH_RICH ? ' [refresh-rich]' : ''}: ${site.categories.length} cats → ${cats.length} feuilles · ${todo.length} à crawler`);

  let done = 0, prodCount = 0, t0 = Date.now();
  const queue = [...todo];
  async function worker() {
    while (queue.length) {
      const cat = queue.shift();
      try {
        if (REFRESH_RICH) {
          const j = await apiPage(base, cat.url);
          catmap.categories[cat.id].rich = (j.items || []).slice(0, RICH_SAMPLES)
            .filter((it) => it.url)
            .map((it) => ({ u: it.url, t: it.title || '', pr: priceOf(it), i: it.image || '' }));
          done++;
          if (done % 50 === 0) { save(); console.log(`  ${id}: rich ${done}/${todo.length}`); }
          await sleep(110);
          continue;
        }
        const entry = { slug: cat.slug, path: new URL(cat.url).pathname, url: cat.url, results: 0, products: [], rich: [] };
        let pageUrl = cat.url;
        let page = 1;
        while (pageUrl && page <= 80) {
          const j = await apiPage(base, pageUrl);
          entry.results = j.pagination?.results ?? entry.results;
          for (const it of j.items || []) {
            if (!it.url) continue;
            entry.products.push(it.url);
            if (entry.rich.length < RICH_SAMPLES) {
              entry.rich.push({ u: it.url, t: it.title || '', pr: priceOf(it), i: it.image || '' });
            }
          }
          pageUrl = j.pagination?.nexturl || null;
          page++;
          await sleep(120);
        }
        prodCount += entry.products.length;
        catmap.categories[cat.id] = entry;
      } catch (e) {
        catmap.categories[cat.id] = { slug: cat.slug, url: cat.url, error: e.message };
      }
      done++;
      if (done % 25 === 0) {
        save();
        const rate = ((done / (Date.now() - t0)) * 1000 * 60).toFixed(0);
        console.log(`  ${id}: ${done}/${todo.length} cats · ${prodCount} listings · ${rate} cats/min`);
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  save();
  const ok = Object.values(catmap.categories).filter((c) => !c.error).length;
  const err = Object.values(catmap.categories).filter((c) => c.error).length;
  const listed = new Set(Object.values(catmap.categories).flatMap((c) => c.products || []));
  console.log(`✔ ${id}: ${ok} cats OK, ${err} erreurs · ${listed.size} produits uniques listés`);
}
