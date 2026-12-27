/**
 * La verrière : une serre blanche à huit pans, vue de l'intérieur, dans son jardin.
 * Les repères (`at`, `P`) sont ceux du décor avant agrandissement ; `themes.ts` y accroche les pots et les menus.
 */
import * as THREE from 'three';
import { arch, ball, box, cloud, crate, css, cyl, jar, lantern, painted, pane, potStack, sack, tree, tuft, vine, wateringCan } from './props';
import { grad, Sculpt, shade } from './sculpt';
import { junk, PILES, ruined, tornRoof } from './ruin';
import { bake, mat, matMap, soft } from './styles';

export type V3 = [number, number, number];
type Add = (...o: THREE.Object3D[]) => void;

/** Point du pavillon : `lx` le long du pan de mur qui regarde vers `deg`, à `dist` du centre. */
export const at = (deg: number, lx: number, y: number, dist: number): V3 => {
  const a = (deg * Math.PI) / 180;
  return [lx * Math.cos(a) + dist * Math.sin(a), y, lx * Math.sin(a) - dist * Math.cos(a)];
};
export const P = { A: 5.0, pots: 4.3, bench: 0.78, zoneDeg: [0, 90, 180, 270], showDeg: 315, out: 9.6, tier: 0.07, tierAt: 2.86, step: 0.62 };

const WHITE = 0xf8f6ee, CREAM = 0xf2e4c8, WOOD = 0xb98456, HONEY = 0xe0b070, DARK = 0x8a5f42, BRASS = 0xe8b840, TEAL = 0x4f9a90;
const S = 2 * P.A * Math.tan(Math.PI / 8) + 0.06;
const APEX = 6.0;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Carrelage : une rosace au centre, des dalles claires et des cabochons vers les murs. */
function floor(c: CanvasRenderingContext2D): void {
  const N = 1024, m = N / 2, ink = '#4a3a4a';
  c.fillStyle = css(0xead9b8);
  c.fillRect(0, 0, N, N);
  c.lineJoin = 'round';
  const poly = (r: number, n: number, off: number) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + off; c.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } c.closePath(); };
  // Dalles à 45 degrés, deux tons proches et un petit cabochon à chaque croisement.
  c.save();
  c.translate(m, m); c.rotate(Math.PI / 4); c.translate(-m, -m);
  const T = 74;
  for (let y = -3; y < 18; y++) for (let x = -3; x < 18; x++) {
    const px = x * T - 80, py = y * T - 80, v = ((x * 7 + y * 13) % 5 + 5) % 5;
    c.fillStyle = css((x + y) % 2 ? [0xf0e2c4, 0xeddcb8, 0xf3e6cc, 0xeadab6, 0xf0e2c4][v] : [0xe0c69a, 0xdcc092, 0xe3caa0, 0xe0c69a, 0xd8bc8e][v]);
    c.fillRect(px, py, T, T);
    c.strokeStyle = 'rgba(90,62,60,.55)'; c.lineWidth = 2.2; c.strokeRect(px, py, T, T);
    if (v === 1) { c.beginPath(); c.moveTo(px + 12, py + 16); c.lineTo(px + 30, py + 12); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.stroke(); }
  }
  for (let y = -3; y < 18; y++) for (let x = -3; x < 18; x++) {
    c.save(); c.translate(x * T - 80, y * T - 80); c.rotate(Math.PI / 4); c.fillStyle = css(TEAL); c.fillRect(-7, -7, 14, 14); c.strokeStyle = ink; c.lineWidth = 1.6; c.strokeRect(-7, -7, 14, 14); c.restore();
  }
  c.restore();
  // Bordure le long des murs.
  for (const [r, w, col] of [[478, 30, 0x5aa79a], [452, 8, 0xf6efdc], [498, 10, 0xc9714a]] as const) { poly(r, 8, Math.PI / 8); c.lineWidth = w + 4; c.strokeStyle = ink; c.stroke(); c.lineWidth = w; c.strokeStyle = css(col); c.stroke(); }
  // Rosace.
  poly(196, 8, Math.PI / 8); c.fillStyle = css(0xf6efdc); c.fill(); c.lineWidth = 7; c.strokeStyle = ink; c.stroke();
  poly(182, 8, Math.PI / 8); c.lineWidth = 9; c.strokeStyle = css(0xc9714a); c.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, r = i % 2 ? 118 : 162, w = i % 2 ? 0.14 : 0.2;
    c.beginPath(); c.moveTo(m, m);
    c.quadraticCurveTo(m + Math.cos(a - w) * r * 0.75, m + Math.sin(a - w) * r * 0.75, m + Math.cos(a) * r, m + Math.sin(a) * r);
    c.quadraticCurveTo(m + Math.cos(a + w) * r * 0.75, m + Math.sin(a + w) * r * 0.75, m, m);
    c.fillStyle = css(i % 2 ? 0xf2b84a : 0x5aa79a); c.fill(); c.lineWidth = 3; c.strokeStyle = ink; c.stroke();
  }
  c.beginPath(); c.arc(m, m, 34, 0, 7); c.fillStyle = css(0xe2604f); c.fill(); c.lineWidth = 4; c.stroke();
  c.beginPath(); c.arc(m, m, 14, 0, 7); c.fillStyle = css(0xf6efdc); c.fill(); c.stroke();
}

/** La charpente blanche : soubassement, montants, vitres en trois lancettes, et la voûte. */
function frame(wall: (deg: number, ...o: THREE.Object3D[]) => void): void {
  const { A } = P, lw = S / 3;
  for (let k = 0; k < 8; k++) {
    const d = k * 45, door = d === 135;
    // Poteau d'angle : fût, base et chapiteau.
    wall(d, cyl(0.07, 0.07, 3.7, WHITE, S / 2, 1.9, -A, 8), cyl(0.12, 0.14, 0.24, WHITE, S / 2, 0.12, -A, 8), cyl(0.15, 0.08, 0.18, WHITE, S / 2, 3.68, -A, 8),
      box(S, 0.13, 0.16, WHITE, 0, 3.82, -A), box(S, 0.05, 0.22, BRASS, 0, 3.91, -A, false));
    if (door) {
      const w = (S - 1.7) / 2;
      for (const e of [-1, 1]) {
        const x = e * (0.85 + w / 2);
        wall(d, box(w, 0.6, 0.18, CREAM, x, 0.3, -A), box(w, 0.08, 0.26, WHITE, x, 0.62, -A), box(0.07, 2.4, 0.07, WHITE, x, 1.8, -A, false), box(w, 0.06, 0.07, WHITE, x, 2.95, -A, false), ...pane(w, 3.1, x, 2.2, -A, [[-0.25, 0.7]]));
        wall(d, box(0.12, 3.0, 0.18, WHITE, e * 0.85, 1.5, -A));
      }
      wall(d, box(1.82, 0.12, 0.2, WHITE, 0, 3.0, -A), arch(0.62, 0.035, WHITE, 0, 3.06, -A), arch(0.34, 0.03, BRASS, 0, 3.06, -A), ...pane(1.7, 0.7, 0, 3.42, -A));
      continue;
    }
    wall(d, box(S, 0.6, 0.18, CREAM, 0, 0.3, -A), box(S, 0.08, 0.26, WHITE, 0, 0.62, -A), box(S, 0.1, 0.24, shade(CREAM, -0.14), 0, 0.05, -A));
    for (const x of [-lw, 0, lw]) wall(d, box(lw * 0.72, 0.32, 0.03, shade(CREAM, -0.1), x, 0.33, -A + 0.1, false));
    if (d === 0) continue;
    for (const x of [-lw / 2, lw / 2]) wall(d, box(0.07, 3.1, 0.08, WHITE, x, 2.2, -A, false));
    wall(d, box(S, 0.06, 0.07, WHITE, 0, 1.75, -A, false), box(S, 0.05, 0.06, WHITE, 0, 2.95, -A, false));
    for (const x of [-lw, 0, lw]) wall(d, arch(lw / 2 - 0.03, 0.028, WHITE, x, 2.97, -A), arch(0.13, 0.02, WHITE, x, 3.52, -A, Math.PI * 2));
    wall(d, ...pane(S, 3.16, 0, 2.22, -A, [[-1.6, 1], [0.35, 0.8], [0.62, 0.55]]));
  }
  // La voûte : arêtiers, pannes et petits fers, jusqu'au lanternon.
  const rise = APEX - 3.85, rib = (deg: number, dist: number, thick: number, brass = false) => {
    const len = Math.hypot(dist, rise), m = box(thick, thick * 1.2, len, brass ? BRASS : WHITE, 0, 3.85 + rise / 2, -dist / 2, false);
    m.rotation.x = -Math.atan2(rise, dist);
    const g = new THREE.Group();
    g.rotation.y = (-deg * Math.PI) / 180;
    g.add(m);
    return g;
  };
  for (let k = 0; k < 8; k++) {
    wall(k * 45, rib(22.5, A / Math.cos(Math.PI / 8), 0.11), rib(0, A, 0.055));
    for (const t of [0.34, 0.68]) wall(k * 45, box(S * (1 - t) + 0.03, 0.055, 0.055, WHITE, 0, 3.85 + rise * t, -A * (1 - t), false));
    // Volutes sous la sablière.
    wall(k * 45, arch(0.3, 0.025, WHITE, S / 2 - 0.36, 3.46, -A + 0.03, Math.PI / 2, 0), arch(0.3, 0.025, WHITE, -S / 2 + 0.36, 3.46, -A + 0.03, Math.PI / 2, Math.PI / 2), ball(0.05, 0.05, 0.05, BRASS, S / 2 - 0.36, 3.7, -A + 0.03, false), ball(0.05, 0.05, 0.05, BRASS, -S / 2 + 0.36, 3.7, -A + 0.03, false));
    // Reflets sur les verres du toit.
    const roof = new THREE.Group();
    roof.position.set(0, 3.85 + rise * 0.5, -A * 0.5);
    roof.rotation.x = Math.PI / 2 - Math.atan2(rise, A);
    roof.add(...pane(S * 0.42, 1.1, k % 2 ? 0.5 : -0.4, k % 3 ? -0.9 : 0.1, 0, [[0, 0.9]], 0.05));
    wall(k * 45, roof);
  }
  wall(0, cyl(0.5, 0.5, 0.12, WHITE, 0, APEX - 0.02, 0, 8, false), cyl(0.12, 0.2, 0.2, BRASS, 0, APEX - 0.16, 0, 8, false), ball(0.11, 0.11, 0.11, BRASS, 0, APEX - 0.32, 0, false));
}

/** Un établi : plateau épais, tablier festonné, pieds tournés, étagère basse. */
function bench(color: number, leg: number, h = P.bench): THREE.Object3D[] {
  const z = -P.pots - 0.05;
  // Pas plus large que son pan de mur : au-delà, les coins entraient dans les meubles voisins.
  return [box(3.34, 0.1, 1.04, color, 0, h - 0.05, z), box(3.2, 0.14, 0.05, leg, 0, h - 0.17, z + 0.46), box(3.1, 0.05, 0.8, leg, 0, 0.2, z),
    ...[-1.52, 1.52].flatMap((x) => [0.42, -0.42].flatMap((e) => [cyl(0.06, 0.05, h - 0.1, leg, x, (h - 0.1) / 2, z + e, 8), ball(0.08, 0.05, 0.08, shade(leg, 0.15), x, 0.42, z + e)]))];
}

/** Sous le store : planches turquoise, lierre, planches d'herbier et toile rayée. */
function shadeCorner(wall: (deg: number, ...o: THREE.Object3D[]) => void): void {
  const { A } = P, w = (S - 0.1) / 9;
  for (let k = 0; k < 9; k++) wall(0, box(w - 0.02, 3.2, 0.07, k % 2 ? 0x5fa79c : 0x579d93, (k - 4) * w, 2.22, -A + 0.04, false));
  wall(0, box(S - 0.1, 0.12, 0.1, 0x3f7f78, 0, 1.2, -A + 0.09, false), box(S - 0.1, 0.12, 0.1, 0x3f7f78, 0, 3.5, -A + 0.09, false), ...bench(0x9a7050, DARK));
  // Store rayé, tendu juste au-dessus de l'établi : ses pots sont vraiment à l'ombre.
  const cloth = new THREE.Group(), n = 9, sw = 4.05 / n;
  for (let k = 0; k < n; k++) {
    const col = k % 2 ? 0xfaf4e4 : 0x3f9a86, x = (k - (n - 1) / 2) * sw;
    cloth.add(box(sw, 0.04, 1.0, col, x, 0, 0));
    const lip = cyl(sw / 2, sw / 2, 0.04, col, x, -0.17, 0.5, 14, false);
    lip.rotation.x = Math.PI / 2;
    cloth.add(lip, box(sw, 0.17, 0.04, col, x, -0.08, 0.5, false));
  }
  // Il s'arrête à l'aplomb de l'établi : le pot suspendu pend devant, sans le traverser.
  cloth.position.set(0, 3.5, -4.46);
  cloth.rotation.x = 0.24;
  wall(0, cloth);
  for (const x of [-1.95, 1.95]) { const rod = cyl(0.025, 0.025, 1.0, BRASS, x, 3.08, -4.45, 6, false); rod.rotation.x = -0.95; wall(0, rod); }
  wall(0, vine([V(-2.0, 0.6, -A + 0.3), V(-1.95, 1.6, -A + 0.24), V(-2.02, 2.5, -A + 0.3), V(-1.8, 3.4, -A + 0.25), V(-1.2, 3.62, -A + 0.2), V(-0.5, 3.66, -A + 0.2)], 0x4f9a55, 0.2, { seed: 5, every: 0.09 }),
    vine([V(2.0, 1.4, -A + 0.3), V(1.98, 2.3, -A + 0.26), V(1.94, 3.3, -A + 0.25), V(1.3, 3.64, -A + 0.2)], 0x5aa85c, 0.19, { seed: 9, every: 0.1 }));
}

/** Le bassin : une vasque de pierre, son bec de cuivre, des nénuphars et des joncs. */
function pondCorner(wall: (deg: number, ...o: THREE.Object3D[]) => void, add: Add): void {
  const { A } = P, st = 0xc3bccb;
  const W = 3.34, B = 2.9, zf = -3.28, zc = -3.6;
  wall(90, box(W, P.bench, 1.0, st, 0, P.bench / 2, -4.42), box(W + 0.1, 0.09, 1.1, shade(st, 0.25), 0, P.bench - 0.03, -4.42),
    // La cuve, devant, plus étroite que l'établi : quatre margelles arrondies autour de l'eau.
    box(B, 0.46, 0.14, st, 0, 0.23, zf), ...[-1, 1].flatMap((e) => [box(0.16, 0.46, 0.66, st, e * (B / 2 - 0.07), 0.23, zc), box(0.26, 0.08, 0.7, shade(st, 0.25), e * (B / 2 - 0.07), 0.5, zc)]),
    box(B + 0.14, 0.08, 0.22, shade(st, 0.25), 0, 0.5, zf));
  for (let k = 0; k < 7; k++) wall(90, box(0.36, 0.15, 0.03, shade(st, k % 2 ? -0.12 : -0.05), -1.24 + k * 0.415, k % 2 ? 0.3 : 0.15, zf + 0.08, false));
  const pool = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.05, 0.6), soft(0x58c4dc));
  pool.position.set(...at(90, 0, 0.4, 3.62));
  pool.rotation.y = -Math.PI / 2;
  pool.userData.water = true;
  pool.receiveShadow = true;
  add(pool);
  const s = new Sculpt();
  for (const [x, z, r] of [[-0.98, -3.6, 0.19], [-0.58, -3.5, 0.14], [0.94, -3.55, 0.2], [0.3, -3.52, 0.13], [-0.15, -3.62, 0.12]]) s.place(x, 0.445, z, x * 5, Math.PI / 2, 0, 1, () => s.blade(r, (a) => (Math.cos(a) < -0.96 ? 0.25 : 1), grad(0x4f9f58, 0x86cc6a), 16, 0, 0.06));
  for (const [x, z] of [[-0.95, -3.58], [0.97, -3.56]]) s.place(x, 0.47, z, 0, 0, 0, 1, () => { for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) s.place(0, 0, 0, i * 0.785 + r * 0.4, 1.0 - r * 0.45, 0, 1, () => s.leaf({ len: 0.15, w: 0.07, shape: 'ovate', bend: -0.4, paint: grad(0xffffff, x > 0 ? 0xf6a8c8 : 0xf6d8ea), seg: 3 })); s.ball(0, 0.04, 0, 0.035, 0.03, 0.035, 0xf6c84a, 3); });
  for (let i = 0; i < 9; i++) { const x = (i % 2 ? 1.2 : -1.32) + ((i * 37) % 10) * 0.012, h = 0.42 + (i % 4) * 0.07; s.place(x, 0.4, -3.46 + (i % 3) * 0.05, i, 0.06 + (i % 3) * 0.05, 0, 1, () => { s.leaf({ len: h, w: 0.05, shape: 'spike', bend: 0.25, paint: grad(0x4f8f4a, 0x9acb6a), seg: 5 }); if (i % 3 === 0) { s.tube([V(0, 0, 0), V(0, h * 1.05, 0)], 0.01, 0.01, 0x7a9a4a, 4); s.ball(0, h * 0.98, 0, 0.035, 0.11, 0.035, 0x7a4a30, 5); } }); }
  wall(90, s.mesh());
  // Bec verseur en cuivre, entre deux pots.
  const copper = 0xd8804a, bx = 0.575, beak = cyl(0.045, 0.045, 1.1, copper, bx, 0.98, -4.3, 8);
  beak.rotation.x = Math.PI / 2;
  wall(90, beak, cyl(0.05, 0.05, 0.24, copper, bx, 0.88, -3.77, 8));
  const jet = cyl(0.035, 0.05, 0.36, 0xa8e8f4, bx, 0.6, -3.77, 8, false);
  jet.userData.live = true;
  jet.userData.jet = true;
  wall(90, jet);
  // Buée sur la vitre, et grandes feuilles tropicales qui retombent de part et d'autre.
  wall(90, ...pane(S - 0.2, 2.0, 0, 1.75, -A + 0.08, [], 0.26));
  const t = new Sculpt();
  for (const e of [-1, 1]) for (let k = 0; k < 3; k++) {
    const x = e * (1.98 - k * 0.2), y = 3.75 - (k % 3) * 0.26 - (k > 2 ? 0.05 : 0);
    t.tube([V(x, 3.85, -A + 0.25), V(x + e * 0.02, y - 0.05, -A + 0.42), V(x - e * 0.03, y - 0.28, -A + 0.5)], 0.014, 0.01, 0x5f8a4a, 4);
    t.place(x - e * 0.03, y - 0.26, -A + 0.5, e * (0.25 - k * 0.12), 2.75, e * 0.2, 1, () => t.blade(0.36 - k * 0.025, (a) => { const c = Math.cos(a), q = Math.abs(Math.atan2(Math.sin(a), c)); return (0.72 + 0.32 * Math.max(0, c) ** 5 - 0.36 * Math.max(0, -c) ** 10) * (q > 0.4 && q < 2.4 ? 1 - 0.32 * Math.max(0, Math.cos(q * 9)) ** 3 : 1); }, (p, side) => new THREE.Color(side < 0.1 && p < 0.9 ? 0x9ad890 : k % 2 ? 0x3f8f58 : 0x55a866).lerp(new THREE.Color(0x7fcf7a), p * 0.3), 36, 0.1, 0.03));
  }
  wall(90, t.mesh());
}

/** La porte du jardin, le départ en expédition et la boîte aux lettres. */
function doorCorner(wall: (deg: number, ...o: THREE.Object3D[]) => void, fixed: (deg: number, ...o: THREE.Object3D[]) => void): void {
  const { A } = P, green = 0x3f9a86;
  const door = new THREE.Group();
  door.add(box(1.58, 2.92, 0.12, green, 0, 1.47, -A), box(1.2, 0.95, 0.04, shade(green, -0.18), 0, 0.68, -A + 0.07, false), box(1.0, 0.75, 0.04, shade(green, 0.12), 0, 0.68, -A + 0.09, false),
    box(1.2, 1.45, 0.05, 0xbfeaf2, 0, 2.05, -A + 0.06, false), box(0.06, 1.45, 0.08, green, 0, 2.05, -A + 0.07, false), box(1.2, 0.06, 0.08, green, 0, 2.05, -A + 0.07, false),
    ball(0.07, 0.07, 0.07, BRASS, 0.62, 1.32, -A + 0.13), box(0.1, 0.24, 0.03, BRASS, 0.62, 1.28, -A + 0.08, false));
  door.userData.door = true;
  const boot = (x: number, r: number) => { const g = new THREE.Group(); g.add(cyl(0.1, 0.09, 0.34, 0xd8a23a, 0, 0.23, 0, 10), ball(0.1, 0.09, 0.17, 0xd8a23a, 0, 0.09, 0.07), cyl(0.115, 0.115, 0.05, 0xf2c860, 0, 0.4, 0, 10)); g.position.set(x, 0, -4.02); g.rotation.y = r; return g; };
  const pack = new THREE.Group();
  pack.add(ball(0.33, 0.38, 0.22, 0xd8604a, 0, 0.4, 0), ball(0.24, 0.17, 0.14, 0xc04a3a, 0, 0.28, 0.16), ball(0.31, 0.12, 0.23, 0xe8806a, 0, 0.7, 0.01), cyl(0.09, 0.09, 0.72, 0x5a9a6a, 0, 0.88, 0, 10), box(0.05, 0.5, 0.05, 0x7a4a30, -0.17, 0.45, 0.2, false), box(0.05, 0.5, 0.05, 0x7a4a30, 0.17, 0.45, 0.2, false), ball(0.03, 0.04, 0.02, BRASS, -0.17, 0.36, 0.3, false), ball(0.03, 0.04, 0.02, BRASS, 0.17, 0.36, 0.3, false));
  (pack.children[3] as THREE.Mesh).rotation.z = Math.PI / 2;
  pack.position.set(-1.3, 0.5, -4.5);
  pack.rotation.y = 0.25;
  const staff = cyl(0.025, 0.03, 1.7, 0x9a6a44, -1.9, 0.85, -4.72, 6);
  staff.rotation.z = 0.1;
  fixed(135, door);
  wall(135, crate(-1.3, 0, -4.5, 0.86, 0.5, 0.62, 0.05), pack, boot(-1.36, 0.15), boot(-1.08, -0.1), staff,
    box(1.5, 0.03, 0.85, 0xc9604a, 0, 0.015, -A + 0.72, false), box(1.32, 0.035, 0.68, 0xe8a070, 0, 0.018, -A + 0.72, false),
    // Boîte aux lettres : les sachets de graines y arrivent.
    cyl(0.05, 0.06, 1.1, DARK, 1.5, 0.55, -4.7, 8), box(0.54, 0.26, 0.42, 0xe2504a, 1.5, 1.2, -4.7), (() => { const r = cyl(0.21, 0.21, 0.54, 0xe2504a, 1.5, 1.33, -4.7, 16); r.rotation.z = Math.PI / 2; return r; })(),
    box(0.32, 0.05, 0.02, 0x4a1f28, 1.5, 1.3, -4.48, false), box(0.26, 0.17, 0.02, 0xfdf6e0, 1.5, 1.39, -4.47, false), box(0.04, 0.3, 0.05, BRASS, 1.82, 1.45, -4.7, false), box(0.05, 0.12, 0.16, BRASS, 1.82, 1.56, -4.63, false),
    vine([V(-1.05, 0.3, -A + 0.16), V(-1.0, 1.4, -A + 0.18), V(-1.04, 2.5, -A + 0.16), V(-0.75, 3.35, -A + 0.18), V(0, 3.72, -A + 0.18), V(0.75, 3.35, -A + 0.18), V(1.04, 2.6, -A + 0.16), V(1.0, 1.9, -A + 0.16)], 0x5fa858, 0.17, { flower: 0xf07aa0, seed: 21, every: 0.09 }));
}

function rackCorner(wall: (deg: number, ...o: THREE.Object3D[]) => void, add: Add): void {
  const { A } = P;
  wall(180, ...bench(0xe6cfa0, 0x7aa8a0), ...potStack(-1.35, 0.23, -4.35, 4), crate(1.25, 0.23, -4.35, 0.7, 0.32, 0.5));
  // Un vantail entrouvert : il y a toujours de l'air près de la porte.
  const vent = new THREE.Group();
  vent.add(box(1.36, 0.06, 0.06, WHITE, 0, 0, 0, false), box(1.36, 0.06, 0.06, WHITE, 0, -0.95, 0, false), box(0.06, 0.95, 0.06, WHITE, -0.65, -0.48, 0, false), box(0.06, 0.95, 0.06, WHITE, 0.65, -0.48, 0, false), ...pane(1.3, 0.9, 0, -0.48, 0, [[-0.3, 0.8]], 0.3));
  vent.position.set(1.38, 2.9, -A - 0.05);
  vent.rotation.x = 0.6;
  wall(180, vent);
  wall(180, vine([V(2.05, 0.7, -A + 0.2), V(2.0, 1.7, -A + 0.18), V(2.06, 2.8, -A + 0.18), V(1.95, 3.7, -A + 0.2)], 0x6fb45c, 0.17, { seed: 31, flower: 0xffffff }));
}

function sunCorner(wall: (deg: number, ...o: THREE.Object3D[]) => void, add: Add, fixed: (deg: number, ...o: THREE.Object3D[]) => void): void {
  fixed(270, ...bench(HONEY, 0xc08a50));
  wall(270, ...potStack(1.2, 0.23, -4.35, 3), wateringCan(-1.1, 0.23, -4.3, 0.5, 0xe2604f), crate(0.1, 0.23, -4.35, 0.75, 0.3, 0.5));
  // Le soleil dessiné, et ses rayons sur la table.
  const glow = (r: number, color: number, o: number, z: number) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false }));
    m.position.set(...at(270, 2.2, 10.2, 26 + z));
    m.lookAt(0, 1.5, 0);
    m.userData.raw = true;
    m.userData.sunray = true;
    m.renderOrder = -5;
    add(m);
  };
  glow(3.6, 0xfff2b8, 0.35, 0.4); glow(2.6, 0xffe98a, 0.6, 0.2); glow(1.8, 0xffd84a, 1, 0);
  for (let k = 0; k < 4; k++) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.4 + (k % 2) * 0.25, 5), new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    ray.position.set(-1.5 + k * 1.0, 2.6, -4.55);
    ray.rotation.z = -0.24;
    ray.userData.raw = true;
    ray.userData.sunray = true;
    wall(270, ray);
  }
  wall(270, vine([V(-2.04, 0.7, -P.A + 0.2), V(-2.0, 2.0, -P.A + 0.18), V(-2.05, 3.1, -P.A + 0.18), V(-1.4, 3.72, -P.A + 0.2), V(-0.5, 3.76, -P.A + 0.2)], 0x7ab84f, 0.17, { seed: 41, flower: 0xf2a93a, every: 0.1 }));
}

/** L'atelier de poterie : four de briques, tour, étagère d'émaux, et le carnet ouvert sur son lutrin. */
function workshop(wall: (deg: number, ...o: THREE.Object3D[]) => void): void {
  const brick = 0xc8684a, kiln = new THREE.Group();
  kiln.add(box(1.05, 0.9, 0.85, brick, 0, 0.45, 0), ball(0.52, 0.5, 0.42, shade(brick, 0.06), 0, 0.92, 0), cyl(0.11, 0.13, 1.5, 0x5a5f6a, 0.1, 2.0, -0.1, 10), cyl(0.17, 0.13, 0.12, 0x5a5f6a, 0.1, 2.75, -0.1, 10),
    box(0.62, 0.5, 0.05, 0x3a2630, 0, 0.66, 0.42, false), box(0.5, 0.38, 0.06, 0xff9a3a, 0, 0.62, 0.425, false), box(0.34, 0.2, 0.06, 0xffd860, 0, 0.55, 0.435, false), arch(0.31, 0.05, shade(brick, 0.25), 0, 0.86, 0.44), box(1.15, 0.1, 0.95, shade(brick, -0.2), 0, 0.05, 0));
  for (let k = 0; k < 7; k++) kiln.add(box(0.2, 0.09, 0.02, shade(brick, k % 2 ? 0.16 : -0.14), [-0.42, 0.42, -0.42, 0.42, -0.4, 0.4, 0][k], [0.2, 0.28, 0.5, 0.62, 0.78, 0.82, 0.2][k], 0.43, false));
  kiln.position.set(-1.1, 0, -4.4);
  kiln.userData.kiln = kiln.userData.live = true;
  wall(45, kiln, box(1.75, 0.1, 0.8, WOOD, 0.75, 0.9, -4.42), cyl(0.06, 0.05, 0.86, DARK, 1.5, 0.43, -4.15, 8), cyl(0.06, 0.05, 0.86, DARK, 0.0, 0.43, -4.15, 8), cyl(0.06, 0.05, 0.86, DARK, 1.5, 0.43, -4.7, 8), box(1.6, 0.05, 0.6, DARK, 0.75, 0.25, -4.45),
    // Le tour, avec un pot en cours.
    cyl(0.26, 0.26, 0.05, 0xb0a8b8, 0.18, 0.99, -4.4, 20), cyl(0.06, 0.1, 0.1, 0x7a7280, 0.18, 0.93, -4.4, 10), cyl(0.18, 0.12, 0.26, 0xd89a78, 0.18, 1.14, -4.4, 16), cyl(0.2, 0.2, 0.05, 0xe0a888, 0.18, 1.28, -4.4, 16),
    ...potStack(0.5, 0.28, -4.45, 3, 0.8), ...potStack(1.0, 0.28, -4.45, 2, 0.9));
  // Le carnet : grand livre ouvert sur un lutrin.
  const book = new THREE.Group();
  book.add(box(0.74, 0.03, 0.52, 0x9a3f3a, 0, 0, 0, false), box(0.34, 0.035, 0.46, 0xfdf6e0, -0.175, 0.03, 0, false), box(0.34, 0.035, 0.46, 0xf6ecd0, 0.175, 0.03, 0, false), box(0.02, 0.04, 0.46, 0xd8c8a0, 0, 0.035, 0, false), box(0.05, 0.02, 0.62, 0xe2c04a, 0.08, 0.055, 0.06, false));
  const sk = new Sculpt();
  sk.place(-0.17, 0.052, 0.16, 0, -Math.PI / 2, 0, 1, () => { sk.tube([V(0, 0, 0), V(0, 0.26, 0)], 0.009, 0.007, 0x5f8f4a, 4); for (let i = 0; i < 4; i++) sk.place(0, 0.05 + i * 0.05, 0, 0, 0, i % 2 ? 1 : -1, 1, () => sk.leaf({ len: 0.11, w: 0.05, paint: 0x6fa85a, seg: 3 })); for (let i = 0; i < 5; i++) sk.place(0, 0.28, 0, 0, 0, i * 1.256, 1, () => sk.leaf({ len: 0.07, w: 0.05, paint: 0xe2708a, seg: 2 })); });
  for (let i = 0; i < 6; i++) book.add(box(0.24 - (i % 3) * 0.04, 0.006, 0.012, 0x8a7a8a, 0.17, 0.052, -0.16 + i * 0.06, false));
  book.add(sk.mesh(false));
  book.position.set(0.95, 1.2, -4.22);
  book.rotation.x = 0.6;
  const rest = box(0.7, 0.05, 0.5, DARK, 0.95, 1.13, -4.27);
  rest.rotation.x = 0.6;
  wall(45, book, rest, box(0.12, 0.3, 0.12, DARK, 0.95, 1.05, -4.42));
}

/** Tant que l'atelier est en ruine, le carnet attend sur la première table, entre deux pots, calé contre une brique. */
function notebook(g: THREE.Group): void {
  const b = new THREE.Group();
  b.add(box(0.44, 0.07, 0.54, 0x2f8a5a, 0, 0, 0), box(0.4, 0.05, 0.5, 0xfdf6e0, 0.03, 0, 0.01, false), box(0.24, 0.012, 0.28, 0xfdf0cc, -0.03, 0.04, -0.03, false), box(0.05, 0.085, 0.55, 0xe8892f, 0.15, 0, 0, false),
    ...[0, 1, 2, 3, 4].map((k) => ball(0.035, 0.012, 0.035, 0x8a6ad0, -0.03 + Math.sin(k * 1.257) * 0.05, 0.05, -0.03 + Math.cos(k * 1.257) * 0.05, false)), ball(0.028, 0.016, 0.028, 0xffd84a, -0.03, 0.054, -0.03, false));
  b.position.set(0.575, P.bench + 0.2, -P.pots + 0.24);
  b.rotation.set(0.85, 0.12, 0);
  g.add(b, box(0.3, 0.16, 0.14, 0xb0583c, 0.575, P.bench + 0.08, -P.pots + 0.02));
}

/** Le coin réserve : un petit comptoir à graines, et l'ardoise des cours du marché. */
function shopCorner(wall: (deg: number, ...o: THREE.Object3D[]) => void): void {
  const g = new THREE.Group();
  g.add(box(1.5, 0.85, 0.6, 0xe0784a, 0, 0.425, 0), box(1.62, 0.09, 0.72, HONEY, 0, 0.89, 0));
  for (let k = 0; k < 3; k++) g.add(box(0.42, 0.55, 0.03, 0xf2a070, -0.48 + k * 0.48, 0.42, 0.31, false), ball(0.03, 0.03, 0.02, BRASS, -0.48 + k * 0.48, 0.6, 0.34, false));
  // Casiers inclinés pleins de sachets.
  for (let k = 0; k < 4; k++) {
    const x = -0.54 + k * 0.36, c = [0x8fc45a, 0xf2b84a, 0xe2604f, 0x8a7ad0][k];
    g.add(box(0.32, 0.12, 0.34, WOOD, x, 0.99, 0.08));
    for (let j = 0; j < 3; j++) { const p = box(0.22, 0.26, 0.025, j % 2 ? shade(c, 0.35) : c, x, 1.13 + j * 0.02, 0.17 - j * 0.1, false); p.rotation.x = -0.25; g.add(p); }
  }
  // Petit auvent rayé.
  for (const x of [-0.74, 0.74]) g.add(cyl(0.03, 0.03, 1.4, WHITE, x, 1.6, -0.2, 8));
  const top = new THREE.Group();
  for (let k = 0; k < 7; k++) { const col = k % 2 ? 0xfaf4e4 : 0xe2504a, x = (k - 3) * 0.25; top.add(box(0.25, 0.03, 0.8, col, x, 0, 0)); const lip = cyl(0.125, 0.125, 0.03, col, x, -0.1, 0.4, 12, false); lip.rotation.x = Math.PI / 2; top.add(lip, box(0.25, 0.1, 0.03, col, x, -0.05, 0.4, false)); }
  top.position.set(0, 2.25, 0.05);
  top.rotation.x = 0.32;
  g.add(top);
  g.position.set(-0.72, 0, -4.5);
  wall(225, g, 
    // Ardoise sur chevalet.
    box(1.12, 0.92, 0.05, WOOD, 1.2, 1.5, -4.5), box(0.98, 0.78, 0.06, 0x35524e, 1.2, 1.5, -4.49, false), box(0.06, 1.95, 0.06, DARK, 0.72, 0.95, -4.6), box(0.06, 1.95, 0.06, DARK, 1.68, 0.95, -4.6));
  // Une fleur à la craie : ce que les clients viennent chercher.
  const s = new Sculpt(), chalk = 0xf4f0e4;
  s.tube([V(1.2, 1.18, -4.45), V(1.22, 1.36, -4.45), V(1.2, 1.54, -4.45)], 0.013, 0.013, 0xa8d89a, 4);
  s.tube([V(1.21, 1.3, -4.45), V(1.34, 1.38, -4.45), V(1.42, 1.34, -4.45)], 0.011, 0.011, 0xa8d89a, 4);
  s.tube([V(1.21, 1.26, -4.45), V(1.08, 1.33, -4.45), V(1.0, 1.29, -4.45)], 0.011, 0.011, 0xa8d89a, 4);
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, c = Math.cos(a), d = Math.sin(a); s.tube([V(1.2 + c * 0.05, 1.62 + d * 0.05, -4.45), V(1.2 + c * 0.13 - d * 0.05, 1.62 + d * 0.13 + c * 0.05, -4.45), V(1.2 + c * 0.2, 1.62 + d * 0.2, -4.45), V(1.2 + c * 0.13 + d * 0.05, 1.62 + d * 0.13 - c * 0.05, -4.45), V(1.2 + c * 0.05, 1.62 + d * 0.05, -4.45)], 0.011, 0.011, i % 2 ? 0xf6e27a : chalk, 4); }
  wall(225, s.mesh(false));
}

function showcase(wall: (deg: number, ...o: THREE.Object3D[]) => void): void {
  const d = P.showDeg, velvet = 0xb8344f;
  wall(d, box(3.4, 0.1, 0.84, WHITE, 0, 1.0, -4.45), box(3.3, 0.95, 0.7, velvet, 0, 0.475, -4.45), box(3.42, 0.05, 0.05, BRASS, 0, 0.94, -4.02, false), box(3.4, 0.1, 0.8, shade(velvet, -0.3), 0, 0.05, -4.45));
  // Drapé de velours et cordons dorés.
  for (let k = 0; k < 6; k++) wall(d, arch(0.25, 0.028, BRASS, -1.375 + k * 0.55, 0.9, -4.06, Math.PI, Math.PI), ball(0.045, 0.06, 0.04, BRASS, -1.65 + k * 0.55, 0.84, -4.06, false));
  wall(d, ball(0.045, 0.06, 0.04, BRASS, 1.65, 0.84, -4.06, false));
  // Trappe de la cave.
  const planks = [0, 1, 2, 3, 4].map((k) => box(0.24, 0.05, 0.95, k % 2 ? 0x9a6a44 : 0xa8764c, -0.5 + k * 0.25, 0.03, -3.0));
  wall(d, box(1.42, 0.05, 1.1, 0xb0a8b8, 0, 0.012, -3.0), ...planks, box(1.24, 0.03, 0.1, 0x4a4a5a, 0, 0.065, -2.7, false), box(1.24, 0.03, 0.1, 0x4a4a5a, 0, 0.065, -3.3, false), arch(0.09, 0.02, BRASS, 0, 0.07, -2.78));
}

/** Le jardin et le paysage : pelouse, massifs, clôture, village, collines. */
function outside(add: Add): void {
  const land = new THREE.Group();
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(80, 40), soft(0x9ed47e));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.06;
  lawn.receiveShadow = true;
  land.add(lawn);
  // Taches d'herbe plus sombre, comme des coups de pinceau.
  for (let k = 0; k < 26; k++) {
    const a = k * 2.4, r = 7 + ((k * 37) % 40), m = new THREE.Mesh(new THREE.CircleGeometry(0.8 + (k % 4) * 0.6, 12), soft(k % 3 ? 0x8cc870 : 0xb2de8c));
    m.rotation.x = -Math.PI / 2; m.scale.set(1.6, 0.7, 1); m.position.set(Math.sin(a) * r, -0.05 + (k % 5) * 0.002, Math.cos(a) * r); m.receiveShadow = true;
    m.material = (m.material as THREE.Material).clone();
    m.material.userData.outlineParameters = { visible: false };
    m.userData.raw = true;
    land.add(m);
  }
  // Collines : rubans ondulés, de plus en plus pâles.
  for (const [R, h, col, ph] of [[34, 3.2, 0x86c47a, 0], [46, 6.2, 0x7fbf96, 2], [60, 10, 0x9accc4, 4.4]] as const) {
    const s = new Sculpt(), n = 26;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, w = h * (0.55 + 0.45 * Math.sin(i * 1.9 + ph) * Math.sin(i * 0.7 + ph));
      s.ball(Math.sin(a) * R, -0.6, Math.cos(a) * R, R * 0.2, Math.max(1.2, w), R * 0.1, grad(shade(col, -0.05), shade(col, 0.1)), 8);
    }
    const m = s.mesh(false);
    m.receiveShadow = false;
    land.add(m);
  }
  // Un hameau derrière les vitres.
  const house = (deg: number, dist: number, k: number, wallC: number, roof: number, tower = false) => {
    const g = new THREE.Group(), [x, , z] = at(deg, 0, 0, dist);
    g.add(box(1.8, 1.3, 1.4, wallC, 0, 0.65, 0));
    const r = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.1, 3), mat(roof));
    r.rotation.set(0, 0, Math.PI / 2); r.rotation.order = 'XYZ'; r.scale.set(0.75, 1, 1.05); r.position.y = 1.62; r.rotation.x = Math.PI / 2; r.castShadow = true;
    g.add(r, box(0.4, 0.75, 0.05, shade(roof, -0.25), 0, 0.38, 0.71, false), box(0.36, 0.36, 0.05, 0xbfe8f4, -0.55, 0.8, 0.71, false), box(0.36, 0.36, 0.05, 0xbfe8f4, 0.55, 0.8, 0.71, false), box(0.24, 0.7, 0.24, shade(roof, -0.1), 0.5, 2.1, -0.2));
    if (tower) { g.add(cyl(0.55, 0.75, 3.4, wallC, 1.9, 1.7, 0, 12), new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.1, 12), soft(roof))); g.children[g.children.length - 1].position.set(1.9, 3.9, 0); }
    g.scale.setScalar(k);
    g.position.set(x, -0.05, z);
    g.rotation.y = (-deg * Math.PI) / 180;
    land.add(g);
  };
  house(168, 24, 1.15, 0xf6e6c8, 0xd8604a); house(180, 27, 1.3, 0xf2d8b0, 0xb8504a, true); house(192, 25, 1.1, 0xfaf0dc, 0xe08a4a); house(205, 28, 1.2, 0xe8dce8, 0x7a6ab0); house(42, 28, 1.2, 0xf6e6c8, 0xe07a4a); house(54, 31, 1.3, 0xf2ddc0, 0xc8504a); house(262, 30, 1.25, 0xfaf0dc, 0x4f9a90); house(312, 27, 1.2, 0xf6e6c8, 0xd86a5a);
  // Arbres.
  ([[20, 11, 4.6, 0x6fb85c], [33, 14, 5.4, 0x8cc85a], [58, 12, 4.4, 0x5fae66], [70, 15, 5.8, 0x7cc06a], [82, 11.5, 4.2, 0x9ad070], [100, 13, 5.2, 0x5fae66], [114, 17, 5.0, 0x86c860], [163, 13, 4.4, 0x7cc06a], [198, 12.5, 4.8, 0xa6d468], [214, 12, 4.3, 0x6fb85c], [236, 13.5, 5.4, 0x5fae66], [248, 11.5, 4.0, 0x8cc85a], [283, 13, 5, 0x7cc06a], [296, 11.5, 4.4, 0xf4b6cc, 1], [322, 12.5, 5, 0x6fb85c], [334, 14, 5.6, 0x9ad070]] as number[][]).forEach(([d, r, h, c, b], i) => { const [x, , z] = at(d, 0, 0, r); land.add(tree(x, z, h, c, i + 1, b ? 0xffffff : i % 5 === 2 ? 0xf6f0ff : undefined)); });
  // Massifs fleuris au pied de la verrière.
  const petals = [0xf07a9a, 0xf6d04a, 0xffffff, 0x9a7ae0, 0xf08a4a];
  for (let k = 0; k < 40; k++) {
    const d = k * 9 + 4;
    if (d > 118 && d < 152) continue;
    const [x, , z] = at(d, 0, 0, 5.9 + (k % 3) * 0.45);
    land.add(tuft(x, z, 1.0 + (k % 4) * 0.12, [0x6fb45c, 0x5aa85c, 0x8cc460][k % 3], k % 4 === 3 ? undefined : petals[k % 5], k + 1));
  }
  add(land);
  bake(land, true);
}

function garden(wall: (deg: number, ...o: THREE.Object3D[]) => void, add: Add): void {
  const g = P.out + P.pots, bedAt = -g - 0.05;
  const planter = (z: number): THREE.Object3D[] => [box(3.9, 0.66, 1.0, 0xb98456, 0, 0.33, z), ...[0.14, 0.36, 0.58].map((y) => box(3.96, 0.17, 1.05, 0xc79462, 0, y, z)), ...[-1.9, 1.9].flatMap((x) => [0.5, -0.5].map((e) => box(0.16, 0.76, 0.16, DARK, x, 0.38, z + e))), box(3.7, 0.06, 0.8, 0x6b4a34, 0, 0.69, z, false)];
  for (let k = 0; k < 6; k++) { const s = cyl(0.42 - (k % 2) * 0.05, 0.44, 0.06, 0xd8cede, (k % 2 ? 0.17 : -0.17), -0.01, -5.7 - k * 0.72, 9, false); s.scale.z = 0.75; wall(135, s); }
  wall(135, ...planter(bedAt));
  // Clôture blanche, portillon, et un cerisier.
  for (let k = 0; k < 21; k++) {
    const x = -6 + k * 0.6;
    wall(135, box(0.34, 1.15, 0.07, WHITE, x, 0.58, -g - 2.6), (() => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.26, 4), mat(WHITE)); c.rotation.y = Math.PI / 4; c.scale.z = 0.25; c.position.set(x, 1.28, -g - 2.6); return c; })());
  }
  wall(135, box(12.4, 0.1, 0.06, WHITE, 0, 0.8, -g - 2.54, false), box(12.4, 0.1, 0.06, WHITE, 0, 0.35, -g - 2.54, false));
  add(tree(...(([x, , z]) => [x, z] as [number, number])(at(135, 3.6, 0, g + 1.5)), 4.6, 0xf4b6cc, 7, 0xffffff), tree(...(([x, , z]) => [x, z] as [number, number])(at(135, -4.8, 0, g + 4.4)), 5.2, 0x7cc06a, 11), tree(...(([x, , z]) => [x, z] as [number, number])(at(135, 1.0, 0, g + 5.5)), 4.4, 0x9ad070, 13));
  for (let k = 0; k < 12; k++) { const [x, , z] = at(135, -5.4 + k * 0.95 + (k % 2) * 0.2, 0, g + 2.1 + (k % 3) * 0.12); add(tuft(x, z, 1.0, [0x6fb45c, 0x8cc460][k % 2], [0xf07a9a, 0xf6d04a, 0xffffff, 0x9a7ae0][k % 4], 60 + k)); }
  // Une girouette et une ruche, pour la vie du jardin.
  wall(135, cyl(0.24, 0.28, 0.26, 0xf2c860, -3.2, 0.95, -g - 0.6, 14), cyl(0.2, 0.25, 0.2, 0xf2c860, -3.2, 1.17, -g - 0.6, 14), ball(0.2, 0.17, 0.2, 0xf6d87a, -3.2, 1.28, -g - 0.6), box(0.7, 0.07, 0.7, DARK, -3.2, 0.8, -g - 0.6), cyl(0.05, 0.05, 0.8, DARK, -3.45, 0.4, -g - 0.4, 6), cyl(0.05, 0.05, 0.8, DARK, -2.95, 0.4, -g - 0.8, 6), ball(0.05, 0.06, 0.03, 0x4a2a20, -3.2, 0.98, -g - 0.33, false));
  // Les deux parcelles à ajouter : un carré de terre piqueté tant qu'elles ne sont pas achetées, une jardinière ensuite.
  [45, 225].forEach((deg, n) => {
    const here = new THREE.Group();
    here.position.set(...at(135, 0, 0, P.out));
    here.rotation.y = (-deg * Math.PI) / 180;
    const bed = new THREE.Group();
    bed.userData.ext = n + 1;
    bed.add(...planter(-P.pots - 0.05));
    const plot = new THREE.Group();
    plot.userData.plot = n + 1;
    plot.add(box(3.9, 0.05, 1.1, 0xa87c56, 0, 0.0, -P.pots - 0.05, false),
      ...[-1.95, 1.95].flatMap((x) => [-0.55, 0.55].map((z) => cyl(0.04, 0.04, 0.5, DARK, x, 0.25, -P.pots - 0.05 + z, 6))),
      box(3.9, 0.02, 0.02, 0xe2604f, 0, 0.42, -P.pots + 0.5, false), box(3.9, 0.02, 0.02, 0xe2604f, 0, 0.42, -P.pots - 0.6, false),
      cyl(0.05, 0.05, 1.0, DARK, 0, 0.5, -P.pots - 0.05, 6), box(0.9, 0.34, 0.04, 0xf2c94c, 0, 1.05, -P.pots - 0.02));
    here.add(bed, plot);
    add(here);
    bake(bed);
    bake(plot);
  });
}

/** La montgolfière d'Ama, nacelle à l'origine. */
export function buildBalloon(): THREE.Mesh {
  const s = new Sculpt();
  s.place(0, 0, 0, 0, 0, 0, 1, () => {
    const cols = [0xe2504a, 0xfaf0d8, 0xf2b84a, 0xfaf0d8];
    for (let i = 0; i < 12; i++) s.place(0, 0, 0, (i / 12) * Math.PI * 2, 0, 0, 1, () => s.leaf({ len: 4.4, w: 1.5, shape: 'spoon', paint: cols[i % 4], bend: 0, seg: 9, thick: 0.6, fold: -0.2 }));
    s.ball(0, 2.7, 0, 1.55, 1.75, 1.55, (t) => new THREE.Color(t > 0.5 ? 0xe2504a : 0xf2b84a), 12);
    s.place(0, -1.0, 0, 0, 0, 0, 1, () => s.lathe([[0, 0], [0.36, 0], [0.42, 0.5], [0.34, 0.5], [0, 0.3]], 0xb07a48, 10));
    for (const e of [-1, 1]) for (const f of [-1, 1]) s.tube([V(e * 0.3, -0.5, f * 0.3), V(e * 0.5, 1.1, f * 0.5)], 0.02, 0.02, 0x6a4a34, 3);
  });
  return s.mesh(false);
}
/** Nuages et montgolfière : ils dérivent lentement autour de la serre. */
function sky(add: Add): void {
  for (let k = 0; k < 9; k++) {
    const g = new THREE.Group(), a = k * 0.72 + (k % 2) * 0.2, R = 44 + (k % 3) * 5;
    const c = cloud(2.6 + (k % 4) * 0.7, k + 2);
    c.position.set(0, 12 + ((k * 5) % 14), -R);
    g.add(c);
    g.rotation.y = a;
    g.userData.drift = 0.004 + (k % 3) * 0.002;
    add(g);
  }
  const g = new THREE.Group(), b = buildBalloon();
  b.position.set(0, 11, -32);
  g.add(b);
  g.rotation.y = -0.52;
  g.userData.drift = 0.0025;
  g.userData.balloon = true;
  add(g);
}

export function buildPavilion(add: Add): void {
  const walls = new Map<number, THREE.Group>();
  const wall = (deg: number, ...o: THREE.Object3D[]) => {
    let g = walls.get(deg);
    if (!g) { g = new THREE.Group(); g.rotation.y = (-deg * Math.PI) / 180; walls.set(deg, g); add(g); }
    g.add(...o);
  };
  outside(add);
  const R = P.A / Math.cos(Math.PI / 8) + 0.12;
  const slab = new THREE.CircleGeometry(R, 8, Math.PI / 8);
  const f = painted(slab, 1024, 1024, floor, matMap);
  f.rotation.x = -Math.PI / 2;
  f.position.y = 0.0;
  (f.material as THREE.Material).userData.outlineParameters = { visible: false };
  // Dalle sous le carrelage.
  const plinth = cyl(R + 0.2, R + 0.3, 0.3, 0xcfc6d2, 0, -0.16, 0, 8, false);
  plinth.rotation.y = Math.PI / 8;
  add(f, plinth);
  f.userData.floor = true;
  // Le mobilier de chaque pan est à part : il n'apparaît qu'une fois le pan réparé.
  const sets: THREE.Group[] = [], facing = (deg: number, tag: Record<string, unknown>) => { const g = new THREE.Group(); g.rotation.y = (-deg * Math.PI) / 180; Object.assign(g.userData, tag); sets.push(g); add(g); return g; };
  const furn = Array.from({ length: 8 }, (_, k) => facing(k * 45, { furn: k })), kit = (deg: number, ...o: THREE.Object3D[]) => { furn[deg / 45].add(...o); };
  frame(wall);
  shadeCorner(kit);
  // L'eau du bassin est posée dans la pièce : on la ramène face à son pan.
  pondCorner(kit, (...o) => { for (const m of o) { m.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); m.rotation.y += Math.PI / 2; kit(90, m); } });
  doorCorner(kit, wall);
  rackCorner(kit, add);
  sunCorner(kit, add, wall);
  workshop(kit);
  notebook(facing(270, { desk: true }));
  shopCorner(kit);
  showcase(kit);
  const yard = new Map<number, THREE.Group>();
  garden((deg, ...o) => { let g = yard.get(deg); if (!g) yard.set(deg, (g = facing(deg, {}))); g.add(...o); }, add);
  sky(add);
  // Et la serre telle qu'on la trouve.
  for (let k = 0; k < 8; k++) {
    const g = facing(k * 45, { ruin: k });
    ruined(k, S, P.A, (...o) => g.add(...o));
    for (let n = 0; n < PILES; n++) { const p = facing(k * 45, { junk: [k, n] }); p.add(junk(k, n)); }
  }
  const roofs = new Map<number, THREE.Group>();
  tornRoof((deg, ...o) => { let g = roofs.get(deg); if (!g) roofs.set(deg, (g = facing(deg, { ruin: 8 }))); g.add(...o); }, S, P.A, APEX - 3.85);
  for (const [deg, g] of walls) { bake(g); g.userData.frame = deg / 45; }
  for (const g of sets) bake(g);
}
