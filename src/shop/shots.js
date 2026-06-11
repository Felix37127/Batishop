// ─────────────────────────────────────────────────────────────
// BATISHOP — studio photo virtuel : chaque produit est posé sur
// un plateau sombre, éclairé en 3 points, rendu façon Keyshot.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

let ctx = null;

function getStudio() {
  if (ctx) return ctx;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(640, 640, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // fond dégradé graphite
  const bgTex = (() => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 512;
    const g = c.getContext('2d').createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#1d242f');
    g.addColorStop(0.55, '#11151d');
    g.addColorStop(1, '#0a0d12');
    const cx = c.getContext('2d');
    cx.fillStyle = g; cx.fillRect(0, 0, 4, 512);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  ctx = { renderer, env, bgTex };
  return ctx;
}

export function shoot(buildFn, { width = 640, height = 640, yaw = 0.62, pitch = 0.34, dist = 1.5, lookY = 0.45, fov = 30 } = {}) {
  const { renderer, env, bgTex } = getStudio();
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  scene.background = bgTex;

  const product = buildFn();
  scene.add(product);

  // cadrage automatique sur la boîte englobante
  const bbox = new THREE.Box3().setFromObject(product);
  const size = bbox.getSize(new THREE.Vector3());
  const center = bbox.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);

  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.05, 100);
  const d = (maxDim / (2 * Math.tan((fov * Math.PI) / 360))) * dist;
  camera.position.set(
    center.x + Math.sin(yaw) * Math.cos(pitch) * d,
    center.y + Math.sin(pitch) * d,
    center.z + Math.cos(yaw) * Math.cos(pitch) * d
  );
  camera.lookAt(center.x, bbox.min.y + size.y * lookY, center.z);

  // plateau réfléchissant
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(maxDim * 4, 64),
    new THREE.MeshStandardMaterial({ color: 0x10141b, roughness: 0.3, metalness: 0.4, envMapIntensity: 0.7 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = bbox.min.y - 0.001;
  floor.receiveShadow = true;
  scene.add(floor);

  // éclairage studio
  const key = new THREE.DirectionalLight(0xffe5c4, 3.2);
  key.position.set(center.x + maxDim * 1.6, bbox.max.y + maxDim * 1.6, center.z + maxDim * 1.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const s = maxDim * 1.6;
  key.shadow.camera.left = -s; key.shadow.camera.right = s;
  key.shadow.camera.top = s; key.shadow.camera.bottom = -s;
  key.shadow.camera.near = 0.1; key.shadow.camera.far = maxDim * 8;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 4;
  key.target.position.copy(center);
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight(0x9fd2e8, 2.2);
  rim.position.set(center.x - maxDim * 1.6, bbox.max.y + maxDim * 0.8, center.z - maxDim * 1.8);
  scene.add(rim);

  const copper = new THREE.PointLight(0xe08743, maxDim * 4, maxDim * 8, 2);
  copper.position.set(center.x - maxDim * 1.2, bbox.min.y + size.y * 0.3, center.z + maxDim * 1.2);
  scene.add(copper);

  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.92);

  // nettoyage
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
  return url;
}

// rendu directement dans un <canvas> existant (bannière héro)
export function shootInto(canvasEl, buildFn, opts = {}) {
  const url = shoot(buildFn, { width: canvasEl.width, height: canvasEl.height, ...opts });
  const img = new Image();
  img.onload = () => {
    const c2 = canvasEl.getContext('2d');
    c2.clearRect(0, 0, canvasEl.width, canvasEl.height);
    c2.drawImage(img, 0, 0, canvasEl.width, canvasEl.height);
  };
  img.src = url;
  return url;
}
