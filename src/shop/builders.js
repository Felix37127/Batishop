// ─────────────────────────────────────────────────────────────
// BATISHOP — modèles 3D des produits du catalogue.
// Chaque visuel e-commerce est généré par ces constructeurs.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { materials, tex, rng } from '../scene/materials.js';

const mesh = (geo, mat) => {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
};
const box = (w, h, d, mat) => mesh(new THREE.BoxGeometry(w, h, d), mat);
const rbox = (w, h, d, mat, r = 0.03) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
const cyl = (r1, r2, h, mat, seg = 28) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat);

function paintWood(color) {
  return new THREE.MeshPhysicalMaterial({
    map: tex.wood(color.base, color.dark, color.light, color.seed || 17),
    roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4,
  });
}

export const WOODS = {
  chene: { base: '#a97e4c', dark: '#7d5a2e', light: '#c49a64', seed: 9 },
  lin: { base: '#cfc4ae', dark: '#a99c82', light: '#e4dbc8', seed: 15 },
  sauge: { base: '#77806b', dark: '#5a6350', light: '#929b85', seed: 19 },
  bleu: { base: '#46586a', dark: '#32424f', light: '#5d7183', seed: 23 },
};

// ── MENUISERIE ────────────────────────────────────────────────
export function voletBattant({ wood = 'chene' } = {}) {
  const M = materials();
  const mat = paintWood(WOODS[wood]);
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    // cadre du vantail
    const w = 0.62, h = 1.5, t = 0.042;
    leaf.add(box(w, 0.09, t, mat).translateY(h / 2 - 0.045));
    leaf.add(box(w, 0.09, t, mat).translateY(-h / 2 + 0.045));
    leaf.add(box(0.09, h, t, mat).translateX(-w / 2 + 0.045));
    leaf.add(box(0.09, h, t, mat).translateX(w / 2 - 0.045));
    // lames persiennes inclinées
    for (let i = 0; i < 16; i++) {
      const s = box(w - 0.16, 0.075, 0.012, mat);
      s.position.y = -h / 2 + 0.12 + i * 0.082;
      s.rotation.x = 0.55;
      leaf.add(s);
    }
    // écharpe diagonale
    const e = box(0.085, h * 0.86, t + 0.006, mat);
    e.rotation.z = side * 0.36;
    leaf.add(e);
    // pentures acier
    for (const yy of [h * 0.34, -h * 0.34]) {
      const p = box(w * 0.8, 0.05, 0.012, M.blackMetal);
      p.position.set(side * 0.04, yy, t / 2 + 0.008);
      leaf.add(p);
    }
    leaf.position.x = side * 0.345;
    leaf.rotation.y = side * -0.32; // légèrement entrouvert
    g.add(leaf);
  }
  g.position.y = 0.78;
  const wrap = new THREE.Group(); wrap.add(g);
  return wrap;
}

export function voletRoulant({ solar = false } = {}) {
  const M = materials();
  const g = new THREE.Group();
  const w = 1.15, h = 1.3;
  // dormant + vitrage en fond
  g.add(box(w, 0.06, 0.1, M.pvcWhite).translateY(h - 0.03));
  g.add(box(w, 0.06, 0.1, M.pvcWhite).translateY(0.03));
  g.add(box(0.06, h, 0.1, M.pvcWhite).translateX(-w / 2 + 0.03).translateY(h / 2));
  g.add(box(0.06, h, 0.1, M.pvcWhite).translateX(w / 2 - 0.03).translateY(h / 2));
  const glass = mesh(new THREE.PlaneGeometry(w - 0.12, h - 0.12), M.glassSimple);
  glass.position.set(0, h / 2, 0);
  g.add(glass);
  // coffre
  const coffre = rbox(w + 0.14, 0.26, 0.24, M.aluAnthracite, 0.05);
  coffre.position.set(0, h + 0.13, 0.05);
  g.add(coffre);
  if (solar) {
    const pv = box(w - 0.2, 0.015, 0.16, new THREE.MeshPhysicalMaterial({ color: 0x10141c, metalness: 0.6, roughness: 0.2, clearcoat: 1 }));
    pv.position.set(0, h + 0.27, 0.08);
    pv.rotation.x = -0.35;
    g.add(pv);
  }
  // tablier 2/3 descendu
  const curtain = new THREE.Group();
  const lames = 14;
  for (let i = 0; i < lames; i++) {
    const l = rbox(w - 0.08, 0.062, 0.018, M.aluAnthracite, 0.008);
    l.position.y = -i * 0.064;
    curtain.add(l);
  }
  const final = rbox(w - 0.06, 0.05, 0.03, M.blackMetal, 0.01);
  final.position.y = -lames * 0.064;
  curtain.add(final);
  curtain.position.set(0, h - 0.02, 0.1);
  g.add(curtain);
  return g;
}

export function fenetre({ alu = false } = {}) {
  const M = materials();
  const f = alu ? M.aluAnthracite : M.pvcWhite;
  const g = new THREE.Group();
  const w = 1.2, h = 1.35, t = 0.09;
  g.add(box(w, 0.08, t, f).translateY(h - 0.04));
  g.add(box(w, 0.1, t, f).translateY(0.05));
  g.add(box(0.08, h, t, f).translateX(-w / 2 + 0.04).translateY(h / 2));
  g.add(box(0.08, h, t, f).translateX(w / 2 - 0.04).translateY(h / 2));
  // 2 ouvrants, l'un entrouvert
  for (const side of [-1, 1]) {
    const sash = new THREE.Group();
    const sw = w / 2 - 0.07;
    sash.add(box(sw, 0.07, 0.07, f).translateY(h - 0.115));
    sash.add(box(sw, 0.07, 0.07, f).translateY(0.135));
    sash.add(box(0.07, h - 0.25, 0.07, f).translateX(-sw / 2 + 0.035).translateY(h / 2));
    sash.add(box(0.07, h - 0.25, 0.07, f).translateX(sw / 2 - 0.035).translateY(h / 2));
    const gl = mesh(new THREE.PlaneGeometry(sw - 0.12, h - 0.36), M.glassSimple);
    gl.position.set(0, h / 2, 0);
    sash.add(gl);
    if (side > 0) {
      const handle = box(0.025, 0.16, 0.025, alu ? M.chrome : M.blackMetal);
      handle.position.set(-sw / 2 + 0.05, h / 2, 0.06);
      sash.add(handle);
      sash.rotation.y = -0.38;
      sash.position.set(0.045, 0, 0.0);
    } else {
      sash.position.x = side * (w / 4 - 0.01);
    }
    if (side > 0) sash.position.x = 0.04;
    g.add(sash);
  }
  g.add(box(w + 0.16, 0.05, 0.22, M.concrete).translateY(-0.02).translateZ(0.05));
  return g;
}

export function porteEntree({ oculus = false } = {}) {
  const M = materials();
  const g = new THREE.Group();
  const w = 1.0, h = 2.12;
  g.add(box(w + 0.14, 0.07, 0.14, M.darkOak).translateY(h + 0.035));
  g.add(box(0.07, h, 0.14, M.darkOak).translateX(-w / 2 - 0.035).translateY(h / 2));
  g.add(box(0.07, h, 0.14, M.darkOak).translateX(w / 2 + 0.035).translateY(h / 2));
  const leaf = rbox(w - 0.02, h - 0.02, 0.07, M.aluAnthracite, 0.012);
  leaf.position.y = h / 2;
  g.add(leaf);
  // rainures horizontales
  for (let i = 0; i < 5; i++) {
    const r = box(w - 0.1, 0.012, 0.014, M.blackMetal);
    r.position.set(0, 0.35 + i * 0.18, 0.04);
    g.add(r);
  }
  if (oculus) {
    const oc = mesh(new THREE.TorusGeometry(0.14, 0.018, 12, 36), M.chrome);
    oc.position.set(0.0, h * 0.72, 0.045);
    g.add(oc);
    const ogl = mesh(new THREE.CircleGeometry(0.13, 32), M.glassSimple);
    ogl.position.set(0, h * 0.72, 0.046);
    g.add(ogl);
  } else {
    const ins = box(0.13, h - 0.5, 0.075, M.glassSimple);
    ins.position.set(-w / 4, h / 2, 0.0);
    g.add(ins);
  }
  const bar = cyl(0.017, 0.017, 1.2, M.chrome);
  bar.position.set(w / 4 + 0.1, h / 2, 0.1);
  g.add(bar);
  for (const yy of [h / 2 + 0.5, h / 2 - 0.5]) {
    const a = box(0.02, 0.02, 0.07, M.chrome);
    a.position.set(w / 4 + 0.1, yy, 0.07);
    g.add(a);
  }
  g.add(box(w + 0.3, 0.05, 0.5, M.concrete).translateY(-0.025).translateZ(0.12));
  return g;
}

export function baieVitree() {
  const M = materials();
  const g = new THREE.Group();
  const w = 2.1, h = 1.9, f = M.aluAnthracite;
  g.add(box(w, 0.07, 0.16, f).translateY(h - 0.035));
  g.add(box(w, 0.09, 0.16, f).translateY(0.045));
  g.add(box(0.07, h, 0.16, f).translateX(-w / 2 + 0.035).translateY(h / 2));
  g.add(box(0.07, h, 0.16, f).translateX(w / 2 - 0.035).translateY(h / 2));
  for (const [off, zz, slide] of [[-w / 4 + 0.06, 0.035, 0], [w / 4 - 0.28, -0.035, 1]]) {
    const p = new THREE.Group();
    const pw = w / 2 - 0.04;
    p.add(box(0.055, h - 0.16, 0.05, f).translateX(-pw / 2 + 0.028).translateY(h / 2));
    p.add(box(0.055, h - 0.16, 0.05, f).translateX(pw / 2 - 0.028).translateY(h / 2));
    p.add(box(pw, 0.055, 0.05, f).translateY(h - 0.11));
    p.add(box(pw, 0.055, 0.05, f).translateY(0.115));
    const gl = mesh(new THREE.PlaneGeometry(pw - 0.1, h - 0.3), M.glassSimple);
    gl.position.set(0, h / 2, 0);
    p.add(gl);
    p.position.set(off, 0, zz);
    g.add(p);
  }
  return g;
}

export function porteGarage() {
  const M = materials();
  const g = new THREE.Group();
  const w = 2.4, h = 2.0;
  g.add(box(0.1, h, 0.18, M.crepi).translateX(-w / 2 - 0.05).translateY(h / 2));
  g.add(box(0.1, h, 0.18, M.crepi).translateX(w / 2 + 0.05).translateY(h / 2));
  g.add(box(w + 0.2, 0.12, 0.18, M.crepi).translateY(h + 0.06));
  for (let i = 0; i < 5; i++) {
    const open = i === 4 ? 0.16 : 0; // dernier panneau qui bascule
    const panel = rbox(w - 0.04, h / 5 - 0.015, 0.05, M.aluAnthracite, 0.012);
    panel.position.set(0, h / 10 + i * (h / 5), open);
    if (i === 4) panel.rotation.x = -0.5;
    g.add(panel);
    for (const lx of [-w / 3, 0, w / 3]) {
      const groove = box(0.5, 0.012, 0.012, M.blackMetal);
      groove.position.set(lx, h / 10 + i * (h / 5), 0.03 + open);
      if (i === 4) groove.rotation.x = -0.5;
      g.add(groove);
    }
  }
  g.add(box(w + 0.3, 0.04, 0.6, M.concreteDark).translateY(-0.02).translateZ(0.1));
  return g;
}

// ── AUTRES RAYONS ─────────────────────────────────────────────
export function tuiles() {
  const M = materials();
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.16, 0.185, 0.5, 14, 1, true, Math.PI, Math.PI * 0.88);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: 0xb3552e, roughness: 0.85, side: THREE.DoubleSide });
  const mat2 = new THREE.MeshStandardMaterial({ color: 0xc06a3a, roughness: 0.88, side: THREE.DoubleSide });
  const mat3 = new THREE.MeshStandardMaterial({ color: 0x9c5535, roughness: 0.9, side: THREE.DoubleSide });
  const t1 = mesh(geo, mat); t1.position.y = 0.06; t1.rotation.x = 0.06;
  const t2 = mesh(geo.clone(), mat2); t2.position.set(0.05, 0.17, -0.06); t2.rotation.set(0.12, 0.18, 0.03);
  const t3 = mesh(geo.clone(), mat3); t3.position.set(-0.04, 0.28, 0.02); t3.rotation.set(0.2, -0.3, -0.04);
  g.add(t1, t2, t3);
  return g;
}

export function isolant() {
  const M = materials();
  const g = new THREE.Group();
  // rouleau : spirale peinte sur les chants
  const spiral = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d9b95c'; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(150,110,40,0.65)'; ctx.lineWidth = 5;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 14; a += 0.05) {
      const r = 6 + a * 5.4;
      const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
      a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const side = new THREE.MeshStandardMaterial({ map: tex.insulation(), roughness: 1 });
  const cap = new THREE.MeshStandardMaterial({ map: spiral, roughness: 1 });
  const roll = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.6, 36), [side, cap, cap]);
  roll.rotation.z = Math.PI / 2;
  roll.position.y = 0.34;
  g.add(roll);
  const band = mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.16, 36, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xe08743, roughness: 0.6 }));
  band.rotation.z = Math.PI / 2;
  band.position.y = 0.34;
  g.add(band);
  const half = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.58, 30), [side, cap, cap]);
  half.rotation.z = Math.PI / 2;
  half.position.set(0.12, 0.2, 0.42);
  g.add(half);
  return g;
}

export function radiateur({ anthracite = true } = {}) {
  const M = materials();
  const mat = anthracite ? M.radiatorAnth : M.radiator;
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const blade = rbox(0.082, 1.6, 0.06, mat, 0.02);
    blade.position.set(-0.35 + i * 0.1, 0.92, 0);
    g.add(blade);
  }
  g.add(rbox(0.78, 0.05, 0.07, mat, 0.01).translateY(1.74));
  g.add(rbox(0.78, 0.05, 0.07, mat, 0.01).translateY(0.12));
  const valve = cyl(0.026, 0.026, 0.1, M.chrome);
  valve.rotation.z = Math.PI / 2;
  valve.position.set(0.43, 0.14, 0);
  g.add(valve);
  const thermo = cyl(0.032, 0.026, 0.08, M.pvcWhite);
  thermo.rotation.z = Math.PI / 2;
  thermo.position.set(0.49, 0.14, 0);
  g.add(thermo);
  return g;
}

export function pac() {
  const M = materials();
  const g = new THREE.Group();
  const body = rbox(1.05, 0.8, 0.4, M.pvcWhite, 0.045);
  body.position.y = 0.46;
  g.add(body);
  const front = rbox(0.95, 0.7, 0.02, new THREE.MeshPhysicalMaterial({ color: 0x3a4048, metalness: 0.6, roughness: 0.35 }), 0.01);
  front.position.set(0, 0.46, 0.2);
  g.add(front);
  const fanG = new THREE.Group();
  fanG.add(mesh(new THREE.TorusGeometry(0.27, 0.022, 12, 48), M.pvcWhite));
  for (let i = 0; i < 6; i++) {
    const bl = rbox(0.2, 0.085, 0.014, M.blackMetal, 0.01);
    const a = (i / 6) * Math.PI * 2;
    bl.position.set(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0);
    bl.rotation.z = a + 0.7;
    fanG.add(bl);
  }
  for (let i = 1; i < 5; i++) fanG.add(mesh(new THREE.TorusGeometry(i * 0.055, 0.005, 6, 36), M.pvcWhite));
  fanG.add(cyl(0.05, 0.05, 0.04, M.pvcWhite).rotateX(Math.PI / 2));
  fanG.position.set(-0.2, 0.5, 0.215);
  g.add(fanG);
  for (let i = 0; i < 7; i++) {
    const lv = box(0.34, 0.022, 0.012, M.pvcWhite);
    lv.position.set(0.3, 0.24 + i * 0.09, 0.215);
    lv.rotation.x = 0.5;
    g.add(lv);
  }
  g.add(box(1.0, 0.05, 0.34, M.concreteDark).translateY(0.035));
  for (const fx of [-0.42, 0.42]) g.add(box(0.08, 0.06, 0.34, M.blackMetal).translateX(fx).translateY(0.09));
  return g;
}

export function mitigeur() {
  const M = materials();
  const g = new THREE.Group();
  const base = cyl(0.3, 0.34, 0.05, new THREE.MeshPhysicalMaterial({ color: 0x14171c, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.1 }), 48);
  base.position.y = 0.025;
  g.add(base);
  g.add(cyl(0.045, 0.055, 0.06, M.chrome).translateY(0.08));
  g.add(cyl(0.032, 0.04, 0.34, M.chrome).translateY(0.27));
  const arc = mesh(new THREE.TorusGeometry(0.14, 0.024, 16, 48, Math.PI * 0.62), M.chrome);
  arc.position.y = 0.44;
  arc.rotation.z = -0.1;
  g.add(arc);
  const tip = cyl(0.02, 0.024, 0.08, M.chrome);
  tip.position.set(0.135, 0.41, 0);
  g.add(tip);
  const aer = cyl(0.018, 0.018, 0.015, M.blackMetal);
  aer.position.set(0.135, 0.365, 0);
  g.add(aer);
  const lever = box(0.025, 0.015, 0.16, M.chrome);
  lever.position.set(0, 0.46, 0.06);
  lever.rotation.x = -0.25;
  g.add(lever);
  return g;
}

export function baignoire() {
  const M = materials();
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 0.5;
    pts.push(new THREE.Vector2(0.34 * Math.sin(a) + 0.02, 0.6 * (1 - Math.cos(a))));
  }
  pts.push(new THREE.Vector2(0.3, 0.58), new THREE.Vector2(0.265, 0.58), new THREE.Vector2(0.265, 0.2), new THREE.Vector2(0, 0.14));
  const tub = mesh(new THREE.LatheGeometry(pts, 48), M.ceramic);
  tub.scale.set(1.35, 1, 0.75);
  g.add(tub);
  const tap = new THREE.Group();
  tap.add(cyl(0.016, 0.02, 0.8, M.chrome).translateY(0.4));
  const sp = mesh(new THREE.TorusGeometry(0.1, 0.012, 12, 32, Math.PI * 0.55), M.chrome);
  sp.position.y = 0.7;
  tap.add(sp);
  tap.position.set(-0.55, 0, 0);
  g.add(tap);
  return g;
}

export function parquetPack() {
  const M = materials();
  const g = new THREE.Group();
  const r = rng(7);
  for (let i = 0; i < 6; i++) {
    const p = box(1.3, 0.022, 0.19, M.parquet);
    p.position.set((r() - 0.5) * 0.05, 0.012 + i * 0.024, (r() - 0.5) * 0.04);
    p.rotation.y = (r() - 0.5) * 0.06;
    g.add(p);
  }
  const lean = box(1.3, 0.022, 0.19, M.parquet);
  lean.position.set(0.3, 0.4, -0.22);
  lean.rotation.set(0, 0.2, 1.18);
  g.add(lean);
  const strap = mesh(new THREE.TorusGeometry(0.105, 0.012, 8, 4), new THREE.MeshStandardMaterial({ color: 0xe08743, roughness: 0.5 }));
  strap.rotation.y = Math.PI / 2;
  strap.scale.set(1, 1.2, 7);
  strap.position.set(-0.35, 0.078, 0);
  g.add(strap);
  return g;
}

export function parpaing() {
  const M = materials();
  const g = new THREE.Group();
  function bloc() {
    const b = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-0.25, -0.1); shape.lineTo(0.25, -0.1); shape.lineTo(0.25, 0.1); shape.lineTo(-0.25, 0.1); shape.closePath();
    for (const hx of [-0.125, 0.125]) {
      const hole = new THREE.Path();
      hole.moveTo(hx - 0.085, -0.062); hole.lineTo(hx + 0.085, -0.062);
      hole.lineTo(hx + 0.085, 0.062); hole.lineTo(hx - 0.085, 0.062); hole.closePath();
      shape.holes.push(hole);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const m = mesh(geo, M.concrete);
    b.add(m);
    return b;
  }
  const b1 = bloc(); b1.position.y = 0.0; g.add(b1);
  const b2 = bloc(); b2.position.set(0.1, 0.2, -0.04); b2.rotation.y = 0.35; g.add(b2);
  return g;
}

export function spots() {
  const M = materials();
  const g = new THREE.Group();
  for (const [i, x] of [-0.3, 0, 0.3].entries()) {
    const s = new THREE.Group();
    s.add(mesh(new THREE.TorusGeometry(0.085, 0.018, 14, 48), i === 1 ? M.blackMetal : M.brushed));
    s.add(cyl(0.082, 0.06, 0.05, M.blackMetal).translateY(-0.02));
    const lens = mesh(new THREE.CircleGeometry(0.06, 32), M.emissiveWarm);
    lens.rotation.x = -Math.PI / 2;
    lens.position.y = 0.012;
    s.add(lens);
    s.position.set(x, 0.04, i === 1 ? -0.08 : 0.06);
    s.rotation.x = -0.25 + i * 0.18;
    g.add(s);
  }
  return g;
}

export function peinture() {
  const M = materials();
  const g = new THREE.Group();
  const body = cyl(0.21, 0.19, 0.36, new THREE.MeshPhysicalMaterial({ map: tex.paintLabel('#d8d3c8', 'BLANC CHANTIER'), roughness: 0.3, metalness: 0.1, clearcoat: 0.5 }), 48);
  body.position.y = 0.18;
  g.add(body);
  g.add(cyl(0.215, 0.215, 0.025, M.brushed).translateY(0.372));
  const handle = mesh(new THREE.TorusGeometry(0.21, 0.008, 8, 40, Math.PI), M.chrome);
  handle.position.y = 0.38;
  handle.rotation.z = 0;
  g.add(handle);
  // touche de peinture + pinceau
  const drop = cyl(0.13, 0.15, 0.012, new THREE.MeshPhysicalMaterial({ color: 0xe9e4d8, roughness: 0.25, clearcoat: 0.8 }), 40);
  drop.position.set(0.34, 0.006, 0.16);
  g.add(drop);
  const brush = new THREE.Group();
  brush.add(cyl(0.014, 0.018, 0.18, M.oak).translateY(0.09));
  brush.add(box(0.05, 0.045, 0.02, M.brushed).translateY(-0.02));
  brush.add(box(0.046, 0.06, 0.016, new THREE.MeshStandardMaterial({ color: 0xcabb96, roughness: 1 })).translateY(-0.07));
  brush.rotation.z = Math.PI / 2 + 0.35;
  brush.position.set(0.42, 0.035, -0.12);
  g.add(brush);
  return g;
}

// ── Vignette héro du rayon menuiserie ─────────────────────────
export function menuiserieHero() {
  const M = materials();
  const g = new THREE.Group();
  // pan de mur crépi
  const wall = box(2.6, 2.3, 0.18, M.crepi);
  wall.position.y = 1.15;
  g.add(wall);
  // fenêtre + volets chêne entrouverts — lueur d'intérieur habité
  const winHole = box(1.06, 1.26, 0.2, new THREE.MeshStandardMaterial({
    color: 0x2a2014, emissive: 0xc27a36, emissiveIntensity: 0.5, roughness: 1,
  }));
  winHole.position.set(0, 1.3, 0.0);
  g.add(winHole);
  const M2 = materials();
  const f = M2.pvcWhite;
  const w = 1.0, h = 1.2;
  const win = new THREE.Group();
  win.add(box(w, 0.07, 0.08, f).translateY(h / 2 - 0.035));
  win.add(box(w, 0.07, 0.08, f).translateY(-h / 2 + 0.035));
  win.add(box(0.07, h, 0.08, f).translateX(-w / 2 + 0.035));
  win.add(box(0.07, h, 0.08, f).translateX(w / 2 - 0.035));
  win.add(box(0.05, h - 0.1, 0.08, f));
  const gl = mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), M2.glassSimple);
  win.add(gl);
  win.position.set(0, 1.3, 0.02);
  g.add(win);
  const mat = paintWood(WOODS.chene);
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    const lw = 0.56, lh = 1.32, t = 0.04;
    leaf.add(box(lw, 0.08, t, mat).translateY(lh / 2 - 0.04));
    leaf.add(box(lw, 0.08, t, mat).translateY(-lh / 2 + 0.04));
    leaf.add(box(0.08, lh, t, mat).translateX(-lw / 2 + 0.04));
    leaf.add(box(0.08, lh, t, mat).translateX(lw / 2 - 0.04));
    for (let i = 0; i < 14; i++) {
      const s = box(lw - 0.14, 0.07, 0.011, mat);
      s.position.y = -lh / 2 + 0.11 + i * 0.082;
      s.rotation.x = 0.55;
      leaf.add(s);
    }
    // pivot sur le bord extérieur de la baie, ouverture ~70°
    leaf.position.x = lw / 2;
    const hinge = new THREE.Group();
    hinge.add(leaf);
    hinge.position.set(side * (w / 2 + 0.02), 1.3, 0.12);
    hinge.rotation.y = side > 0 ? -1.95 : Math.PI - 1.2 + Math.PI; // un ouvert à plat, l'autre entrouvert
    if (side < 0) { hinge.rotation.y = -Math.PI + 1.95; }
    if (side > 0) { hinge.rotation.y = -1.25; }
    // re-poser proprement : vantail gauche plaqué au mur, droit entrouvert
    g.add(hinge);
  }
  // appui + jardinière
  g.add(box(1.2, 0.06, 0.2, M.concrete).translateY(0.64).translateZ(0.12));
  const pot = box(0.7, 0.16, 0.16, M.aluAnthracite);
  pot.position.set(0, 0.74, 0.2);
  g.add(pot);
  const r = rng(33);
  for (let i = 0; i < 12; i++) {
    const leafP = mesh(new THREE.SphereGeometry(0.045, 8, 8), M.plant);
    leafP.scale.set(0.8, 1.4, 0.8);
    leafP.position.set(-0.28 + r() * 0.56, 0.85 + r() * 0.1, 0.2 + (r() - 0.5) * 0.08);
    g.add(leafP);
  }
  // sol devant le mur
  const sill = box(2.6, 0.06, 1.0, M.concreteDark);
  sill.position.set(0, 0.03, 0.5);
  g.add(sill);
  return g;
}

export function spa() {
  const M = materials();
  const g = new THREE.Group();
  g.add(rbox(1.85, 0.78, 1.85, M.spaShell, 0.07).translateY(0.39));
  for (let i = 0; i < 4; i++) g.add(box(1.87, 0.018, 1.87, M.blackMetal).translateY(0.16 + i * 0.18));
  g.add(rbox(1.74, 0.06, 1.74, M.ceramic, 0.03).translateY(0.78));
  const water = box(1.55, 0.045, 1.55, M.spaWater);
  water.position.y = 0.745;
  g.add(water);
  for (const [hx, hz] of [[-0.6, -0.72], [0.6, -0.72], [0, 0.72]]) {
    const head = rbox(0.4, 0.1, 0.16, M.ceramic, 0.04);
    head.position.set(hx, 0.82, hz);
    head.rotation.x = hz < 0 ? 0.5 : -0.5;
    g.add(head);
  }
  g.add(box(0.85, 0.18, 0.36, M.deck).translateY(0.09).translateZ(1.08));
  return g;
}

export function bbq() {
  const M = materials();
  const g = new THREE.Group();
  const cart = rbox(0.66, 0.62, 0.46, M.blackMetal, 0.02);
  cart.position.y = 0.45;
  g.add(cart);
  g.add(box(0.6, 0.02, 0.4, M.brushed).translateY(0.24)); // tablette basse
  const cuve = rbox(0.7, 0.2, 0.48, M.brushed, 0.04);
  cuve.position.y = 0.86;
  g.add(cuve);
  const hood = rbox(0.7, 0.22, 0.48, M.brushed, 0.09);
  hood.position.set(0, 1.02, -0.05);
  hood.rotation.x = -0.5;
  g.add(hood);
  const handle = cyl(0.012, 0.012, 0.5, M.blackMetal);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 1.13, 0.18);
  g.add(handle);
  const gauge = cyl(0.045, 0.045, 0.02, M.ceramic, 20);
  gauge.rotation.x = Math.PI / 2 - 0.5;
  gauge.position.set(0, 1.07, 0.12);
  g.add(gauge);
  for (const kx of [-0.18, 0, 0.18]) {
    const knob = cyl(0.026, 0.03, 0.04, M.blackMetal);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, 0.74, 0.245);
    g.add(knob);
  }
  for (const sx of [-0.52, 0.52]) g.add(box(0.32, 0.025, 0.42, M.brushed).translateX(sx).translateY(0.88));
  for (const wx of [-0.26, 0.26]) {
    const wheel = cyl(0.085, 0.085, 0.04, M.blackMetal, 18);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.085, 0.18);
    g.add(wheel);
  }
  return g;
}

export const BUILDERS = {
  voletBattant, voletRoulant, fenetre, porteEntree, baieVitree, porteGarage,
  tuiles, isolant, radiateur, pac, mitigeur, baignoire, parquetPack, parpaing,
  spots, peinture, menuiserieHero, spa, bbq,
};
