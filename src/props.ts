/** Briques de décor : volumes simples aux couleurs du style, et quelques accessoires de jardin réutilisés partout. */
import * as THREE from 'three';
import { grad, Sculpt, shade } from './sculpt';
import { cloudMat, mat, soft, styleCss } from './styles';

export function box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
export function cyl(rTop: number, rBot: number, h: number, color: number, x: number, y: number, z: number, seg = 14, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), soft(color));
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
export function ball(rx: number, ry: number, rz: number, color: number, x: number, y: number, z: number, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), soft(color));
  m.scale.set(rx, ry, rz);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
/** Arc de cercle en fer rond, dans le plan XY, ouvert vers le bas. */
export function arch(r: number, thick: number, color: number, x: number, y: number, z: number, arc = Math.PI, from = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, thick, 5, 14, arc), soft(color));
  m.rotation.z = from;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}
/** Une vitre légère, et ses reflets en biais comme on les dessine en bande dessinée. */
export function pane(w: number, h: number, x: number, y: number, z: number, glints: [number, number][] = [], fog = 0): THREE.Object3D[] {
  const gm = new THREE.MeshBasicMaterial({ color: fog ? 0xffffff : 0xd8f4ff, transparent: true, opacity: fog || 0.13, depthWrite: false });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gm);
  g.position.set(x, y, z);
  g.userData.raw = true;
  const out: THREE.Object3D[] = [g];
  for (const [gx, k] of glints) {
    const s = new THREE.Shape();
    const gw = 0.13 * k, gh = h * 0.62 * k, sl = 0.42 * k;
    s.moveTo(0, 0); s.lineTo(gw, 0); s.lineTo(gw + sl, gh); s.lineTo(sl, gh); s.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false }));
    m.position.set(x + gx, y - gh / 2, z + 0.01);
    m.userData.raw = true;
    out.push(m);
  }
  return out;
}

/** Liane feuillue qui suit des points. `flower` : couleur de ses fleurs, s'il y en a. */
export function vine(pts: THREE.Vector3[], leaf: number, size: number, opts: { flower?: number; every?: number; seed?: number; shape?: 'ovate' | 'heart' } = {}): THREE.Mesh {
  const s = new Sculpt(), curve = new THREE.CatmullRomCurve3(pts), len = curve.getLength(), n = Math.max(4, Math.round(len / (opts.every ?? 0.11)));
  s.tube(curve.getPoints(Math.max(6, Math.round(len * 5))), 0.022, 0.01, 0x6f7a44, 4);
  let seed = opts.seed ?? 3;
  const rnd = () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < n; i++) {
    const p = curve.getPoint((i + 0.5) / n), k = size * (0.65 + 0.6 * rnd()), v = (rnd() - 0.5) * 0.25, a = rnd() * 6.28;
    s.place(p.x, p.y, p.z, Math.cos(a) * 1.3, 1.5 + rnd() * 0.9, (rnd() - 0.5) * 1.6, 1, () => s.leaf({ len: k, w: k * 0.75, shape: opts.shape === 'heart' ? 'spoon' : 'ovate', bend: 0.4, paint: grad(shade(leaf, v - 0.12), shade(leaf, v + 0.16)), seg: 3 }));
    if (opts.flower !== undefined && i % 3 === 0) s.place(p.x, p.y - 0.02, p.z + 0.05, 0, 1.2, 0, 1, () => { for (let j = 0; j < 5; j++) s.place(0, 0, 0, j * 1.256, 1.1, 0, 1, () => s.leaf({ len: size * 0.45, w: size * 0.36, shape: 'spoon', paint: grad(shade(opts.flower!, -0.1), shade(opts.flower!, 0.25)), seg: 2, thick: 0.3 })); s.ball(0, 0.02, 0, size * 0.1, size * 0.1, size * 0.1, 0xf6d04a, 3); });
  }
  return s.mesh();
}

/** Un arbre de bande dessinée : tronc courbe et boules de feuillage. */
export function tree(x: number, z: number, h: number, leaf: number, seed = 1, blossom?: number): THREE.Mesh {
  const s = new Sculpt();
  const r = (k: number) => { const v = Math.sin(seed * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); };
  s.place(x, 0, z, seed, 0, 0, h, () => {
    s.tube([new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0.03, 0.22, 0.02), new THREE.Vector3(-0.01, 0.5, 0)], 0.075, 0.045, grad(0x7a5640, 0x9a7050), 7);
    for (const e of [-1, 1]) s.tube([new THREE.Vector3(0.01, 0.34, 0), new THREE.Vector3(e * 0.1, 0.46, 0.03), new THREE.Vector3(e * 0.2, 0.58, 0.02)], 0.035, 0.02, 0x8a6248, 5);
    const spots = [[0, 0.78, 0, 0.27], [0.22, 0.62, 0.08, 0.2], [-0.23, 0.64, 0.02, 0.21], [0.05, 0.62, -0.2, 0.2], [-0.04, 0.6, 0.2, 0.19], [0.13, 0.9, 0.05, 0.16]];
    spots.forEach(([a, b, c, q], i) => {
      const p = r(i) * 6;
      s.ball(a, b, c, q, q * 0.86, q, grad(shade(leaf, -0.2), shade(leaf, 0.12)), 8, (d) => 1 + 0.1 * Math.sin(d.x * 8 + p) * Math.cos(d.z * 7 + p) + 0.05 * Math.sin(d.y * 12 + p));
      if (blossom) for (let k = 0; k < 9; k++) { const t = k * 2.4 + p, y = 0.9 - k * 0.17, w = Math.sqrt(Math.max(0, 1 - y * y)); s.ball(a + Math.cos(t) * w * q, b + y * q * 0.86, c + Math.sin(t) * w * q, 0.028, 0.028, 0.028, blossom, 3); }
    });
  });
  return s.mesh();
}

/** Massif : touffes de feuilles et fleurs au ras du sol. */
export function tuft(x: number, z: number, k: number, leaf: number, flower: number | undefined, seed = 1): THREE.Mesh {
  const s = new Sculpt();
  const r = (i: number) => { const v = Math.sin(seed * 91.7 + i * 47.3) * 9173.1; return v - Math.floor(v); };
  s.place(x, 0, z, seed, 0, 0, k, () => {
    for (let i = 0; i < 12; i++) s.place(0, 0, 0, i * 2.4, 0.2 + r(i) * 0.7, 0, 1, () => s.leaf({ len: 0.5 + r(i + 20) * 0.35, w: 0.1, shape: 'lance', bend: 0.6, paint: grad(shade(leaf, -0.15), shade(leaf, 0.15)), seg: 4 }));
    if (flower !== undefined) for (let i = 0; i < 6; i++) {
      const a = i * 1.1 + r(i), R = 0.2 + r(i + 5) * 0.2, h = 0.55 + r(i + 9) * 0.3, p = new THREE.Vector3(Math.sin(a) * R, h, Math.cos(a) * R);
      s.tube([new THREE.Vector3(0, 0, 0), p], 0.012, 0.01, shade(leaf, -0.05), 3);
      s.place(p.x, p.y, p.z, a, 0.4, 0, 1, () => { for (let j = 0; j < 6; j++) s.place(0, 0, 0, j * 1.047, 1.2, 0, 1, () => s.leaf({ len: 0.13, w: 0.1, shape: 'spoon', paint: flower, seg: 2, thick: 0.3 })); s.ball(0, 0.02, 0, 0.045, 0.04, 0.045, 0xf6d04a, 3); });
    }
  });
  return s.mesh();
}

/** Un nuage dodu, à base plate. */
export function cloud(k: number, seed: number): THREE.Mesh {
  const s = new Sculpt();
  const n = 5 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 2 - 1, r = (0.62 - 0.32 * t * t) * (0.9 + 0.25 * Math.sin(seed * 3 + i * 5));
    s.ball(t * 1.45 * k, r * 0.45 * k, Math.sin(i * 7 + seed) * 0.2 * k, r * k, r * 0.8 * k, r * 0.8 * k, grad(0xd9e2fa, 0xffffff), 8);
  }
  const m = s.mesh(false);
  m.receiveShadow = false;
  m.material = cloudMat();
  return m;
}

/** Terres cuites empilées. */
export function potStack(x: number, y: number, z: number, n: number, k = 1): THREE.Object3D[] {
  return Array.from({ length: n }, (_, i) => [cyl(0.17 * k, 0.12 * k, 0.2 * k, 0xc9714a, x, y + (0.1 + i * 0.075) * k, z, 12), cyl(0.19 * k, 0.19 * k, 0.05 * k, 0xdb8558, x, y + (0.2 + i * 0.075) * k, z, 12)]).flat();
}
export function sack(x: number, z: number, color: number, k = 1, rot = 0): THREE.Group {
  const g = new THREE.Group();
  g.add(ball(0.3 * k, 0.34 * k, 0.24 * k, color, 0, 0.3 * k, 0), ball(0.15 * k, 0.07 * k, 0.12 * k, shade(color, -0.1), 0, 0.62 * k, 0), cyl(0.1 * k, 0.17 * k, 0.12 * k, shade(color, 0.12), 0, 0.7 * k, 0, 8));
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  return g;
}
export function crate(x: number, y: number, z: number, w: number, h: number, d: number, rot = 0): THREE.Group {
  const g = new THREE.Group();
  g.add(box(w * 0.94, h * 0.94, d * 0.94, 0x9a6a44, 0, h / 2, 0));
  for (let k = 0; k < 3; k++) g.add(box(w, h * 0.27, d, 0xc4935c, 0, h * (0.17 + k * 0.33), 0));
  for (const e of [-1, 1]) g.add(box(0.07, h, d * 1.03, 0xa9794f, e * (w / 2 - 0.05), h / 2, 0));
  g.position.set(x, y, z);
  g.rotation.y = rot;
  return g;
}
export function wateringCan(x: number, y: number, z: number, rot: number, color = 0x4aa0c8): THREE.Group {
  const can = new THREE.Group();
  const spout = cyl(0.028, 0.045, 0.46, color, 0.3, 0.26, 0, 8);
  spout.rotation.z = -0.9;
  const rose = cyl(0.085, 0.04, 0.09, 0xe8b84a, 0.5, 0.42, 0, 10);
  rose.rotation.z = -0.9;
  can.add(cyl(0.18, 0.22, 0.32, color, 0, 0.16, 0, 14), cyl(0.19, 0.19, 0.03, shade(color, 0.2), 0, 0.32, 0, 14), cyl(0.222, 0.222, 0.04, shade(color, -0.2), 0, 0.03, 0, 14), spout, rose, arch(0.15, 0.02, shade(color, -0.15), -0.12, 0.3, 0, Math.PI * 1.1, 0.4));
  can.position.set(x, y, z);
  can.rotation.y = rot;
  return can;
}
export function lantern(x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.11, 0.13, 0.05, 0x3a4a5a, 0, 0.03, 0, 8), cyl(0.09, 0.09, 0.2, 0xffe08a, 0, 0.15, 0, 8, false), cyl(0.02, 0.13, 0.1, 0x3a4a5a, 0, 0.3, 0, 8), arch(0.07, 0.012, 0x3a4a5a, 0, 0.36, 0));
  g.position.set(x, y, z);
  return g;
}
/** Bocal de verre plein de graines. */
export function jar(x: number, y: number, z: number, color: number, k = 1): THREE.Object3D[] {
  return [cyl(0.085 * k, 0.085 * k, 0.17 * k, color, x, y + 0.09 * k, z, 10), cyl(0.086 * k, 0.086 * k, 0.05 * k, 0xe8f6fa, x, y + 0.2 * k, z, 10), cyl(0.07 * k, 0.07 * k, 0.05 * k, 0xc79a62, x, y + 0.25 * k, z, 10)];
}

/** Toile peinte (motif dessiné au trait) posée sur une surface plane. */
export function painted(geo: THREE.BufferGeometry, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, material: (t: THREE.Texture) => THREE.Material): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  if (c) draw(c);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(geo, material(tex));
  m.userData.raw = true;
  m.receiveShadow = true;
  return m;
}
export const css = styleCss;
