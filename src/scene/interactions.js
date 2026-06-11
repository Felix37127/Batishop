// ─────────────────────────────────────────────────────────────
// BATISHOP — survol & clic des éléments de la maquette.
// Chaque mesh taggé `userData.cat` devient un lien produit vivant.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { CATS } from './house.js';

export function createInteractions({ canvas, camera, clickables, onNavigate }) {
  const ray = new THREE.Raycaster();
  ray.far = 80;
  const pointer = new THREE.Vector2(-10, -10);
  let pointerPx = { x: 0, y: 0 };
  let hovered = null;            // racine survolée (cat group)
  let hoverMeshes = [];          // meshes mis en surbrillance
  let enabled = true;
  let moved = false;

  const tip = document.getElementById('hotspotTip');
  const tipCat = document.getElementById('hotspotTipCat');
  const tipCount = document.getElementById('hotspotTipCount');

  const HL = new THREE.Color(0xe08743);

  function findCatRoot(obj) {
    let o = obj;
    while (o) {
      if (o.userData && o.userData.cat) {
        // remonte jusqu'au plus haut groupe portant la même catégorie
        let top = o;
        let p = o.parent;
        while (p && p.userData && p.userData.cat === o.userData.cat) { top = p; p = p.parent; }
        return top;
      }
      o = o.parent;
    }
    return null;
  }

  function setHighlight(rootObj, on) {
    if (!rootObj) return;
    if (on) {
      hoverMeshes = [];
      rootObj.traverse((c) => {
        if (c.isMesh && c.material && 'emissive' in c.material) {
          if (!c.userData._origEmissive) {
            c.userData._origEmissive = c.material.emissive.clone();
            c.userData._origEmissiveI = c.material.emissiveIntensity;
          }
          // matériau partagé → cloner une seule fois pour la surbrillance
          if (!c.material.userData._hoverClone) {
            c.material = c.material.clone();
            c.material.userData._hoverClone = true;
          }
          c.material.emissive.copy(HL);
          c.material.emissiveIntensity = 0.34;
          hoverMeshes.push(c);
        }
      });
    } else {
      for (const c of hoverMeshes) {
        c.material.emissive.copy(c.userData._origEmissive || new THREE.Color(0x000000));
        c.material.emissiveIntensity = c.userData._origEmissiveI ?? 1;
      }
      hoverMeshes = [];
    }
  }

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    pointerPx = { x: e.clientX, y: e.clientY };
    moved = true;
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.set(-10, -10);
    moved = true;
  });

  let downAt = null;
  canvas.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY, t: Date.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!downAt) return;
    const dist = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    const dt = Date.now() - downAt.t;
    downAt = null;
    if (dist > 6 || dt > 500) return; // drag / scroll, pas un clic
    if (hovered && hovered.userData.cat) onNavigate(hovered.userData.cat);
  });

  function update() {
    if (!enabled || !moved) return;
    moved = false;
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects(clickables, true);
    let target = null;
    for (const h of hits) {
      if (h.object.visible === false) continue;
      target = findCatRoot(h.object);
      if (target) break;
    }
    if (target !== hovered) {
      setHighlight(hovered, false);
      hovered = target;
      setHighlight(hovered, true);
      canvas.style.cursor = hovered ? 'pointer' : '';
      if (hovered) {
        const cat = hovered.userData.cat;
        const info = CATS[cat] || { label: cat, count: '' };
        tipCat.textContent = info.label;
        tipCount.textContent = `${info.count.toLocaleString('fr-FR')} produits ↗`;
        tip.classList.add('is-on');
      } else {
        tip.classList.remove('is-on');
      }
    }
    if (hovered && tip.classList.contains('is-on')) {
      tip.style.transform = `translate(${pointerPx.x + 18}px, ${pointerPx.y + 14}px)`;
    }
  }

  return {
    update,
    setEnabled(v) {
      enabled = v;
      if (!v) { setHighlight(hovered, false); hovered = null; tip.classList.remove('is-on'); canvas.style.cursor = ''; }
    },
  };
}
