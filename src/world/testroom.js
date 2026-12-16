// Grey-box debug room (F9). Amber ghost walker, footstep puddle, B = test blast, K = jump scare.
import * as THREE from 'three';
import { Patterns, COLORS, makeWater } from '../fx.js';
import { withRepeat, TEX } from '../textures.js';

export function buildTestroom(ctx) {
  const { player, ripples, shake, fx } = ctx;
  const group = new THREE.Group(), colliders = [];
  const concrete = new THREE.MeshStandardMaterial({ map: withRepeat(TEX.concrete, 4, 1), roughness: 0.95 });
  const floorMat = new THREE.MeshStandardMaterial({ map: withRepeat(TEX.floor, 5, 5), roughness: 0.7 });
  const box = (w, h, d, x, y, z, mat, collide = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m);
    if (collide) colliders.push(new THREE.Box3().setFromObject(m));
  };
  box(20, 0.2, 20, 0, -0.1, 0, floorMat, false);
  box(20, 0.2, 20, 0, 3.3, 0, concrete, false);
  box(20, 3.4, 0.4, 0, 1.6, -10, concrete); box(20, 3.4, 0.4, 0, 1.6, 10, concrete);
  box(0.4, 3.4, 20, -10, 1.6, 0, concrete); box(0.4, 3.4, 20, 10, 1.6, 0, concrete);
  box(1, 1.4, 1.6, 3, 0.7, -3, new THREE.MeshStandardMaterial({ map: TEX.rust }));  // cover test
  const waterMat = makeWater(0);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.set(-4, 0.05, 4); group.add(water);
  const bulb = new THREE.PointLight(0xffd9a0, 6, 12, 2); bulb.position.set(0, 3, -6); group.add(bulb);
  group.add(new THREE.HemisphereLight(0x334455, 0x0a0805, 0.8));

  const ghost = new THREE.Vector3();
  const inPuddle = () => player.pos.x < 0 && player.pos.z > 0;

  return {
    group, colliders, interactables: [],
    fog: new THREE.FogExp2(0x050607, 0.07),
    onEnter() {
      player.set(0, 5, 0);
      player.onStep = p => { if (inPuddle()) waterMat.userData.addDrop(p.pos.x, p.pos.z, 1, ctx.time); };
      ripples.addEmitter({ getPos: () => ghost, color: COLORS.amber, strength: 1, range: 18, pattern: Patterns.thudDrag(1.6) });
      ctx.objective(null); ctx.status('bct_listening');
    },
    update() {
      player.inWater = inPuddle();
      ghost.set(Math.cos(ctx.time * 0.3) * 7, 0, Math.sin(ctx.time * 0.3) * 7);
      bulb.intensity = 6 * (Math.random() < 0.03 ? 0.2 : 1);
      if (ctx.pressed.has('KeyK')) ctx.death();
      if (ctx.pressed.has('KeyB')) { shake.add(0.8); fx.fish = 1; fx.chroma = 1; ripples.emit({ all: true, color: COLORS.crimson, strength: 1, jag: 1 }); }
    },
  };
}
