/**
 * Les fleurs, sculptées pétale par pétale. Chacune est dessinée dans un repère dont l'axe Y sort de la tige.
 * `q` : ouverture, de 0 (bouton) à 1 (pleine fleur).
 */
import * as THREE from 'three';
import { grad, mix, shade } from './sculpt';
import type { LeafSpec, Paint, Sculpt } from './sculpt';

export type FlowerKind =
  | 'daisy' | 'sun' | 'cup' | 'double' | 'trumpet' | 'gentian' | 'umbel' | 'cross' | 'lips' | 'nasturtium' | 'five' | 'ray' | 'eight' | 'pansy' | 'star' | 'cluster' | 'spike' | 'orchid' | 'slipper' | 'ghost'
  | 'iris' | 'crocus' | 'bells' | 'spathe' | 'bird' | 'claw' | 'jade' | 'wide' | 'passion' | 'poppy' | 'fuchsia' | 'cotton' | 'berry'
  | 'bell' | 'thyrse' | 'wildrose' | 'protea' | 'lotus' | 'monkey' | 'dance' | 'bract' | 'edel' | 'pompon' | 'candle' | 'queen' | 'dot' | 'hood' | 'cosmos' | 'flame' | 'dahlia' | 'zinnia' | 'crosse' | 'trumpets';

const Y = Math.PI * 2;
const GREEN = 0x6fa04f;

/** Couronne de pétales. `tilt` : 0 dressés, 1,57 à plat, plus : renversés. */
function ring(s: Sculpt, n: number, tilt: number, leaf: LeafSpec, y = 0, r = 0, turn = 0): void {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Y;
    s.place(Math.sin(a) * r, y, Math.cos(a) * r, a, tilt, 0, 1, () => s.leaf(leaf));
  }
}
function heart(s: Sculpt, r: number, color: number, y = 0, flat = 0.6): void {
  s.ball(0, y, 0, r, r * flat, r, grad(shade(color, -0.25), shade(color, 0.12)), 4);
}
const petal = (len: number, w: number, paint: Paint, more: Partial<LeafSpec> = {}): LeafSpec => ({ len, w, paint, shape: 'petal', seg: 4, thick: 0.14, fold: 0.18, ...more });

export function drawFlower(s: Sculpt, kind: FlowerKind, z: number, color: number, center: number, q: number, rnd: number): void {
  const lo = shade(color, -0.22), hi = shade(color, 0.2);
  const pet = grad(mix(color, center, 0.35), hi), plain = grad(lo, hi);
  const clustered = kind === 'cluster' || kind === 'lips' || kind === 'umbel' || kind === 'spike' || kind === 'bells' || kind === 'bell' || kind === 'thyrse' || kind === 'crosse' || kind === 'candle' || kind === 'berry' || kind === 'dance' || kind === 'jade' || kind === 'claw' || kind === 'dot' || kind === 'trumpets';
  if (q < 1 && !clustered) {
    // Bouton : une goutte de couleur serrée dans ses sépales.
    const k = z * (0.18 + 0.2 * q);
    s.ball(0, k * 1.1, 0, k, k * 1.6, k, grad(GREEN, q > 0.25 ? color : GREEN), 5);
    ring(s, 4, 0.25, { len: k * 1.8, w: k * 0.9, paint: GREEN, shape: 'lance', seg: 3 }, 0, k * 0.4);
    return;
  }
  const k = z * (q < 1 ? 0.35 + 0.4 * q : 1);
  switch (kind) {
    case 'daisy':
      ring(s, 12, 1.25, petal(z, z * 0.36, pet));
      heart(s, z * 0.3, center, z * 0.06);
      break;
    case 'sun':
      ring(s, 16, 1.35, petal(z, z * 0.3, plain, { shape: 'lance' }));
      ring(s, 16, 1.05, petal(z * 0.85, z * 0.28, plain, { shape: 'lance' }), z * 0.04, 0, Y / 32);
      heart(s, z * 0.52, center, z * 0.03, 0.35);
      heart(s, z * 0.3, shade(center, -0.35), z * 0.13, 0.35);
      break;
    case 'cup':
      ring(s, 3, 0.3, petal(z * 1.25, z * 0.95, grad(shade(color, 0.35), color), { bend: -0.55, fold: 0.45, shape: 'oval', seg: 5 }), 0, z * 0.16);
      ring(s, 3, 0.2, petal(z * 1.25, z * 0.95, grad(center, hi), { bend: -0.45, fold: 0.45, shape: 'oval', seg: 5 }), 0, z * 0.1, Y / 6);
      break;
    case 'flame': {
      // Tulipe « cassée » : six pièces blanches, des flammes rouges qui montent du pied jusqu'au bord.
      const white = new THREE.Color(0xfffaf2), red = new THREE.Color(center), fire: Paint = (t, side) => (side < 0.12 || Math.sin(side * 11 + 1.2) > 0.35 + 0.5 * Math.abs(t - 0.6) ? red : white);
      ring(s, 3, 0.3, petal(z * 1.25, z * 0.95, fire, { bend: -0.55, fold: 0.45, shape: 'oval', seg: 8 }), 0, z * 0.16);
      ring(s, 3, 0.2, petal(z * 1.25, z * 0.95, fire, { bend: -0.45, fold: 0.45, shape: 'oval', seg: 8 }), 0, z * 0.1, Y / 6);
      break;
    }
    case 'double': {
      const layers = [[9, 1.4, 1], [8, 1.02, 0.86], [6, 0.66, 0.7], [5, 0.34, 0.52]];
      layers.forEach(([n, t, l], i) => ring(s, n, t, petal(z * l, z * l * 0.62, grad(shade(color, -0.3 + i * 0.05), shade(color, 0.05 + i * 0.07)), { bend: -0.5, fold: 0.35 }), i * z * 0.05, 0, i * 0.5));
      heart(s, z * 0.14, center, z * 0.3, 1);
      break;
    }
    case 'lotus':
      ring(s, 9, 1.15, petal(z, z * 0.5, grad(shade(color, 0.5), color), { bend: -0.5, fold: 0.4, shape: 'ovate' }));
      ring(s, 8, 0.7, petal(z * 0.9, z * 0.46, grad(shade(color, 0.6), color), { bend: -0.45, fold: 0.4, shape: 'ovate' }), z * 0.03, 0, 0.4);
      ring(s, 6, 0.35, petal(z * 0.75, z * 0.4, grad(shade(color, 0.7), color), { bend: -0.3, fold: 0.4, shape: 'ovate' }), z * 0.05, 0, 0.2);
      s.place(0, z * 0.05, 0, 0, 0, 0, z, () => s.lathe([[0, 0], [0.1, 0.02], [0.22, 0.3], [0.2, 0.34], [0, 0.34]], 0xf2d04a, 8));
      break;
    case 'protea':
      ring(s, 12, 0.95, petal(z, z * 0.32, grad(shade(color, 0.3), color), { shape: 'lance', bend: -0.5 }));
      ring(s, 11, 0.6, petal(z * 0.95, z * 0.3, grad(shade(color, 0.4), lo), { shape: 'lance', bend: -0.4 }), z * 0.03, 0, 0.3);
      s.place(0, 0, 0, 0, 0, 0, z, () => s.lathe([[0, 0], [0.26, 0.1], [0.3, 0.36], [0.17, 0.62], [0, 0.74]], grad(0xf6e2d8, 0xd87890), 9));
      break;
    case 'trumpet':
      ring(s, 5, 1.05, petal(z, z * 0.95, grad(center, color), { bend: 0.5, shape: 'spoon', wave: 0.12, seg: 5 }));
      s.tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, z * 0.5, z * 0.05), new THREE.Vector3(0, z * 0.95, z * 0.18)], z * 0.05, z * 0.04, 0xf8e08a, 4);
      s.ball(0, z * 0.97, z * 0.19, z * 0.09, z * 0.09, z * 0.09, 0xf6c23a, 4);
      break;
    case 'gentian':
      // Gentiane : un long tube bleu dressé, cinq lobes courts, et les étamines au fond, jamais dehors.
      s.lathe([[z * 0.12, -z * 0.5], [z * 0.2, 0], [z * 0.34, z * 0.5], [z * 0.46, z * 0.85], [z * 0.38, z * 0.82], [z * 0.2, z * 0.3], [0, z * 0.1]], (t) => new THREE.Color(t < 0.2 ? shade(color, -0.25) : t < 0.62 ? color : center), 10);
      ring(s, 5, 0.75, petal(z * 0.55, z * 0.62, grad(color, hi), { shape: 'lance', bend: 0.4 }), z * 0.78, z * 0.36);
      ring(s, 4, 0.2, { len: z * 0.7, w: z * 0.2, paint: GREEN, shape: 'lance', seg: 3 }, -z * 0.5, z * 0.12);
      break;
    case 'nasturtium':
      // Capucine : deux pétales en haut, trois en bas au pied frangé, et l'éperon de nectar derrière.
      for (const [a, len, w] of [[-0.42, 1, 0.9], [0.42, 1, 0.9], [Math.PI, 0.86, 0.62], [Math.PI - 0.95, 0.86, 0.62], [Math.PI + 0.95, 0.86, 0.62]] as const) s.place(Math.sin(a) * z * 0.12, 0, -Math.cos(a) * z * 0.12, Math.PI - a, 1.1, 0, 1, () => s.leaf(petal(z * len, z * w, grad(center, color), { shape: 'spoon', bend: 0.35, wave: 0.14, seg: 5 })));
      s.ball(0, z * 0.08, 0, z * 0.14, z * 0.08, z * 0.14, 0x8a2a14, 4);
      s.tube([new THREE.Vector3(0, 0, -z * 0.05), new THREE.Vector3(0, -z * 0.5, -z * 0.25), new THREE.Vector3(0, -z * 1.0, -z * 0.2)], z * 0.13, z * 0.03, grad(color, 0xf6c23a), 5);
      break;
    // Un vrai capitule : trois rangs de languettes à plat, et le cœur jaune bien visible.
    case 'ray':
      for (const [n, t, l, q] of [[12, 1.42, 1, 0], [11, 1.2, 0.84, 0.26], [9, 0.98, 0.66, 0.5]] as const) ring(s, n, t, petal(z * l, z * 0.34, grad(shade(color, -0.12 + q * 0.2), shade(color, 0.04 + q * 0.2)), { shape: 'spoon', bend: -0.2 }), z * q * 0.16, 0, q);
      heart(s, z * 0.32, center, z * 0.22, 0.75);
      break;
    case 'eight':
      ring(s, 8, 1.35, petal(z, z * 0.52, pet, { shape: 'spoon' }));
      heart(s, z * 0.24, center, z * 0.05);
      break;
    case 'cosmos':
      // Huit languettes larges, au bout carré, presque jointives.
      ring(s, 8, 1.38, petal(z, z * 0.62, grad(shade(color, -0.25), shade(color, 0.16)), { shape: 'spoon', bend: -0.12, fold: 0.25, seg: 5 }));
      heart(s, z * 0.22, center, z * 0.06, 0.8);
      break;
    case 'dahlia':
      // Dahlia simple : de larges languettes en deux rangs et un gros cœur jaune.
      ring(s, 8, 1.45, petal(z, z * 0.66, grad(shade(color, -0.3), shade(color, -0.08)), { shape: 'ovate', bend: -0.15 }), 0, 0, 0.39);
      ring(s, 8, 1.3, petal(z * 0.96, z * 0.64, grad(shade(color, -0.12), shade(color, 0.14)), { shape: 'ovate', bend: -0.2 }), z * 0.03);
      heart(s, z * 0.27, center, z * 0.1, 0.8);
      break;
    case 'zinnia':
      // Zinnia : des étages de languettes courtes et raides, et un cône sombre couronné d'étoiles jaunes.
      for (const [n, t, l, y, q] of [[13, 1.55, 1, 0, 0], [12, 1.4, 0.86, 0.09, 0.24], [11, 1.22, 0.7, 0.18, 0.1], [9, 1.0, 0.52, 0.27, 0.3]] as const) ring(s, n, t, petal(z * l, z * 0.36, grad(shade(color, -0.25 + y), shade(color, -0.02 + y * 0.8)), { shape: 'spoon', bend: 0.05, thick: 0.22, seg: 3 }), z * y, 0, q);
      heart(s, z * 0.2, 0x8a3a2a, z * 0.36, 1.1);
      for (let i = 0; i < 8; i++) s.ball(Math.sin(i * 0.785) * z * 0.2, z * 0.44, Math.cos(i * 0.785) * z * 0.2, z * 0.06, z * 0.06, z * 0.06, center, 3);
      break;
    case 'five':
      ring(s, 5, 1.2, petal(z, z * 0.78, pet, { shape: 'spoon' }));
      heart(s, z * 0.2, center, z * 0.05);
      break;
    case 'wildrose':
      // Rose ancienne : cinq pétales en cœur, et une foule d'étamines.
      ring(s, 5, 1.12, petal(z, z * 1.02, grad(mix(color, 0xfff0d8, 0.5), color), { shape: 'spoon', bend: -0.35, fold: 0.2, wave: 0.08, seg: 5 }));
      heart(s, z * 0.13, 0xd8d06a, z * 0.1, 0.9);
      ring(s, 12, 0.85, { len: z * 0.36, w: z * 0.075, paint: grad(0xf6e08a, center), shape: 'spoon', seg: 2 }, z * 0.03);
      break;
    case 'poppy':
      ring(s, 2, 0.95, petal(z, z * 1.35, pet, { bend: -0.6, fold: 0.4, wave: 0.1, shape: 'oval' }));
      ring(s, 2, 0.8, petal(z * 0.95, z * 1.3, pet, { bend: -0.55, fold: 0.4, wave: 0.1, shape: 'oval' }), z * 0.02, 0, Y / 4);
      heart(s, z * 0.2, center, z * 0.1, 0.9);
      ring(s, 7, 0.7, { len: z * 0.36, w: z * 0.07, paint: 0xf6c84a, shape: 'spoon', seg: 3 });
      break;
    case 'pansy': {
      // Le masque : une tache presque noire qui couvre la moitié des trois pétales du bas.
      const ink = new THREE.Color(0x2a1036), plain2 = (c: number) => grad(c, c), mask = (c: number): Paint => { const p = new THREE.Color(c); return (t) => (t < 0.58 ? ink : p); };
      for (const [a, l, c] of [[Math.PI - 0.55, 1, lo], [Math.PI + 0.55, 1, lo], [Math.PI / 2 + 0.1, 0.9, color], [-Math.PI / 2 - 0.1, 0.9, color], [0, 1.05, hi]] as const) {
        s.place(0, a === 0 ? z * 0.08 : l * z * 0.03, 0, a, 1.35, 0, 1, () => s.leaf(petal(z * l, z * 1.05, a === Math.PI - 0.55 || a === Math.PI + 0.55 ? plain2(c) : mask(c), { shape: 'spoon', seg: 7 })));
      }
      heart(s, z * 0.14, center, z * 0.12, 0.8);
      break;
    }
    case 'star':
      ring(s, 9, 1.05, petal(z, z * 0.3, grad(shade(color, 0.3), color), { shape: 'strap', bend: 0.35 }));
      ring(s, 7, 0.6, petal(z * 0.8, z * 0.28, plain, { shape: 'strap', bend: 0.2 }), z * 0.03, 0, 0.3);
      heart(s, z * 0.13, center, z * 0.1, 1.3);
      break;
    case 'wide':
      ring(s, 6, 1.35, petal(z, z * 0.62, grad(lo, hi, shade(color, 0.45)), { shape: 'ovate', wave: 0.08, seg: 5 }));
      ring(s, 8, 0.75, { len: z * 0.32, w: z * 0.07, paint: center, shape: 'spoon', seg: 3 }, z * 0.03);
      break;
    case 'passion':
      ring(s, 10, 1.4, petal(z, z * 0.36, grad(0xf6f4ff, shade(color, 0.55)), { shape: 'strap' }));
      ring(s, 22, 1.2, { len: z * 0.62, w: z * 0.055, paint: (t) => new THREE.Color(t < 0.35 ? 0x4a1a5a : t < 0.55 ? 0xffffff : 0x4a68d8), shape: 'strap', seg: 4 }, z * 0.05);
      s.tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, z * 0.4, 0)], z * 0.06, z * 0.05, 0xd8e08a, 5);
      ring(s, 5, 1.5, { len: z * 0.24, w: z * 0.12, paint: 0xf2d24a, shape: 'spoon', seg: 3 }, z * 0.32);
      ring(s, 3, 1.1, { len: z * 0.24, w: z * 0.09, paint: 0x5a2a5a, shape: 'spoon', seg: 3 }, z * 0.42);
      break;
    case 'umbel':
      // Ombelle : des rayons partis du même point, et un plateau de fleurs minuscules.
      for (let i = 0; i < 19; i++) {
        const u = Math.sqrt((i + 0.3) / 19), a = i * 2.39996, x = Math.sin(a) * u * k * 1.15, y = k * (0.95 - 0.22 * u * u), h = Math.cos(a) * u * k * 1.15;
        s.tube([new THREE.Vector3(0, -k * 0.1, 0), new THREE.Vector3(x, y, h)], k * 0.022, k * 0.016, GREEN, 3);
        for (let j = 0; j < 4; j++) { const b = j * 1.57 + i, r = j ? k * 0.1 : 0; s.ball(x + Math.sin(b) * r, y + k * 0.03, h + Math.cos(b) * r, k * 0.075, k * 0.055, k * 0.075, j % 2 ? color : hi, 3); }
      }
      break;
    case 'cross':
      // Clématite de Jackman : quatre larges sépales à plat, un pinceau d'étamines claires.
      ring(s, 4, 1.35, petal(z * 1.05, z * 0.95, grad(lo, hi), { shape: 'oval', seg: 5, wave: 0.08 }));
      for (let i = 0; i < 9; i++) s.place(0, 0, 0, i * 2.4, 0.25 + (i % 3) * 0.2, 0, 1, () => s.leaf({ len: z * 0.42, w: z * 0.09, paint: center, shape: 'spike', seg: 2 }));
      break;
    case 'lips':
    case 'cluster':
      // Boule serrée de petites fleurs : hortensia, rhododendron, verveine…
      s.ball(0, k * 0.52, 0, k * 0.6, k * 0.5, k * 0.6, grad(mix(lo, GREEN, 0.65), shade(lo, -0.18)), 5);
      for (let i = 0, n = z < 0.16 ? 13 : 32; i < n; i++) {
        const y = 1 - (i / n) * 1.45, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4 + rnd * 6, d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        s.along(d.clone().multiplyScalar(k * (i % 2 ? 0.68 : 0.6)).add(new THREE.Vector3(0, k * 0.5, 0)), d, i, () => {
          if (q < 1) s.ball(0, 0, 0, k * 0.13, k * 0.13, k * 0.13, color, 3);
          else {
            // Une petite fleur découpée d'une pièce : quatre lobes ronds, ou deux lèvres dont celle du bas est la plus large.
            const lobes = kind === 'lips' ? (t: number) => (Math.cos(t) < 0 ? 0.72 + 0.28 * Math.abs(Math.cos(1.5 * (t - Math.PI))) : 0.3 + 0.35 * Math.cos(t) ** 2) : (t: number) => 0.26 + 0.74 * Math.abs(Math.cos(2 * t)) ** 0.8;
            s.place(0, z * 0.05, 0, 0, 1.45, 0, 1, () => s.blade(z * (z < 0.16 ? 0.4 : 0.29), lobes, i % 3 ? plain : grad(color, shade(color, 0.4)), 16, -0.12));
            s.ball(0, z * 0.04, 0, z * 0.05, z * 0.05, z * 0.05, center, 3);
          }
        });
      }
      break;
    case 'crosse': {
      // Myosotis : une tige qui se déroule comme une crosse de fougère. Les fleurs ouvertes suivent la courbe, les boutons attendent au creux.
      const p = (t: number) => { const a = t * 5.2, r = k * 0.62 * (1 - 0.72 * t); return new THREE.Vector3(0, k * 1.1 + Math.sin(a) * r - (1 - t) * k * 0.2, k * 0.62 - Math.cos(a) * r - k * 0.5); };
      s.tube([new THREE.Vector3(0, 0, 0), ...[0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.85, 1].map(p)], k * 0.05, k * 0.03, GREEN, 4);
      for (let i = 0; i < 11; i++) {
        const t = i / 10, at = p(t), c = p(1), d = at.clone().sub(c).setX((i % 2 ? 1 : -1) * k * 0.3).normalize();
        s.along(at, d, i, () => {
          if (i > 6 || q < 1) { s.ball(0, k * 0.05, 0, k * 0.09, k * 0.13, k * 0.09, grad(GREEN, mix(color, 0xf0a8c8, 0.5)), 3); return; }
          s.place(0, z * 0.1, 0, 0, 0, 0, 1, () => { for (let j = 0; j < 5; j++) s.place(0, 0, 0, (j / 5) * Y, 1.4, 0, 1, () => s.leaf({ len: z * 0.34, w: z * 0.32, shape: 'spoon', paint: plain, seg: 3, thick: 0.1 })); s.ball(0, z * 0.03, 0, z * 0.07, z * 0.05, z * 0.07, center, 3); });
        });
      }
      break;
    }
    case 'pompon':
      for (let i = 0; i < 26; i++) {
        const y = 1 - (i / 26) * 1.9, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        s.along(new THREE.Vector3(0, z * 0.55, 0).addScaledVector(d, z * 0.1), d, i, () => s.leaf({ len: z * 0.62, w: z * 0.24, paint: grad(lo, hi), shape: 'lance', seg: 3 }));
      }
      break;
    case 'spike': {
      // Épi : des verticilles de petites fleurs le long de la tige.
      const n = z < 0.2 ? 6 : 8, h = k * 1.5;
      s.tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h, 0)], k * 0.05, k * 0.03, GREEN, 4);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), w = k * (0.34 - 0.2 * t);
        ring(s, 4, 0.9 - t * 0.5, { len: w, w: w * 0.9, paint: grad(lo, i % 2 ? hi : color), shape: 'spoon', seg: 3, thick: 0.4 }, h * (0.14 + 0.82 * t), k * 0.03, i * 0.6);
      }
      break;
    }
    case 'thyrse':
      // Lilas : une grappe de grappes, large en bas et pointue en haut, toute de petites fleurs à quatre lobes.
      s.lathe([[0, -k * 0.05], [k * 0.4, k * 0.12], [k * 0.44, k * 0.4], [k * 0.26, k * 1.05], [0, k * 1.55]], grad(shade(lo, -0.1), lo), 8);
      for (let i = 0; i < 34; i++) {
        const t = i / 33, a = i * 2.39996 + rnd * 6, r = k * (0.47 - 0.42 * t * t) * (t < 0.08 ? 0.8 : 1), d = new THREE.Vector3(Math.cos(a), 0.25 + t * 0.9, Math.sin(a)).normalize();
        s.along(new THREE.Vector3(Math.cos(a) * r, k * (0.02 + 1.52 * t), Math.sin(a) * r), d, i, () => {
          if (q < 1) { s.ball(0, 0, 0, k * 0.08, k * 0.1, k * 0.08, color, 3); return; }
          s.place(0, 0, 0, 0, 1.45, 0, 1, () => s.blade(k * (0.2 - 0.07 * t), (x) => 0.3 + 0.7 * Math.abs(Math.cos(2 * x)) ** 0.8, i % 3 ? plain : grad(color, shade(color, 0.4)), 16, -0.12));
        });
      }
      break;
    case 'candle':
      // Hampe d'aloès, d'agave : fleurs tubulaires qui pendent autour de la tige.
      for (let i = 0; i < 18; i++) {
        const t = i / 18, w = k * (0.4 - 0.26 * t);
        s.place(0, k * 1.7 * t, 0, i * 2.4, 2.35 - t * 1.6, 0, 1, () => s.leaf({ len: w, w: w * 0.36, paint: grad(color, t > 0.6 ? shade(color, -0.1) : mix(color, center, 0.6)), shape: 'strap', seg: 3, thick: 0.6 }));
      }
      s.tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, k * 1.75, 0)], k * 0.05, k * 0.03, shade(color, -0.25), 4);
      break;
    case 'orchid':
      // Trois sépales, deux grands pétales, un labelle : la fleur regarde vers l'avant.
      for (const a of [Math.PI, 0.95, -0.95]) s.place(0, 0, 0, a, 1.38, 0, 1, () => s.leaf(petal(z * 0.92, z * 0.5, pet, { shape: 'oval' })));
      for (const a of [Math.PI / 2 + 0.35, -Math.PI / 2 - 0.35]) s.place(0, z * 0.05, 0, a, 1.3, 0, 1, () => s.leaf(petal(z, z * 0.95, grad(mix(color, center, 0.2), hi), { shape: 'spoon', seg: 5 })));
      s.place(0, z * 0.08, 0, 0, 0.75, 0, 1, () => s.leaf(petal(z * 0.62, z * 0.46, grad(0xf6d86a, center), { shape: 'spoon', bend: 0.9, thick: 0.4 })));
      heart(s, z * 0.11, shade(center, 0.4), z * 0.14, 1);
      break;
    case 'dance':
      // Danseuse : une jupe jaune, un petit corsage tacheté.
      if (q < 1) { s.ball(0, 0, 0, k * 0.3, k * 0.4, k * 0.3, color, 4); break; }
      s.place(0, 0, 0, 0, 1.2, 0, 1, () => s.leaf(petal(z, z * 1.5, grad(color, hi), { shape: 'spoon', wave: 0.15, seg: 5 })));
      for (const a of [2.2, -2.2, Math.PI]) s.place(0, 0, 0, a, 1.35, 0, 1, () => s.leaf(petal(z * 0.5, z * 0.22, grad(center, color), { shape: 'lance' })));
      heart(s, z * 0.13, center, z * 0.05, 1);
      break;
    case 'slipper':
      s.place(0, 0, 0, Math.PI, 1.0, 0, 1, () => s.leaf(petal(z * 1.05, z * 0.95, grad(shade(center, 0.3), 0xf4f6d8), { shape: 'ovate', seg: 5 })));
      for (const a of [Math.PI / 2 + 0.15, -Math.PI / 2 - 0.15]) s.place(0, 0, 0, a, 1.5, 0, 1, () => s.leaf(petal(z * 1.25, z * 0.3, grad(color, center), { shape: 'strap', bend: 0.5, wave: 0.12, seg: 6 })));
      s.ball(0, z * 0.12, z * 0.32, z * 0.34, z * 0.4, z * 0.44, grad(center, shade(color, 0.15)), 6);
      heart(s, z * 0.14, 0xf2e27a, z * 0.3, 0.8);
      break;
    case 'ghost':
      for (const a of [Math.PI, 1.9, -1.9]) s.place(0, 0, 0, a, 1.35, 0, 1, () => s.leaf(petal(z * 0.7, z * 0.2, plain, { shape: 'lance' })));
      s.place(0, 0, 0, 0, 1.05, 0, 1, () => s.leaf(petal(z * 0.7, z * 0.55, plain, { shape: 'spoon' })));
      for (const e of [-1, 1]) s.place(e * z * 0.12, 0, z * 0.45, e * 0.35, 1.3, 0, 1, () => s.leaf({ len: z * 1.5, w: z * 0.17, paint: plain, shape: 'spike', bend: 1.6, seg: 7 }));
      break;
    case 'monkey':
      // Dracula : trois sépales à longue queue et un petit visage au milieu.
      for (const a of [Math.PI, 1.05, -1.05]) {
        s.place(0, 0, 0, a, 1.3, 0, 1, () => { s.leaf(petal(z * 0.8, z * 0.85, grad(shade(color, 0.55), color), { shape: 'ovate', seg: 5 })); });
        s.place(Math.sin(a) * z * 0.7, z * 0.18, Math.cos(a) * z * 0.7, a, 1.2, 0, 1, () => s.leaf({ len: z * 0.8, w: z * 0.09, paint: lo, shape: 'spike', bend: 0.9 }));
      }
      s.ball(0, z * 0.14, 0, z * 0.2, z * 0.12, z * 0.2, 0xf6d8b8, 5);
      for (const e of [-1, 1]) s.ball(e * z * 0.08, z * 0.24, -z * 0.04, z * 0.04, z * 0.04, z * 0.04, 0x2a1420, 3);
      s.ball(0, z * 0.2, z * 0.13, z * 0.11, z * 0.08, z * 0.09, 0xf2a88a, 4);
      break;
    case 'iris':
      ring(s, 3, 0.25, petal(z * 1.1, z * 0.8, plain, { shape: 'spoon', bend: -0.5, wave: 0.1, seg: 5 }));
      ring(s, 3, 0.75, petal(z * 1.3, z * 0.75, grad(center, lo), { shape: 'spoon', bend: 1.9, wave: 0.1, seg: 6 }), 0, 0, Y / 6);
      break;
    case 'crocus':
      ring(s, 3, 0.5, petal(z * 1.2, z * 0.6, grad(shade(color, 0.4), color), { bend: -0.4, fold: 0.4, shape: 'ovate' }));
      ring(s, 3, 0.35, petal(z * 1.15, z * 0.55, grad(shade(color, 0.4), hi), { bend: -0.3, fold: 0.4, shape: 'ovate' }), 0, 0, Y / 6);
      ring(s, 3, 0.35, { len: z, w: z * 0.1, paint: center, shape: 'strap', bend: 0.6, seg: 4 });
      break;
    case 'bell':
      // Une seule clochette, pendue à sa petite queue.
      s.tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, z * 0.12, z * 0.35), new THREE.Vector3(0, -z * 0.3, z * 0.55)], z * 0.07, z * 0.05, GREEN, 3);
      s.place(0, -z * 0.35, z * 0.55, 0, 0, 0, k * 1.05, () => {
        s.lathe([[0.6, -0.86], [0.46, -0.72], [0.52, -0.4], [0.36, -0.08], [0, 0.04]], grad(hi, color), 8);
        s.lathe([[0, -0.6], [0.42, -0.68], [0.6, -0.86]], center === color ? shade(color, -0.25) : mix(center, shade(color, -0.2), 0.5), 8);
      });
      break;
    case 'bells':
      // Clochettes de muguet, d'un seul côté de la tige.
      for (let i = 0; i < 6; i++) {
        const y = -i * k * 0.34, e = i % 2 ? 1 : -1;
        s.place(e * k * 0.16, y + k * 0.1, k * 0.14, 0, 0, e * 0.25, k * (0.42 - 0.035 * (5 - i) * 0.4), () => {
          s.lathe([[0.42, -0.62], [0.36, -0.5], [0.46, -0.22], [0.3, 0.05], [0, 0.12]], grad(hi, color), 7);
          s.lathe([[0, -0.5], [0.34, -0.55], [0.42, -0.62]], shade(color, -0.25), 7);
        });
      }
      break;
    case 'trumpets':
      // Freesia, gentiane : cloches évasées, dressées en éventail.
      for (let i = 0; i < 5; i++) {
        const o = q < 1 ? 0.5 : 1 - i * 0.13;
        s.place(0, i * k * 0.2, i * k * 0.22, i % 2 ? 0.35 : -0.35, 0.25 + i * 0.22, 0, k * o, () => {
          s.lathe([[0.05, 0], [0.16, 0.3], [0.2, 0.55]], grad(center, color), 6);
          if (q >= 1 && i < 4) ring(s, 5, 0.6, petal(0.55, 0.42, plain, { shape: 'spoon', seg: 3 }), 0.45, 0.13);
        });
      }
      break;
    case 'spathe':
      s.place(0, -z * 0.1, 0, Math.PI, 0.55, 0, 1, () => s.blade(z, (a) => { const c = Math.cos(a); return 0.72 + 0.35 * Math.pow(Math.max(0, c), 4) - 0.28 * Math.pow(Math.max(0, -c), 8); }, grad(shade(color, 0.12), color), 22, 0.12, 0.04));
      s.tube([new THREE.Vector3(0, -z * 0.35, z * 0.1), new THREE.Vector3(0, z * 0.1, z * 0.3), new THREE.Vector3(0, z * 0.6, z * 0.42)], z * 0.1, z * 0.06, grad(center, shade(center, 0.4)), 6);
      break;
    case 'hood':
      // Arum titan : une immense collerette plissée autour d'un cierge jaune.
      s.lathe([[0.1 * z, 0], [0.3 * z, 0.18 * z], [0.36 * z, 0.42 * z], [0.55 * z, 0.72 * z], [0.86 * z, 0.86 * z], [0.8 * z, 0.84 * z], [0.5 * z, 0.66 * z], [0.28 * z, 0.4 * z], [0, 0.3 * z]], (t) => new THREE.Color(t < 0.42 ? 0x7f9a5a : t < 0.6 ? color : shade(color, -0.2)), 16);
      s.lathe([[0.16 * z, 0.3 * z], [0.2 * z, 0.8 * z], [0.15 * z, 1.5 * z], [0.08 * z, 2.0 * z], [0, 2.12 * z]], grad(0xcfae4a, 0xf6e08a), 9);
      break;
    case 'bird':
      s.place(0, 0, 0, 0, 1.35, 0, 1, () => s.leaf({ len: z * 1.7, w: z * 0.34, paint: grad(0x4f8f56, 0xc8586a), shape: 'spike', thick: 1, fold: 0.3 }));
      // Les pièces orange se dressent en crête ; la flèche bleue part vers l'avant, à l'écart.
      for (let i = 0; i < 4; i++) s.place((i % 2 ? 1 : -1) * z * 0.05, z * 0.06, z * (0.1 + i * 0.14), 0, -0.42 + i * 0.27, 0, 1, () => s.leaf({ len: z * (1.3 - i * 0.06), w: z * 0.32, fold: -0.25, paint: grad(shade(color, -0.1), hi), shape: 'lance' }));
      for (const [e, l] of [[0.78, 1.25], [0.98, 1.05]]) s.place(0, z * 0.1, z * 0.42, 0, e, 0, 1, () => s.leaf({ len: z * l, w: z * 0.3, paint: grad(0x2a3aa8, 0x4a6af0), shape: 'lance', thick: 0.6 }));
      break;
    case 'claw':
      // Héliconia : bractées en pinces, de part et d'autre de la hampe.
      s.tube([new THREE.Vector3(0, -k * 0.2, 0), new THREE.Vector3(0, k * 1.9, 0)], k * 0.07, k * 0.04, color, 5);
      for (let i = 0; i < 6; i++) s.place(0, k * (0.05 + i * 0.3), 0, i % 2 ? 1.57 : -1.57, 0.95 - i * 0.08, 0, 1, () => s.leaf({ len: k * (0.95 - i * 0.09), w: k * 0.42, paint: grad(color, i % 2 ? 0xf6c23a : 0xf2d86a), shape: 'spike', bend: -0.5, fold: 0.7, thick: 0.5 }));
      break;
    case 'jade':
      // Longue grappe de griffes turquoise qui retombe.
      for (let i = 0; i < 24; i++) {
        const t = i / 24;
        s.place(0, -k * 2.1 * t, 0, i * 2.4, 1.5, 0, 1, () => s.leaf({ len: k * (0.62 - 0.4 * t), w: k * 0.2, paint: grad(lo, hi), shape: 'lance', bend: -1.7, thick: 0.6 }));
      }
      break;
    case 'fuchsia':
      s.place(0, 0, 0, 0, Math.PI, 0, 1, () => {
        s.lathe([[0.05 * z, 0], [0.12 * z, 0.2 * z], [0.1 * z, 0.5 * z]], color, 6);
        ring(s, 4, 0.95, petal(z * 0.75, z * 0.26, grad(color, hi), { shape: 'lance', bend: 0.9 }), z * 0.45);
        s.lathe([[0.1 * z, 0.45 * z], [0.32 * z, 0.62 * z], [0.3 * z, 0.92 * z], [0, 0.86 * z]], grad(center, shade(center, 0.2)), 7);
        for (let i = 0; i < 4; i++) s.tube([new THREE.Vector3(0, z * 0.8, 0), new THREE.Vector3((i - 1.5) * z * 0.08, z * 1.35, 0)], z * 0.02, z * 0.02, 0xf6b0d0, 3);
      });
      break;
    case 'cotton':
      s.ball(0, z * 0.45, 0, z * 0.5, z * 0.62, z * 0.5, grad(shade(color, -0.12), 0xffffff), 6, (d) => 1 + 0.16 * Math.sin(d.x * 9 + rnd * 9) * Math.sin(d.y * 8) + 0.1 * Math.sin(d.z * 11));
      break;
    case 'berry':
      s.ball(0, -k * 0.5, 0, k * 0.5, k * 0.56, k * 0.5, grad(lo, hi), 5);
      break;
    case 'dot':
      s.ball(0, k * 0.4, 0, k * 0.5, k * 0.5, k * 0.5, grad(lo, hi), 4);
      break;
    case 'bract':
      ring(s, 3, 0.75, petal(z, z * 0.85, grad(shade(color, 0.12), color, lo), { shape: 'ovate', seg: 4, bend: 0.3 }));
      ring(s, 3, 0.2, { len: z * 0.6, w: z * 0.1, paint: grad(color, center), shape: 'spoon', seg: 3 });
      break;
    case 'edel':
      ring(s, 9, 1.3, petal(z, z * 0.32, grad(0xe8ead8, 0xffffff), { shape: 'lance', thick: 0.35 }));
      ring(s, 6, 1.15, petal(z * 0.66, z * 0.28, grad(0xe8ead8, 0xffffff), { shape: 'lance', thick: 0.35 }), z * 0.05, 0, 0.35);
      for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? z * 0.2 : 0; s.ball(Math.sin(a) * r, z * 0.12, Math.cos(a) * r, z * 0.12, z * 0.1, z * 0.12, center, 3); }
      break;
    case 'queen':
      ring(s, 12, 1.5, petal(z, z * 0.13, grad(0xd8c86a, 0xf0e2a0), { shape: 'strap', bend: 0.6 }));
      ring(s, 10, 0.95, petal(z, z * 0.36, grad(shade(color, -0.06), 0xffffff), { shape: 'lance', bend: 0.25 }));
      ring(s, 8, 0.55, petal(z * 0.92, z * 0.36, grad(shade(color, -0.06), 0xffffff), { shape: 'lance', bend: 0.1 }), 0, 0, 0.3);
      ring(s, 8, 0.35, { len: z * 0.5, w: z * 0.05, paint: 0xf2d86a, shape: 'spoon', seg: 3 });
      break;
  }
}
