// ─────────────────────────────────────────────────────────────
// BATISHOP — UI partagée : header, panier, toasts, cartes produit,
// files d'attente de rendus studio, révélations au scroll.
// ─────────────────────────────────────────────────────────────
import { BUILDERS } from './builders.js';
import { shoot } from './shots.js';
import { fmtPrice } from './catalog.js';

// ── Panier (purement démonstratif) ──
const CART_KEY = 'batishop-cart';
export function cartCount() {
  return parseInt(localStorage.getItem(CART_KEY) || '0', 10);
}
export function initChrome() {
  const header = document.getElementById('siteHeader');
  const badge = document.getElementById('cartCount');
  badge.textContent = cartCount();
  badge.classList.toggle('is-empty', cartCount() === 0);

  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 30);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const form = document.getElementById('newsletterForm');
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    toast('Bienvenue à bord — premier code promo dans votre boîte mail.');
    form.reset();
  });

  document.getElementById('cartBtn')?.addEventListener('click', () => {
    toast(cartCount() > 0
      ? `${cartCount()} article${cartCount() > 1 ? 's' : ''} dans votre panier — démo Batishop.`
      : 'Votre panier est vide. La maquette regorge d’idées…');
  });
}

export function addToCart(name) {
  const n = cartCount() + 1;
  localStorage.setItem(CART_KEY, String(n));
  const badge = document.getElementById('cartCount');
  badge.textContent = n;
  badge.classList.remove('is-empty');
  badge.classList.remove('pop');
  void badge.offsetWidth;
  badge.classList.add('pop');
  toast(`Ajouté au panier — ${name}`);
}

let toastTimer = null;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 3200);
}

// ── Cartes produit + file de rendus studio ──
const shotCache = new Map();

export function productCard(p) {
  const el = document.createElement('article');
  el.className = 'product-card';
  el.dataset.cat = p.cat || p.sub2 || '';
  const stars = '★★★★★'.slice(0, Math.round(p.rating)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(p.rating));
  el.innerHTML = `
    <figure class="product-visual"><span class="shimmer"></span></figure>
    ${p.badge ? `<span class="product-badge">${p.badge}</span>` : ''}
    <div class="product-body">
      <span class="product-cat">${p.catLabel || ''}</span>
      <h3 class="product-name">${p.name}</h3>
      <p class="product-sub">${p.sub}</p>
      ${p.specs ? `<ul class="product-specs">${p.specs.map((s) => `<li>${s}</li>`).join('')}</ul>` : ''}
      <div class="product-meta">
        <span class="product-rating" title="${p.rating}/5 — ${p.reviews} avis"><i>${stars}</i> ${p.rating}</span>
        ${p.stock ? `<span class="product-stock ${p.stock.startsWith('En stock') ? 'ok' : ''}">${p.stock}</span>` : ''}
      </div>
      <div class="product-foot">
        <span class="product-price">${fmtPrice(p.price)}<em>${p.unit || ''}</em></span>
        <button class="btn-add" aria-label="Ajouter ${p.name} au panier"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>
      </div>
    </div>`;
  el.querySelector('.btn-add').addEventListener('click', (e) => {
    e.stopPropagation();
    addToCart(p.name);
  });
  if (p.href) {
    el.classList.add('is-link');
    el.addEventListener('click', () => { window.location.href = p.href; });
  }
  return el;
}

// génère les visuels un par un sans bloquer le fil principal
export function queueShots(items, getEl, { onProgress } = {}) {
  let i = 0;
  function next() {
    if (i >= items.length) return;
    const p = items[i++];
    const el = getEl(p);
    if (el) {
      const fig = el.querySelector('.product-visual');
      let url = shotCache.get(p.id);
      if (!url) {
        try {
          const builder = () => BUILDERS[p.builder](p.params || {});
          url = shoot(builder, p.shot || {});
          shotCache.set(p.id, url);
        } catch (err) {
          console.error('[shot]', p.id, err);
        }
      }
      if (url) {
        const img = new Image();
        img.alt = `Rendu studio — ${p.name}`;
        img.onload = () => {
          fig.appendChild(img);
          void img.offsetWidth; // force le reflow pour jouer la transition
          fig.classList.add('is-ready');
        };
        img.src = url;
      }
    }
    onProgress?.(i / items.length);
    setTimeout(next, 40); // souffle entre deux rendus
  }
  next();
}

// ── Filtres par puces ──
export function initFilters(rowEl, gridEl) {
  rowEl.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    rowEl.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-active'));
    chip.classList.add('is-active');
    const f = chip.dataset.filter;
    gridEl.querySelectorAll('.product-card').forEach((card) => {
      const show = f === 'all' || card.dataset.cat === f;
      card.classList.toggle('is-hidden', !show);
    });
  });
}

// ── Révélation au scroll (IntersectionObserver, CSS-driven) ──
// `instant` : onglet caché / reduced-motion → état final immédiat
export function initReveals(instant = false) {
  const targets = document.querySelectorAll(
    '.sec-title, .kicker, .about-text > *, .stat-card, .catalogue-note, .filter-row, .product-card, .cat-card, .arg-card, .cta-final-inner > *, .cat-hero-text > *, .cat-hero-visual'
  );
  if (instant) {
    targets.forEach((t) => t.classList.add('reveal', 'in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        io.unobserve(en.target);
      }
    }
  }, { threshold: 0.18, rootMargin: '0px 0px -40px 0px' });
  targets.forEach((t, i) => {
    t.classList.add('reveal');
    t.style.setProperty('--rd', `${(i % 6) * 70}ms`);
    io.observe(t);
  });
  return io;
}

// compteurs animés (section À propos)
export function initCounters(instant = false) {
  const nums = document.querySelectorAll('.stat-num');
  if (!nums.length) return;
  const fmt = (el, v) => {
    el.textContent = Math.round(v).toLocaleString('fr-FR') + (el.dataset.suffix || '');
  };
  if (instant) {
    nums.forEach((el) => fmt(el, parseInt(el.dataset.count, 10)));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      io.unobserve(el);
      const target = parseInt(el.dataset.count, 10);
      const t0 = performance.now(), dur = 1600;
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        fmt(el, target * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.6 });
  nums.forEach((n) => io.observe(n));
}
