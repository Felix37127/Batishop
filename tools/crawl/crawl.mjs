// ─────────────────────────────────────────────────────────────
// BATISHOP — crawler du réseau ShopNow (sitemaps publics).
// 12 boutiques Storeden + 2 moteurs custom (DocciaBox, LeTapparelle).
// Sortie : tools/crawl/out/<site>.json + summary.json
// Usage : node tools/crawl/crawl.mjs
// ─────────────────────────────────────────────────────────────
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
mkdirSync(OUT, { recursive: true });

const UA = 'Mozilla/5.0 (compatible; BatishopBot/1.0; +https://batishop.example/bot)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, asText = true, tries = 2) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'it,es;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return asText ? await res.text() : res;
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(800);
    }
  }
}

const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
const titleCase = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const slugLabel = (slug) =>
  titleCase(decodeURIComponent(slug).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim());

// ── Boutiques ──
export const SITES = [
  { id: 'docciabox', name: 'DocciaBox', base: 'https://www.docciabox.com', type: 'docciabox', lang: 'it', theme: 'Cabines & box de douche' },
  { id: 'lineadoccia', name: 'LineaDoccia', base: 'https://www.lineadoccia.it', type: 'storeden', lang: 'it', theme: 'Parois de douche' },
  { id: 'buymore', name: 'BuyMore', base: 'https://www.buymore.it', type: 'storeden', lang: 'it', theme: 'Équipement maison' },
  { id: 'letapparelle', name: 'LeTapparelle', base: 'https://www.letapparelle.com', type: 'letapparelle', lang: 'it', theme: 'Volets roulants sur mesure' },
  { id: 'zanzariere24', name: 'Zanzariere24', base: 'https://www.zanzariere24.it', type: 'storeden', lang: 'it', theme: 'Moustiquaires sur mesure' },
  { id: 'mampara', name: 'Mampara-Ducha', base: 'https://mampara-ducha.com', type: 'storeden', lang: 'es', theme: 'Parois de douche (ES)' },
  { id: 'rollmatik', name: 'Rollmatik', base: 'https://www.rollmatik.com', type: 'storeden', lang: 'it', theme: 'Motorisations de volets' },
  { id: 'infissifaidate', name: 'InfissiFaiDaTe', base: 'https://www.infissifaidate.it', type: 'storeden', lang: 'it', theme: 'Menuiseries DIY' },
  { id: 'finestro', name: 'Finestro', base: 'https://www.finestro.it', type: 'storeden', lang: 'it', theme: 'Fenêtres PVC/alu' },
  { id: 'solidstone', name: 'SolidStone', base: 'https://www.solidstone.it', type: 'storeden', lang: 'it', theme: 'Receveurs en pierre' },
  { id: 'tendecristal', name: 'TendeCristal', base: 'https://www.tendecristal.it', type: 'storeden', lang: 'it', theme: 'Fermetures cristal' },
  { id: 'zanzariereco', name: 'Zanzariere.co', base: 'https://www.zanzariere.co', type: 'storeden', lang: 'it', theme: 'Moustiquaires' },
  { id: 'bricobros', name: 'BricoBros', base: 'https://www.bricobros.com', type: 'storeden', lang: 'it', theme: 'Bricolage & quincaillerie' },
  { id: 'veneziane', name: 'Veneziane.it', base: 'https://www.veneziane.it', type: 'storeden', lang: 'it', theme: 'Stores vénitiens' },
];

// ── Storeden : /sitemap/1.0/{categories,products} ──
async function crawlStoreden(site) {
  const cats = [];
  try {
    const xml = await get(`${site.base}/sitemap/1.0/categories`);
    for (const url of locs(xml)) {
      const path = new URL(url).pathname.replace(/^\/|\/$/g, '');
      const segs = path.split('/');
      const last = segs[segs.length - 1];
      const m = last.match(/^(.*)-([A-Z0-9]{8})-c$/i);
      if (!m) continue;
      cats.push({
        url,
        id: m[2],
        slug: m[1],
        label: slugLabel(m[1]),
        parents: segs.slice(0, -1).map((s) => slugLabel(s.replace(/-[A-Z0-9]{8}-c$/i, ''))),
        depth: segs.length,
      });
    }
  } catch (e) {
    console.warn(`  [${site.id}] categories: ${e.message}`);
  }
  await sleep(250);

  const products = [];
  const seenSlug = new Set();
  let rawCount = 0;
  try {
    const idx = await get(`${site.base}/sitemap/1.0/products`);
    let submaps = locs(idx).filter((u) => u.includes('submap'));
    if (!submaps.length) submaps = [`${site.base}/sitemap/1.0/products`]; // urlset direct
    for (const sm of submaps) {
      const xml = sm === `${site.base}/sitemap/1.0/products` ? idx : await get(sm);
      for (const url of locs(xml)) {
        const last = new URL(url).pathname.replace(/\/$/, '').split('/').pop();
        const m = last.match(/^(.*)-([A-Z0-9]{8})-p$/i);
        if (!m) continue;
        rawCount++;
        if (seenSlug.has(m[1])) continue; // variantes du même produit
        seenSlug.add(m[1]);
        products.push({ url, id: m[2], slug: m[1], name: slugLabel(m[1]) });
      }
      await sleep(250);
    }
  } catch (e) {
    console.warn(`  [${site.id}] products: ${e.message}`);
  }
  return { categories: cats, products, rawCount };
}

// ── DocciaBox : sitemap.xml plat, variantes par taille ──
async function crawlDocciabox(site) {
  const xml = await get(`${site.base}/sitemap.xml`);
  const products = [];
  const cats = new Map();
  const seen = new Set();
  let rawCount = 0;
  for (const url of locs(xml)) {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean);
    if (!parts.length) continue;
    const last = parts[parts.length - 1];
    if (!last.endsWith('.html')) {
      continue;
    }
    rawCount++;
    // catégorie = segment .php (cabina.php, box_doccia.php…)
    const catSeg = parts.find((p) => p.endsWith('.php'));
    const catSlug = catSeg ? catSeg.replace('.php', '') : 'autres';
    if (!cats.has(catSlug)) cats.set(catSlug, { url: `${site.base}/${catSeg || ''}`, id: catSlug, slug: catSlug, label: slugLabel(catSlug), parents: [], depth: 1 });
    let slug = last.replace(/\.html$/, '').replace(/-\d+$/, '');
    // les déclinaisons taille commencent par "NNbox…" ou contiennent misura_NNN
    const sizeVariant = /^\d+/.test(slug) || /misura_\d+/.test(slug);
    const baseSlug = slug.replace(/^\d+/, '').replace(/_misura_.*$/, '');
    if (seen.has(baseSlug)) continue;
    if (sizeVariant && seen.has(baseSlug)) continue;
    seen.add(baseSlug);
    products.push({ url, id: baseSlug.slice(0, 24), slug: baseSlug, name: slugLabel(baseSlug), cat: catSlug });
  }
  return { categories: [...cats.values()], products, rawCount };
}

// ── LeTapparelle : pas de sitemap → nav + pages catégories ──
async function crawlLetapparelle(site) {
  const seenUrl = new Set();
  const products = [];
  const cats = new Map();
  const html = await get(`${site.base}/`);
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

  // pages produit/config : /xxx_NNN.html ; rubriques : /xxx/ simples
  const prodLinks = hrefs.filter((h) => /^\/?[a-z0-9_]+_\d+\.html$/i.test(h));
  const sectionLinks = [...new Set(hrefs.filter((h) => /^\/[a-z0-9_]+\/$/i.test(h) && !/info|account|cart|check|register/.test(h)))];

  for (const sec of sectionLinks.slice(0, 10)) {
    const slug = sec.replace(/\//g, '');
    cats.set(slug, { url: site.base + sec, id: slug, slug, label: slugLabel(slug), parents: [], depth: 1 });
    try {
      const secHtml = await get(site.base + sec);
      for (const m of secHtml.matchAll(/href="(\/?[a-z0-9_]+_\d+\.html)"/gi)) prodLinks.push(m[1]);
      await sleep(300);
    } catch (e) {
      console.warn(`  [letapparelle] ${sec}: ${e.message}`);
    }
  }
  for (const link of prodLinks) {
    const url = site.base + (link.startsWith('/') ? link : `/${link}`);
    if (seenUrl.has(url)) continue;
    seenUrl.add(url);
    const slug = link.replace(/^\//, '').replace(/_\d+\.html$/, '');
    products.push({ url, id: slug.slice(0, 24), slug, name: slugLabel(slug) });
  }
  return { categories: [...cats.values()], products, rawCount: seenUrl.size };
}

// ── Orchestration (3 sites en parallèle max) ──
const summary = [];
const queue = [...SITES];
async function worker() {
  while (queue.length) {
    const site = queue.shift();
    const t0 = Date.now();
    process.stdout.write(`▶ ${site.id} (${site.type})…\n`);
    try {
      const data =
        site.type === 'storeden' ? await crawlStoreden(site)
        : site.type === 'docciabox' ? await crawlDocciabox(site)
        : await crawlLetapparelle(site);
      const payload = { ...site, fetchedAt: new Date().toISOString(), ...data };
      writeFileSync(join(OUT, `${site.id}.json`), JSON.stringify(payload, null, 1));
      summary.push({ id: site.id, type: site.type, categories: data.categories.length, products: data.products.length, rawUrls: data.rawCount, ms: Date.now() - t0 });
      console.log(`✔ ${site.id}: ${data.categories.length} cat, ${data.products.length} produits (${data.rawCount} URLs brutes)`);
    } catch (e) {
      summary.push({ id: site.id, error: e.message });
      console.error(`✘ ${site.id}: ${e.message}`);
    }
  }
}
await Promise.all([worker(), worker(), worker()]);
writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
console.log('\n── RÉSUMÉ ──');
for (const s of summary) console.log(` ${s.error ? '✘' : '✔'} ${s.id.padEnd(16)} ${s.error || `${s.categories} cat · ${s.products} produits · ${s.rawUrls} brutes`}`);
