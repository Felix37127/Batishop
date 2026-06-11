// ─────────────────────────────────────────────────────────────
// BATISHOP — la maison maquette, 100 % procédurale.
// Chaque couche (tuiles, charpente, isolation, murs) est animable
// indépendamment, chaque élément porte sa catégorie produit.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { materials, rng } from './materials.js';
import counts from '../data/counts.json';

// comptes réels du réseau ShopNow (générés par tools/crawl/aggregate.mjs)
const LABELS = {
  'gros-oeuvre': 'Gros œuvre',
  'couverture': 'Couverture & zinguerie',
  'charpente': 'Charpente & bois',
  'isolation': 'Isolation & plâtrerie',
  'menuiserie': 'Menuiserie',
  'chauffage': 'Chauffage & plomberie',
  'sanitaire': 'Sanitaire & salle de bain',
  'electricite': 'Électricité & éclairage',
  'sols': 'Sols & carrelage',
  'cuisine': 'Cuisine & rangement',
  'peinture': 'Peinture & finitions',
  'outillage': 'Outillage pro',
  'jardin': 'Jardin & extérieur',
};
export const CATS = Object.fromEntries(
  Object.entries(LABELS).map(([k, label]) => [k, { label, count: counts[k] || 0 }])
);

// dimensions générales (mètres)
const W = 10, D = 8, WALL_H = 2.7, T = 0.32;        // emprise, hauteur, épaisseur murs
const PITCH = Math.atan(2.6 / 4.5);                  // pente ~30°
const OV = 0.5;                                      // débord toiture
const FLOOR_TOP = 0.24;                              // dessus de dalle
const WALL_TOP = FLOOR_TOP + WALL_H;                 // arase des murs
const RIDGE_Y = WALL_TOP + Math.tan(PITCH) * (D / 2 + OV); // faîtage
const EAVE_Y = WALL_TOP - 0.04;
const SLOPE_L = Math.hypot(D / 2 + OV, RIDGE_Y - EAVE_Y);

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smooth = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };

function mesh(geo, mat, { shadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
}
const box = (w, h, d, mat, o) => mesh(new THREE.BoxGeometry(w, h, d), mat, o);
const rbox = (w, h, d, mat, r = 0.04) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat);
const cyl = (r1, r2, h, mat, seg = 24) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat);

function tag(obj, cat) {
  obj.userData.cat = cat;
  obj.traverse((c) => { c.userData.cat = cat; });
  return obj;
}

// ═════════════════════════════════════════════════════════════
export function buildHouse() {
  const M = materials();
  const root = new THREE.Group();
  const clickables = [];
  const flying = { tiles: [], charpente: [], isolation: [] };
  const click = (o) => { clickables.push(o); return o; };

  // ── Socle & dalle ─────────────────────────────────────────
  const pedestal = box(W + 2.4, 0.22, D + 2.4, M.concreteDark);
  pedestal.position.y = -0.11;
  root.add(tag(pedestal, 'gros-oeuvre'));
  click(pedestal);

  const slab = box(W + 0.5, 0.24, D + 0.5, M.concrete);
  slab.position.y = 0.12;
  root.add(tag(slab, 'gros-oeuvre'));
  click(slab);
  const FLOOR_Y = FLOOR_TOP;

  // ── Menuiseries (posées sur les murs) ─────────────────────
  function windowUnit({ w, h, volets = false, roulant = false, frameMat = M.pvcWhite }) {
    const g = new THREE.Group();
    const fd = 0.12, ft = 0.07;
    const frame = new THREE.Group();
    frame.add(box(w, ft, fd, frameMat).translateY(h / 2 - ft / 2));
    frame.add(box(w, ft, fd, frameMat).translateY(-h / 2 + ft / 2));
    frame.add(box(ft, h - 2 * ft, fd, frameMat).translateX(-w / 2 + ft / 2));
    frame.add(box(ft, h - 2 * ft, fd, frameMat).translateX(w / 2 - ft / 2));
    frame.add(box(0.05, h - 2 * ft, fd, frameMat)); // meneau central
    g.add(frame);
    const glass = mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), M.glassSimple, { shadow: false });
    g.add(glass);
    // appui de fenêtre
    g.add(box(w + 0.12, 0.05, 0.2, M.concrete).translateY(-h / 2 - 0.025).translateZ(0.05));
    if (volets) {
      const pw = w / 2 + 0.04, voletMat = M.kitchenSage;
      for (const side of [-1, 1]) {
        const v = new THREE.Group();
        const panel = box(pw, h + 0.08, 0.045, voletMat);
        v.add(panel);
        // pentures + écharpes
        for (const yy of [h * 0.32, -h * 0.32]) v.add(box(pw - 0.06, 0.07, 0.06, voletMat).translateY(yy));
        v.position.set(side * (w / 2 + pw / 2 + 0.025), 0, 0.10);
        g.add(v);
      }
    }
    if (roulant) {
      g.add(box(w + 0.16, 0.24, 0.22, M.aluAnthracite).translateY(h / 2 + 0.16).translateZ(0.04));
      const cur = new THREE.Group();
      for (let i = 0; i < 7; i++) cur.add(box(w - 0.04, 0.052, 0.03, M.pvcWhite).translateY(-i * 0.058));
      cur.position.set(0, h / 2 - 0.02, 0.085);
      g.add(cur);
    }
    return click(tag(g, 'menuiserie'));
  }

  function oculus(r) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.TorusGeometry(r, 0.05, 12, 32), M.pvcWhite));
    g.add(mesh(new THREE.CircleGeometry(r, 32), M.glassSimple, { shadow: false }));
    return click(tag(g, 'menuiserie'));
  }

  function doorUnit() {
    const g = new THREE.Group();
    const w = 1.0, h = 2.15;
    g.add(box(w + 0.12, h + 0.06, 0.14, M.darkOak).translateY(h / 2)); // dormant
    const leaf = box(w - 0.08, h - 0.08, 0.07, M.aluAnthracite);
    leaf.position.set(0, h / 2, 0.045);
    g.add(leaf);
    // insert vitré + barre inox
    g.add(box(0.14, h - 0.5, 0.075, M.glassSimple).translateY(h / 2).translateX(-w / 4).translateZ(0.046));
    g.add(cyl(0.018, 0.018, 1.1, M.chrome).translateY(h / 2).translateX(w / 4).translateZ(0.12));
    g.add(box(0.9, 0.06, 0.5, M.concrete).translateY(-0.03).translateZ(0.2)); // seuil
    return click(tag(g, 'menuiserie'));
  }

  function baieUnit({ w, h }) {
    const g = new THREE.Group();
    const f = M.aluAnthracite, ft = 0.06;
    g.add(box(w, ft, 0.16, f).translateY(h / 2 - ft / 2));
    g.add(box(w, ft, 0.16, f).translateY(-h / 2 + ft / 2));
    g.add(box(ft, h, 0.16, f).translateX(-w / 2 + ft / 2));
    g.add(box(ft, h, 0.16, f).translateX(w / 2 - ft / 2));
    for (const off of [-w / 4, w / 4]) {
      g.add(box(0.05, h - 0.1, 0.05, f).translateX(off * 2 === -w / 2 ? off : off).translateZ(off < 0 ? 0.03 : -0.03));
      g.add(mesh(new THREE.PlaneGeometry(w / 2 - 0.08, h - 0.14), M.glassSimple, { shadow: false }).translateX(off).translateZ(off < 0 ? 0.03 : -0.03));
    }
    return click(tag(g, 'menuiserie'));
  }

  // ── Murs porteurs (4 groupes pivotant sur leur arête basse) ─
  const wallMats = {
    crepi: M.crepi.clone(),
  };
  const wallGroups = [];

  function buildWall({ length, gable = false, holes = [], pivot, rotY, stagger }) {
    const shape = new THREE.Shape();
    const hw = length / 2;
    if (gable) {
      shape.moveTo(-hw, 0); shape.lineTo(hw, 0); shape.lineTo(hw, WALL_H);
      shape.lineTo(0, RIDGE_Y - FLOOR_TOP - 0.05); shape.lineTo(-hw, WALL_H); shape.closePath();
    } else {
      shape.moveTo(-hw, 0); shape.lineTo(hw, 0); shape.lineTo(hw, WALL_H); shape.lineTo(-hw, WALL_H); shape.closePath();
    }
    for (const ho of holes) {
      const p = new THREE.Path();
      if (ho.round) {
        p.absarc(ho.x, ho.y, ho.r, 0, Math.PI * 2, true);
      } else {
        const x0 = ho.x - ho.w / 2, y0 = ho.sill, x1 = ho.x + ho.w / 2, y1 = ho.sill + ho.h;
        p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1); p.lineTo(x0, y1); p.closePath();
      }
      shape.holes.push(p);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false });
    geo.translate(0, 0, -T);
    const m = mesh(geo, wallMats.crepi);
    const g = new THREE.Group();
    g.add(m);
    g.position.copy(pivot);
    g.position.y = FLOOR_Y;
    g.rotation.y = rotY;
    g.userData.stagger = stagger;
    root.add(g);
    wallGroups.push(g);
    click(tag(m, 'gros-oeuvre'));
    return g;
  }

  // FAÇADE (sud, z+) — baie salon, porte, fenêtre chambre + volets
  const front = buildWall({
    length: W, rotY: 0, pivot: new THREE.Vector3(0, 0, D / 2), stagger: 0.45,
    holes: [
      { x: -2.45, sill: 0.12, w: 2.3, h: 2.12 },
      { x: 0.25, sill: 0.0, w: 1.04, h: 2.18 },
      { x: 3.1, sill: 0.92, w: 1.5, h: 1.32 },
    ],
  });
  {
    const baie = baieUnit({ w: 2.3, h: 2.12 }); baie.position.set(-2.45, 0.12 + 1.06, -T / 2); front.add(baie);
    const door = doorUnit(); door.position.set(0.25, 0, -T / 2); front.add(door);
    const win = windowUnit({ w: 1.5, h: 1.32, volets: true }); win.position.set(3.1, 0.92 + 0.66, -T / 2); front.add(win);
  }

  // ARRIÈRE (nord, z−) — fenêtre cuisine (volet roulant) + fenêtre sdb
  const back = buildWall({
    length: W, rotY: Math.PI, pivot: new THREE.Vector3(0, 0, -D / 2), stagger: 0.0,
    holes: [
      { x: 2.4, sill: 1.02, w: 1.7, h: 1.05 },
      { x: -3.0, sill: 1.32, w: 0.78, h: 0.78 },
    ],
  });
  {
    const win = windowUnit({ w: 1.7, h: 1.05, roulant: true }); win.position.set(2.4, 1.02 + 0.525, -T / 2); back.add(win);
    const win2 = windowUnit({ w: 0.78, h: 0.78 }); win2.position.set(-3.0, 1.32 + 0.39, -T / 2); back.add(win2);
  }

  // PIGNON OUEST (x−) — fenêtre salon + oculus
  const left = buildWall({
    length: D, gable: true, rotY: -Math.PI / 2, pivot: new THREE.Vector3(-W / 2, 0, 0), stagger: 0.16,
    holes: [
      { x: 1.8, sill: 0.95, w: 1.1, h: 1.2 },
      { x: 0, y: WALL_H + 1.05, r: 0.42, round: true },
    ],
  });
  {
    const win = windowUnit({ w: 1.1, h: 1.2, volets: true }); win.position.set(1.8, 0.95 + 0.6, -T / 2); left.add(win);
    const oc = oculus(0.42); oc.position.set(0, WALL_H + 1.05, -T / 2); left.add(oc);
  }

  // PIGNON EST (x+) — fenêtre chambre + volets
  const right = buildWall({
    length: D, gable: true, rotY: Math.PI / 2, pivot: new THREE.Vector3(W / 2, 0, 0), stagger: 0.30,
    holes: [{ x: -1.6, sill: 0.92, w: 1.25, h: 1.3 }],
  });
  {
    const win = windowUnit({ w: 1.25, h: 1.3, volets: true }); win.position.set(-1.6, 0.92 + 0.65, -T / 2); right.add(win);
  }

  // matériaux à estomper quand les murs sont au sol
  const wallFadeMats = new Set();
  for (const g of wallGroups) g.traverse((c) => { if (c.isMesh) {
    if (!c.userData.fadeClone) { c.material = c.material.clone(); c.userData.fadeClone = true; }
    wallFadeMats.add(c.material);
  }});

  // ── Système volant générique (charpente, isolation…) ───────
  const R = rng(2026);
  function flyer(obj, list, { stagger, dir, spin = 1.6 }) {
    obj.updateMatrix();
    list.push({
      obj, stagger,
      basePos: obj.position.clone(),
      baseQuat: obj.quaternion.clone(),
      dir: dir.clone().normalize(),
      axis: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(),
      spin: (R() * 0.8 + 0.6) * spin * (R() > 0.5 ? 1 : -1),
      amp: 5 + R() * 2.5,
    });
    return obj;
  }
  function updateFlyers(list, p) {
    const q = new THREE.Quaternion();
    for (const f of list) {
      const pi = clamp01(p * (1 + f.stagger) - f.stagger);
      if (pi <= 0) {
        f.obj.position.copy(f.basePos); f.obj.quaternion.copy(f.baseQuat);
        f.obj.scale.setScalar(1); f.obj.visible = true; continue;
      }
      const e = easeIn(pi) * 0.7 + pi * 0.3;
      f.obj.position.set(
        f.basePos.x + f.dir.x * f.amp * e,
        f.basePos.y + f.dir.y * f.amp * e + Math.sin(pi * Math.PI) * 1.4,
        f.basePos.z + f.dir.z * f.amp * e
      );
      q.setFromAxisAngle(f.axis, f.spin * pi * Math.PI);
      f.obj.quaternion.copy(f.baseQuat).premultiply(q);
      const s = 1 - smooth(0.55, 0.9, pi);
      f.obj.scale.setScalar(Math.max(s, 0.0001));
      f.obj.visible = pi < 0.92;
    }
  }

  // ── Charpente ──────────────────────────────────────────────
  const charGroup = new THREE.Group();
  root.add(charGroup);
  const slopeAng = Math.atan((RIDGE_Y - EAVE_Y) / (D / 2 + OV));
  function addChar(m, stagger, side = 0) {
    charGroup.add(tag(m, 'charpente'));
    click(m);
    flyer(m, flying.charpente, {
      stagger,
      dir: new THREE.Vector3((R() - 0.5) * 0.5, 1.6 + R() * 0.4, side * (0.45 + R() * 0.3)),
      spin: 0.38,
    });
  }
  // pannes (3 niveaux × 2 versants) + faîtière
  for (const side of [-1, 1]) {
    for (const [i, fz] of [0.18, 0.55, 0.92].entries()) {
      const z = side * (D / 2 + OV) * (1 - fz);
      const y = EAVE_Y + (RIDGE_Y - EAVE_Y) * fz - 0.14;
      const p = box(W + 0.7, 0.2, 0.14, M.woodFrame);
      p.position.set(0, y, z);
      addChar(p, 0.55 + i * 0.12, side);
    }
  }
  const ridgeBeam = box(W + 0.7, 0.22, 0.16, M.woodFrame);
  ridgeBeam.position.set(0, RIDGE_Y - 0.12, 0);
  addChar(ridgeBeam, 0.92, 0);

  // chevrons (10 / versant)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const x = -W / 2 + 0.25 + (i * (W - 0.5)) / 9;
      const c = box(0.08, 0.12, SLOPE_L, M.woodFrame);
      c.position.set(x, (EAVE_Y + RIDGE_Y) / 2 - 0.02, side * (D / 2 + OV) / 2);
      c.rotation.x = side * slopeAng;
      addChar(c, 0.28 + (i / 9) * 0.25, side);
    }
  }
  // liteaux (8 / versant)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const f = (i + 0.5) / 8;
      const z = side * (D / 2 + OV) * (1 - f);
      const y = EAVE_Y + (RIDGE_Y - EAVE_Y) * f + 0.05;
      const l = box(W + 0.7, 0.045, 0.06, M.woodFrame);
      l.position.set(0, y, z);
      addChar(l, (i / 8) * 0.3, side);
    }
  }
  // fermes (3 triangles : arbalétriers + entrait + poinçon)
  for (const fx of [-3.4, 0, 3.4]) {
    const t = new THREE.Group();
    for (const side of [-1, 1]) {
      const a = box(0.12, 0.16, SLOPE_L * 0.96, M.woodFrame);
      a.position.set(0, (EAVE_Y + RIDGE_Y) / 2 - 0.18, side * (D / 2 + OV) / 2 * 0.94);
      a.rotation.x = side * slopeAng;
      t.add(a);
    }
    t.add(box(0.12, 0.18, D - 0.2, M.woodFrame).translateY(EAVE_Y - 0.1));
    t.add(box(0.1, RIDGE_Y - EAVE_Y - 0.4, 0.12, M.woodFrame).translateY((EAVE_Y + RIDGE_Y) / 2 - 0.2));
    t.position.x = fx;
    addChar(t, 0.72 + Math.abs(fx) * 0.02, 0);
  }

  // ── Zinguerie (suit la fin de la phase tuiles) ────────────
  const zincList = [];
  for (const side of [-1, 1]) {
    const gut = mesh(new THREE.CylinderGeometry(0.09, 0.09, W + 0.8, 14, 1, true, Math.PI / 2, Math.PI), M.zinc);
    gut.rotation.z = Math.PI / 2;
    gut.position.set(0, EAVE_Y - 0.06, side * (D / 2 + OV + 0.06));
    root.add(tag(gut, 'couverture')); click(gut);
    zincList.push(flyerStandalone(gut));
    const dp = cyl(0.045, 0.045, WALL_H - 0.2, M.zinc, 10);
    dp.position.set(side * (W / 2 - 0.4), (WALL_H - 0.2) / 2 + FLOOR_Y, side > 0 ? D / 2 + 0.14 : -(D / 2 + 0.14));
    root.add(tag(dp, 'couverture')); click(dp);
    zincList.push(flyerStandalone(dp));
  }
  function flyerStandalone(obj) {
    const o = {
      obj, basePos: obj.position.clone(), baseQuat: obj.quaternion.clone(),
      dir: new THREE.Vector3((R() - 0.5), 1.4, (R() - 0.5) * 2).normalize(),
      axis: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(),
      spin: 1.2, amp: 9, stagger: 0,
    };
    return o;
  }

  // ── Tuiles canal (InstancedMesh) ───────────────────────────
  const tileGeo = new THREE.CylinderGeometry(0.115, 0.128, 0.37, 9, 1, true, Math.PI, Math.PI * 0.88);
  tileGeo.rotateX(Math.PI / 2);
  const rows = 14, cols = 42;
  const ridgeCount = 28;
  const COUNT = rows * cols * 2 + ridgeCount;
  const tilesMesh = new THREE.InstancedMesh(tileGeo, M.terracotta, COUNT);
  tilesMesh.castShadow = true; tilesMesh.receiveShadow = true;
  tilesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  tag(tilesMesh, 'couverture'); click(tilesMesh);
  root.add(tilesMesh);

  const tileData = [];
  const palette = [new THREE.Color('#b3552e'), new THREE.Color('#a14c2b'), new THREE.Color('#c06a3a'), new THREE.Color('#9c5535'), new THREE.Color('#bb6034')];
  {
    const dummy = new THREE.Object3D();
    let id = 0;
    const tRng = rng(99);
    for (const side of [-1, 1]) {
      const down = new THREE.Vector3(0, -(RIDGE_Y - EAVE_Y), side * (D / 2 + OV)).normalize();
      // normale du versant : perpendiculaire au rampant, vers le haut
      const nrm = new THREE.Vector3(0, (D / 2 + OV), side * (RIDGE_Y - EAVE_Y)).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), down);
      for (let r0 = 0; r0 < rows; r0++) {
        for (let c0 = 0; c0 < cols; c0++) {
          const f = (r0 + 0.5) / rows;
          const x = -W / 2 - 0.35 + 0.05 + (c0 + 0.5) * ((W + 0.7) / cols);
          const y = RIDGE_Y - (RIDGE_Y - EAVE_Y) * f + 0.16;
          const z = side * (D / 2 + OV) * f;
          dummy.position.set(x, y, z);
          dummy.quaternion.copy(quat);
          dummy.updateMatrix();
          tilesMesh.setMatrixAt(id, dummy.matrix);
          tilesMesh.setColorAt(id, palette[(tRng() * palette.length) | 0]);
          tileData.push({
            pos: dummy.position.clone(), quat: quat.clone(),
            stagger: (r0 / rows) * 0.5 + (c0 / cols) * 0.22 + tRng() * 0.24,
            dir: new THREE.Vector3((tRng() - 0.5) * 1.2, 1.1 + tRng() * 0.8, side * (1.2 + tRng())).normalize(),
            nrm: nrm.clone(),
            axis: new THREE.Vector3(tRng() - 0.5, tRng() - 0.5, tRng() - 0.5).normalize(),
            spin: (1.5 + tRng() * 2.5) * (tRng() > 0.5 ? 1 : -1),
            amp: 8 + tRng() * 6,
          });
          id++;
        }
      }
    }
    // faîtières
    const fQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));
    for (let i = 0; i < ridgeCount; i++) {
      const x = -W / 2 - 0.3 + (i + 0.5) * ((W + 0.6) / ridgeCount);
      dummy.position.set(x, RIDGE_Y + 0.10, 0);
      dummy.quaternion.copy(fQuat);
      dummy.scale.set(1.25, 1.25, 1.15);
      dummy.updateMatrix();
      tilesMesh.setMatrixAt(id, dummy.matrix);
      tilesMesh.setColorAt(id, palette[(tRng() * palette.length) | 0]);
      tileData.push({
        pos: dummy.position.clone(), quat: fQuat.clone(), baseScale: 1.2,
        stagger: 0.02 + (i / ridgeCount) * 0.1 + tRng() * 0.05,
        dir: new THREE.Vector3((tRng() - 0.5) * 1.4, 1.6, (tRng() - 0.5) * 2.2).normalize(),
        nrm: new THREE.Vector3(0, 1, 0),
        axis: new THREE.Vector3(tRng() - 0.5, tRng() - 0.5, tRng() - 0.5).normalize(),
        spin: (1.5 + tRng() * 2.5) * (tRng() > 0.5 ? 1 : -1),
        amp: 9 + tRng() * 5,
      });
      id++;
    }
    dummy.scale.set(1, 1, 1);
  }
  if (tilesMesh.instanceColor) tilesMesh.instanceColor.needsUpdate = true;

  const tileDummy = new THREE.Object3D();
  const tileQ = new THREE.Quaternion();
  let lastTileP = -1;
  function updateTiles(p) {
    if (Math.abs(p - lastTileP) < 0.0005) return;
    lastTileP = p;
    for (let i = 0; i < tileData.length; i++) {
      const d = tileData[i];
      const pi = clamp01(p * 1.55 - d.stagger * 0.55);
      const bs = d.baseScale || 1;
      if (pi <= 0) {
        tileDummy.position.copy(d.pos); tileDummy.quaternion.copy(d.quat);
        tileDummy.scale.setScalar(bs);
      } else {
        const lift = easeOut(Math.min(1, pi * 2.4)) * 0.65;
        const e = pi * pi;
        tileDummy.position.set(
          d.pos.x + d.nrm.x * lift + d.dir.x * d.amp * e,
          d.pos.y + d.nrm.y * lift + d.dir.y * d.amp * e,
          d.pos.z + d.nrm.z * lift + d.dir.z * d.amp * e
        );
        tileQ.setFromAxisAngle(d.axis, d.spin * pi * Math.PI);
        tileDummy.quaternion.copy(d.quat).premultiply(tileQ);
        tileDummy.scale.setScalar(Math.max(bs * (1 - smooth(0.62, 0.93, pi)), 0.0001));
      }
      tileDummy.updateMatrix();
      tilesMesh.setMatrixAt(i, tileDummy.matrix);
    }
    tilesMesh.instanceMatrix.needsUpdate = true;
    tilesMesh.visible = p < 0.999;
  }

  // ── Plafond : solives + isolation + placo ─────────────────
  const isoGroup = new THREE.Group();
  root.add(isoGroup);
  function addIso(m, stagger, cat = 'isolation') {
    isoGroup.add(tag(m, cat)); click(m);
    flyer(m, flying.isolation, { stagger, dir: new THREE.Vector3((R() - 0.5) * 0.8, 1.6, (R() - 0.5) * 0.8), spin: 0.4 });
  }
  for (let i = 0; i < 12; i++) {
    const x = -W / 2 + 0.45 + (i * (W - 0.9)) / 11;
    const s = box(0.07, 0.16, D - 0.3, M.woodFrame);
    s.position.set(x, WALL_TOP - 0.30, 0);
    addIso(s, 0.5 + (i / 11) * 0.2, 'charpente');
  }
  for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 3; iz++) {
    const p = box(W / 4 - 0.12, 0.2, D / 3 - 0.12, M.insulation);
    p.position.set(-W / 2 + W / 8 + ix * (W / 4), WALL_TOP - 0.10, -D / 2 + D / 6 + iz * (D / 3));
    addIso(p, (ix + iz) * 0.06 + R() * 0.08);
  }
  const placo = box(W - 0.2, 0.05, D - 0.2, M.plaster);
  placo.position.set(0, WALL_TOP - 0.42, 0);
  addIso(placo, 0.85);

  // ═══════════════ INTÉRIEUR (la maquette habitée) ══════════
  const inner = new THREE.Group();
  inner.position.y = FLOOR_Y;
  root.add(inner);

  // sols par pièce
  function floorPlate(x0, x1, z0, z1, mat) {
    const f = box(x1 - x0, 0.05, z1 - z0, mat);
    f.position.set((x0 + x1) / 2, 0.025, (z0 + z1) / 2);
    f.castShadow = false;
    inner.add(tag(f, 'sols')); click(f);
    return f;
  }
  const PX = 0.8, PZL = -0.4, PZR = -0.8; // positions cloisons
  floorPlate(-W / 2 + 0.25, PX, PZL, D / 2 - 0.25, M.parquet);          // salon
  floorPlate(-W / 2 + 0.25, PX, -D / 2 + 0.25, PZL, M.tileKitchen);     // cuisine
  floorPlate(PX, W / 2 - 0.25, PZR, D / 2 - 0.25, M.parquetChambre);    // chambre
  floorPlate(PX, W / 2 - 0.25, -D / 2 + 0.25, PZR, M.tileBath);         // sdb

  // cloisons (plâtre, chant cuivré façon maquette d'architecte)
  const CLH = 2.24;
  function partition(x, z, len, alongX, openings = []) {
    const g = new THREE.Group();
    let segs = [[-len / 2, len / 2]];
    for (const o of openings) {
      const next = [];
      for (const [a, b] of segs) {
        if (o.at - o.w / 2 > a) next.push([a, Math.min(b, o.at - o.w / 2)]);
        if (o.at + o.w / 2 < b) next.push([Math.max(a, o.at + o.w / 2), b]);
      }
      segs = next;
    }
    for (const [a, b] of segs) {
      const L = b - a;
      if (L < 0.05) continue;
      const w = alongX ? box(L, CLH, 0.1, M.plaster) : box(0.1, CLH, L, M.plaster);
      w.position.set(alongX ? (a + b) / 2 : 0, CLH / 2, alongX ? 0 : (a + b) / 2);
      g.add(w);
      const trim = alongX ? box(L, 0.03, 0.12, M.copper) : box(0.12, 0.03, L, M.copper);
      trim.position.set(alongX ? (a + b) / 2 : 0, CLH + 0.015, alongX ? 0 : (a + b) / 2);
      g.add(trim);
    }
    // linteaux au-dessus des ouvertures
    for (const o of openings) {
      const lin = alongX ? box(o.w, CLH - 2.05, 0.1, M.plaster) : box(0.1, CLH - 2.05, o.w, M.plaster);
      lin.position.set(alongX ? o.at : 0, 2.05 + (CLH - 2.05) / 2, alongX ? 0 : o.at);
      g.add(lin);
      const trim = alongX ? box(o.w, 0.03, 0.12, M.copper) : box(0.12, 0.03, o.w, M.copper);
      trim.position.set(alongX ? o.at : 0, CLH + 0.015, alongX ? 0 : o.at);
      g.add(trim);
    }
    g.position.set(x, 0, z);
    inner.add(tag(g, 'isolation'));
    g.traverse((c) => { if (c.isMesh) clickables.push(c); });
    return g;
  }
  partition(PX, 0, D - 0.5, false, [{ at: 1.7, w: 0.95 }, { at: -1.9, w: 0.85 }]); // refend vertical
  partition((-W / 2 + PX) / 2, PZL, PX + W / 2 - 0.5, true, [{ at: 1.4, w: 1.7 }]); // salon/cuisine
  partition((W / 2 + PX) / 2, PZR, W / 2 - PX - 0.25, true, [{ at: -1.2, w: 0.85 }]); // chambre/sdb

  // interrupteurs & prises (électricité)
  for (const [x, z, ry] of [[PX + 0.06, 1.1, Math.PI / 2], [PX - 0.06, -1.3, -Math.PI / 2], [-1.2, PZL + 0.06, 0]]) {
    const sw = box(0.085, 0.085, 0.02, M.pvcWhite);
    sw.position.set(x, 1.15, z); sw.rotation.y = ry;
    inner.add(tag(sw, 'electricite')); click(sw);
  }

  // ── CUISINE (arrière-gauche) ──────────────────────────────
  const kitchen = new THREE.Group();
  kitchen.position.set(0, 0, 0);
  inner.add(kitchen);
  {
    const KZ = -D / 2 + 0.62;
    // crédence zellige autoportante (le mur extérieur tombe, elle reste)
    const cred = box(4.5, 1.62, 0.06, M.zellige);
    cred.position.set(-2.45, 0.81 + 0.06, -D / 2 + 0.38);
    kitchen.add(tag(cred, 'sols')); click(cred);
    // linéaire bas
    const run = new THREE.Group();
    const body = box(4.3, 0.78, 0.6, M.kitchenFront);
    body.position.set(-2.45, 0.12 + 0.39, KZ);
    run.add(body);
    const plinth = box(4.2, 0.12, 0.5, M.blackMetal);
    plinth.position.set(-2.45, 0.06, KZ - 0.04);
    run.add(plinth);
    const top = box(4.42, 0.05, 0.66, M.oak);
    top.position.set(-2.45, 0.925, KZ);
    run.add(top);
    // façades (rainures)
    for (let i = 0; i < 6; i++) {
      const h = box(0.5, 0.018, 0.02, M.blackMetal);
      h.position.set(-4.35 + i * 0.76, 0.78, KZ + 0.31);
      run.add(h);
    }
    kitchen.add(tag(run, 'cuisine')); run.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // évier + mitigeur (plomberie)
    const sink = new THREE.Group();
    const basin = box(0.52, 0.02, 0.4, M.brushed);
    basin.position.set(-3.45, 0.951, KZ);
    sink.add(basin);
    const cavity = box(0.44, 0.12, 0.34, M.blackMetal);
    cavity.position.set(-3.45, 0.9, KZ);
    sink.add(cavity);
    const fc = new THREE.Group();
    fc.add(cyl(0.022, 0.026, 0.30, M.chrome));
    const spout = mesh(new THREE.TorusGeometry(0.085, 0.014, 10, 24, Math.PI * 0.55), M.chrome);
    spout.position.y = 0.15; spout.rotation.z = Math.PI * 0.22;
    fc.add(spout.translateY(0.13));
    fc.position.set(-3.45, 0.95 + 0.15, KZ - 0.22);
    sink.add(fc);
    kitchen.add(tag(sink, 'chauffage')); sink.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // plaque + hotte
    const hobP = box(0.58, 0.012, 0.5, M.hob);
    hobP.position.set(-1.45, 0.955, KZ);
    kitchen.add(tag(hobP, 'cuisine')); click(hobP);
    const hood = new THREE.Group();
    hood.add(box(0.62, 0.06, 0.5, M.brushed).translateY(1.62));
    hood.add(box(0.3, 0.5, 0.3, M.brushed).translateY(1.9));
    hood.position.set(-1.45, 0, KZ);
    kitchen.add(tag(hood, 'cuisine')); hood.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // colonnes (frigo + four)
    const colG = new THREE.Group();
    const fridge = box(0.62, 2.05, 0.62, M.kitchenFront);
    fridge.position.set(0.35, 0.12 + 1.025, KZ);
    colG.add(fridge);
    const fridgeDoor = box(0.58, 1.95, 0.03, M.brushed);
    fridgeDoor.position.set(0.35, 0.12 + 1.025, KZ + 0.32);
    colG.add(fridgeDoor);
    colG.add(cyl(0.012, 0.012, 0.8, M.chrome).translateX(0.16).translateY(1.25).translateZ(KZ + 0.35));
    kitchen.add(tag(colG, 'cuisine')); colG.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // îlot + tabourets
    const island = new THREE.Group();
    island.add(box(1.7, 0.78, 0.85, M.kitchenSage).translateY(0.12 + 0.39));
    island.add(box(1.82, 0.05, 0.95, M.oak).translateY(0.925));
    island.position.set(-2.3, 0, -1.45);
    kitchen.add(tag(island, 'cuisine')); island.traverse((c) => { if (c.isMesh) clickables.push(c); });
    for (const sx of [-2.7, -1.9]) {
      const st = new THREE.Group();
      st.add(cyl(0.17, 0.17, 0.05, M.oak).translateY(0.62));
      st.add(cyl(0.02, 0.025, 0.6, M.blackMetal).translateY(0.32));
      st.add(cyl(0.16, 0.16, 0.02, M.blackMetal).translateY(0.02));
      st.position.set(sx, 0, -0.75);
      kitchen.add(st);
    }
    // suspensions au-dessus de l'îlot (électricité)
    for (const sx of [-2.62, -1.98]) {
      const pend = new THREE.Group();
      pend.add(cyl(0.05, 0.05, 0.02, M.blackMetal).translateY(2.24));
      pend.add(cyl(0.004, 0.004, 0.42, M.blackMetal).translateY(2.02));
      const shade = cyl(0.02, 0.12, 0.16, M.blackMetal);
      shade.position.y = 1.78;
      pend.add(shade);
      const bulb = mesh(new THREE.SphereGeometry(0.035, 12, 12), M.emissiveWarm, { shadow: false });
      bulb.position.y = 1.72;
      pend.add(bulb);
      pend.position.set(sx, 0, -1.45);
      kitchen.add(tag(pend, 'electricite')); pend.traverse((c) => { if (c.isMesh) clickables.push(c); });
    }
  }

  // ── SALLE DE BAIN (arrière-droite) ────────────────────────
  const bath = new THREE.Group();
  inner.add(bath);
  {
    // baignoire îlot
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 0.5;
      pts.push(new THREE.Vector2(0.34 * Math.sin(a) + 0.02, 0.62 * (1 - Math.cos(a)) * 0.95));
    }
    pts.push(new THREE.Vector2(0.30, 0.60), new THREE.Vector2(0.27, 0.60), new THREE.Vector2(0.27, 0.18), new THREE.Vector2(0.0, 0.12));
    const tub = mesh(new THREE.LatheGeometry(pts, 36), M.ceramic);
    tub.scale.set(1.35, 1, 0.78);
    tub.position.set(3.55, 0, -2.5);
    bath.add(tag(tub, 'sanitaire')); click(tub);
    // colonne de baignoire chromée
    const tap = new THREE.Group();
    tap.add(cyl(0.018, 0.022, 0.85, M.chrome).translateY(0.425));
    const sp = mesh(new THREE.TorusGeometry(0.11, 0.013, 10, 24, Math.PI * 0.5), M.chrome);
    sp.position.y = 0.74; // col de cygne : l'arc retombe du sommet vers la baignoire
    tap.add(sp);
    tap.position.set(2.94, 0, -2.52);
    bath.add(tag(tap, 'chauffage')); tap.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // meuble vasque + crédence + miroir
    const van = new THREE.Group();
    const credB = box(1.5, 1.9, 0.06, M.zellige);
    credB.position.set(0, 0.95 + 0.05, -0.3);
    van.add(credB);
    van.add(box(1.3, 0.45, 0.5, M.darkOak).translateY(0.62));
    van.add(box(1.36, 0.04, 0.54, M.ceramic).translateY(0.87));
    const bowl = mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.14, 24, 1, true), M.ceramic);
    bowl.position.set(-0.3, 0.96, 0);
    van.add(bowl);
    const vtap = new THREE.Group();
    vtap.add(cyl(0.014, 0.016, 0.24, M.chrome).translateY(0.12));
    vtap.add(box(0.16, 0.022, 0.022, M.chrome).translateY(0.23).translateX(0.07));
    vtap.position.set(-0.3, 0.91, -0.17);
    van.add(vtap);
    const mir = cyl(0.36, 0.36, 0.02, M.chrome, 36);
    mir.rotation.x = Math.PI / 2;
    mir.position.set(0.25, 1.62, -0.255);
    van.add(mir);
    van.position.set(1.85, 0, -3.35);
    bath.add(tag(van, 'sanitaire')); van.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // douche d'angle
    const sh = new THREE.Group();
    sh.add(box(0.9, 0.04, 0.9, M.ceramic).translateY(0.02));
    const p1 = mesh(new THREE.PlaneGeometry(0.9, 1.9), M.glassSimple, { shadow: false });
    p1.position.set(0, 0.99, 0.45);
    sh.add(p1);
    const p2 = mesh(new THREE.PlaneGeometry(0.9, 1.9), M.glassSimple, { shadow: false });
    p2.rotation.y = Math.PI / 2;
    p2.position.set(-0.45, 0.99, 0);
    sh.add(p2);
    sh.add(cyl(0.016, 0.016, 1.9, M.chrome).translateX(-0.42).translateZ(0.42).translateY(0.97));
    const head = cyl(0.11, 0.11, 0.015, M.chrome, 24);
    head.position.set(0, 1.92, 0);
    sh.add(head);
    sh.add(cyl(0.012, 0.012, 0.3, M.chrome).translateY(2.0).rotateZ(0)); // tige
    sh.position.set(4.18, 0, -1.35);
    bath.add(tag(sh, 'chauffage')); sh.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // sèche-serviettes échelle (chauffage ★)
    const tow = new THREE.Group();
    for (const tx of [-0.22, 0.22]) tow.add(cyl(0.016, 0.016, 1.15, M.chrome).translateX(tx).translateY(0.95));
    for (let i = 0; i < 6; i++) {
      const rung = cyl(0.012, 0.012, 0.44, M.chrome, 10);
      rung.rotation.z = Math.PI / 2;
      rung.position.y = 0.5 + i * 0.18;
      tow.add(rung);
    }
    tow.position.set(0.95 + 0.07, 0, -1.9);
    tow.rotation.y = Math.PI / 2;
    bath.add(tag(tow, 'chauffage')); tow.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // WC suspendu
    const wc = new THREE.Group();
    wc.add(rbox(0.38, 0.34, 0.5, M.ceramic, 0.1).translateY(0.42).translateZ(0.06));
    wc.add(box(0.44, 0.95, 0.14, M.plaster).translateY(0.6));
    wc.add(box(0.2, 0.07, 0.015, M.chrome).translateY(0.96).translateZ(0.075));
    wc.position.set(2.85, 0, -3.62);
    bath.add(tag(wc, 'sanitaire')); wc.traverse((c) => { if (c.isMesh) clickables.push(c); });

    const mat = box(0.7, 0.015, 0.45, M.rugTeal);
    mat.position.set(3.45, 0.03, -1.6);
    bath.add(mat);
  }

  // ── SALON (avant-gauche) ──────────────────────────────────
  const living = new THREE.Group();
  inner.add(living);
  {
    const rug = box(3.0, 0.02, 2.2, M.rug);
    rug.position.set(-2.2, 0.035, 1.7);
    living.add(tag(rug, 'sols')); click(rug);

    // canapé
    const sofa = new THREE.Group();
    sofa.add(rbox(2.4, 0.34, 0.98, M.sofa, 0.07).translateY(0.32));
    for (const cx of [-0.78, 0, 0.78]) sofa.add(rbox(0.74, 0.17, 0.86, M.sofa, 0.07).translateX(cx).translateY(0.55).translateZ(0.03));
    for (const cx of [-0.78, 0, 0.78]) {
      const bc = rbox(0.72, 0.5, 0.2, M.sofa, 0.08);
      bc.position.set(cx, 0.78, -0.36);
      bc.rotation.x = -0.12;
      sofa.add(bc);
    }
    for (const ax of [-1.26, 1.26]) sofa.add(rbox(0.18, 0.6, 0.95, M.sofa, 0.07).translateX(ax).translateY(0.48));
    for (const [lx, lz] of [[-1.1, 0.4], [1.1, 0.4], [-1.1, -0.4], [1.1, -0.4]]) sofa.add(cyl(0.02, 0.025, 0.14, M.blackMetal).translateX(lx).translateY(0.08).translateZ(lz));
    sofa.position.set(-2.2, 0, 0.65);
    living.add(sofa);

    // table basse + déco
    const ct = new THREE.Group();
    const ctop = cyl(0.55, 0.55, 0.04, M.oak, 36);
    ctop.scale.z = 0.72; ctop.position.y = 0.36;
    ct.add(ctop);
    for (const a of [0.4, 2.5, 4.6]) {
      const leg = cyl(0.018, 0.018, 0.34, M.blackMetal);
      leg.position.set(Math.cos(a) * 0.4, 0.17, Math.sin(a) * 0.28);
      ct.add(leg);
    }
    ct.position.set(-2.2, 0, 1.9);
    living.add(ct);

    // meuble TV + écran
    const tv = new THREE.Group();
    tv.add(box(1.8, 0.38, 0.42, M.darkOak).translateY(0.31));
    const screen = box(1.5, 0.84, 0.04, M.emissiveScreen);
    screen.position.y = 1.05;
    tv.add(screen);
    tv.position.set(-2.3, 0, 3.45);
    tv.rotation.y = Math.PI;
    living.add(tag(tv, 'electricite')); tv.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // radiateur acier sous la baie (chauffage ★)
    const rad = new THREE.Group();
    const radBody = box(1.25, 0.62, 0.07, M.radiator);
    radBody.position.y = 0.5;
    rad.add(radBody);
    for (let i = 0; i < 16; i++) rad.add(box(0.045, 0.56, 0.085, M.radiator).translateX(-0.57 + i * 0.076).translateY(0.5));
    rad.add(cyl(0.025, 0.025, 0.06, M.chrome).translateX(0.66).translateY(0.78).rotateZ(Math.PI / 2));
    rad.position.set(-2.45, 0, 3.6);
    living.add(tag(rad, 'chauffage')); rad.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // lampadaire arc (électricité)
    const lamp = new THREE.Group();
    lamp.add(cyl(0.16, 0.18, 0.04, M.blackMetal).translateY(0.02));
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, 0), new THREE.Vector3(0, 1.5, 0.05),
      new THREE.Vector3(0.25, 2.0, 0.3), new THREE.Vector3(0.7, 2.05, 0.6),
    ]);
    lamp.add(mesh(new THREE.TubeGeometry(curve, 20, 0.018, 8), M.blackMetal));
    const shade = cyl(0.05, 0.17, 0.2, M.blackMetal);
    shade.position.set(0.7, 1.95, 0.6);
    lamp.add(shade);
    const bulb = mesh(new THREE.SphereGeometry(0.045, 12, 12), M.emissiveWarm, { shadow: false });
    bulb.position.set(0.7, 1.87, 0.6);
    lamp.add(bulb);
    lamp.position.set(-4.3, 0, 0.5);
    living.add(tag(lamp, 'electricite')); lamp.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // bibliothèque ouverte (tranches de livres face à la pièce) + plante
    const shelf = new THREE.Group();
    shelf.add(box(0.04, 1.86, 1.46, M.darkOak).translateX(-0.12).translateY(0.95)); // fond
    for (const sz of [-0.73, 0.73]) shelf.add(box(0.3, 1.9, 0.04, M.darkOak).translateZ(sz).translateY(0.95)); // joues
    for (let i = 0; i < 5; i++) shelf.add(box(0.3, 0.035, 1.42, M.darkOak).translateY(0.06 + i * 0.45)); // tablettes
    for (let i = 0; i < 4; i++) {
      const b = box(0.24, 0.36, 1.36, M.books);
      b.position.set(0.02, 0.28 + i * 0.45, 0);
      shelf.add(b);
    }
    shelf.position.set(-4.62, 0, 2.4);
    living.add(shelf);

    const plant = new THREE.Group();
    plant.add(cyl(0.16, 0.12, 0.3, M.plantPot).translateY(0.15));
    for (let i = 0; i < 7; i++) {
      const leaf = mesh(new THREE.SphereGeometry(0.16, 8, 8), M.plant);
      leaf.scale.set(0.6, 1.3, 0.6);
      leaf.position.set((R() - 0.5) * 0.3, 0.55 + R() * 0.45, (R() - 0.5) * 0.3);
      plant.add(leaf);
    }
    plant.position.set(0.35, 0, 3.4);
    living.add(plant);
  }

  // ── CHAMBRE (avant-droite) ────────────────────────────────
  const bed = new THREE.Group();
  inner.add(bed);
  {
    const rug = box(2.4, 0.02, 1.6, M.rugTeal);
    rug.position.set(2.9, 0.03, 2.5);
    bed.add(tag(rug, 'sols')); click(rug);

    const b = new THREE.Group();
    b.add(box(1.7, 0.7, 0.08, M.linen).translateY(0.55).translateZ(-1.04)); // tête de lit
    b.add(rbox(1.66, 0.26, 2.05, M.oak, 0.03).translateY(0.25));
    b.add(rbox(1.56, 0.2, 1.95, M.mattress, 0.06).translateY(0.48));
    const duvet = rbox(1.62, 0.16, 1.32, M.duvet, 0.07);
    duvet.position.set(0, 0.58, 0.32);
    b.add(duvet);
    for (const px of [-0.38, 0.38]) {
      const pil = rbox(0.62, 0.14, 0.4, M.linen, 0.06);
      pil.position.set(px, 0.62, -0.7);
      pil.rotation.x = -0.28;
      b.add(pil);
    }
    b.position.set(2.85, 0, 0.45);
    bed.add(b);

    for (const nx of [1.85, 3.85]) {
      const ns = new THREE.Group();
      ns.add(box(0.45, 0.4, 0.38, M.oak).translateY(0.32));
      const lam = new THREE.Group();
      lam.add(cyl(0.05, 0.07, 0.16, M.blackMetal).translateY(0.6));
      const shade2 = cyl(0.09, 0.11, 0.12, M.linen);
      shade2.position.y = 0.74;
      lam.add(shade2);
      const bulb = mesh(new THREE.SphereGeometry(0.03, 10, 10), M.emissiveWarm, { shadow: false });
      bulb.position.y = 0.72;
      lam.add(bulb);
      ns.add(lam);
      ns.position.set(nx, 0, -0.45);
      bed.add(tag(ns, 'electricite'));
      ns.traverse((c) => { if (c.isMesh) clickables.push(c); });
    }

    // armoire coulissante
    const ward = new THREE.Group();
    ward.add(box(1.6, 2.15, 0.6, M.oak).translateY(1.195));
    ward.add(box(0.76, 2.05, 0.03, M.kitchenFront).translateX(-0.4).translateY(1.16).translateZ(0.31));
    ward.add(box(0.76, 2.05, 0.03, M.darkOak).translateX(0.4).translateY(1.16).translateZ(0.33));
    ward.add(cyl(0.008, 0.008, 1.6, M.blackMetal).rotateZ(Math.PI / 2).translateY(2.24).translateZ(0.33));
    ward.position.set(4.45, 0.12, 2.6);
    ward.rotation.y = -Math.PI / 2;
    bed.add(tag(ward, 'cuisine')); ward.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // radiateur chambre
    const rad = new THREE.Group();
    for (let i = 0; i < 10; i++) rad.add(box(0.05, 0.52, 0.08, M.radiatorAnth).translateX(-0.34 + i * 0.076).translateY(0.46));
    rad.add(box(0.78, 0.05, 0.085, M.radiatorAnth).translateY(0.74));
    rad.position.set(3.6, 0, 3.62);
    bed.add(tag(rad, 'chauffage')); rad.traverse((c) => { if (c.isMesh) clickables.push(c); });
  }

  // ── PAC extérieure (chauffage ★) ──────────────────────────
  {
    const pac = new THREE.Group();
    pac.add(box(1.1, 0.16, 0.55, M.concrete).translateY(0.08));
    const bodyP = rbox(1.0, 0.78, 0.38, M.pvcWhite, 0.04);
    bodyP.position.y = 0.16 + 0.39;
    pac.add(bodyP);
    const fan = new THREE.Group();
    fan.add(mesh(new THREE.TorusGeometry(0.26, 0.025, 10, 36), M.blackMetal));
    for (let i = 0; i < 5; i++) {
      const bl = box(0.20, 0.07, 0.015, M.blackMetal);
      bl.position.set(Math.cos((i / 5) * Math.PI * 2) * 0.13, Math.sin((i / 5) * Math.PI * 2) * 0.13, 0);
      bl.rotation.z = (i / 5) * Math.PI * 2 + 0.6;
      fan.add(bl);
    }
    for (let i = 0; i < 4; i++) fan.add(mesh(new THREE.TorusGeometry(0.06 + i * 0.05, 0.006, 6, 28), M.blackMetal));
    fan.position.set(-0.2, 0.55, 0.2);
    pac.add(fan);
    for (let i = 0; i < 6; i++) pac.add(box(0.36, 0.02, 0.01, M.pvcWhite).translateX(0.28).translateY(0.28 + i * 0.1).translateZ(0.2));
    // hors zone de chute des murs (coin avant-gauche, sur le sol du studio)
    pac.position.set(-8.4, -0.225, 5.2);
    pac.rotation.y = 2.05;
    pac.scale.setScalar(0.92);
    root.add(tag(pac, 'chauffage'));
    pac.traverse((c) => { if (c.isMesh) clickables.push(c); });
  }

  // ── JARDIN (terrasse, spa, BBQ, pergola — rayon jardin) ────
  {
    const GY = -0.225; // niveau du sol studio
    const garden = new THREE.Group();
    garden.position.set(9.0, GY, 7.3); // coin avant-droit, hors zone de chute des murs
    garden.rotation.y = -0.3;
    garden.scale.setScalar(0.9);

    // pelouse organique
    const lawn = mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.05, 36), M.grass);
    lawn.scale.set(1.15, 1, 0.82);
    lawn.position.y = 0.025;
    lawn.castShadow = false;
    garden.add(lawn);

    // terrasse bois
    const deck = box(4.6, 0.09, 3.3, M.deck);
    deck.position.set(-0.1, 0.085, 0.1);
    garden.add(deck);
    const plinthe = box(4.7, 0.05, 3.4, M.blackMetal);
    plinthe.position.set(-0.1, 0.025, 0.1);
    garden.add(plinthe);

    // ── SPA rigide 4 places ──
    const spa = new THREE.Group();
    spa.add(rbox(1.85, 0.78, 1.85, M.spaShell, 0.07).translateY(0.39));
    // lames composite
    for (let i = 0; i < 4; i++) {
      spa.add(box(1.87, 0.018, 1.87, M.blackMetal).translateY(0.16 + i * 0.18));
    }
    spa.add(rbox(1.74, 0.06, 1.74, M.ceramic, 0.03).translateY(0.78)); // margelle
    const water = box(1.55, 0.04, 1.55, M.spaWater);
    water.position.y = 0.74;
    spa.add(water);
    for (const [hx, hz] of [[-0.6, -0.72], [0.6, -0.72]]) {
      const head = rbox(0.4, 0.1, 0.16, M.ceramic, 0.04);
      head.position.set(hx, 0.82, hz);
      head.rotation.x = 0.5;
      spa.add(head);
    }
    spa.add(box(0.8, 0.18, 0.34, M.deck).translateY(0.09).translateZ(1.06)); // marche
    spa.position.set(-1.25, 0.13, -0.55);
    garden.add(tag(spa, 'jardin'));
    spa.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // ── BBQ gaz 3 feux ──
    const bbq = new THREE.Group();
    const cart = rbox(0.66, 0.62, 0.46, M.blackMetal, 0.02);
    cart.position.y = 0.45;
    bbq.add(cart);
    const cuve = rbox(0.7, 0.2, 0.48, M.brushed, 0.04);
    cuve.position.y = 0.86;
    bbq.add(cuve);
    const hood = rbox(0.7, 0.22, 0.48, M.brushed, 0.09);
    hood.position.set(0, 1.02, -0.05);
    hood.rotation.x = -0.5;
    bbq.add(hood);
    const bbqHandle = cyl(0.012, 0.012, 0.5, M.blackMetal); // poignée du capot
    bbqHandle.rotation.z = Math.PI / 2;
    bbqHandle.position.set(0, 1.13, 0.18);
    bbq.add(bbqHandle);
    const gauge = cyl(0.045, 0.045, 0.02, M.ceramic, 20);
    gauge.rotation.x = Math.PI / 2 - 0.5;
    gauge.position.set(0, 1.07, 0.12);
    bbq.add(gauge);
    for (const kx of [-0.18, 0, 0.18]) {
      const knob = cyl(0.026, 0.03, 0.04, M.blackMetal);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(kx, 0.74, 0.245);
      bbq.add(knob);
    }
    for (const sx of [-0.52, 0.52]) bbq.add(box(0.32, 0.025, 0.42, M.brushed).translateX(sx).translateY(0.88));
    for (const [wx] of [[-0.26], [0.26]]) {
      const wheel = cyl(0.085, 0.085, 0.04, M.blackMetal, 18);
      wheel.rotation.x = Math.PI / 2;
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.085, 0.18);
      bbq.add(wheel);
    }
    bbq.position.set(1.7, 0.13, -0.85);
    bbq.rotation.y = -0.5;
    garden.add(tag(bbq, 'jardin'));
    bbq.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // ── Pergola bioclimatique + guirlande ──
    const perg = new THREE.Group();
    const PW = 3.0, PD = 2.3, PH = 2.3;
    for (const [px, pz] of [[-PW / 2, -PD / 2], [PW / 2, -PD / 2], [-PW / 2, PD / 2], [PW / 2, PD / 2]]) {
      perg.add(box(0.09, PH, 0.09, M.aluAnthracite).translateX(px).translateY(PH / 2).translateZ(pz));
    }
    perg.add(box(PW + 0.1, 0.1, 0.12, M.aluAnthracite).translateY(PH).translateZ(-PD / 2));
    perg.add(box(PW + 0.1, 0.1, 0.12, M.aluAnthracite).translateY(PH).translateZ(PD / 2));
    perg.add(box(0.12, 0.1, PD, M.aluAnthracite).translateX(-PW / 2).translateY(PH));
    perg.add(box(0.12, 0.1, PD, M.aluAnthracite).translateX(PW / 2).translateY(PH));
    for (let i = 0; i < 9; i++) {
      const lame = box(PW - 0.16, 0.018, 0.16, M.aluAnthracite);
      lame.position.set(0, PH + 0.02, -PD / 2 + 0.2 + i * ((PD - 0.4) / 8));
      lame.rotation.x = 0.6;
      perg.add(lame);
    }
    for (let i = 0; i < 5; i++) {
      const b = mesh(new THREE.SphereGeometry(0.028, 10, 10), M.emissiveWarm, { shadow: false });
      b.position.set(-PW / 2 + 0.3 + i * ((PW - 0.6) / 4), PH - 0.13 - Math.sin((i / 4) * Math.PI) * 0.07, PD / 2 + 0.02);
      perg.add(b);
    }
    perg.position.set(0.6, 0.13, 0.75);
    garden.add(tag(perg, 'jardin'));
    perg.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // salon bas sous la pergola
    const lounge = new THREE.Group();
    for (const [lx, rot] of [[-0.75, 0.5], [0.75, -0.5]]) {
      const ch = new THREE.Group();
      ch.add(rbox(0.62, 0.16, 0.6, M.sofaDark, 0.05).translateY(0.22));
      const back = rbox(0.6, 0.34, 0.1, M.sofaDark, 0.05);
      back.position.set(0, 0.42, -0.26);
      back.rotation.x = -0.2;
      ch.add(back);
      ch.add(box(0.56, 0.12, 0.56, M.blackMetal).translateY(0.08));
      ch.position.x = lx;
      ch.rotation.y = rot;
      lounge.add(ch);
    }
    const tbl = cyl(0.3, 0.3, 0.035, M.oak, 28);
    tbl.position.y = 0.32;
    lounge.add(tbl);
    lounge.add(cyl(0.025, 0.03, 0.3, M.blackMetal).translateY(0.16));
    lounge.position.set(0.6, 0.13, 0.85);
    garden.add(lounge);

    // jardinières + olivier
    for (const [jx, jz] of [[2.0, 0.9], [-2.2, 1.3]]) {
      const pl = new THREE.Group();
      pl.add(rbox(0.5, 0.4, 0.5, M.aluAnthracite, 0.02).translateY(0.2));
      const r2 = rng(jx > 0 ? 7 : 13);
      for (let i = 0; i < 6; i++) {
        const leaf = mesh(new THREE.SphereGeometry(0.12, 8, 8), M.plant);
        leaf.scale.set(0.7, 1.5, 0.7);
        leaf.position.set((r2() - 0.5) * 0.3, 0.55 + r2() * 0.3, (r2() - 0.5) * 0.3);
        pl.add(leaf);
      }
      pl.position.set(jx, 0.13, jz);
      garden.add(pl);
    }
    const olive = new THREE.Group();
    olive.add(cyl(0.34, 0.28, 0.5, M.plantPot, 20).translateY(0.25));
    const trunk = cyl(0.05, 0.08, 0.9, M.darkOak, 10);
    trunk.position.y = 0.85;
    trunk.rotation.z = 0.08;
    olive.add(trunk);
    const oRng = rng(57);
    for (let i = 0; i < 8; i++) {
      const f = mesh(new THREE.SphereGeometry(0.22 + oRng() * 0.12, 9, 9), M.olive);
      f.scale.set(1, 0.72, 1);
      f.position.set((oRng() - 0.5) * 0.7, 1.35 + (oRng() - 0.5) * 0.35, (oRng() - 0.5) * 0.7);
      olive.add(f);
    }
    olive.position.set(-2.6, 0, -1.1);
    garden.add(tag(olive, 'jardin'));
    olive.traverse((c) => { if (c.isMesh) clickables.push(c); });

    // lueur chaleureuse sous la pergola
    const gLight = new THREE.PointLight(0xffc88a, 5, 6, 1.8);
    gLight.position.set(0.6, 2.0, 0.85);
    garden.add(gLight);

    tag(lawn, 'jardin'); click(lawn);
    tag(deck, 'jardin'); click(deck);
    root.add(garden);
  }

  // ── Lumières intérieures (s'allument pendant la visite) ───
  const roomLights = [];
  for (const [x, z, color, inten] of [
    [-2.3, -1.4, 0xffd9a0, 13], // cuisine
    [2.9, -2.2, 0xeaf2fa, 9],   // sdb
    [-2.2, 1.6, 0xffd9a0, 13],  // salon
    [2.9, 1.2, 0xffd9a0, 10],   // chambre
  ]) {
    const l = new THREE.PointLight(color, 0, 7.5, 1.7);
    l.position.set(x, FLOOR_Y + 2.0, z);
    root.add(l);
    roomLights.push({ light: l, max: inten });
  }

  // ═════════ MISE À JOUR PILOTÉE PAR LE SCROLL ═════════
  let lastWalls = -1, lastFade = -1;
  function update(s) {
    updateTiles(clamp01(s.tiles));
    updateFlyers(flying.charpente, clamp01(s.charpente));
    updateFlyers(flying.isolation, clamp01(s.isolation));
    // zinguerie : part avec la fin des tuiles
    for (const z of zincList) {
      const pi = clamp01(s.tiles * 1.9 - 0.9);
      const e = easeIn(pi) * 0.7 + pi * 0.3;
      z.obj.position.copy(z.basePos).addScaledVector(z.dir, z.amp * e);
      z.obj.position.y += Math.sin(pi * Math.PI) * 1.2;
      const qq = new THREE.Quaternion().setFromAxisAngle(z.axis, z.spin * pi * Math.PI);
      z.obj.quaternion.copy(z.baseQuat).premultiply(qq);
      const sc = 1 - smooth(0.82, 1, pi);
      z.obj.scale.setScalar(Math.max(sc, 0.0001));
      z.obj.visible = pi < 0.995;
    }
    // murs : chute vers l'extérieur, léger rebond
    if (s.walls !== lastWalls) {
      lastWalls = s.walls;
      for (const g of wallGroups) {
        const st = g.userData.stagger;
        const pi = clamp01((s.walls * (1.45) - st * 0.45));
        let rot;
        if (pi < 0.78) rot = easeIn(pi / 0.78);
        else {
          const t2 = (pi - 0.78) / 0.22;
          rot = 1 + Math.sin(t2 * Math.PI * 2.2) * 0.022 * (1 - t2);
        }
        g.rotation.x = rot * (Math.PI / 2) * 0.99;
        g.visible = true;
      }
    }
    if (s.wallsFade !== lastFade) {
      lastFade = s.wallsFade;
      const op = 1 - clamp01(s.wallsFade);
      for (const m of wallFadeMats) {
        m.transparent = s.wallsFade > 0.001;
        m.opacity = op;
        m.depthWrite = op > 0.5;
      }
      for (const g of wallGroups) g.visible = op > 0.02;
    }
    // lampes intérieures
    const li = clamp01(s.lamps);
    for (const rl of roomLights) rl.light.intensity = rl.max * li;
  }

  return { root, update, clickables, CATS };
}
