// ─────────────────────────────────────────────────────────────
// BATISHOP — récupère la 1re photo (og:image) de chaque produit
// échantillonné dans network.json. Cache incrémental: out/images.json
// Usage : node tools/crawl/images.mjs
// ─────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const CACHE_PATH = join(HERE, 'out', 'images.json');

const UA = 'Mozilla/5.0 (compatible; BatishopBot/1.0; +https://batishop.example/bot)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const network = JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'network.json'), 'utf8'));
const cache = existsSync(CACHE_PATH) ? JSON.parse(readFileSync(CACHE_PATH, 'utf8')) : {};

// toutes les URLs produit des échantillons (dédupliquées)
const urls = [...new Set(
  Object.values(network.rayons).flatMap((r) => r.subcats.flatMap((s) => s.products.map((p) => p.u)))
)];
const todo = urls.filter((u) => !(u in cache));
console.log(`${urls.length} produits échantillonnés · ${todo.length} pages à visiter (cache: ${urls.length - todo.length})`);

const OG_RE = /<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']|<meta[^>]*content=["']([^"']+)["'][^>]*property=["']og:image["']/i;

async function fetchImage(url) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'it,es;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const m = html.match(OG_RE);
    let img = m ? (m[1] || m[2]) : null;
    if (img && img.startsWith('//')) img = 'https:' + img;
    if (img && img.startsWith('/')) img = new URL(img, url).href;
    return img || null;
  } catch {
    return null;
  }
}

let done = 0, found = 0;
const queue = [...todo];
const save = () => writeFileSync(CACHE_PATH, JSON.stringify(cache));

async function worker() {
  while (queue.length) {
    const u = queue.shift();
    const img = await fetchImage(u);
    cache[u] = img; // null aussi mis en cache (pas de re-visite)
    if (img) found++;
    done++;
    if (done % 50 === 0) {
      save();
      console.log(`  ${done}/${todo.length} (${found} images)`);
    }
    await sleep(110);
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
save();

const total = Object.values(cache).filter(Boolean).length;
console.log(`✔ terminé : ${found} nouvelles images · ${total}/${urls.length} produits illustrés au total`);
