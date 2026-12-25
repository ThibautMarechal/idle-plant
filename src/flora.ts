/**
 * Le décor des expéditions : arbres, buissons, rochers, fleurs. Chaque sorte existe en quelques exemplaires sculptés
 * une fois pour toutes ; des centaines de copies partagent ensuite le même modèle.
 */
import * as THREE from 'three';
import { grad, Sculpt, shade } from './sculpt';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Tone = (c: number) => number;
type Make = (s: Sculpt, r: (k: number) => number, c: Tone) => void;
const store = new Map<string, THREE.Mesh>();

/** Une copie du modèle `name`, variante `v`, dans les couleurs du lieu (`key` distingue les teintes). */
export function plantOf(name: keyof typeof KINDS, v: number, key: string, tone: Tone): THREE.Mesh {
  const id = `${name}|${v}|${key}`;
  let m = store.get(id);
  if (!m) {
    const s = new Sculpt(), seed = v * 17.3 + name.length * 5.1;
    KINDS[name](s, (k) => { const x = Math.sin(seed + k * 78.233) * 43758.5453; return x - Math.floor(x); }, tone);
    m = s.mesh();
    m.userData.own = false;
    store.set(id, m);
  }
  const c = m.clone();
  c.userData = { raw: true };
  return c;
}

function crown(s: Sculpt, x: number, y: number, z: number, r: number, col: number, p: number, k = 0.86): void {
  s.ball(x, y, z, r, r * k, r, grad(shade(col, -0.2), shade(col, 0.13)), 8, (d) => 1 + 0.1 * Math.sin(d.x * 7 + p) * Math.cos(d.z * 6 + p) + 0.05 * Math.sin(d.y * 11 + p));
}

const KINDS = {
  sapin: (s, r, c) => {
    const col = c([0x3f9a5c, 0x55aa5a, 0x35906a][Math.floor(r(1) * 3)]);
    s.tube([V(0, -0.1, 0), V(0, 0.5, 0)], 0.13, 0.1, c(0x8a5f42), 7);
    for (let k = 0; k < 4; k++) s.place(0, 0, 0, k * 0.5 + r(2) * 3, 0, 0, 1, () => s.skirt(0.3 + k * 0.42, 1.12 + k * 0.45, 0.74 - k * 0.15, 8 - k, grad(shade(col, -0.05 + k * 0.03), shade(col, 0.2 + k * 0.04)), shade(col, -0.3)));
  },
  feuillu: (s, r, c) => {
    const col = c([0x6fb85c, 0x5fae66, 0x8cc85a, 0x4fa05a][Math.floor(r(1) * 4)]);
    s.tube([V(0, -0.1, 0), V(0.06 * (r(3) - 0.5), 0.6, 0), V(0, 1.15, 0)], 0.17, 0.09, grad(c(0x7a5640), c(0x9a7050)), 7);
    for (const e of [-1, 1]) s.tube([V(0, 0.75, 0), V(e * 0.25, 1.1, 0.05), V(e * 0.42, 1.35, 0.03)], 0.07, 0.04, c(0x8a6248), 5);
    [[0, 1.85, 0, 0.62], [0.5, 1.45, 0.15, 0.44], [-0.5, 1.5, 0, 0.47], [0.1, 1.42, -0.46, 0.43], [-0.05, 1.4, 0.45, 0.42]].forEach(([x, y, z, q], i) => crown(s, x, y, z, q, col, r(i + 5) * 6));
  },
  palmier: (s, r, c) => {
    const pts = Array.from({ length: 6 }, (_, k) => V(Math.sin(k * 0.3) * 0.22, k * 0.42, 0)), top = pts[5];
    s.tube(pts, 0.15, 0.085, (t) => new THREE.Color(c(Math.sin(t * 44) > 0 ? 0xb08a5a : 0x9a7448)), 7);
    for (let i = 0; i < 9; i++) s.place(top.x, top.y, top.z, i * 0.698 + r(1), 0.85 + (i % 3) * 0.28, 0, 1, () => {
      s.leaf({ len: 1.15, w: 0.34, shape: 'lance', bend: 1.5, fold: -0.5, wave: 0.35, thick: 0.1, paint: grad(c(0x4f9f50), c(0x8fd060), c(0xb8e07a)), seg: 7 });
    });
    for (let i = 0; i < 3; i++) s.ball(top.x + Math.sin(i * 2.1) * 0.12, top.y - 0.08, Math.cos(i * 2.1) * 0.12, 0.085, 0.09, 0.085, c(0x8a5a38), 5);
  },
  buisson: (s, r, c) => {
    const col = c([0x5fae5c, 0x4f9f62, 0x7cc060][Math.floor(r(1) * 3)]);
    [[0, 0.42, 0, 0.46], [0.42, 0.28, 0.1, 0.32], [-0.38, 0.27, 0.14, 0.33], [0.04, 0.26, 0.36, 0.3]].forEach(([x, y, z, q], i) => crown(s, x, y, z, q, col, r(i + 3) * 6, 0.8));
    const f = [0xffffff, 0xf07a9a, 0xe2504a, 0][Math.floor(r(9) * 4)];
    if (f) for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.35 + (i % 4) * 0.13, R = 0.52 - (y - 0.35) * 0.55; s.ball(Math.sin(a) * R, y, Math.cos(a) * R + 0.08, 0.045, 0.045, 0.045, f, 3); }
  },
  rocher: (s, r, c) => {
    const col = c(0xa8a2b0), k = r(1);
    s.ball(0, 0.22, 0, 0.5, 0.42, 0.42, grad(shade(col, -0.2), shade(col, 0.16)), 5, (d) => 1 + 0.16 * Math.sin(d.x * 5 + k * 9) + 0.1 * Math.cos(d.z * 7 + k * 5));
    s.ball(0.42, 0.1, 0.2, 0.24, 0.2, 0.22, shade(col, 0.05), 4, (d) => 1 + 0.14 * Math.sin(d.x * 6 + k));
    if (k > 0.4) s.ball(-0.06, 0.53, 0.05, 0.3, 0.09, 0.24, c(0x86bf62), 5, (d) => 1 + 0.2 * Math.sin(d.x * 8) * Math.cos(d.z * 7));
  },
  champignon: (s, r, c) => {
    const col = c([0xe2504a, 0xf0903a, 0xa87ae0][Math.floor(r(1) * 3)]);
    for (const [x, z, k] of [[0, 0, 1], [0.24, 0.1, 0.62], [-0.17, 0.18, 0.5]]) s.place(x, 0, z, 0, (r(k * 9) - 0.5) * 0.3, 0, k, () => {
      s.lathe([[0.09, -0.02], [0.07, 0.14], [0.075, 0.28]], 0xf6ecd8, 8);
      s.lathe([[0, 0.22], [0.25, 0.24], [0.27, 0.29], [0.2, 0.42], [0, 0.48]], (t) => new THREE.Color(t < 0.3 ? 0xf2dcc0 : col), 12);
      for (let i = 0; i < 6; i++) { const a = i * 2.4, q = 0.07 + (i % 3) * 0.055; s.ball(Math.sin(a) * q, 0.475 - q * 0.42, Math.cos(a) * q, 0.028, 0.018, 0.028, 0xffffff, 3); }
    });
  },
  ronces: (s, r, c) => {
    for (let i = 0; i < 11; i++) {
      const a = r(i) * 6.28, q = r(i + 20) * 1.15, x = Math.sin(a) * q, z = Math.cos(a) * q, h = 0.5 + r(i + 40) * 0.4, b = r(i + 60) * 6.28;
      const pts = [V(x, -0.05, z), V(x + Math.sin(b) * 0.2, h, z + Math.cos(b) * 0.2), V(x + Math.sin(b) * 0.65, h * 0.75, z + Math.cos(b) * 0.65), V(x + Math.sin(b) * 0.9, 0.02, z + Math.cos(b) * 0.9)];
      s.tube(new THREE.CatmullRomCurve3(pts).getPoints(7), 0.05, 0.03, c(i % 2 ? 0x8a4a6a : 0x6a5a4a), 5);
      for (let k = 0; k < 4; k++) { const p = pts[1].clone().lerp(pts[2], k / 3); s.place(p.x, p.y, p.z, k * 2 + i, 0.8, 0, 1, () => s.leaf({ len: 0.17, w: 0.1, shape: 'ovate', paint: c(0x7a9a4a), seg: 2 })); if (k % 2) s.ball(p.x, p.y + 0.06, p.z, 0.045, 0.045, 0.045, 0x5a2a6a, 3); }
    }
  },
  herbe: (s, r, c) => {
    for (let i = 0; i < 6; i++) s.place((r(i) - 0.5) * 0.16, 0, (r(i + 9) - 0.5) * 0.16, i * 1.05, 0.15 + r(i + 4) * 0.4, 0, 1, () => s.leaf({ len: 0.34 + r(i + 7) * 0.22, w: 0.08, shape: 'spike', bend: 0.5, thick: 0.4, paint: grad(c(0x5fa04f), c(0xa6d874)), seg: 3 }));
  },
  fleur: (s, r, c) => {
    const col = [0xf6cf4a, 0xf28ab4, 0xffffff, 0x9a7ae0, 0xf0704a][Math.floor(r(1) * 5)];
    for (let k = 0; k < 3; k++) {
      const x = (r(k + 2) - 0.5) * 0.4, z = (r(k + 5) - 0.5) * 0.4, h = 0.26 + r(k + 8) * 0.16;
      s.tube([V(x, 0, z), V(x, h, z)], 0.016, 0.014, c(0x5fa050), 3);
      s.place(x, h * 0.4, z, k * 2, 0.9, 0, 1, () => s.leaf({ len: 0.14, w: 0.06, paint: c(0x7ab85c), seg: 2 }));
      s.place(x, h, z, k, 0.35, 0, 1, () => { for (let i = 0; i < 6; i++) s.place(0, 0, 0, i * 1.047, 1.25, 0, 1, () => s.leaf({ len: 0.13, w: 0.095, shape: 'spoon', paint: grad(shade(col, -0.12), col), seg: 2, thick: 0.35 })); s.ball(0, 0.02, 0, 0.045, 0.04, 0.045, col === 0xf6cf4a ? 0xc87a2a : 0xf6cf4a, 3); });
    }
  },
  souche: (s, r, c) => {
    s.place(-0.8, 0.22, 0, 0, 0, 0, 1, () => { s.tube([V(0, 0, 0), V(0.8, 0.02, 0.03), V(1.6, 0, 0)], 0.23, 0.2, (t) => new THREE.Color(c(t < 0.02 || t > 0.98 ? 0xe8c890 : 0x8a6044)), 9); });
    s.place(0.1, 0.36, 0.05, 0.6, -0.5, 0, 1, () => s.tube([V(0, 0, 0), V(0, 0.28, 0)], 0.07, 0.05, c(0x9a7050), 5));
    s.ball(-0.3, 0.41, 0, 0.34, 0.08, 0.18, c(0x86bf62), 5);
    for (let i = 0; i < 3; i++) s.place(0.45 + i * 0.13, 0.4, 0.06, 0, 0, 0, 0.5 - i * 0.1, () => { s.lathe([[0.05, 0], [0.05, 0.18]], 0xf6ecd8, 6); s.lathe([[0, 0.14], [0.17, 0.16], [0.12, 0.27], [0, 0.31]], c(0xf0b04a), 9); });
  },
  roseau: (s, r, c) => {
    for (let i = 0; i < 5; i++) {
      const x = (r(i) - 0.5) * 0.4, z = (r(i + 9) - 0.5) * 0.4, h = 0.85 + r(i + 5) * 0.5;
      s.place(x, 0, z, i, 0.1, 0, 1, () => { s.leaf({ len: h, w: 0.075, shape: 'spike', bend: 0.45, thick: 0.4, paint: grad(c(0x6a9a4f), c(0xa8cc70)), seg: 4 }); if (i < 3) { s.tube([V(0, 0, 0), V(0.05, h * 1.08, 0)], 0.018, 0.014, c(0x8aa85a), 4); s.ball(0.05, h, 0, 0.05, 0.15, 0.05, c(0x7a4a2e), 6); } });
    }
  },
  saule: (s, r, c) => {
    const col = c([0x7fae86, 0x6fa27a][Math.floor(r(1) * 2)]);
    s.tube([V(0, -0.1, 0), V(0.1, 0.7, 0), V(-0.05, 1.5, 0)], 0.2, 0.1, c(0x7a6a5a), 7);
    crown(s, 0, 1.85, 0, 0.72, col, r(2) * 6, 0.62);
    for (let i = 0; i < 20; i++) { const a = i * 2.4, q = 0.42 + 0.26 * r(i + 4); s.place(Math.sin(a) * q, 1.8 - r(i + 30) * 0.12, Math.cos(a) * q, a, 1.9, 0, 1, () => s.leaf({ len: 0.75 + r(i) * 0.35, w: 0.16, shape: 'lance', bend: 1.1, paint: grad(col, shade(col, 0.22)), seg: 4 })); }
  },
  cactus: (s, r, c) => {
    const col = c(0x5fa56a), h = 1.1 + r(1) * 0.7;
    const col2 = (x: number, y0: number, y1: number, R: number) => { s.place(x, y0, 0, 0, 0, 0, 1, () => s.lathe([[R * 0.9, 0], [R, (y1 - y0) * 0.5], [R * 0.85, y1 - y0 - R * 0.5], [0, y1 - y0]], grad(shade(col, -0.12), shade(col, 0.14)), 10)); };
    col2(0, -0.05, h, 0.22);
    s.tube([V(0, h * 0.45, 0), V(0.38, h * 0.47, 0)], 0.12, 0.12, col, 8); col2(0.4, h * 0.42, h * 0.82, 0.13);
    if (r(2) > 0.4) { s.tube([V(0, h * 0.6, 0), V(-0.34, h * 0.62, 0)], 0.11, 0.11, col, 8); col2(-0.36, h * 0.57, h * 0.9, 0.12); }
    for (let i = 0; i < 22; i++) { const a = i * 2.4, y = 0.1 + (i / 22) * h * 0.85; s.place(Math.sin(a) * 0.21, y, Math.cos(a) * 0.21, a, 1.3, 0, 1, () => s.leaf({ len: 0.08, w: 0.022, shape: 'spike', thick: 1, paint: 0xfdf0c0, seg: 2 })); }
    if (r(3) > 0.35) for (let i = 0; i < 7; i++) s.place(0, h - 0.03, 0, i * 0.9, 0.9, 0, 1, () => s.leaf({ len: 0.17, w: 0.1, shape: 'spoon', paint: 0xf07ab0, seg: 2 }));
  },
  glace: (s, r) => {
    for (let i = 0; i < 4; i++) s.place((r(i) - 0.5) * 0.5, -0.05, (r(i + 4) - 0.5) * 0.5, r(i) * 6, 0.05 + 0.16 * i, 0, 1, () => { const h = 1.9 - i * 0.42 + r(i + 8) * 0.3; s.lathe([[0.26 - i * 0.03, 0], [0.22 - i * 0.03, h * 0.55], [0, h]], (t) => new THREE.Color(t < 0.3 ? 0x9ed6ee : t < 0.8 ? 0xcdeefa : 0xffffff), 5); });
  },
  menhir: (s, r, c) => {
    s.ball(0, 0.85, 0, 0.34, 1.05 + r(1) * 0.25, 0.26, grad(c(0xb08a6a), c(0xe0b890)), 7, (d) => 1 + 0.08 * Math.sin(d.y * 7 + r(2) * 9));
    s.tube(Array.from({ length: 14 }, (_, k) => { const a = k * 0.62, q = 0.02 + k * 0.0125; return V(Math.cos(a) * q, 1.1 + Math.sin(a) * q, 0.29); }), 0.02, 0.02, c(0x7a5a4a), 4);
  },
  volcan: (s) => {
    s.lathe([[6.4, 0], [4.4, 2.4], [2.9, 5.0], [1.9, 7.2], [1.6, 7.3], [1.2, 6.8], [0, 6.7]], (t) => new THREE.Color(t < 0.55 ? 0x6a5560 : t < 0.8 ? 0xff7a3a : 0xffc04a), 14);
    for (let i = 0; i < 5; i++) s.place(0, 0, 0, i * 1.25, 0, 0, 1, () => s.tube([V(0, 7.2, 1.75), V(0.15, 5.4, 2.8), V(-0.1, 3.6, 3.75), V(0.1, 2.2 + (i % 2), 4.6)], 0.2, 0.09, 0xff8a3a, 5));
    for (const [x, y, z, q] of [[0.3, 8.7, 0, 0.9], [-0.4, 9.9, 0.2, 1.2], [0.5, 11.3, -0.2, 1.5]]) s.ball(x, y, z, q, q * 0.85, q, 0xf0e8f0, 7);
  },
} satisfies Record<string, Make>;
