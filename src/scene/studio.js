// ─────────────────────────────────────────────────────────────
// BATISHOP — studio de rendu principal : éclairage « Keyshot »,
// socle réfléchissant, grille HUD, poussière en suspension.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { materials } from './materials.js';

export function createStudio(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: true, powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x070a0f, 34, 85);

  // IBL — environnement studio généré (aucune HDRI externe)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  camera.position.set(14.5, 6.5, 16.5);

  // ── Éclairage 3 points ──
  const key = new THREE.DirectionalLight(0xffe2bd, 3.4);
  key.position.set(12, 16, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -11; key.shadow.camera.right = 11;
  key.shadow.camera.top = 11; key.shadow.camera.bottom = -11;
  key.shadow.camera.near = 4; key.shadow.camera.far = 45;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x9fd2e8, 1.5);
  rim.position.set(-14, 9, -12);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xb9c8da, 0.5);
  fill.position.set(-6, 5, 14);
  scene.add(fill);

  const copperGlow = new THREE.PointLight(0xd97c2b, 26, 30, 2);
  copperGlow.position.set(-9, 0.4, 8);
  scene.add(copperGlow);

  // ── Sol studio ──
  const M = materials();
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(70, 64),
    new THREE.MeshStandardMaterial({ color: 0x0b0e13, roughness: 0.42, metalness: 0.25, envMapIntensity: 0.5 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.225;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), M.grid);
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = -0.215;
  M.grid.map.repeat.set(2, 2);
  M.grid.opacity = 0.34;
  scene.add(grid);
  // fondu radial de la grille
  const fadeTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 30, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  M.grid.alphaMap = fadeTex;
  M.grid.needsUpdate = true;

  // halo cuivré au sol sous la maison
  const haloTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
    g.addColorStop(0, 'rgba(224,135,67,0.55)');
    g.addColorStop(0.5, 'rgba(224,135,67,0.12)');
    g.addColorStop(1, 'rgba(224,135,67,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 30),
    new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -0.21;
  scene.add(halo);

  // ── Poussière en suspension ──
  const dustCount = 240;
  const dustGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(dustCount * 3);
  const seeds = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 36;
    pos[i * 3 + 1] = Math.random() * 12;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 32;
    seeds[i] = Math.random() * 100;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,235,210,1)');
    g.addColorStop(1, 'rgba(255,235,210,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  })();
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    map: dustTex, size: 0.12, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(dust);

  function updateDust(t) {
    const p = dustGeo.attributes.position.array;
    for (let i = 0; i < dustCount; i++) {
      p[i * 3 + 1] += Math.sin(t * 0.4 + seeds[i]) * 0.0024 + 0.0016;
      p[i * 3] += Math.cos(t * 0.3 + seeds[i] * 2) * 0.0018;
      if (p[i * 3 + 1] > 12.5) p[i * 3 + 1] = -0.2;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }

  function resize(w, h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  return { renderer, scene, camera, resize, updateDust, halo, grid, lights: { key, rim, copperGlow } };
}
