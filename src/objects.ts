/**
 * Les objets de l'interface, sculptés comme le reste de la serre. Chacun est photographié une fois après
 * le démarrage (voir icons.ts), puis sert d'image partout où un objet se montre en grand.
 */
import * as THREE from 'three';
import { arch, ball, box, cyl, painted, wateringCan } from './props';
import { potModel } from './pots';
import { mat, matMap, soft } from './styles';

type Build = () => THREE.Object3D[];
const at = <T extends THREE.Object3D>(o: T, rx = 0, ry = 0, rz = 0): T => { o.rotation.set(rx, ry, rz); return o; };
const group = (list: THREE.Object3D[], x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, k = 1): THREE.Group => {
  const g = new THREE.Group();
  g.add(...list);
  g.position.set(x, y, z);
  g.rotation.set(rx, ry, rz);
  g.scale.setScalar(k);
  return g;
};
/** Une forme plate découpée, avec de l'épaisseur et des bords arrondis. */
function slab(pts: [number, number][], depth: number, color: number, x = 0, y = 0, z = 0, bevel = 0.03): THREE.Mesh {
  const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }), mat(color));
  m.position.set(x, y, z - depth / 2);
  return m;
}
const round = (n: number, r: (a: number) => number): [number, number][] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * r(a), Math.cos(a) * r(a)]; });
/** Tube souple passant par des points. */
function tube(pts: [number, number, number][], r: number, color: number, seg = 18): THREE.Mesh {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(c, seg, r, 8), soft(color));
}
const leaf = (x: number, y: number, z: number, rz: number, k = 1, color = 0x5fb95a) => {
  const m = slab([[0, 0], [0.13, 0.14], [0.15, 0.3], [0, 0.52], [-0.15, 0.3], [-0.13, 0.14]], 0.03, color, x, y, z, 0.02);
  m.rotation.z = rz; m.scale.setScalar(k);
  return m;
};
const sprout = (x: number, y: number, z: number, k = 1) => [cyl(0.025 * k, 0.03 * k, 0.3 * k, 0x4f9d4a, x, y + 0.15 * k, z, 8), leaf(x, y + 0.27 * k, z, 0.9, k * 0.8), leaf(x, y + 0.27 * k, z, -0.9, k * 0.8, 0x77cc66)];
const coin = (x: number, y: number, z: number, rx = 0, rz = 0) => group([cyl(0.36, 0.36, 0.1, 0xf6b92e, 0, 0, 0, 26), cyl(0.27, 0.27, 0.12, 0xffdc62, 0, 0, 0, 26)], x, y, z, rx, 0, rz);
const label = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, x: number, y: number, z: number) => {
  const m = painted(new THREE.PlaneGeometry(w, h), Math.round(w * 200), Math.round(h * 200), draw, matMap);
  m.position.set(x, y, z);
  return m;
};
const INK = '#2b2118';
function flowerOn(c: CanvasRenderingContext2D, x: number, y: number, r: number, petal: string, heart = '#ffd84d'): void {
  c.strokeStyle = INK; c.lineWidth = r * 0.16; c.fillStyle = petal;
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 - 1.57; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.46, 0, 7); c.fill(); c.stroke(); }
  c.fillStyle = heart; c.beginPath(); c.arc(x, y, r * 0.36, 0, 7); c.fill(); c.stroke();
}

/** Le sachet de graines : papier kraft plié, étiquette fleurie. Sert aussi, en grand, à l'ouverture. */
export function packet(color = 0xf0c987, petal = '#f0705a'): THREE.Object3D[] {
  const body = slab([[-0.5, 0], [0.5, 0], [0.53, 0.4], [0.5, 1.12], [-0.5, 1.12], [-0.53, 0.4]], 0.16, color, 0, 0, 0, 0.05);
  const top = slab([[-0.51, 0], [0.51, 0], ...Array.from({ length: 11 }, (_, k): [number, number] => [0.51 - k * 0.102, k % 2 ? 0.17 : 0.22])], 0.13, 0xe2604f, 0, 1.13, 0, 0.03);
  return [body, top, label(0.78, 0.8, (c) => {
    c.fillStyle = '#fff6dc'; c.fillRect(0, 0, 156, 160); c.strokeStyle = INK; c.lineWidth = 6; c.strokeRect(3, 3, 150, 154);
    c.strokeStyle = '#3f8f4a'; c.lineWidth = 8; c.beginPath(); c.moveTo(78, 150); c.quadraticCurveTo(70, 112, 78, 84); c.stroke();
    c.fillStyle = '#6cc25e'; c.strokeStyle = INK; c.lineWidth = 4;
    for (const e of [-1, 1]) { c.beginPath(); c.moveTo(76, 134); c.quadraticCurveTo(78 + e * 16, 100, 78 + e * 46, 106); c.quadraticCurveTo(78 + e * 30, 138, 76, 134); c.fill(); c.stroke(); }
    flowerOn(c, 78, 56, 38, petal);
  }, 0, 0.56, 0.15)];
}

const book: Build = () => {
  const cover = slab([[-0.5, -0.64], [0.5, -0.64], [0.5, 0.64], [-0.5, 0.64]], 0.24, 0x3f8f6a, 0, 0.64, 0, 0.05);
  const pages = box(0.98, 1.18, 0.2, 0xfff3d2, 0.07, 0.64, 0);
  const strap = box(0.1, 1.42, 0.38, 0xd98a3d, 0.32, 0.64, 0);
  return [cover, pages, strap, cyl(0.075, 0.075, 0.05, 0xffd84d, 0.32, 0.64, 0.2, 12), label(0.52, 0.62, (c) => {
    c.fillStyle = '#fff6dc'; c.fillRect(0, 0, 104, 124); c.strokeStyle = INK; c.lineWidth = 5; c.strokeRect(2.500, 2.500, 99, 119);
    c.strokeStyle = '#3f8f4a'; c.lineWidth = 6; c.beginPath(); c.moveTo(52, 114); c.lineTo(52, 60); c.stroke();
    flowerOn(c, 52, 46, 28, '#8f7be0');
  }, -0.12, 0.72, 0.18)];
};
const basket = (): THREE.Object3D[] => [
  cyl(0.52, 0.38, 0.46, 0xd39a55, 0, 0.23, 0, 18), cyl(0.55, 0.55, 0.09, 0xb9793a, 0, 0.46, 0, 18), cyl(0.45, 0.45, 0.05, 0xe4b572, 0, 0.16, 0, 18), arch(0.48, 0.045, 0xb9793a, 0, 0.46, 0),
];
const crateOf = (): THREE.Object3D[] => {
  const o: THREE.Object3D[] = [box(1.06, 0.6, 0.66, 0x8a5a36, 0, 0.32, 0)];
  for (let k = 0; k < 3; k++) o.push(box(1.16, 0.17, 0.76, k % 2 ? 0xc99556 : 0xd9a865, 0, 0.11 + k * 0.21, 0));
  for (const e of [-1, 1]) o.push(box(0.1, 0.68, 0.82, 0xb07a45, e * 0.5, 0.33, 0));
  return o;
};
const lockOf = (): THREE.Object3D[] => [arch(0.25, 0.065, 0x9aa7b4, 0, 0.6, 0), cyl(0.065, 0.065, 0.16, 0x9aa7b4, -0.25, 0.54, 0, 10), cyl(0.065, 0.065, 0.16, 0x9aa7b4, 0.25, 0.54, 0, 10), slab([[-0.38, 0], [0.38, 0], [0.42, 0.28], [0.38, 0.52], [-0.38, 0.52], [-0.42, 0.28]], 0.22, 0xf6b92e, 0, 0, 0, 0.05), at(cyl(0.075, 0.075, 0.04, 0x3b2a20, 0, 0.3, 0.17, 12), Math.PI / 2), box(0.06, 0.16, 0.04, 0x3b2a20, 0, 0.2, 0.17)];
const cup = (color: number, rim: number): Build => () => [
  cyl(0.34, 0.12, 0.46, color, 0, 0.72, 0, 20), cyl(0.38, 0.38, 0.07, rim, 0, 0.96, 0, 20), cyl(0.06, 0.06, 0.26, color, 0, 0.4, 0, 10), cyl(0.2, 0.26, 0.1, rim, 0, 0.27, 0, 16), box(0.62, 0.22, 0.46, 0x8a5a36, 0, 0.11, 0),
  arch(0.16, 0.035, color, 0.34, 0.76, 0, Math.PI * 1.1, -Math.PI * 0.55), arch(0.16, 0.035, color, -0.34, 0.76, 0, Math.PI * 1.1, Math.PI * 0.45),
];

/** Objet → modèle. Les noms sont ceux des dessins au trait d'icons.ts, qui servent en attendant la photo. */
export const OBJECTS: Record<string, Build> = {
  can: () => [group([wateringCan(0, 0, 0, 0, 0x3f9ad0)], 0, 0, 0, 0, 0.2)],
  scissors: () => {
    const blade = (e: number) => group([slab([[-0.05, 0], [0.09, 0], [0.12, 0.4], [0.02, 0.82], [-0.06, 0.4]], 0.05, e > 0 ? 0xdfe8ec : 0xc3d0d6, 0, 0, e * 0.04, 0.015), tube([[0, 0.02, 0], [-0.03 * 1, -0.2, 0], [-0.2, -0.42, 0], [-0.12, -0.78, 0]], 0.075, 0xe2604f)], 0, 0.8, 0, 0, e > 0 ? 0 : Math.PI, 0.42);
    return [blade(1), blade(-1), at(cyl(0.085, 0.085, 0.2, 0xffd84d, 0, 0.8, 0, 14), Math.PI / 2)];
  },
  basket: () => [...basket(), ball(0.17, 0.17, 0.17, 0xf0705a, -0.2, 0.55, 0.1), ball(0.17, 0.17, 0.17, 0xffd84d, 0.16, 0.57, 0.12), ball(0.16, 0.16, 0.16, 0x8f7be0, 0, 0.6, -0.12), leaf(-0.3, 0.45, 0.12, 0.8, 0.7), leaf(0.32, 0.45, 0.1, -0.8, 0.7)],
  glove: () => [ball(0.36, 0.4, 0.2, 0x7cbf4e, 0, 0.55, 0), ...[-0.25, -0.08, 0.09, 0.25].map((x, k) => at(ball(0.095, 0.27, 0.11, 0x8bd05a, x * 1.08, 0.98 + (k === 1 || k === 2 ? 0.08 : 0), 0), 0, 0, -x * 0.5)), at(ball(0.1, 0.25, 0.11, 0x8bd05a, 0.43, 0.6, 0.04), 0, 0, -0.9), cyl(0.27, 0.32, 0.24, 0xf0a23a, 0, 0.14, 0, 16), cyl(0.33, 0.33, 0.06, 0xffc85a, 0, 0.03, 0, 16)],
  gift: () => [group(packet(), 0, 0, 0, 0, -0.15, 0.08)],
  packet: () => [group(packet(), 0, 0, 0, 0, 0, 0)],
  box: () => [...crateOf(), ball(0.22, 0.2, 0.2, 0xf08bb4, -0.28, 0.76, 0), ball(0.23, 0.22, 0.2, 0xffd84d, 0.02, 0.8, 0.06), ball(0.21, 0.2, 0.2, 0x7fb6f0, 0.31, 0.75, 0), leaf(-0.42, 0.62, 0.14, 0.7, 0.7), leaf(0.45, 0.62, 0.1, -0.7, 0.7)],
  coin: () => [coin(0, 0.5, 0, Math.PI / 2 - 0.15, 0)],
  coins: () => [...[0, 1, 2, 3].map((k) => coin(-0.2 + (k % 2) * 0.05, 0.06 + k * 0.115, -0.05)), ...[0, 1].map((k) => coin(0.46 + k * 0.03, 0.06 + k * 0.115, 0.1)), coin(0.12, 0.4, 0.42, Math.PI / 2 - 0.25, 0.15)],
  chart: () => [box(0.09, 1.3, 0.09, 0x9a6a44, -0.42, 0.62, -0.06), box(0.09, 1.3, 0.09, 0x9a6a44, 0.42, 0.62, -0.06), box(1.12, 0.84, 0.08, 0xc4935c, 0, 0.82, 0), label(0.98, 0.7, (c) => { c.fillStyle = '#2f5a4d'; c.fillRect(0, 0, 196, 140); c.strokeStyle = '#ffd84d'; c.lineWidth = 11; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(22, 112); c.lineTo(66, 74); c.lineTo(104, 92); c.lineTo(168, 28); c.stroke(); c.beginPath(); c.moveTo(134, 26); c.lineTo(170, 26); c.lineTo(170, 60); c.stroke(); }, 0, 0.82, 0.045)],
  pot: () => [potModel(undefined, [0xd8734a, 0xe88f62])],
  clay: () => [ball(0.5, 0.32, 0.42, 0xb9805a, 0, 0.3, 0), ball(0.3, 0.24, 0.28, 0xc9906a, -0.1, 0.55, 0.04), ball(0.18, 0.15, 0.17, 0xc9906a, 0.44, 0.15, 0.26)],
  flask: () => [cyl(0.3, 0.36, 0.62, 0x8b5fc0, 0, 0.33, 0, 18), cyl(0.12, 0.29, 0.16, 0x9d74cf, 0, 0.71, 0, 18), cyl(0.12, 0.12, 0.16, 0xe9e2f4, 0, 0.86, 0, 14), cyl(0.16, 0.16, 0.13, 0xf0a23a, 0, 0.98, 0, 14), group([slab(round(24, () => 0.2), 0.02, 0xfff6dc, 0, 0, 0, 0.01), leaf(0, -0.15, 0.03, 0, 0.6)], 0, 0.34, 0.37)],
  book,
  museum: () => [cyl(0.4, 0.46, 0.12, 0xb79a6a, 0, 0.06, 0, 20), cyl(0.29, 0.33, 0.44, 0xf4ead2, 0, 0.33, 0, 20), cyl(0.4, 0.36, 0.1, 0xd9c08c, 0, 0.59, 0, 20), group([...[0, 1, 2, 3, 4].map((k) => ball(0.13, 0.13, 0.08, 0xf08bb4, Math.sin(k * 1.257) * 0.16, 0.45 + Math.cos(k * 1.257) * 0.16, 0.04)), ball(0.1, 0.1, 0.1, 0xffd84d, 0, 0.45, 0.09), cyl(0.03, 0.03, 0.32, 0x4f9d4a, 0, 0.16, 0, 8), leaf(0, 0.06, 0, 1, 0.6), leaf(0, 0.06, 0, -1, 0.6)], 0, 0.62, 0)],
  boot: () => [slab([[-0.24, 0.12], [0.62, 0.12], [0.66, 0.3], [0.46, 0.44], [0.2, 0.52], [0.18, 1.05], [-0.26, 1.05]], 0.3, 0xa8683a, 0, 0, 0, 0.08), box(0.98, 0.12, 0.46, 0x4a3324, 0.18, 0.06, 0), box(0.6, 0.17, 0.54, 0xf0c987, -0.04, 1.14, 0), ...[0.55, 0.7, 0.85].map((y) => at(cyl(0.03, 0.03, 0.42, 0xffe9b8, 0.21, y, 0.05, 8), Math.PI / 2, 0, 0))],
  lock: lockOf,
  star: () => [slab(round(10, (a) => (Math.round(a / (Math.PI / 5)) % 2 ? 0.28 : 0.6)), 0.14, 0xffd23f, 0, 0.6, 0, 0.06)],
  cap: cup(0xf6b92e, 0xffdc62),
  gold: cup(0xf6b92e, 0xffdc62), silver: cup(0xb9c6d2, 0xe3ebf0), bronze: cup(0xc9814a, 0xe0a26c),
  gear: () => { const t = 8; return [slab(round(t * 4, (a) => ((a * t) / (Math.PI * 2) + 0.25) % 1 < 0.5 ? 0.56 : 0.41), 0.2, 0x8fa3b5, 0, 0.6, 0, 0.04), at(cyl(0.2, 0.2, 0.32, 0xffd84d, 0, 0.6, 0, 16), Math.PI / 2)]; },
  search: () => [at(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.075, 8, 26), soft(0xf6b92e)).translateY(0.85)), at(cyl(0.35, 0.35, 0.04, 0xc4ecf7, 0, 0.85, 0, 26), Math.PI / 2), group([cyl(0.075, 0.09, 0.56, 0xa8683a, 0, -0.68, 0, 12)], 0, 0.85, 0, 0, 0, 0.7)],
  palette: () => [slab(round(26, (a) => 0.62 + 0.1 * Math.sin(a * 2 + 0.6)), 0.09, 0xd9a865, 0, 0.6, 0, 0.03), ...([[0xf0564a, -0.3, 0.82], [0xffd23f, -0.02, 0.98], [0x4aa8e0, 0.28, 0.86], [0x57b95a, 0.36, 0.56], [0x8f7be0, -0.38, 0.5]] as const).map(([c, x, y]) => ball(0.12, 0.12, 0.08, c, x, y, 0.1)), group([cyl(0.035, 0.045, 0.9, 0xf0c987, 0, 0, 0, 8), cyl(0.06, 0.05, 0.12, 0xb9c6d2, 0, 0.5, 0, 8), ball(0.065, 0.14, 0.065, 0xf0564a, 0, 0.64, 0)], 0.1, 0.42, 0.24, 0, 0, -0.75)],
  dna: () => [...[0, 1, 2, 3, 4].map((k) => ball(0.15, 0.15, 0.09, 0xf08bb4, -0.24 + Math.sin(k * 1.257) * 0.18, 0.62 + Math.cos(k * 1.257) * 0.18, 0)), ball(0.12, 0.12, 0.12, 0xffd84d, -0.24, 0.62, 0.06), ...[0, 1, 2, 3, 4].map((k) => ball(0.15, 0.15, 0.09, 0x7fb6f0, 0.3 + Math.sin(k * 1.257) * 0.18, 0.4 + Math.cos(k * 1.257) * 0.18, 0.2)), ball(0.12, 0.12, 0.12, 0xffd84d, 0.3, 0.4, 0.27), group([cyl(0.035, 0.045, 0.62, 0xd9a865, 0, 0, 0, 8), cyl(0.06, 0.05, 0.1, 0xb9c6d2, 0, -0.34, 0, 8), ball(0.08, 0.15, 0.08, 0xfff6dc, 0, -0.48, 0)], 0.34, 1.08, 0.16, 0, 0, -0.6)],
  soil: () => [slab([[-0.42, 0], [0.42, 0], [0.48, 0.4], [0.4, 0.82], [-0.4, 0.82], [-0.48, 0.4]], 0.34, 0xe2c08a, 0, 0, 0, 0.09), cyl(0.38, 0.42, 0.12, 0xc99b60, 0, 0.9, 0, 16), ball(0.34, 0.13, 0.26, 0x5a3b28, 0, 0.95, 0), ...sprout(0, 0.98, 0, 0.9), label(0.5, 0.42, (c) => { c.fillStyle = '#6b4630'; c.fillRect(0, 0, 100, 84); c.strokeStyle = INK; c.lineWidth = 5; c.strokeRect(2.500, 2.500, 95, 79); c.fillStyle = '#8fd16a'; c.beginPath(); c.moveTo(50, 68); c.quadraticCurveTo(14, 56, 24, 20); c.quadraticCurveTo(62, 26, 50, 68); c.fill(); c.stroke(); c.beginPath(); c.moveTo(50, 68); c.quadraticCurveTo(86, 60, 80, 32); c.quadraticCurveTo(50, 36, 50, 68); c.fill(); c.stroke(); }, 0, 0.42, 0.27)],
  cart: () => [box(1.1, 0.5, 0.6, 0xc4743f, 0, 0.3, 0), box(1.22, 0.08, 0.72, 0xe0a060, 0, 0.57, 0), box(0.07, 0.75, 0.07, 0x9a6a44, -0.52, 0.92, 0.2), box(0.07, 0.75, 0.07, 0x9a6a44, 0.52, 0.92, 0.2), ...Array.from({ length: 6 }, (_, k) => at(box(0.215, 0.07, 0.86, k % 2 ? 0xfff6e4 : 0xe0483c, -0.54 + k * 0.215, 1.34, 0.08), 0.35)), ball(0.15, 0.16, 0.15, 0xf0564a, -0.32, 0.72, 0.12), ball(0.15, 0.16, 0.15, 0xffd23f, 0, 0.72, 0.12), ball(0.15, 0.16, 0.15, 0x57b95a, 0.32, 0.72, 0.12)],
  mail: () => [box(1.1, 0.74, 0.08, 0xfff1cf, 0, 0.5, 0), slab([[-0.53, 0.35], [0.53, 0.35], [0, -0.12]], 0.03, 0xf6dfae, 0, 0.5, 0.06, 0.015), at(cyl(0.14, 0.14, 0.07, 0xe0483c, 0, 0.42, 0.1, 16), Math.PI / 2)],
  sun: () => [ball(0.38, 0.38, 0.3, 0xffd23f, 0, 0.7, 0), ...Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2; return group([slab([[-0.09, 0], [0.09, 0], [0, 0.24]], 0.08, 0xf79a2c, 0, 0.45, 0, 0.03)], 0, 0.7, 0, 0, 0, a); })],
  moon: () => {
    // Deux cercles qui se mordent : l'arc du grand hors du petit, puis l'arc du petit dans le grand.
    const R = 0.58, r = 0.47, cx = 0.24, cy = 0.1, arc = (n: number, f: (a: number) => [number, number]) => Array.from({ length: n }, (_, k) => f(0.4 + (k / n) * Math.PI * 2));
    const out = arc(60, (a) => [Math.cos(a) * R, Math.sin(a) * R]).filter(([x, y]) => Math.hypot(x - cx, y - cy) > r);
    const inn = arc(60, (a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r]).filter(([x, y]) => Math.hypot(x, y) < R).reverse();
    return [slab([...out, ...inn], 0.16, 0xf6e6a8, 0, 0.65, 0, 0.03)];
  },
  drop: () => [new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.24, 0.04], [0.4, 0.2], [0.42, 0.38], [0.32, 0.62], [0.14, 0.92], [0, 1.18]].map(([x, y]) => new THREE.Vector2(x, y)), 22), soft(0x4ab2ee)), ball(0.07, 0.13, 0.04, 0xe4f8ff, -0.2, 0.42, 0.33)],
  bug: () => [...[0, 1, 2, 3].map((k) => ball(0.21 - k * 0.01, 0.23 - k * 0.01, 0.2, k % 2 ? 0x8cc44e : 0xa6dc62, 0.36 - k * 0.27, 0.24 + (k === 1 || k === 2 ? 0.1 : 0), 0)), ball(0.27, 0.27, 0.24, 0xb8e874, -0.62, 0.36, 0.04), ball(0.075, 0.09, 0.05, 0xffffff, -0.72, 0.42, 0.25), ball(0.075, 0.09, 0.05, 0xffffff, -0.53, 0.42, 0.27), ball(0.035, 0.05, 0.03, 0x2b2118, -0.72, 0.42, 0.3), ball(0.035, 0.05, 0.03, 0x2b2118, -0.53, 0.42, 0.32), tube([[-0.68, 0.6, 0], [-0.76, 0.78, 0]], 0.025, 0x2b2118, 4), tube([[-0.54, 0.6, 0], [-0.48, 0.78, 0]], 0.025, 0x2b2118, 4)],
  sprout: () => [ball(0.42, 0.16, 0.36, 0x6b4630, 0, 0.1, 0), ...sprout(0, 0.16, 0, 1.6)],
  bell: () => [new THREE.Mesh(new THREE.LatheGeometry([[0, 0.17], [0.44, 0.15], [0.46, 0.2], [0.29, 0.42], [0.25, 0.7], [0.16, 0.94], [0, 0.98]].map(([x, y]) => new THREE.Vector2(x, y)), 22), soft(0xf6b92e)), ball(0.1, 0.1, 0.1, 0xa8683a, 0, 0.11, 0), ball(0.08, 0.08, 0.08, 0xffdc62, 0, 1.02, 0)],
  lantern: () => [cyl(0.32, 0.36, 0.1, 0x3a4a5a, 0, 0.05, 0, 10), cyl(0.26, 0.26, 0.52, 0xffd76a, 0, 0.36, 0, 10), cyl(0.05, 0.36, 0.2, 0x3a4a5a, 0, 0.71, 0, 10), arch(0.18, 0.03, 0x3a4a5a, 0, 0.8, 0), ...[0, 1, 2, 3].map((k) => box(0.05, 0.52, 0.05, 0x3a4a5a, Math.cos(k * 1.57 + 0.78) * 0.27, 0.36, Math.sin(k * 1.57 + 0.78) * 0.27))],
  globe: () => [ball(0.46, 0.46, 0.46, 0x4ab2ee, 0, 0.66, 0), ball(0.24, 0.2, 0.12, 0x7cc05a, -0.14, 0.78, 0.36), ball(0.15, 0.19, 0.1, 0x7cc05a, 0.2, 0.55, 0.38), ball(0.1, 0.08, 0.08, 0x7cc05a, 0.16, 0.92, 0.32), arch(0.55, 0.035, 0xf6b92e, 0, 0.66, 0, Math.PI * 1.1, -Math.PI * 0.6), cyl(0.06, 0.06, 0.14, 0xb9793a, 0, 0.13, 0, 10), cyl(0.3, 0.36, 0.08, 0xb9793a, 0, 0.04, 0, 18)],
  bowl: () => [cyl(0.46, 0.28, 0.42, 0xf4ead2, 0, 0.27, 0, 22), cyl(0.49, 0.49, 0.07, 0xe0d0a8, 0, 0.5, 0, 22), cyl(0.41, 0.41, 0.05, 0x6fae4a, 0, 0.52, 0, 20), group([cyl(0.07, 0.1, 0.72, 0xc99556, 0, 0.36, 0, 12)], 0.08, 0.46, 0.04, 0, 0, -0.5), leaf(-0.3, 0.52, 0.2, 0.7)],
  mushroom: () => [cyl(0.15, 0.2, 0.5, 0xfff1d2, 0, 0.25, 0, 14), new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), soft(0xe0483c)).translateY(0.42), cyl(0.48, 0.44, 0.06, 0xf4dfb4, 0, 0.41, 0, 20), ...([[0.1, 0.8, 0.34], [-0.26, 0.68, 0.32], [0.34, 0.6, 0.28]] as const).map(([x, y, z]) => ball(0.08, 0.08, 0.06, 0xfff6e4, x, y, z))],
  gem: () => [new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.54, 0.24, 8), mat(0x9be4f4)).translateY(0.78), new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.62, 8), mat(0x5cc6e4)).rotateX(Math.PI).translateY(-0.35)],
  snow: () => [...[0, 1, 2].map((k) => group([box(0.12, 1.16, 0.1, 0xbfe9ff, 0, 0, 0), ...[-1, 1].flatMap((e) => [-1, 1].map((f) => group([box(0.085, 0.3, 0.09, 0xeafaff, 0, 0, 0)], e * 0.11, f * 0.36, 0, 0, 0, -e * f * 0.8)))], 0, 0.62, 0, 0, 0, (k / 3) * Math.PI)), ball(0.13, 0.13, 0.1, 0xffffff, 0, 0.62, 0)],
  smoke: () => [cyl(0.44, 0.3, 0.3, 0x5a4a52, 0, 0.16, 0, 18), cyl(0.47, 0.47, 0.07, 0x7a6872, 0, 0.32, 0, 18), ball(0.16, 0.1, 0.16, 0xf4682f, -0.12, 0.36, 0.08), ball(0.14, 0.09, 0.14, 0xffb23f, 0.14, 0.36, 0.06), ball(0.2, 0.18, 0.18, 0xc9c4cc, 0.02, 0.62, 0), ball(0.25, 0.22, 0.2, 0xdad6de, -0.16, 0.88, 0), ball(0.3, 0.26, 0.22, 0xeeebf2, 0.12, 1.14, 0)],
  file: () => [group([box(0.24, 0.82, 0.08, 0xb9c6d2, 0, 0.5, 0), ...Array.from({ length: 7 }, (_, k) => group([box(0.27, 0.035, 0.1, 0x8494a4, 0, 0, 0)], 0, 0.2 + k * 0.1, 0, 0, 0, 0.35)), cyl(0.07, 0.07, 0.12, 0xf6b92e, 0, 0.05, 0, 12), cyl(0.12, 0.1, 0.42, 0xb5543a, 0, -0.2, 0, 14)], 0, 0.62, 0, 0, 0, -0.62)],
  sponge: () => [group([box(0.92, 0.36, 0.58, 0xffd23f, 0, 0, 0), box(0.92, 0.12, 0.58, 0x57b95a, 0, -0.22, 0), ...([[-0.28, 0.05], [0.02, -0.06], [0.28, 0.08], [-0.1, 0.12], [0.16, 0.12]] as const).map(([x, y]) => ball(0.05, 0.05, 0.03, 0xd99a1c, x, y, 0.29))], 0, 0.42, 0, 0, 0, 0.12), ball(0.13, 0.13, 0.1, 0xdff5ff, -0.42, 0.78, 0.1), ball(0.09, 0.09, 0.08, 0xdff5ff, -0.18, 0.92, 0.1), ball(0.07, 0.07, 0.06, 0xffffff, 0.3, 0.84, 0.1)],
  moss: () => [cyl(0.52, 0.42, 0.24, 0xb9793a, 0, 0.12, 0, 20), ...([[-0.24, 0.3, 0.24], [0.2, 0.32, 0.27], [0, 0.4, 0.28], [0.02, 0.28, 0.24], [-0.34, 0.24, 0.16], [0.38, 0.24, 0.16]] as const).map(([x, y, r], k) => ball(r, r * 0.72, r, k % 2 ? 0x7cc05a : 0x5fae48, x, y, k === 3 ? 0.24 : 0)), ball(0.07, 0.08, 0.05, 0xbfeaff, -0.12, 0.46, 0.24), ball(0.05, 0.06, 0.04, 0xbfeaff, 0.22, 0.44, 0.24)],
  knife: () => [group([slab([[-0.09, 0], [0.13, 0], [0.15, 0.5], [0.02, 0.86], [-0.09, 0.7]], 0.05, 0xdfe8ec, 0, 0.36, 0, 0.015), cyl(0.12, 0.12, 0.08, 0xf6b92e, 0.02, 0.32, 0, 14), slab([[-0.11, 0], [0.13, 0], [0.15, 0.3], [0.11, 0.58], [-0.11, 0.58]], 0.16, 0x8a5a36, 0, -0.28, 0, 0.04)], 0, 0.45, 0, 0, 0, -0.5)],
  seed: () => [group([ball(0.3, 0.44, 0.26, 0xa8683a, 0, 0.5, 0), ball(0.07, 0.15, 0.04, 0xe0a878, -0.12, 0.66, 0.22), ball(0.14, 0.09, 0.12, 0xf0d8a8, 0, 0.09, 0.03)], 0, 0, 0, 0, 0, 0.35), ...sprout(0.05, 0.86, 0, 1)],
  flame: () => [new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.3, 0.06], [0.42, 0.28], [0.34, 0.56], [0.14, 0.9], [0, 1.2]].map(([x, y]) => new THREE.Vector2(x, y)), 14), soft(0xf4682f)), new THREE.Mesh(new THREE.LatheGeometry([[0, 0.02], [0.2, 0.08], [0.26, 0.24], [0.14, 0.48], [0, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 14), soft(0xffd23f)).translateZ(0.26)],
};
OBJECTS.sleep = OBJECTS.moon;
