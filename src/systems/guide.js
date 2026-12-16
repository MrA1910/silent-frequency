// Level guidance: footprints, chalk arrows, a lamp left on. Each returns an icon marker or a mesh.
import * as THREE from 'three';
import { glow, rbox } from '../look.js';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function decal(map, w, h, color, opacity, rough = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new (rough ? THREE.MeshStandardMaterial : THREE.MeshBasicMaterial)(
    { map, color, opacity, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  m.userData.noAO = true;
  return m;
}

let printTex, arrowTex;

// Boot prints from a to b ([x, z]). Returns a marker interactable (footprint icon) at the start.
export function footprints(group, a, b, step = 0.75) {
  printTex ||= canvasTex(64, 128, g => {
    g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(32, 42, 22, 36, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(32, 104, 17, 20, 0, 0, 7); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let y = 12; y < 124; y += 13) g.fillRect(0, y, 64, 4);
  });
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), n = Math.floor(len / step);
  for (let i = 0; i <= n; i++) {
    const side = (i % 2 ? 1 : -1) * 0.13, k = i / (n || 1);
    const m = decal(printTex, 0.13, 0.3, 0x000000, 0.75);
    m.material.roughness = 0.1;   // wet hollow, catches the lamps
    m.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, -dz));
    m.position.set(a[0] + dx * k - dz / len * side, 0.012, a[1] + dz * k + dx / len * side);
    group.add(m);
  }
  return { marker: true, icon: 'foot', radius: 3, pos: new THREE.Vector3(a[0], 0.2, a[1]) };
}

// Chalk arrow. On a wall: pos + rotation ry (points to local +x). onFloor: points toward direction ry.
export function chalkArrow(group, x, y, z, ry = 0, onFloor = false) {
  arrowTex ||= canvasTex(128, 64, g => {
    g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash([22, 3]);
    g.beginPath(); g.moveTo(10, 34); g.lineTo(112, 30); g.stroke();
    g.beginPath(); g.moveTo(84, 8); g.lineTo(116, 30); g.lineTo(86, 54); g.stroke();
  });
  const m = decal(arrowTex, 0.6, 0.3, 0xdcd8cc, 0.85);
  if (onFloor) m.rotation.set(-Math.PI / 2, 0, ry + Math.PI / 2); else m.rotation.y = ry;
  m.position.set(x, y, z); group.add(m);
  return m;
}

// A lantern left on: emissive glass and a faked pool of light (no real light, so it costs nothing).
export function lamp(group, x, y, z, color = 0xffb26b) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const metal = new THREE.MeshStandardMaterial({ color: 0x23262a, metalness: 0.7, roughness: 0.5 });
  const base = new THREE.Mesh(rbox(0.16, 0.05, 0.16), metal), top = new THREE.Mesh(rbox(0.13, 0.04, 0.13), metal);
  base.position.y = 0.025; top.position.y = 0.24;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.17, 12), new THREE.MeshBasicMaterial({ color: 0xffd9a8 }));
  glass.position.y = 0.135;
  const halo = glow(0.9, 0.9, color, 0.4); halo.position.y = 0.14; halo.onBeforeRender = (r, s, cam) => halo.lookAt(cam.position);
  const pool = glow(2.6, 2.6, color, 0.25); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.015;
  g.add(base, top, glass, halo, pool); group.add(g);
  return g;
}
