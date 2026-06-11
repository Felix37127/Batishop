// ─────────────────────────────────────────────────────────────
// BATISHOP — page rayon générique, branchée sur le réseau ShopNow.
// Lit ?cat=… puis rend familles → sous-catégories → produits,
// chaque produit pointant vers sa fiche d'origine.
// ─────────────────────────────────────────────────────────────
import './style.css';
import networkUrl from './data/network.json?url';
import { initChrome, initReveals, toast } from './shop/ui.js';

const RAYON_INFO = {
  menuiserie: { label: 'Menuiserie', sub: 'Volets roulants, moustiquaires, fenêtres, stores, brise-soleil et motorisations — huit boutiques spécialisées du réseau.' },
  sanitaire: { label: 'Sanitaire & bain', sub: 'Box et parois de douche, receveurs en pierre, vasques et meubles — l’expertise douche du réseau ShopNow.' },
  chauffage: { label: 'Chauffage & plomberie', sub: 'Poêles, climatisation, hydraulique et robinetterie sélectionnés dans les marketplaces du réseau.' },
  electricite: { label: 'Électricité & éclairage', sub: 'Éclairage LED, appareillage, domotique et vidéophonie.' },
  peinture: { label: 'Peinture & finitions', sub: 'Peintures, vernis, colles et mastics toutes surfaces.' },
  outillage: { label: 'Outillage pro', sub: 'Électroportatif, quincaillerie, échelles et protection du chantier.' },
  sols: { label: 'Sols & carrelage', sub: 'Carrelages, parquets, plinthes et revêtements.' },
  'gros-oeuvre': { label: 'Gros œuvre', sub: 'Ciments, mortiers, blocs et treillis.' },
  isolation: { label: 'Isolation & plâtrerie', sub: 'Isolants, plaques de plâtre et accessoires.' },
  cuisine: { label: 'Cuisine & rangement', sub: 'Éviers, hottes, cuisson et arts ménagers.' },
  couverture: { label: 'Couverture & zinguerie', sub: 'Tuiles, gouttières, membranes et accessoires de toit.' },
  charpente: { label: 'Charpente & bois', sub: 'Bois de structure, lambris et panneaux.' },
  jardin: { label: 'Jardin & extérieur', sub: 'Spas, barbecues, pergolas, piscines, mobilier et outillage de jardin — l’été se prépare sur le réseau.' },
};

const SITE_HUES = {
  letapparelle: 18, rollmatik: 205, zanzariere24: 95, zanzariereco: 130,
  infissifaidate: 260, finestro: 230, tendecristal: 185, veneziane: 320,
  docciabox: 200, lineadoccia: 175, mampara: 35, solidstone: 28,
  bricobros: 12, buymore: 280,
};

initChrome();

const params = new URLSearchParams(location.search);
const cat = params.get('cat') || 'menuiserie';
const info = RAYON_INFO[cat] || { label: cat, sub: '' };

document.title = `${info.label} — catalogue réseau | BATISHOP`;
document.getElementById('crumbCat').textContent = info.label;
document.getElementById('rayonTitle').textContent = info.label;
document.getElementById('rayonSub').textContent = info.sub;

const fmt = (n) => n.toLocaleString('fr-FR');

fetch(networkUrl)
  .then((r) => r.json())
  .then((net) => {
    const rayon = net.rayons[cat];
    if (!rayon || !rayon.subcats.length) {
      document.getElementById('rayonMeta').innerHTML = '<span>Rayon en cours de connexion au réseau…</span>';
      return;
    }
    const sitesInvolved = [...new Set(rayon.subcats.map((s) => s.siteName))];
    document.getElementById('rayonMeta').innerHTML = `
      <span><strong>${fmt(rayon.total)}</strong> produits réseau</span><i></i>
      <span><strong>${rayon.subcats.length}</strong> sous-catégories</span><i></i>
      <span><strong>${sitesInvolved.length}</strong> enseigne${sitesInvolved.length > 1 ? 's' : ''} : ${sitesInvolved.slice(0, 5).join(', ')}${sitesInvolved.length > 5 ? '…' : ''}</span>`;

    // ── familles (groupes) ──
    const groups = [...new Set(rayon.subcats.map((s) => s.group))];
    const chipRow = document.getElementById('groupChips');
    const mk = (label, val, active = false) => {
      const b = document.createElement('button');
      b.className = 'chip' + (active ? ' is-active' : '');
      b.dataset.group = val;
      b.textContent = label;
      chipRow.appendChild(b);
      return b;
    };
    mk('Tout le rayon', 'all', true);
    groups.forEach((g) => mk(g, g));
    chipRow.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      chipRow.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      const g = chip.dataset.group;
      document.querySelectorAll('.subcat-section').forEach((sec) => {
        sec.classList.toggle('is-hidden', g !== 'all' && sec.dataset.group !== g);
      });
    });

    // ── sections sous-catégories ──
    const wrap = document.getElementById('subcatSections');
    for (const sc of rayon.subcats) {
      const hue = SITE_HUES[sc.site] ?? 0;
      const sec = document.createElement('section');
      sec.className = 'subcat-section';
      sec.dataset.group = sc.group;
      const countTxt = sc.count === null ? 'large gamme' : `${fmt(sc.count)} produit${sc.count > 1 ? 's' : ''}`;
      sec.innerHTML = `
        <header class="subcat-head">
          <div>
            <span class="subcat-group">${sc.group}</span>
            <h2 class="subcat-title">${sc.label}</h2>
          </div>
          <a class="subcat-source" href="${sc.url}" target="_blank" rel="noopener">
            <span class="site-dot" style="--hue:${hue}"></span>${sc.siteName} · ${countTxt} <span class="arr">↗</span>
          </a>
        </header>
        ${sc.products.length ? `<div class="ext-grid">
          ${sc.products.map((p) => `
            <a class="ext-card${p.i ? ' has-thumb' : ''}" href="${p.u}" target="_blank" rel="noopener">
              ${p.i ? `<figure class="ext-thumb"><img src="${p.i}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('.ext-card').classList.remove('has-thumb');this.parentNode.remove()" /></figure>` : ''}
              <span class="ext-site" style="--hue:${hue}"><i>${sc.siteName.charAt(0)}</i>${sc.siteName}</span>
              <strong class="ext-name">${p.n}</strong>
              <span class="ext-foot">${p.pr ? `<span class="ext-price">${p.pr}</span>` : ''}<span class="ext-cta">Voir la fiche <span class="arr">↗</span></span></span>
            </a>`).join('')}
        </div>` : `<a class="ext-card ext-card-gamme" href="${sc.url}" target="_blank" rel="noopener">
              <span class="ext-site" style="--hue:${hue}"><i>${sc.siteName.charAt(0)}</i>${sc.siteName}</span>
              <strong class="ext-name">Parcourir toute la gamme « ${sc.label} » sur ${sc.siteName}</strong>
              <span class="ext-cta">Ouvrir la catégorie <span class="arr">↗</span></span>
            </a>`}`;
      wrap.appendChild(sec);
    }

    initReveals(document.hidden);
  })
  .catch((e) => {
    console.error('[network]', e);
    toast('Impossible de charger le catalogue réseau.');
  });
