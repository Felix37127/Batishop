// ─────────────────────────────────────────────────────────────
// BATISHOP — rayon Menuiserie (page de vente complète)
// ─────────────────────────────────────────────────────────────
import './style.css';
import { MENUISERIE } from './shop/catalog.js';
import { BUILDERS } from './shop/builders.js';
import { shootInto } from './shop/shots.js';
import { initChrome, initReveals, initFilters, productCard, queueShots } from './shop/ui.js';

initChrome();

// ── grille produits ──
const grid = document.getElementById('menuiserieGrid');
const cardById = new Map();
for (const p of MENUISERIE) {
  const el = productCard({ ...p, cat: p.sub2, catLabel: subLabel(p.sub2) });
  cardById.set(p.id, el);
  grid.appendChild(el);
}
function subLabel(s) {
  return {
    'volet-battant': 'Volet battant', 'volet-roulant': 'Volet roulant',
    fenetre: 'Fenêtre', porte: 'Porte d’entrée', baie: 'Baie vitrée', garage: 'Garage',
  }[s] || 'Menuiserie';
}
initFilters(document.getElementById('menuiserieFilters'), grid);
initReveals(document.hidden);

// ── bannière héro : vignette rendue par le studio virtuel ──
const heroCanvas = document.getElementById('catHeroRender');
function renderHero() {
  try {
    shootInto(heroCanvas, () => BUILDERS.menuiserieHero(), {
      yaw: 0.55, pitch: 0.18, dist: 1.06, lookY: 0.52, fov: 34,
    });
    heroCanvas.classList.add('is-ready');
  } catch (e) {
    console.error('[hero shot]', e);
  }
}
setTimeout(renderHero, 60);

// ── visuels produits en file ──
setTimeout(() => queueShots(MENUISERIE, (p) => cardById.get(p.id)), 250);
