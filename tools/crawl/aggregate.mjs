// ─────────────────────────────────────────────────────────────
// BATISHOP — agrège tools/crawl/out/*.json → src/data/network.json
// Mappe les 14 boutiques ShopNow vers les rayons Batishop,
// traduit les sous-catégories, échantillonne les produits.
// Usage : node tools/crawl/aggregate.mjs
// ─────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
const read = (id) => JSON.parse(readFileSync(join(OUT, `${id}.json`), 'utf8'));

// photos produits (générées par images.mjs) — fusionnées si présentes
let IMAGES = {};
try { IMAGES = JSON.parse(readFileSync(join(OUT, 'images.json'), 'utf8')); } catch { /* pas encore récoltées */ }
const withImg = (p) => {
  const o = { n: p.name, u: p.url };
  if (IMAGES[p.url]) o.i = IMAGES[p.url];
  return o;
};

const SAMPLE_PER_SUBCAT = 12;
const SAMPLE_PER_KEYWORD_RAYON = 18;

const slugLabel = (slug) => {
  const s = decodeURIComponent(slug).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

// ── Boutiques spécialistes → rayon Batishop ──
const SPECIALISTS = {
  letapparelle: { rayon: 'menuiserie', group: 'Volets roulants' },
  rollmatik: { rayon: 'menuiserie', group: 'Motorisation' },
  zanzariere24: { rayon: 'menuiserie', group: 'Moustiquaires' },
  zanzariereco: { rayon: 'menuiserie', group: 'Moustiquaires' },
  infissifaidate: { rayon: 'menuiserie', group: 'Menuiseries DIY' },
  finestro: { rayon: 'menuiserie', group: 'Fenêtres & fermetures' },
  tendecristal: { rayon: 'menuiserie', group: 'Fermetures cristal' },
  veneziane: { rayon: 'menuiserie', group: 'Stores' },
  docciabox: { rayon: 'sanitaire', group: 'Box de douche' },
  lineadoccia: { rayon: 'sanitaire', group: 'Parois de douche' },
  mampara: { rayon: 'sanitaire', group: 'Mamparas (ES)' },
  solidstone: { rayon: 'sanitaire', group: 'Pierre & receveurs' },
};

// ── Traductions IT/ES → FR des libellés de sous-catégories ──
const T = [
  [/zanzariere per finestre/i, 'Moustiquaires pour fenêtres'],
  [/zanzariere per balconi/i, 'Moustiquaires pour balcons'],
  [/zanzariere in kit da taglio/i, 'Moustiquaires en kit à recouper'],
  [/zanzariere/i, 'Moustiquaires'],
  [/tapparelle avvolgibili/i, 'Volets roulants'],
  [/tapparelle/i, 'Volets roulants'],
  [/avvolgibili/i, 'Volets roulants'],
  [/tende da interno/i, "Stores d'intérieur"],
  [/tende a rullo/i, 'Stores enrouleurs'],
  [/tende plisse/i, 'Stores plissés'],
  [/tende verticali a bande/i, 'Stores à bandes verticales'],
  [/tende cristal/i, 'Fermetures cristal'],
  [/tende/i, 'Stores'],
  [/veneziane/i, 'Stores vénitiens'],
  [/frangisole/i, 'Brise-soleil'],
  [/porte soffietto/i, 'Portes accordéon'],
  [/porte/i, 'Portes'],
  [/finestre/i, 'Fenêtres'],
  [/box doccia/i, 'Box de douche'],
  [/box vasca/i, 'Pare-baignoires'],
  [/cabine? doccia/i, 'Cabines de douche'],
  [/cabina/i, 'Cabines de douche'],
  [/piatti doccia/i, 'Receveurs de douche'],
  [/colonne doccia/i, 'Colonnes de douche'],
  [/arredo bagno/i, 'Meubles de salle de bain'],
  [/lavabo/i, 'Vasques & lavabos'],
  [/mamparas?/i, 'Parois de douche'],
  [/motoriduttori e automatismi/i, 'Motoréducteurs & automatismes'],
  [/motori/i, 'Moteurs'],
  [/radiocomandi/i, 'Télécommandes radio'],
  [/automazioni/i, 'Automatismes'],
  [/accessori per (gli )?avvolgibili/i, 'Accessoires volets roulants'],
  [/accessori per motori/i, 'Accessoires moteurs'],
  [/accessori per frangisole/i, 'Accessoires brise-soleil'],
  [/accessori e ricambi per zanzariere/i, 'Pièces pour moustiquaires'],
  [/ricambi ed accessori/i, 'Pièces & accessoires'],
  [/ricambi/i, 'Pièces détachées'],
  [/accessori/i, 'Accessoires'],
  [/kit campionatura/i, "Kits d'échantillons"],
  [/istruzioni/i, 'Guides de pose'],
  [/novita/i, 'Nouveautés'],
  [/profili/i, 'Profilés'],
  [/prezzo/i, 'Offres'],
  [/autres/i, 'Autres'],
];
const translate = (label) => {
  for (const [re, fr] of T) if (re.test(label)) return fr;
  return label; // libellé italien conservé (catalogue source)
};

// famille d'après la nature de la sous-catégorie (sinon celle de la boutique)
const groupOf = (labelFr, fallback) => {
  if (/moustiquaire/i.test(labelFr)) return 'Moustiquaires';
  if (/volet/i.test(labelFr)) return 'Volets roulants';
  if (/store|vénitien|brise-soleil|fermetures cristal/i.test(labelFr)) return 'Stores & brise-soleil';
  if (/moteur|motoréducteur|télécommande|automatisme/i.test(labelFr)) return 'Motorisation';
  if (/fenêtre|porte/i.test(labelFr)) return 'Fenêtres & portes';
  if (/box de douche|cabine|paroi|pare-baignoire|mampara/i.test(labelFr)) return 'Box & parois de douche';
  if (/receveur|colonne/i.test(labelFr)) return 'Receveurs & colonnes';
  if (/vasque|meuble/i.test(labelFr)) return 'Meubles & vasques';
  if (/pièces|accessoire|profilé/i.test(labelFr)) return 'Pièces & accessoires';
  return fallback;
};

// ── Catégorie racine → rayon (mapping 100 % des généralistes) ──
const ROOT_MAP = {
  // bricobros
  'abbigliamento': 'autres', 'accessori-per-tapparelle': 'menuiserie',
  'agricoltura-e-allevamento': 'jardin', 'antinfortunistica-e-segnaletica': 'outillage',
  'articoli-novita': null, 'automotive': 'autres', 'bagno': 'sanitaire',
  'cancelli-e-recinzioni': 'menuiserie', 'casalinghi': 'cuisine', 'casette-di-legno': 'jardin',
  'casseforti': 'outillage', 'clima': 'chauffage', 'colori-e-collanti': 'peinture',
  'cottura': 'cuisine', 'cucina': 'cuisine', 'domotica': 'electricite', 'dpi-covid': 'outillage',
  'edilizia': 'gros-oeuvre', 'ferramenta': 'outillage', 'fotovoltaico': 'electricite',
  'giardino-terrazzo-e-relax-all-aria-aperta': 'jardin', 'idraulica': 'chauffage',
  'infissi-in-pvc': 'menuiserie', 'interruttori': 'electricite', 'lavanderia': 'sanitaire',
  'materiale-elettrico': 'electricite', 'outlet': null, 'pannelli-fotovoltaici': 'electricite',
  'placche': 'electricite', 'prese': 'electricite', 'raccorderia-cromata': 'chauffage',
  'raccorderia-rame-plastica-e-multis': 'chauffage', 'riscaldamento-e-clima': 'chauffage',
  'tapparelle-avvolgibili': 'menuiserie', 'tende-a-rullo': 'menuiserie',
  'utensileria': 'outillage', 'vetrate-scorrevoli': 'menuiserie', 'videosorveglianza': 'electricite',
  // buymore
  'abbigliamento-e-accessori': 'autres', 'arredamento': 'cuisine', 'arte-e-svago': 'autres',
  'articoli-di-ferramenta': 'outillage', 'articoli-per-animali': 'autres',
  'articoli-religiosi-e-per-cerimonie': 'autres', 'articoli-sportivi': 'autres',
  'bagagli-e-borse': 'autres', 'bebe-e-bimbi': 'autres', 'casa-e-giardino': null,
  'cibo-bevande-e-tabacco': 'autres', 'commercio-e-industria': null, 'corsi-online': 'autres',
  'dispositivi-elettronici': null, 'forniture-per-ufficio': 'autres',
  'giardino-piscine-e-fai-da-te': null, 'made-in-italy': null, 'media': 'autres',
  'motori': 'autres', 'novita': null, 'prodotti-su-misura': null,
  'salute-e-bellezza': 'autres', 'veicoli-e-parti': 'autres',
};
// raffinement par sous-chemin (prioritaire sur la racine)
const SUBPATH_RULES = [
  [/illuminaz|lampad|-led-|faretti|plafonier/, 'electricite'],
  [/barbecue|piscin|giardinagg|arredo-giardino|rasaerba|tagliaerba|irrigaz|gazebo|pergol|serra|vasi|fioriere|ombrellon/, 'jardin'],
  [/fai-da-te|utensil|ferramenta|scale|attrezz/, 'outillage'],
  [/bagno|sanitari|doccia|rubinett/, 'sanitaire'],
  [/cucin|stoviglie|cottura|elettrodomestic/, 'cuisine'],
  [/riscald|stufe|clima|condizionat|idraulic/, 'chauffage'],
  [/tapparell|zanzarier|infiss|finestr|porte|tende/, 'menuiserie'],
  [/pavim|piastrell|parquet/, 'sols'],
  [/edilizia|cement|cantiere/, 'gros-oeuvre'],
  [/vernici|pittur|colori/, 'peinture'],
  [/isolament|cartongess/, 'isolation'],
];
const catToRayon = (path) => {
  const segs = path.replace(/^\//, '').split('/');
  const sub = segs.slice(1).join('/');
  for (const [re, r] of SUBPATH_RULES) if (re.test(sub)) return r;
  const root = segs[0].replace(/-[A-Z0-9]{8}-c$/i, '');
  return ROOT_MAP[root] ?? null;
};

// ── Mots-clés slug → rayon (généralistes BricoBros / BuyMore) ──
// l'ordre compte : premier rayon qui matche gagne
const KEYWORDS = {
  jardin: /giardin|barbecue|barbeque|-bbq|bbq-|grigli|piscin|idromassagg|minipiscin|-spa-|spa-estern|gazebo|pergol|tagliaerba|rasaerba|robot-tosaerba|decespugliat|motosega|potatur|cesoie|irrigaz|irrigator|tubo-da-giardino|fiorier|ombrellon|dondolo|sdraio|amaca|arredo-giardino|salotto-da-esterno|casette-di-legno|casetta-in-legno|legnaia|serra-da|compost|concime|semi-da-prato|fontan|laghett|nano-da-giardino|attrezzi-da-giardino/,
  menuiserie: /tapparell|zanzarier|finestr|serrament|persian|cancell|recinzion|porta-|porte-|grate|infiss|avvolgibil|maniglion|maniglia|serratur|cardine/,
  sanitaire: /box-doccia|doccia|sanitari|rubinett|miscelat|lavabo|wc-|bidet|vasca|scarico|sifone/,
  chauffage: /stufa|stufe|caldai|termo|radiator|clima(?!x)|condizionat|climatizzator|ventilator|deumidificat|pellet|camino|idraulic|scaldabagn|scaldasalviett|pompa-di-calore|termosifon/,
  electricite: /lampad|illuminaz|-led-|^led-|striscia-led|elettric|interrutt|presa|prese-|multipres|prolunga|cavo|domotic|videocitofon|citofon|faretto|plafonier|applique|alimentator|lampadin/,
  peinture: /vernic|pittur|smalto|colori|collant|silicone|stucco|nastri-adesiv|impregnant|antiruggine|rullo-|pennell/,
  outillage: /trapan|avvitat|smerigliat|sega-|fresa|fresatric|levigatric|pistola-|compressor|saldatric|tassell|punte-|punta-|disco-|mola|utensil|elettroutensil|ferramenta|scala-|scale-|antinfortunistic|guant|cacciavit|martell|chiave|metro-|livella|morsett|cant(?:iere|ier)/,
  sols: /pavim|piastrell|parquet|battiscop|rivestiment|moquette|laminat|gres-|zerbin/,
  'gros-oeuvre': /cement|calcestruzz|malta|matton|blocch|rete-elettrosaldat|sabbia|ghiaia|betoniera|cazzuol/,
  isolation: /isolament|isolant|coibent|polistir|lana-di-roccia|lana-di-vetro|cartongess|sughero/,
  cuisine: /cucina|cottura|casalingh|lavello|cappa-|forno|frigorifer|pentol|padell/,
  couverture: /tetto|tegol|coppi-|copertur|grondai|lattoneri|guaina|onduline|impermeabilizz|scossalin/,
  charpente: /\btrav[ei]|legname|perline|listell|morali|-osb|osb-|compensat|pannello-in-legno/,
};

const sites = [];
const rayons = {};
const ensure = (r) => (rayons[r] ||= { total: 0, subcats: [] });

// ── 1. Boutiques spécialistes : sous-cats racines + échantillons ──
for (const [id, conf] of Object.entries(SPECIALISTS)) {
  const d = read(id);
  sites.push({ id, name: d.name, base: d.base, theme: d.theme, products: d.products.length, categories: d.categories.length });
  const R = ensure(conf.rayon);
  R.total += d.products.length;

  const roots = d.categories.filter((c) => c.depth === 1 && !/istruzioni|novita|prezzo|kit campionatura/i.test(c.label));
  const used = new Set();
  for (const cat of roots.slice(0, 9)) {
    // échantillon STRICT : produits dont le slug partage un radical avec la sous-cat
    const stems = cat.slug.split('-').filter((w) => w.length > 4).map((w) => w.slice(0, 6));
    let sample = stems.length
      ? d.products.filter((p) => stems.some((s) => p.slug.includes(s)) && !used.has(p.slug))
      : [];
    const matched = sample.length;
    sample = sample.slice(0, SAMPLE_PER_SUBCAT);
    sample.forEach((p) => used.add(p.slug));
    const labelFr = translate(cat.label);
    R.subcats.push({
      id: `${id}-${cat.slug}`.slice(0, 60),
      label: labelFr,
      group: groupOf(labelFr, conf.group),
      site: id,
      siteName: d.name,
      url: cat.url,
      count: matched >= SAMPLE_PER_SUBCAT ? null : matched || null, // null = « large »
      products: sample.map(withImg), // vide → simple lien gamme
    });
  }
}

// ── 2. Généralistes : mapping 100 % via catégories réelles (API),
//     fallback mots-clés pour les produits jamais listés ──
const coverage = {};
for (const id of ['bricobros', 'buymore']) {
  const d = read(id);
  sites.push({ id, name: d.name, base: d.base, theme: d.theme, products: d.products.length, categories: d.categories.length });

  let catmap = null;
  try { catmap = JSON.parse(readFileSync(join(OUT, `${id}-catmap.json`), 'utf8')); } catch { /* crawl API non lancé */ }

  // produit (slug) → rayon via la catégorie la plus profonde qui le liste
  const prodRayon = new Map(); // slug → rayon
  const slugOf = (url) => {
    const last = url.split('/').pop();
    const m = last.match(/^(.*)-[A-Z0-9]{8}-p$/i);
    return m ? m[1] : last;
  };
  const catEntries = catmap ? Object.values(catmap.categories).filter((c) => !c.error) : [];
  // les plus profondes d'abord (path le plus long = plus spécifique)
  catEntries.sort((a, b) => (b.path || '').length - (a.path || '').length);
  for (const c of catEntries) {
    const rayon = catToRayon(c.path || '/');
    if (!rayon) continue;
    for (const u of c.products || []) {
      const s = slugOf(u);
      if (!prodRayon.has(s)) prodRayon.set(s, rayon);
    }
  }
  // fallback mots-clés pour le reste
  const buckets = Object.fromEntries([...Object.keys(KEYWORDS), 'autres'].map((r) => [r, []]));
  let viaCatBtp = 0, viaKwBtp = 0, hors = 0, skipped = 0;
  for (const p of d.products) {
    if (!p.slug || p.slug.length < 3) { skipped++; continue; }
    const fromCat = prodRayon.get(p.slug);
    let rayon = fromCat;
    if (!rayon) for (const [r, re] of Object.entries(KEYWORDS)) if (re.test(p.slug)) { rayon = r; break; }
    if (!rayon) rayon = 'autres';
    if (rayon === 'autres') hors++;
    else if (fromCat) viaCatBtp++;
    else viaKwBtp++;
    buckets[rayon].push(p);
  }
  hors += skipped;
  coverage[id] = { total: d.products.length, rayonsViaCategories: viaCatBtp, rayonsViaMotsCles: viaKwBtp, horsHabitat: hors };
  const pct = (n) => ((n / d.products.length) * 100).toFixed(1);
  console.log(`  [${id}] rayons BTP: ${viaCatBtp} via catégories (${pct(viaCatBtp)} %) + ${viaKwBtp} via mots-clés (${pct(viaKwBtp)} %) · hors habitat: ${hors} (${pct(hors)} %) → 100 % classés (somme ${viaCatBtp + viaKwBtp + hors})`);

  // sous-catégories réelles pour le front : top catégories par rayon
  const byRayon = {};
  for (const c of catEntries) {
    const r = catToRayon(c.path || '/');
    if (!r || r === 'autres' || !(c.products || []).length) continue;
    (byRayon[r] ||= []).push(c);
  }
  for (const [rayon, prods] of Object.entries(buckets)) {
    if (rayon === 'autres' || prods.length < 6) continue;
    const R = ensure(rayon);
    R.total += prods.length;
    const cats = (byRayon[rayon] || []).sort((a, b) => (b.results || 0) - (a.results || 0)).slice(0, 8);
    if (cats.length) {
      for (const c of cats) {
        R.subcats.push({
          id: `${id}-${c.slug}`.slice(0, 60),
          label: translate(slugLabel(c.slug)),
          group: d.name,
          site: id,
          siteName: d.name,
          url: c.url,
          count: c.results || c.products.length,
          products: (c.rich || []).slice(0, SAMPLE_PER_SUBCAT).map((p) => {
            const o = { n: p.t || slugLabel(slugOf(p.u)), u: p.u };
            if (p.i) o.i = p.i;
            if (p.pr) o.pr = p.pr;
            return o;
          }),
        });
      }
    } else {
      // pas de catmap : ancien comportement (sélection répartie)
      const step = Math.max(1, Math.floor(prods.length / SAMPLE_PER_KEYWORD_RAYON));
      const sample = Array.from({ length: Math.min(SAMPLE_PER_KEYWORD_RAYON, prods.length) }, (_, i) => prods[i * step]).filter(Boolean);
      R.subcats.push({
        id: `${id}-${rayon}`, label: `Sélection ${d.name}`, group: d.name,
        site: id, siteName: d.name, url: d.base, count: prods.length,
        products: sample.map(withImg),
      });
    }
  }
}

// ── 3. Sortie ──
const network = {
  generatedAt: new Date().toISOString(),
  source: 'Réseau ShopNow (shopnow.it) — 14 boutiques',
  coverage,
  sites,
  rayons,
};
mkdirSync(join(ROOT, 'src', 'data'), { recursive: true });
writeFileSync(join(ROOT, 'src', 'data', 'network.json'), JSON.stringify(network));

// compteurs par rayon, importés par le front (zéro synchro manuelle)
const counts = Object.fromEntries(Object.entries(rayons).map(([r, v]) => [r, v.total]));
writeFileSync(join(ROOT, 'src', 'data', 'counts.json'), JSON.stringify(counts, null, 2));

console.log('── network.json + counts.json générés');
for (const [r, v] of Object.entries(rayons)) {
  console.log(` ${r.padEnd(12)} ${String(v.total).padStart(6)} produits · ${v.subcats.length} sous-cats · ${v.subcats.reduce((a, s) => a + s.products.length, 0)} échantillons`);
}
console.log(` taille: ${(JSON.stringify(network).length / 1024).toFixed(0)} Ko`);
