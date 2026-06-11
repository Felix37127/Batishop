// ─────────────────────────────────────────────────────────────
// BATISHOP — matériaux & textures 100 % procéduraux (canvas 2D)
// Aucun asset externe : tout est peint en code.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';

// petit PRNG déterministe (rendu stable entre rechargements)
export function rng(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeTexture(w, h, paint, { srgb = true, repeat = [1, 1] } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  return tex;
}

function speckle(ctx, w, h, n, alpha, palette, r = rng(3)) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = palette[(r() * palette.length) | 0];
    ctx.globalAlpha = alpha * (0.35 + r() * 0.65);
    const s = 0.6 + r() * 1.8;
    ctx.fillRect(r() * w, r() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

// ── Crépi (enduit façade) ──
function crepiTexture() {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e9e4d8';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 26000, 0.16, ['#d8d2c2', '#f4efe4', '#cfc8b6', '#efe9db'], rng(11));
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.05)');
    g.addColorStop(1, 'rgba(90,80,60,0.07)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, { repeat: [2.5, 1.4] });
}

// ── Bois de charpente (sapin brut) ──
function woodTexture(base = '#b98a55', dark = '#8d6234', light = '#d2a76f', seed = 5) {
  return makeTexture(512, 256, (ctx, w, h) => {
    const r = rng(seed);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const y = r() * h, len = 60 + r() * 460, th = 0.6 + r() * 2.2;
      ctx.strokeStyle = r() > 0.5 ? dark : light;
      ctx.globalAlpha = 0.10 + r() * 0.22;
      ctx.lineWidth = th;
      ctx.beginPath();
      ctx.moveTo(r() * w - 60, y);
      ctx.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 14, w * 0.7, y + (r() - 0.5) * 14, w + 60, y + (r() - 0.5) * 8);
      ctx.stroke();
    }
    // nœuds
    for (let i = 0; i < 5; i++) {
      const x = r() * w, y = r() * h;
      const g = ctx.createRadialGradient(x, y, 1, x, y, 9 + r() * 8);
      g.addColorStop(0, 'rgba(70,45,20,0.55)');
      g.addColorStop(1, 'rgba(70,45,20,0)');
      ctx.globalAlpha = 0.8; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

// ── Parquet chêne ──
function parquetTexture(seed = 21, plankW = 256, tone = ['#c79a63', '#b78a52', '#d4a972', '#aa7d49']) {
  return makeTexture(1024, 1024, (ctx, w, h) => {
    const r = rng(seed);
    const rows = 10, ph = h / rows;
    for (let row = 0; row < rows; row++) {
      let x = -((row % 3) * plankW * 0.45);
      while (x < w) {
        const pw = plankW * (0.8 + r() * 0.5);
        ctx.fillStyle = tone[(r() * tone.length) | 0];
        ctx.fillRect(x, row * ph, pw, ph);
        // grain
        for (let i = 0; i < 14; i++) {
          ctx.strokeStyle = 'rgba(80,50,20,0.18)';
          ctx.lineWidth = 0.7 + r() * 1.1;
          const gy = row * ph + r() * ph;
          ctx.beginPath();
          ctx.moveTo(x + 2, gy);
          ctx.bezierCurveTo(x + pw * 0.4, gy + (r() - 0.5) * 6, x + pw * 0.6, gy + (r() - 0.5) * 6, x + pw - 2, gy + (r() - 0.5) * 4);
          ctx.stroke();
        }
        // joints
        ctx.fillStyle = 'rgba(50,30,12,0.65)';
        ctx.fillRect(x + pw - 1.5, row * ph, 1.5, ph);
        x += pw;
      }
      ctx.fillStyle = 'rgba(50,30,12,0.6)';
      ctx.fillRect(0, row * ph - 1, w, 1.6);
    }
  }, { repeat: [1.25, 1.25] });
}

// ── Carrelage grand format ──
function tileFloorTexture(base = '#cfd2d4', joint = 'rgba(70,74,80,0.85)', n = 4, seed = 31) {
  return makeTexture(1024, 1024, (ctx, w, h) => {
    const r = rng(seed), s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = (r() - 0.5) * 14;
      ctx.fillStyle = shade(base, v);
      ctx.fillRect(i * s, j * s, s, s);
      // veinage léger
      for (let k = 0; k < 6; k++) {
        ctx.strokeStyle = `rgba(255,255,255,${0.05 + r() * 0.08})`;
        ctx.lineWidth = 0.8 + r() * 2;
        ctx.beginPath();
        ctx.moveTo(i * s + r() * s, j * s);
        ctx.bezierCurveTo(i * s + r() * s, j * s + s * 0.4, i * s + r() * s, j * s + s * 0.6, i * s + r() * s, j * s + s);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = joint; ctx.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(w, i * s); ctx.stroke();
    }
  }, { repeat: [2, 2] });
}

function shade(hex, amt) {
  const c = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (c >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((c >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (c & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

// ── Zellige (faïence sdb) ──
function zelligeTexture(palette = ['#1f5e63', '#247078', '#1a5158', '#2c7d85', '#175055'], seed = 41) {
  return makeTexture(512, 512, (ctx, w, h) => {
    const r = rng(seed), n = 8, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      ctx.fillStyle = palette[(r() * palette.length) | 0];
      ctx.fillRect(i * s, j * s, s, s);
      const g = ctx.createLinearGradient(i * s, j * s, i * s + s, j * s + s);
      g.addColorStop(0, 'rgba(255,255,255,0.22)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.02)');
      g.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = g; ctx.fillRect(i * s, j * s, s, s);
      ctx.strokeStyle = 'rgba(235,230,215,0.9)'; ctx.lineWidth = 2.2;
      ctx.strokeRect(i * s + 1, j * s + 1, s - 2, s - 2);
    }
  }, { repeat: [3, 2] });
}

// ── Béton ──
function concreteTexture(base = '#b9bcbe', seed = 51) {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 18000, 0.12, ['#a7abae', '#cdd1d3', '#9b9fa3', '#c3c7c9'], rng(seed));
    const r = rng(seed + 1);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = 'rgba(60,64,68,0.18)';
      ctx.beginPath(); ctx.arc(r() * w, r() * h, 0.8 + r() * 2.4, 0, 7); ctx.fill();
    }
  }, { repeat: [3, 3] });
}

// ── Laine isolante ──
function insulationTexture() {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d9b95c'; ctx.fillRect(0, 0, w, h);
    const r = rng(61);
    for (let i = 0; i < 2400; i++) {
      ctx.strokeStyle = r() > 0.5 ? 'rgba(190,150,55,0.35)' : 'rgba(245,220,140,0.35)';
      ctx.lineWidth = 0.8 + r() * 1.4;
      const x = r() * w, y = r() * h;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 18, x + (r() - 0.5) * 44, y + (r() - 0.5) * 30);
      ctx.stroke();
    }
  }, { repeat: [1.6, 1.6] });
}

// ── Tissu bouclé / lin ──
function fabricTexture(base = '#e6e0d2', fiber = 'rgba(160,150,130,0.30)', seed = 71) {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = r() > 0.5 ? fiber : 'rgba(255,255,255,0.25)';
      ctx.globalAlpha = 0.25 + r() * 0.4;
      ctx.beginPath(); ctx.arc(r() * w, r() * h, 0.8 + r() * 1.3, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, { repeat: [3, 3] });
}

// ── Métal brossé ──
function brushedTexture(base = '#cfd3d6', seed = 81) {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let i = 0; i < 900; i++) {
      ctx.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,0.20)' : 'rgba(60,66,72,0.18)';
      ctx.lineWidth = 0.6 + r();
      const y = r() * h;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + (r() - 0.5) * 3); ctx.stroke();
    }
  });
}

// ── Plaque de cuisson ──
function hobTexture() {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0c0e11'; ctx.fillRect(0, 0, w, h);
    const pos = [[0.3, 0.3, 70], [0.72, 0.3, 52], [0.3, 0.74, 52], [0.72, 0.74, 70]];
    for (const [x, y, rad] of pos) {
      ctx.strokeStyle = 'rgba(190,200,210,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x * w, y * h, rad, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,200,210,0.4)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x * w, y * h, rad * 0.55, 0, 7); ctx.stroke();
    }
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

// ── Tapis ──
function rugTexture(base = '#c9bda6', motif = '#9d8d70') {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 7000, 0.25, ['#d8cdb8', '#bcae94'], rng(91));
    ctx.strokeStyle = motif; ctx.lineWidth = 10;
    ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.lineWidth = 3; ctx.strokeRect(52, 52, w - 104, h - 104);
  });
}

// ── Tranches de livres (étagère) ──
function booksTexture() {
  return makeTexture(512, 128, (ctx, w, h) => {
    const r = rng(101);
    const cols = ['#a8542e', '#27434a', '#c2a25c', '#5d6b54', '#8a8f96', '#79402a', '#33555e', '#b8b1a0'];
    let x = 0;
    while (x < w) {
      const bw = 10 + r() * 22, bh = h * (0.72 + r() * 0.26);
      ctx.fillStyle = cols[(r() * cols.length) | 0];
      ctx.fillRect(x, h - bh, bw - 2, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x + 2, h - bh + 6, bw - 6, 2.5);
      ctx.fillRect(x + 2, h - bh * 0.4, bw - 6, 2);
      x += bw;
    }
  });
}

// ── Pelouse ──
function grassTexture() {
  return makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#46663c'; ctx.fillRect(0, 0, w, h);
    const r = rng(141);
    for (let i = 0; i < 14000; i++) {
      const g = ['#3c5a33', '#52764a', '#5d8253', '#41603a'][(r() * 4) | 0];
      ctx.strokeStyle = g;
      ctx.globalAlpha = 0.3 + r() * 0.5;
      ctx.lineWidth = 1 + r();
      const x = r() * w, y = r() * h;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 4, y - 2 - r() * 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }, { repeat: [3, 3] });
}

// ── Grille HUD du sol ──
function gridTexture() {
  return makeTexture(1024, 1024, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const minor = w / 64, major = w / 8;
    ctx.strokeStyle = 'rgba(132,176,196,0.30)'; ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += minor) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += minor) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(150,200,220,0.55)'; ctx.lineWidth = 1.6;
    for (let x = 0; x <= w; x += major) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += major) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }, { srgb: false });
}

// ── Étiquette pot de peinture ──
function paintLabelTexture(color = '#d8d3c8', name = 'BLANC CHANTIER') {
  return makeTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f2efe8'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, h * 0.42);
    ctx.fillStyle = '#101418';
    ctx.font = '700 44px Unbounded, sans-serif';
    ctx.fillText('BATISHOP', 26, h * 0.68);
    ctx.font = '500 24px Satoshi, sans-serif';
    ctx.fillStyle = '#5a5f66';
    ctx.fillText(name + ' · MAT VELOUTÉ · 10 L', 26, h * 0.84);
  });
}

// ─────────────────────────────────────────────────────────────
// Bibliothèque de matériaux partagés
// ─────────────────────────────────────────────────────────────
let LIB = null;
export function materials() {
  if (LIB) return LIB;
  const M = THREE.MeshStandardMaterial;
  const P = THREE.MeshPhysicalMaterial;

  LIB = {
    crepi: new M({ map: crepiTexture(), roughness: 0.94, metalness: 0 }),
    plaster: new M({ color: 0xf1ede4, roughness: 0.92 }),
    concrete: new M({ map: concreteTexture(), roughness: 0.85 }),
    concreteDark: new M({ map: concreteTexture('#8e9296', 55), roughness: 0.8 }),
    woodFrame: new M({ map: woodTexture(), roughness: 0.78 }),
    oak: new M({ map: woodTexture('#a97e4c', '#7d5a2e', '#c49a64', 9), roughness: 0.62 }),
    darkOak: new M({ map: woodTexture('#6e4d2e', '#4e3318', '#8a6238', 13), roughness: 0.6 }),
    terracotta: new M({ color: 0xffffff, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide }),
    terracottaSolid: new M({ color: 0xb3552e, roughness: 0.88 }),
    parquet: new M({ map: parquetTexture(), roughness: 0.45, metalness: 0.04 }),
    parquetChambre: new M({ map: parquetTexture(23, 300, ['#d3b287', '#c5a276', '#dcbf96', '#b8956a']), roughness: 0.5 }),
    tileKitchen: new P({ map: tileFloorTexture('#b9bdc0', 'rgba(60,64,70,0.9)', 4, 33), roughness: 0.22, metalness: 0.05, clearcoat: 0.4, clearcoatRoughness: 0.25 }),
    tileBath: new P({ map: tileFloorTexture('#ded6c8', 'rgba(120,110,95,0.8)', 6, 35), roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
    zellige: new P({ map: zelligeTexture(), roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    insulation: new M({ map: insulationTexture(), roughness: 1 }),
    glass: new P({ color: 0xcfe6ee, metalness: 0, roughness: 0.04, transmission: 0.92, thickness: 0.02, ior: 1.5, transparent: true, opacity: 1 }),
    glassSimple: new P({ color: 0x9fc4d4, metalness: 0.1, roughness: 0.06, transparent: true, opacity: 0.30, envMapIntensity: 1.6 }),
    chrome: new P({ color: 0xeef1f4, metalness: 1, roughness: 0.08, envMapIntensity: 1.5 }),
    brushed: new P({ map: brushedTexture(), color: 0xffffff, metalness: 0.9, roughness: 0.32, envMapIntensity: 1.1 }),
    blackMetal: new M({ color: 0x23262b, metalness: 0.85, roughness: 0.4 }),
    aluAnthracite: new P({ color: 0x363b42, metalness: 0.75, roughness: 0.34, clearcoat: 0.25, clearcoatRoughness: 0.3 }),
    pvcWhite: new P({ color: 0xeff0ee, metalness: 0.05, roughness: 0.35, clearcoat: 0.35, clearcoatRoughness: 0.25 }),
    copper: new P({ color: 0xc97a3d, metalness: 1, roughness: 0.28, envMapIntensity: 1.3 }),
    copperEmissive: new M({ color: 0xd98a4a, emissive: 0xb35f24, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.4 }),
    sofa: new P({ map: fabricTexture(), roughness: 0.95, sheen: 1, sheenColor: 0xfff6e8, sheenRoughness: 0.6 }),
    sofaDark: new P({ map: fabricTexture('#5a6058', 'rgba(30,36,30,0.4)', 77), roughness: 0.95, sheen: 0.8, sheenColor: 0xdde4d8 }),
    linen: new P({ map: fabricTexture('#efe9dd', 'rgba(190,178,155,0.35)', 79), roughness: 0.98, sheen: 1, sheenColor: 0xffffff, sheenRoughness: 0.7 }),
    duvet: new P({ map: fabricTexture('#e3d9c3', 'rgba(168,152,122,0.42)', 83), roughness: 1, sheen: 1, sheenColor: 0xfff8ec }),
    ceramic: new P({ color: 0xf6f4ef, metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.08 }),
    matteWhite: new M({ color: 0xe9e7e1, roughness: 0.6 }),
    kitchenFront: new P({ color: 0x2c3138, metalness: 0.1, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
    kitchenSage: new P({ color: 0x77806b, metalness: 0.05, roughness: 0.5, clearcoat: 0.2 }),
    hob: new P({ map: hobTexture(), metalness: 0.4, roughness: 0.12, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
    rug: new M({ map: rugTexture(), roughness: 1 }),
    rugTeal: new M({ map: rugTexture('#37565c', '#27434a'), roughness: 1 }),
    books: new M({ map: booksTexture(), roughness: 0.85 }),
    plant: new M({ color: 0x3e6b43, roughness: 0.7 }),
    plantPot: new M({ color: 0x9c8c7a, roughness: 0.85 }),
    mattress: new P({ color: 0xf2efe8, roughness: 0.9, sheen: 0.6, sheenColor: 0xffffff }),
    radiator: new P({ color: 0xe8e9e7, metalness: 0.45, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    radiatorAnth: new P({ color: 0x33373d, metalness: 0.6, roughness: 0.32, clearcoat: 0.4 }),
    emissiveWarm: new M({ color: 0xfff1d8, emissive: 0xffc678, emissiveIntensity: 2.6 }),
    grass: new M({ map: grassTexture(), roughness: 1 }),
    deck: new M({ map: parquetTexture(47, 340, ['#9b8a6d', '#8a7a5f', '#a89878', '#7c6e55']), roughness: 0.75 }),
    spaWater: new P({ color: 0x2fb5c6, emissive: 0x14707f, emissiveIntensity: 0.5, roughness: 0.06, transparent: true, opacity: 0.92, clearcoat: 1, clearcoatRoughness: 0.05 }),
    spaShell: new P({ color: 0x42464d, metalness: 0.15, roughness: 0.55, clearcoat: 0.2 }),
    olive: new M({ color: 0x7d8b66, roughness: 0.85 }),
    emissiveScreen: new M({ color: 0x0a0c10, emissive: 0x16323e, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.4 }),
    zinc: new P({ color: 0x9aa2a8, metalness: 0.9, roughness: 0.38 }),
    grid: new THREE.MeshBasicMaterial({ map: gridTexture(), transparent: true, opacity: 0.5, depthWrite: false }),
  };
  return LIB;
}

export const tex = {
  wood: woodTexture, parquet: parquetTexture, concrete: concreteTexture,
  insulation: insulationTexture, paintLabel: paintLabelTexture, fabric: fabricTexture,
};
