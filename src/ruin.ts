/**
 * La serre telle qu'on la trouve : planches clouées, vitres cassées, lierre mort, feuilles au sol, et quatre tas à dégager devant chaque pan.
 * Mêmes repères que `pavilion.ts` : tout est posé face à un pan, le mur au fond.
 */
import * as THREE from 'three';
import { ball, box, crate, cyl, vine } from './props';
import { grad, Sculpt } from './sculpt';
import { JUNK } from './works';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const OLD = 0x9a8060, GREY = 0x8f8578, RUST = 0xa8593a, DRY = 0xb08a4a;
type Put = (...o: THREE.Object3D[]) => void;

/** Une planche clouée en travers, avec ses deux clous. */
function plank(len: number, x: number, y: number, z: number, tilt: number, color = OLD): THREE.Group {
  const g = new THREE.Group();
  g.add(box(len, 0.24, 0.05, color, 0, 0, 0), ...[-1, 1].map((e) => ball(0.028, 0.028, 0.02, 0x5a5048, e * (len / 2 - 0.12), 0.02, 0.035, false)));
  g.position.set(x, y, z);
  g.rotation.z = tilt;
  return g;
}
/** Ce qui reste d'une vitre : des éclats accrochés au cadre. */
function shards(x: number, y: number, z: number, w: number, h: number, seed: number): THREE.Mesh[] {
  return [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]].filter((_, k) => (seed + k) % 3).map(([a, b, sx, sy], k) => {
    const s = new THREE.Shape(), u = w * (0.3 + ((seed * 7 + k * 5) % 5) * 0.06), v = h * (0.18 + ((seed * 3 + k * 7) % 5) * 0.05);
    s.moveTo(0, 0); s.lineTo(u * sx, 0); s.lineTo(u * 0.45 * sx, v * 0.4 * sy); s.lineTo(u * 0.3 * sx, v * sy); s.lineTo(0, v * 0.8 * sy); s.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x + (a - 0.5) * w, y + (b - 0.5) * h, z);
    m.userData.raw = true;
    return m;
  });
}
/** Des feuilles mortes éparpillées au sol. */
function litter(wall: number): THREE.Mesh {
  const s = new Sculpt();
  for (let k = 0; k < 22; k++) {
    const r = (n: number) => { const v = Math.sin((wall + 1) * 91.7 + k * 37.3 + n * 11.1) * 43758.5; return v - Math.floor(v); };
    s.place((r(1) - 0.5) * 3.6, 0.03, -2.2 - r(2) * 2.4, r(3) * 6.3, 1.45, 0, 1, () => s.leaf({ len: 0.16 + r(4) * 0.1, w: 0.11, shape: 'ovate', bend: 0.3, paint: grad([0xb0762f, 0xc8953a, 0x9a5a30][k % 3], [0xd8a850, 0xe0b860, 0xc07a40][k % 3]), seg: 3 }));
  }
  return s.mesh();
}

/** Le pan abîmé, ce qui disparaît d'un coup à la réparation. `S` : largeur du pan, `A` : distance du mur. */
export function ruined(wall: number, S: number, A: number, put: Put): void {
  const w = S / 3, z = -A + 0.12, door = wall === 3;
  put(litter(wall));
  if (door) put(plank(2.1, 0, 1.15, -A + 0.24, 0.16), plank(2.1, 0, 2.2, -A + 0.24, -0.2, 0x86705a));
  else if (wall === 0) for (const [x, h] of [[-1.35, 2.5], [-0.45, 2.9], [0.5, 2.3], [1.4, 2.7]]) put(box(0.84, h, 0.05, x > 0 ? OLD : 0x86705a, x, 0.62 + h / 2, -A, false));
  else {
    put(plank(1.75, wall % 2 ? -w : w * 0.55, 1.35, z, 0.22), plank(1.6, wall % 2 ? w * 0.8 : -w * 0.8, 2.35, z, -0.3, 0x86705a), plank(1.5, wall % 3 ? w * 0.7 : -w, 1.0, z, -0.08, GREY));
    for (const k of [-1, 0, 1]) put(...shards(k * w, k ? 2.35 : 1.2, -A + 0.03, w - 0.12, k ? 1.1 : 1.0, wall + k + 2));
  }
  // Le lierre a pris ses aises, puis il a séché.
  const e = wall % 2 ? 1 : -1;
  put(vine([V(e * 2.0, 0.1, -A + 0.22), V(e * 1.85, 1.3, -A + 0.2), V(e * 1.5, 2.3, -A + 0.18), V(e * 0.9, 2.9, -A + 0.2), V(e * 0.3, 3.5, -A + 0.18)], DRY, 0.17, { seed: 50 + wall, every: 0.12 }),
    vine([V(-e * 1.9, 3.75, -A + 0.2), V(-e * 1.6, 3.1, -A + 0.3), V(-e * 1.65, 2.5, -A + 0.34)], 0x8f9a4a, 0.16, { seed: 70 + wall, every: 0.11 }));
}

/** Un tas à dégager. Quatre par pan, tous différents d'un pan à l'autre. */
export function junk(wall: number, k: number): THREE.Group {
  const g = new THREE.Group(), kind = (wall * 3 + k) % 6;
  if (kind === 0) g.add(crate(0, 0, 0, 0.8, 0.5, 0.6, 0.2), plank(0.9, 0.1, 0.6, 0.05, 0.35));
  else if (kind === 1) for (let i = 0; i < 4; i++) { const p = box(1.2 - i * 0.1, 0.07, 0.2, i % 2 ? OLD : GREY, (i % 2) * 0.1, 0.05 + i * 0.08, (i % 3) * 0.08 - 0.08); p.rotation.y = i * 0.5 - 0.6; g.add(p); }
  else if (kind === 2) { const pot = cyl(0.3, 0.2, 0.4, 0xb8694a, 0, 0.22, 0, 14); pot.rotation.z = 1.25; g.add(pot, box(0.26, 0.05, 0.2, 0xc9714a, 0.42, 0.04, 0.18), box(0.18, 0.05, 0.22, 0xb8694a, -0.4, 0.04, 0.2), ball(0.26, 0.12, 0.22, 0x5a4030, 0.3, 0.08, -0.08)); }
  else if (kind === 3) { const roll = cyl(0.17, 0.17, 1.15, 0x5f8a8a, 0, 0.18, 0, 12); roll.rotation.z = Math.PI / 2; const flap = box(0.9, 0.03, 0.5, 0x6f9a98, 0.05, 0.04, 0.3); g.add(roll, flap); }
  else if (kind === 4) for (let i = 0; i < 5; i++) { const b = box(0.32, 0.15, 0.17, [0xb0583c, 0xa04c34, 0xbf6a48][i % 3], (i % 3) * 0.3 - 0.3, i < 3 ? 0.08 : 0.23, (i % 2) * 0.12); b.rotation.y = i * 0.7; g.add(b); }
  else {
    const can = cyl(0.24, 0.2, 0.42, RUST, 0, 0.21, 0, 12);
    const s = new Sculpt();
    for (let i = 0; i < 7; i++) s.place(0, 0.36, 0, i * 0.9, 0.35 + (i % 3) * 0.22, 0, 1, () => s.leaf({ len: 0.42 + (i % 2) * 0.12, w: 0.07, shape: 'spike', bend: 0.8, paint: grad(0x8a6a34, 0xc8a050), seg: 4 }));
    g.add(can, s.mesh());
  }
  g.position.set([-0.98, -0.3, 0.38, 1.02][k], 0, [-3.75, -3.45, -3.5, -3.8][k] + (wall === 6 ? 0.35 : 0));
  g.rotation.y = (k * 1.3 + wall) % 1.2 - 0.6;
  g.scale.setScalar(0.8);
  return g;
}
export const PILES = JUNK;

/** Bâches et trous du toit. */
export function tornRoof(put: (deg: number, ...o: THREE.Object3D[]) => void, S: number, A: number, rise: number): void {
  for (const k of [1, 2, 4, 5, 6, 7]) {
    const g = new THREE.Group(), blue = k % 2 === 0;
    g.position.set(k % 3 ? 0.35 : -0.4, 3.85 + rise * 0.42, -A * 0.58);
    g.rotation.x = Math.PI / 2 - Math.atan2(rise, A);
    const cloth = box(S * 0.5, 1.5, 0.04, blue ? 0x5f8fa8 : 0xb8a078, 0, 0, 0, false);
    cloth.rotation.z = (k % 2 ? 1 : -1) * 0.12;
    g.add(cloth, plank(S * 0.55, 0, 0.55, -0.04, 0.1), plank(S * 0.55, 0, -0.5, -0.04, -0.12, GREY));
    put(k * 45, g);
  }
}
