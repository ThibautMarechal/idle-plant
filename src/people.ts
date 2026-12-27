/** Les personnages : le jardinier, les clients de l'étal et ceux de l'histoire. Tous taillés dans la même pâte. */
import * as THREE from 'three';
import { grad, Sculpt, shade } from './sculpt';

export interface Look {
  skin?: number;
  hair?: number;
  cut?: 'court' | 'carre' | 'chignon' | 'long' | 'boucles' | 'chauve' | 'couettes';
  coat?: number;
  /** Tablier ou salopette par-dessus. */
  bib?: number;
  legs?: number;
  boots?: number;
  hat?: 'paille' | 'beret' | 'casquette' | 'aviateur' | 'marin' | 'foulard';
  hatColor?: number;
  band?: number;
  scarf?: number;
  glasses?: boolean;
  beard?: number;
  skirt?: boolean;
  /** Silhouette : largeur du corps. */
  wide?: number;
  tall?: number;
  gloves?: number;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * Un personnage debout, tourné vers +Z, haut d'environ 1,6. Les membres sont des objets à part (`userData.limbs`),
 * pour marcher, saluer ou porter quelque chose.
 */
export function buildPerson(o: Look = {}): THREE.Group {
  const g = new THREE.Group();
  const skin = o.skin ?? 0xf3c9a5, hair = o.hair ?? 0x5a3a2a, coat = o.coat ?? 0x4f8ad6, legs = o.legs ?? 0x4a5a7a, boots = o.boots ?? 0x8a5638, W = o.wide ?? 1;
  const part = (x: number, y: number, z: number, fn: (s: Sculpt) => void) => { const s = new Sculpt(); fn(s); const m = s.mesh(); const p = new THREE.Group(); p.position.set(x, y, z); p.add(m); g.add(p); return p; };
  // Jambes, articulées à la hanche.
  const leg = (e: number) => part(e * 0.115 * W, 0.5, 0, (s) => {
    s.tube([V(0, 0.02, 0), V(0, -0.2, 0.01), V(0, -0.38, 0)], 0.1, 0.082, legs, 8);
    s.lathe([[0, -0.5], [0.1, -0.5], [0.105, -0.44], [0.1, -0.3], [0.115, -0.28], [0.1, -0.26], [0, -0.26]], boots, 9);
    s.ball(0, -0.44, 0.07, 0.095, 0.068, 0.14, grad(shade(boots, -0.25), boots), 6);
  });
  const legL = leg(-1), legR = leg(1);
  // Tronc.
  const body = part(0, 0.46, 0, (s) => {
    const low = o.skirt ? 0.31 : 0.215;
    s.place(0, 0, 0, 0, 0, 0, 1, () => s.lathe([[0, -0.04], [low * W, o.skirt ? -0.18 : -0.04], [(low - 0.015) * W, 0.08], [0.215 * W, 0.24], [0.19 * W, 0.4], [0.12, 0.5], [0, 0.52]], grad(shade(coat, -0.14), shade(coat, 0.06)), 14));
    if (o.bib !== undefined) {
      s.place(0, 0.12, 0.012, 0, 0, 0, 1, () => s.lathe([[0, -0.17], [(low + 0.012) * W, -0.16], [(low + 0.002) * W, 0.02], [0.222 * W, 0.1], [0, 0.1]], o.bib!, 14));
      s.ball(0, 0.3, 0.13 * W, 0.135, 0.12, 0.08, o.bib, 7);
      for (const e of [-1, 1]) { s.tube([V(e * 0.1, 0.38, 0.18), V(e * 0.13, 0.49, 0.06), V(e * 0.09, 0.46, -0.13)], 0.022, 0.022, shade(o.bib, -0.12), 4); s.ball(e * 0.1, 0.375, 0.2, 0.02, 0.02, 0.012, 0xe8b840, 4); }
    } else for (let k = 0; k < 3; k++) s.ball(0, 0.36 - k * 0.12, (0.18 + k * 0.022) * W, 0.018, 0.018, 0.012, shade(coat, 0.45), 4);
    if (o.scarf !== undefined) {
      s.place(0, 0.5, 0, 0, 0, 0, 1, () => { for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283; s.ball(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12, 0.062, 0.05, 0.062, o.scarf!, 5); } });
      s.tube([V(0.08, 0.5, 0.15), V(0.11, 0.38, 0.22), V(0.1, 0.25, 0.23)], 0.045, 0.055, shade(o.scarf, -0.1), 6);
    }
  });
  // Bras, articulés à l'épaule.
  const arm = (e: number) => part(e * 0.2 * W, 0.88, 0, (s) => {
    s.tube([V(0, 0.01, 0), V(e * 0.07, -0.14, 0.01), V(e * 0.085, -0.3, 0.04)], 0.074, 0.058, grad(shade(coat, 0.06), shade(coat, -0.08)), 8);
    s.ball(e * 0.088, -0.35, 0.05, 0.058, 0.062, 0.058, o.gloves ?? skin, 6);
    if (o.gloves !== undefined) s.place(e * 0.086, -0.3, 0.045, 0, 0, 0, 1, () => s.lathe([[0.05, -0.02], [0.075, 0], [0.05, 0.03]], shade(o.gloves!, -0.15), 8));
  });
  const armL = arm(-1), armR = arm(1);
  // Tête, plus grande que nature.
  const head = part(0, 1.0, 0, (s) => {
    s.tube([V(0, -0.06, 0), V(0, 0.08, 0)], 0.07, 0.07, shade(skin, -0.12), 7);
    s.ball(0, 0.24, 0, 0.235, 0.245, 0.225, grad(shade(skin, -0.08), skin), 10);
    for (const e of [-1, 1]) {
      s.ball(e * 0.088, 0.25, 0.202, 0.027, 0.038, 0.02, 0x2a1c28, 6);
      s.ball(e * 0.08, 0.266, 0.22, 0.009, 0.011, 0.007, 0xffffff, 4);
      s.ball(e * 0.15, 0.175, 0.17, 0.042, 0.026, 0.02, 0xf09a8a, 5);
      s.ball(e * 0.232, 0.23, 0, 0.03, 0.05, 0.04, shade(skin, -0.06), 5);
      s.tube([V(e * 0.055, 0.318, 0.212), V(e * 0.095, 0.334, 0.2), V(e * 0.132, 0.318, 0.18)], 0.011, 0.007, shade(o.beard ?? hair, -0.2), 4);
      if (o.glasses) { const n = 12, pts = Array.from({ length: n + 1 }, (_, i) => V(e * 0.09 + Math.cos((i / n) * 6.283) * 0.062, 0.25 + Math.sin((i / n) * 6.283) * 0.058, 0.232)); s.tube(pts, 0.0085, 0.0085, 0x8a5a2a, 4); }
    }
    if (o.glasses) s.tube([V(-0.028, 0.255, 0.236), V(0.028, 0.255, 0.236)], 0.008, 0.008, 0x8a5a2a, 4);
    s.ball(0, 0.205, 0.225, 0.03, 0.027, 0.032, shade(skin, -0.07), 5);
    if (o.beard !== undefined) {
      s.ball(0, 0.09, 0.1, 0.19, 0.13, 0.13, grad(shade(o.beard, -0.12), o.beard), 8, (d) => 1 + 0.1 * Math.sin(d.x * 14) * Math.sin(d.y * 9));
      for (const e of [-1, 1]) s.place(e * 0.005, 0.16, 0.225, e * 0.4, 0.25, e * -1.45, 1, () => s.leaf({ len: 0.13, w: 0.06, shape: 'lance', thick: 0.8, bend: -0.4, paint: shade(o.beard!, 0.12), seg: 4 }));
    } else s.tube([V(-0.042, 0.142, 0.206), V(0, 0.126, 0.214), V(0.042, 0.142, 0.206)], 0.009, 0.009, 0x9a3f3a, 4);
    // Coiffure.
    const h = grad(shade(hair, -0.18), shade(hair, 0.1)), cut = o.cut ?? 'court';
    if (cut !== 'chauve') {
      s.ball(0, 0.315, -0.035, 0.252, 0.215, 0.232, h, 9);
      for (const e of [-1, 1]) s.ball(e * 0.12, 0.41, 0.115, 0.115, 0.055, 0.085, h, 6);
    } else for (const e of [-1, 1]) s.ball(e * 0.2, 0.2, -0.07, 0.06, 0.09, 0.11, h, 5);
    if (cut === 'carre') for (const e of [-1, 1]) s.ball(e * 0.2, 0.18, -0.03, 0.075, 0.18, 0.15, h, 7);
    if (cut === 'chignon') { s.ball(0, 0.56, -0.08, 0.115, 0.105, 0.115, h, 7); s.ball(0, 0.49, -0.07, 0.07, 0.03, 0.07, o.band ?? 0xe2604f, 5); }
    if (cut === 'long') s.ball(0, 0.08, -0.13, 0.225, 0.3, 0.12, h, 8);
    if (cut === 'boucles') for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 0.52 - i * 0.021; s.ball(Math.sin(a) * 0.2, y, Math.cos(a) * 0.17 - 0.06, 0.085, 0.08, 0.085, h, 5); }
    if (cut === 'couettes') for (const e of [-1, 1]) { s.ball(e * 0.27, 0.2, -0.05, 0.075, 0.15, 0.075, h, 7); s.ball(e * 0.25, 0.33, -0.05, 0.04, 0.035, 0.04, o.band ?? 0xe2604f, 5); }
    // Couvre-chef.
    const hc = o.hatColor ?? 0xf2d27a, bd = o.band ?? 0xe2604f;
    if (o.hat === 'paille') s.place(0, 0.4, -0.01, 0, -0.1, 0, 1, () => {
      s.lathe([[0.2, 0.02], [0.44, -0.03], [0.46, 0.0], [0.24, 0.05], [0.225, 0.16], [0.15, 0.21], [0, 0.22]], (t) => new THREE.Color(shade(hc, t < 0.35 ? -0.1 : 0.05)), 18);
      s.lathe([[0.2, 0.02], [0.44, -0.03], [0.2, 0.0]], shade(hc, -0.22), 18);
      s.lathe([[0.23, 0.045], [0.248, 0.05], [0.243, 0.11], [0.22, 0.11]], bd, 18);
    });
    if (o.hat === 'beret') { s.place(0.03, 0.45, -0.02, 0, 0, -0.18, 1, () => { s.ball(0, 0, 0, 0.265, 0.09, 0.25, hc, 8); s.ball(0, 0.095, 0, 0.02, 0.03, 0.02, hc, 4); }); }
    if (o.hat === 'casquette' || o.hat === 'marin') {
      s.place(0, 0.37, -0.02, 0, -0.08, 0, 1, () => s.lathe([[0.24, 0], [0.25, 0.06], [o.hat === 'marin' ? 0.29 : 0.24, 0.13], [o.hat === 'marin' ? 0.24 : 0.15, 0.2], [0, 0.21]], hc, 14));
      s.place(0, 0.375, 0.2, 0, 1.35, 0, 1, () => s.leaf({ len: 0.16, w: 0.34, shape: 'oval', thick: 0.12, bend: 0.3, paint: o.hat === 'marin' ? 0x2a3448 : shade(hc, -0.15), seg: 4 }));
      if (o.hat === 'marin') s.ball(0, 0.46, 0.24, 0.035, 0.035, 0.015, 0xe8b840, 5);
    }
    if (o.hat === 'aviateur') {
      s.ball(0, 0.32, -0.03, 0.27, 0.235, 0.25, hc, 9);
      for (const e of [-1, 1]) { s.ball(e * 0.235, 0.17, -0.01, 0.05, 0.13, 0.09, shade(hc, -0.12), 6); s.ball(e * 0.085, 0.44, 0.19, 0.078, 0.07, 0.04, 0xe8b840, 7); s.ball(e * 0.085, 0.442, 0.215, 0.056, 0.05, 0.03, 0x9fe0f2, 6); }
    }
    if (o.hat === 'foulard') { s.ball(0, 0.34, -0.03, 0.262, 0.212, 0.245, hc, 9); s.ball(0.06, 0.53, 0.09, 0.07, 0.05, 0.05, shade(hc, 0.15), 5); s.ball(-0.06, 0.53, 0.09, 0.07, 0.05, 0.05, shade(hc, 0.15), 5); }
  });
  g.scale.setScalar(o.tall ?? 1);
  g.userData.limbs = { legL, legR, armL, armR, head, body };
  return g;
}

interface Limbs { legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group; head: THREE.Group; body: THREE.Group }
/** Pose de marche. `phase` avance avec la distance parcourue ; `amount` de 0 (immobile) à 1. */
export function stride(p: THREE.Object3D, phase: number, amount: number, t = 0): void {
  const l = p.userData.limbs as Limbs | undefined;
  if (!l) return;
  const s = Math.sin(phase) * amount;
  l.legL.rotation.x = s * 0.75; l.legR.rotation.x = -s * 0.75;
  if (!p.userData.carry) { l.armL.rotation.x = -s * 0.7; l.armR.rotation.x = s * 0.7; }
  l.head.rotation.z = Math.sin(t * 1.3) * 0.03 + s * 0.04;
  l.body.rotation.y = s * 0.1;
}
/** Bras levés devant soi, pour porter un pot. */
export function carry(p: THREE.Object3D, on = true): void {
  const l = p.userData.limbs as Limbs | undefined;
  if (!l) return;
  p.userData.carry = on;
  l.armL.rotation.set(on ? -1.15 : 0, 0, on ? 0.35 : 0);
  l.armR.rotation.set(on ? -1.15 : 0, 0, on ? -0.35 : 0);
}
/** Salue de la main. */
export function wave(p: THREE.Object3D, k = 1): void {
  const l = p.userData.limbs as Limbs | undefined;
  if (l) l.armR.rotation.set(0, 0, 2.5 * k);
}

/** Les visages de l'histoire. */
export const CAST: Record<'jardinier' | 'melisse' | 'ama' | 'basile' | 'odile', Look> = {
  jardinier: { coat: 0xf6efdc, bib: 0x4a86c8, legs: 0x4a86c8, boots: 0xe0a03a, hair: 0xb5623a, cut: 'court', hat: 'paille', band: 0xe2604f, gloves: 0x7fbf6a },
  melisse: { coat: 0x7a5aa0, skirt: true, legs: 0x5a4a6a, boots: 0x6a4a3a, hair: 0xe8e4ea, cut: 'chignon', glasses: true, scarf: 0xf2b84a, skin: 0xe8b890, band: 0x4f9a90, wide: 1.06, tall: 0.94 },
  ama: { coat: 0xe07a3a, legs: 0x6a5040, boots: 0x4a3a3a, hair: 0x2a1c22, cut: 'boucles', hat: 'aviateur', hatColor: 0x8a5a3a, scarf: 0xf6efdc, skin: 0x8a5a3e, tall: 1.03 },
  basile: { coat: 0x2f4f7a, legs: 0x3a4258, boots: 0xe0b03a, hair: 0xf0ece6, cut: 'chauve', beard: 0xf4f0ea, hat: 'marin', hatColor: 0xf6f2ea, skin: 0xf0b894, wide: 1.2, tall: 1.06 },
  odile: { coat: 0xd8604a, bib: 0xe8d8b8, skirt: true, legs: 0x5a4a5a, boots: 0x9a5a3a, hair: 0xc8743a, cut: 'couettes', hat: 'foulard', hatColor: 0x4fa89a, skin: 0xf6d0b4, tall: 0.96 },
};

const COATS = [0xe2574c, 0x4f8ad6, 0xf2b441, 0x8a6fd0, 0x3f9d6b, 0xe58ab0, 0x5fa7a0, 0xd8804a];
const SKINS = [0xf3c9a5, 0xd9a47a, 0xa8714a, 0xf7dcc0, 0x7a4e36];
const HAIRS = [0x3a2a26, 0x8a5f3c, 0xd9b25a, 0xb8b0b4, 0xb5452e, 0x2a2430];
const CUTS: NonNullable<Look['cut']>[] = ['court', 'carre', 'chignon', 'long', 'boucles', 'couettes'];
/** Un passant au hasard. */
export function passerby(rnd: () => number = Math.random): Look {
  const p = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const old = rnd() < 0.2, coat = p(COATS);
  return {
    coat, skin: p(SKINS), hair: old ? 0xe6e2e6 : p(HAIRS), cut: p(CUTS), legs: p([0x4a5a7a, 0x6a5a4a, 0x3a4258, 0x7a6a8a]), boots: p([0x8a5638, 0x4a3a3a, 0xd8604a]), skirt: rnd() < 0.4, wide: 0.95 + rnd() * 0.22, tall: 0.92 + rnd() * 0.16,
    glasses: rnd() < 0.25, beard: rnd() < 0.15 ? p(HAIRS) : undefined, scarf: rnd() < 0.35 ? p(COATS) : undefined, bib: rnd() < 0.12 ? 0xf6efdc : undefined,
    hat: rnd() < 0.45 ? p(['beret', 'casquette', 'paille', 'foulard'] as const as unknown as NonNullable<Look['hat']>[]) : undefined, hatColor: p([0xe2574c, 0x4fa89a, 0xf2d27a, 0x5a6ab0]), band: p(COATS),
  };
}
