// ─────────────────────────────────────────────────────────────
// BATISHOP — page d'accueil.
// La maison s'assemble au chargement, se déconstruit au scroll,
// puis la caméra visite cuisine → sdb → salon → chambre.
// ─────────────────────────────────────────────────────────────
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createStudio } from './scene/studio.js';
import { buildHouse, CATS } from './scene/house.js';
import { createInteractions } from './scene/interactions.js';
import { FEATURED, RAYONS } from './shop/catalog.js';
import { initChrome, initReveals, initCounters, initFilters, productCard, queueShots, toast } from './shop/ui.js';

gsap.registerPlugin(ScrollTrigger);

const $ = (s) => document.querySelector(s);
const loaderFill = $('#loaderFill');
const loaderPct = $('#loaderPct');
const loaderLabel = $('#loaderLabel');

function setLoader(p, label) {
  loaderFill.style.width = `${Math.round(p * 100)}%`;
  loaderPct.textContent = `${Math.round(p * 100)}%`;
  if (label) loaderLabel.textContent = label;
}

// ════════════════ PHASES DU RÉCIT ════════════════
const nf = (cat) => (CATS[cat] ? CATS[cat].count.toLocaleString('fr-FR') : '—');
const PHASES = [
  { from: 0.0, tag: 'Maquette', title: 'La maison Batishop', desc: 'Survolez la maquette — chaque élément est cliquable', cat: null },
  { from: 0.095, tag: 'Phase 01 — Couverture', title: 'Tuiles & toiture', desc: `Tuiles, gouttières, membranes — ${nf('couverture')} produits réseau`, cat: 'couverture' },
  { from: 0.26, tag: 'Phase 02 — Charpente', title: 'Charpente & bois', desc: `Bois de structure, panneaux — ${nf('charpente')} produits réseau`, cat: 'charpente' },
  { from: 0.40, tag: 'Phase 03 — Isolation', title: 'Isolation & plâtrerie', desc: `Isolants, plaques, accessoires — ${nf('isolation')} produits réseau`, cat: 'isolation' },
  { from: 0.50, tag: 'Phase 04 — Gros œuvre', title: 'Murs & maçonnerie', desc: `Ciments, blocs, treillis — ${nf('gros-oeuvre')} produits réseau`, cat: 'gros-oeuvre' },
  { from: 0.615, tag: 'Pièce 01 — Cuisine', title: 'La cuisine', desc: `Éviers, hottes, cuisson — ${nf('cuisine')} produits réseau`, cat: 'cuisine' },
  { from: 0.73, tag: 'Pièce 02 — Salle de bain', title: 'La salle de bain', desc: `Box de douche, receveurs pierre — ${nf('sanitaire')} produits réseau`, cat: 'sanitaire' },
  { from: 0.825, tag: 'Pièce 03 — Salon', title: 'Le salon', desc: `Chauffage, clim, hydraulique — ${nf('chauffage')} produits réseau`, cat: 'chauffage' },
  { from: 0.915, tag: 'Pièce 04 — Chambre', title: 'La chambre', desc: `Volets, moustiquaires, stores — ${nf('menuiserie')} produits réseau`, cat: 'menuiserie' },
];

// ════════════════ BOOT ════════════════
const canvas = $('#stage');
const heroPin = $('#heroPin');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

initChrome();
setLoader(0.08, 'Allumage du studio…');

const studio = createStudio(canvas);
const { renderer, scene, camera } = studio;
setLoader(0.22, 'Coulage des fondations…');

const house = buildHouse();
scene.add(house.root);
setLoader(0.55, 'Pose de la couverture…');

// ── état piloté par le scroll + assemblage d'intro ──
const anim = { tiles: 0, charpente: 0, isolation: 0, walls: 0, wallsFade: 0, lamps: 0 };
const intro = { build: reduceMotion ? 0 : 1 };
const seg = (b, a0, a1) => Math.max(0, Math.min(1, (b - a0) / (a1 - a0)));

function applyHouse() {
  const b = intro.build;
  house.update({
    tiles: Math.max(anim.tiles, seg(b, 0.0, 0.42)),
    charpente: Math.max(anim.charpente, seg(b, 0.34, 0.7)),
    isolation: Math.max(anim.isolation, seg(b, 0.46, 0.8)),
    walls: Math.max(anim.walls, seg(b, 0.6, 1.0)),
    wallsFade: anim.wallsFade,
    lamps: anim.lamps,
  });
}

// ── caméra (proxy tweené par la timeline) ──
const cam = { px: 16.6, py: 7.6, pz: 20.8, tx: 0.7, ty: 0.85, tz: 0.9, fov: 36 };
const CAM_INTRO = { px: 16.6, py: 7.6, pz: 20.8, tx: 0.7, ty: 0.85, tz: 0.9, fov: 36 };
const look = new (camera.position.constructor)();

const pointerPar = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  const w = window.innerWidth || 1, h = window.innerHeight || 1;
  pointerPar.tx = Math.max(-1, Math.min(1, (e.clientX / w - 0.5) * 2));
  pointerPar.ty = Math.max(-1, Math.min(1, (e.clientY / h - 0.5) * 2));
}, { passive: true });

let scrollP = 0;
let renderOn = true;

function applyCamera(t) {
  const roomy = seg(scrollP, 0.58, 0.66); // parallaxe réduite dans les pièces
  studio.halo.material.opacity = 0.28 * (1 - roomy); // le halo voile la vue en intérieur
  const par = (1 - roomy * 0.75) * (reduceMotion ? 0 : 1);
  pointerPar.x += (pointerPar.tx - pointerPar.x) * 0.04;
  pointerPar.y += (pointerPar.ty - pointerPar.y) * 0.04;
  const idle = scrollP < 0.06 && intro.build === 0 ? 1 : 0;
  const bobY = Math.sin(t * 0.45) * 0.07 * idle;
  const bobX = Math.cos(t * 0.3) * 0.1 * idle;

  camera.position.set(
    cam.px + pointerPar.x * 0.55 * par + bobX,
    cam.py - pointerPar.y * 0.4 * par + bobY,
    cam.pz
  );
  look.set(cam.tx + pointerPar.x * 0.25 * par, cam.ty, cam.tz);

  // compensation portrait : recul en extérieur, FOV élargi en intérieur
  const wide = Math.max(1, Math.min(1.78 / (camera.aspect || 1.78), 4));
  if (wide > 1.01) {
    const distF = 1 + (wide - 1) * 0.42 * (1 - roomy);
    camera.position.sub(look).multiplyScalar(distF).add(look);
  }
  const fovTarget = Math.min(cam.fov * (1 + (wide - 1) * 0.5 * roomy), 66);
  camera.lookAt(look);
  if (Math.abs(camera.fov - fovTarget) > 0.01) {
    camera.fov = fovTarget;
    camera.updateProjectionMatrix();
  }
}

// ── interactions maquette ──
const interactions = createInteractions({
  canvas, camera,
  clickables: house.clickables,
  onNavigate(cat) {
    // chaque élément de la maquette ouvre son rayon, branché sur le réseau ShopNow
    window.location.href = `./rayon.html?cat=${encodeURIComponent(cat)}`;
  },
});

// ════════════════ TIMELINE DE SCROLL ════════════════
// scrub direct (true) quand l'onglet démarre caché : mises à jour synchrones
const directScrub = reduceMotion || document.hidden;
const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '#maquette',
    start: 'top top',
    end: () => `+=${Math.max(window.innerHeight, 640) * 7.8}`, // garde-fou viewport caché (h=0)
    scrub: directScrub ? true : 0.9,
    pin: heroPin,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    onUpdate(self) {
      scrollP = self.progress;
      updateHud(self.progress);
    },
  },
});

// 0 → 10 : contemplation (la copy s'efface)
tl.to(cam, { px: 14.4, py: 8.2, pz: 18.0, ty: 1.5, duration: 10, ease: 'sine.inOut' }, 0);
tl.to('#heroCopy', { opacity: 0, y: -60, duration: 5, ease: 'power1.in' }, 2);
tl.to('#scrollHint', { opacity: 0, duration: 3 }, 2);

// 10 → 26 : LES TUILES S'ENVOLENT
tl.to(anim, { tiles: 1, duration: 16, ease: 'power1.inOut' }, 10);
tl.to(cam, { px: 10.5, py: 9.6, pz: 14.4, ty: 3.1, duration: 16, ease: 'sine.inOut' }, 10);

// 26 → 40 : LA CHARPENTE SE DÉSOSSE (orbite par l'avant, puis côté pignon)
tl.to(anim, { charpente: 1, duration: 14, ease: 'power1.inOut' }, 26);
tl.to(cam, { px: 2.5, py: 10.8, pz: 20.2, tx: 0, ty: 2.3, duration: 7, ease: 'sine.in' }, 26);
tl.to(cam, { px: -14.2, py: 9.2, pz: 15.4, tx: -0.4, ty: 2.4, duration: 7, ease: 'sine.out' }, 33);

// 40 → 50 : ISOLATION & PLAFOND
tl.to(anim, { isolation: 1, duration: 10, ease: 'power1.inOut' }, 40);
tl.to(cam, { px: -5.5, py: 12.2, pz: 12.8, tx: 0, ty: 1.4, duration: 10, ease: 'sine.inOut' }, 40);

// 50 → 62 : LES MURS TOMBENT DES 4 CÔTÉS
tl.to(anim, { walls: 1, duration: 12, ease: 'power1.inOut' }, 50);
tl.to(cam, { px: 1.2, py: 13.8, pz: 12.4, tx: 0, ty: 0.4, fov: 40, duration: 12, ease: 'sine.inOut' }, 50);
tl.to(anim, { wallsFade: 1, duration: 4, ease: 'power1.in' }, 60.5);

// 62 → 68.5 : PLONGÉE DANS LA CUISINE, puis pause contemplative jusqu'à 73
tl.to(anim, { lamps: 1, duration: 5 }, 61);
tl.to(cam, { px: -2.6, py: 2.6, pz: -0.52, tx: -2.5, ty: 0.7, tz: -3.7, fov: 50, duration: 6.5, ease: 'power2.inOut' }, 62);

// 73 → 79 : LA SALLE DE BAIN (pause jusqu'à 82.5)
tl.to(cam, { px: 2.95, py: 2.55, pz: -1.0, tx: 3.05, ty: 0.6, tz: -3.5, fov: 50, duration: 6, ease: 'power2.inOut' }, 73);

// 82.5 → 88.5 : LE SALON (pause jusqu'à 91.5)
tl.to(cam, { px: -0.1, py: 2.5, pz: 0.25, tx: -3.3, ty: 0.6, tz: 3.1, fov: 50, duration: 6, ease: 'power2.inOut' }, 82.5);

// 91.5 → 97 : LA CHAMBRE, puis micro-recul final
tl.to(cam, { px: 1.25, py: 2.4, pz: 2.95, tx: 3.2, ty: 0.5, tz: -0.1, fov: 50, duration: 5.5, ease: 'power2.inOut' }, 91.5);
tl.to(cam, { py: 2.75, pz: 3.4, duration: 3, ease: 'sine.out' }, 97);

// ════════════════ HUD ════════════════
const phaseItems = [...document.querySelectorAll('#phaseList li')];
const railFill = $('#phaseRailFill');
const phaseCard = $('#phaseCard');
const pcTag = $('#phaseCardTag');
const pcTitle = $('#phaseCardTitle');
const pcDesc = $('#phaseCardDesc');
let curPhase = -1;

function updateHud(p) {
  railFill.style.height = `${p * 100}%`;
  let idx = 0;
  for (let i = PHASES.length - 1; i >= 0; i--) {
    if (p >= PHASES[i].from) { idx = i; break; }
  }
  if (idx !== curPhase) {
    curPhase = idx;
    const ph = PHASES[idx];
    phaseItems.forEach((li, i) => {
      li.classList.toggle('is-active', i === idx);
      li.classList.toggle('is-done', i < idx);
    });
    if (ph.cat) {
      pcTag.textContent = ph.tag;
      pcTitle.textContent = ph.title;
      pcDesc.textContent = ph.desc;
      phaseCard.dataset.cat = ph.cat;
      phaseCard.href = `./rayon.html?cat=${ph.cat}`;
      phaseCard.classList.remove('is-on');
      void phaseCard.offsetWidth; // relance l'animation d'entrée
      phaseCard.classList.add('is-on');
    } else {
      phaseCard.classList.remove('is-on');
    }
  }
}

// le clic sur la carte de phase suit son href (rayon réseau)

// clic sur le rail = saut vers la phase
phaseItems.forEach((li, i) => {
  li.addEventListener('click', () => {
    const st = tl.scrollTrigger;
    const target = st.start + (st.end - st.start) * (PHASES[i].from + 0.012);
    window.scrollTo({ top: target, behavior: 'smooth' });
  });
});

// ════════════════ RENDU ════════════════
function resize() {
  const w = Math.max(heroPin.clientWidth || window.innerWidth, 320);
  const h = Math.max(heroPin.clientHeight || window.innerHeight, 320);
  studio.resize(w, h);
}
window.addEventListener('resize', resize);
resize();

// coupe le rendu quand le héros est hors écran
const heroIo = new IntersectionObserver((en) => { renderOn = en[0].isIntersecting; }, { threshold: 0 });
heroIo.observe($('#maquette'));

// boucle robuste : rAF quand l'onglet est visible, setTimeout sinon
const clock = { t: 0, last: performance.now() };
function frame() {
  const now = performance.now();
  if (renderOn) {
    clock.t += Math.min(0.1, (now - clock.last) / 1000);
    applyHouse();
    applyCamera(clock.t);
    interactions.update();
    studio.updateDust(clock.t);
    renderer.render(scene, camera);
  }
  clock.last = now;
  schedule();
}
function schedule() {
  if (document.hidden) {
    ScrollTrigger.update(); // le ticker rAF est gelé : on dépile manuellement
    setTimeout(frame, 66);
  } else {
    requestAnimationFrame(frame);
  }
}

// premier rendu (compile les shaders) puis extinction du loader
applyHouse();
applyCamera(0);
renderer.render(scene, camera);
setLoader(1, 'Bienvenue.');

{
  const loader = $('#loader');
  const finishLoader = () => {
    loader.classList.add('is-done');
    setTimeout(() => loader.remove(), 750);
  };
  // tweens d'intro seulement si l'onglet est visible (sinon état final direct)
  if (!document.hidden && !reduceMotion) {
    setTimeout(finishLoader, 350);
    gsap.to(intro, { build: 0, duration: 3.0, delay: 0.25, ease: 'power2.inOut' });
    gsap.fromTo(cam, { px: 24, py: 4.2, pz: 26, fov: 30 },
      { px: CAM_INTRO.px, py: CAM_INTRO.py, pz: CAM_INTRO.pz, fov: 36, duration: 3.2, delay: 0.2, ease: 'power3.out', overwrite: false });
    gsap.fromTo('#heroCopy > *', { opacity: 0, y: 36 },
      { opacity: 1, y: 0, duration: 1.0, stagger: 0.12, delay: 1.5, ease: 'power3.out' });
    gsap.fromTo('#phaseRail', { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.9, delay: 2.1 });
    gsap.fromTo('#scrollHint', { opacity: 0 }, { opacity: 1, duration: 0.8, delay: 2.7 });
  } else {
    intro.build = 0;
    finishLoader();
    gsap.set(['#phaseRail', '#scrollHint'], { opacity: 1 });
  }
  clock.last = performance.now();
  schedule();
}

// ════════════════ SECTIONS BOUTIQUE ════════════════
// Catalogue général
const catalogGrid = $('#catalogGrid');
const cardById = new Map();
for (const p of FEATURED) {
  const el = productCard(p);
  cardById.set(p.id, el);
  catalogGrid.appendChild(el);
}
initFilters($('#catalogFilters'), catalogGrid);

// Rayons
const ICONS = {
  blocks: '<rect x="3" y="13" width="8" height="7"/><rect x="13" y="13" width="8" height="7"/><rect x="8" y="4" width="8" height="7"/>',
  roof: '<path d="M2 13L12 4l10 9"/><path d="M5 11v8h14v-8"/>',
  beam: '<path d="M3 20L20 3"/><path d="M3 14l6 6M9 8l6 6M15 3l6 6"/>',
  iso: '<path d="M3 8c2-3 4 3 6 0s4 3 6 0 4 3 6 0"/><path d="M3 14c2-3 4 3 6 0s4 3 6 0 4 3 6 0"/><path d="M3 20c2-3 4 3 6 0s4 3 6 0 4 3 6 0"/>',
  window: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M12 4v16M4 12h16"/>',
  heat: '<path d="M7 3v13a3 3 0 1 0 2 0V3a1 1 0 0 0-2 0"/><path d="M14 8h6M14 12h6M14 16h4"/>',
  bath: '<path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M6 12V5a2 2 0 0 1 4 0"/><path d="M8 19l-1 2M16 19l1 2"/>',
  bolt: '<path d="M13 2L4 14h6l-1 8 9-12h-6z"/>',
  tiles: '<rect x="3" y="3" width="8" height="8"/><rect x="13" y="3" width="8" height="8"/><rect x="3" y="13" width="8" height="8"/><rect x="13" y="13" width="8" height="8"/>',
  kitchen: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 12h18M12 12v9"/><circle cx="7.5" cy="7.5" r="1.6"/>',
  paint: '<path d="M5 3h14v6H5z"/><path d="M19 5h2v6h-9v3"/><rect x="10" y="14" width="4" height="7"/>',
  tool: '<path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3z"/>',
  garden: '<path d="M12 22v-7"/><path d="M12 15c-4 0-6.5-2.5-6.5-6 2.5 0 4.5.8 5.6 2.4C11.5 9 11 6.5 12 3c1 3.5.5 6-.1 8.4 1.1-1.6 3.1-2.4 5.6-2.4 0 3.5-2.5 6-5.5 6z"/><path d="M5 22h14"/>',
};
const catGrid = $('#catGrid');
for (const r of RAYONS) {
  const a = document.createElement('a');
  a.className = 'cat-card' + (r.live ? ' is-live' : '');
  a.href = r.href || '#';
  a.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICONS[r.icon] || ''}</svg>
    <strong>${r.label}</strong>
    <p>${r.desc}</p>
    <span class="cat-count">${r.count.toLocaleString('fr-FR')} produits ${r.live ? '· rayon ouvert ↗' : '· bientôt'}</span>`;
  if (!r.href) a.addEventListener('click', (e) => {
    e.preventDefault();
    toast(`Rayon ${r.label} — page en construction. Le rayon Menuiserie est ouvert !`);
  });
  catGrid.appendChild(a);
}

initReveals(document.hidden || reduceMotion);
initCounters(document.hidden || reduceMotion);

// boucle parfaite du bandeau défilant
const marqueeTrack = $('#marqueeTrack');
if (marqueeTrack) marqueeTrack.innerHTML += marqueeTrack.innerHTML;

// hook de debug (préviews & QA)
window.__bs = { scene, camera, house, tl, anim, intro, gsap, ScrollTrigger, updateHud };

// rendus studio des produits, en tâche de fond après l'intro
setTimeout(() => {
  queueShots(FEATURED, (p) => cardById.get(p.id));
}, reduceMotion ? 300 : 2400);
