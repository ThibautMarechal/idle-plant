/**
 * Petit atelier de sculpture : feuilles, pétales, tiges et volumes, fondus en un seul modèle coloré par sommet.
 * Une plante entière ne coûte ainsi qu'un objet à dessiner, contour encré compris.
 */
import * as THREE from 'three';
import { inkColor, paintMat } from './styles';

/** Couleur d'un sommet : fixe, ou dégradée de la base (0) à la pointe (1), avec la distance à la nervure (0..1). */
export type Paint = number | ((t: number, side: number) => THREE.Color);

export interface LeafSpec {
  len: number;
  w: number;
  /** Silhouette. */
  shape?: 'oval' | 'ovate' | 'spoon' | 'lance' | 'strap' | 'spike' | 'petal';
  /** Courbure de la nervure, en radians, vers l'extérieur (positif : retombe). */
  bend?: number;
  /** Creux de la feuille : relève ses bords. */
  fold?: number;
  /** Épaisseur, en part de la largeur. */
  thick?: number;
  paint: Paint;
  /** Nombre de sections. */
  seg?: number;
  /** Ondulation des bords. */
  wave?: number;
}

const PROFILE: Record<NonNullable<LeafSpec['shape']>, (t: number) => number> = {
  oval: (t) => Math.pow(Math.sin(Math.PI * t), 0.75),
  ovate: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85),
  spoon: (t) => 0.22 * (1 - t) + Math.pow(Math.sin(Math.PI * Math.pow(t, 1.7)), 0.7),
  lance: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 1.1),
  strap: (t) => Math.min(1, 0.55 + t * 1.6) * Math.pow(Math.max(0, 1 - Math.pow(t, 5)), 0.6),
  spike: (t) => Math.pow(1 - t, 0.85),
  petal: (t) => 0.3 * (1 - t) + Math.pow(Math.sin(Math.PI * Math.pow(t, 1.35)), 0.6),
};

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler();
const Y = new THREE.Vector3(0, 1, 0);

/** Éclaircit (k > 0) ou assombrit (k < 0) une couleur. */
export function shade(hex: number, k: number): number {
  const c = new THREE.Color(hex);
  return (k > 0 ? c.lerp(new THREE.Color(0xffffff), k) : c.lerp(new THREE.Color(0x10204a), -k)).getHex();
}
export function mix(a: number, b: number, k: number): number {
  return new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
}
/** Dégradé de la base vers la pointe, avec une nervure plus claire si `rib` est donné. */
export function grad(base: number, tip: number, rib?: number): (t: number, side: number) => THREE.Color {
  const a = inkColor(base), b = inkColor(tip), r = rib === undefined ? null : inkColor(rib), out = new THREE.Color();
  return (t, side) => { out.copy(a).lerp(b, t); if (r && side < 0.1) out.lerp(r, 0.75); return out; };
}

export class Sculpt {
  private pos: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  private at = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];

  get size(): number { return this.idx.length / 3; }

  /** Dessine dans un repère déplacé, tourné (degrés de liberté YXZ) et mis à l'échelle. */
  place(x: number, y: number, z: number, ry: number, rx: number, rz: number, k: number, fn: () => void): void {
    this.stack.push(this.at.clone());
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.setScalar(k));
    this.at.multiply(_m);
    fn();
    this.at = this.stack.pop()!;
  }
  /** Place un repère dont l'axe Y suit `dir`. */
  along(p: THREE.Vector3, dir: THREE.Vector3, spin: number, fn: () => void): void {
    this.stack.push(this.at.clone());
    _q.setFromUnitVectors(Y, dir.clone().normalize());
    _m.compose(p, _q, _s.setScalar(1));
    this.at.multiply(_m).multiply(new THREE.Matrix4().makeRotationY(spin));
    fn();
    this.at = this.stack.pop()!;
  }

  private vert(x: number, y: number, z: number, c: THREE.Color): number {
    _v.set(x, y, z).applyMatrix4(this.at);
    this.pos.push(_v.x, _v.y, _v.z);
    this.col.push(c.r, c.g, c.b);
    return this.pos.length / 3 - 1;
  }
  private color(p: Paint, t: number, side: number): THREE.Color {
    return typeof p === 'number' ? inkColor(p) : p(t, side);
  }

  /** Une feuille pleine : elle pousse vers +Y et se penche vers +Z, sa face vers -Z. Fermée, elle prend bien le contour. */
  leaf(o: LeafSpec): void {
    const n = o.seg ?? 5, prof = PROFILE[o.shape ?? 'oval'], bend = o.bend ?? 0, th = (o.thick ?? 0.16) * o.w, fold = o.fold ?? 0.25;
    let y = 0, z = 0;
    const rings: number[][] = [];
    const root = this.vert(0, 0, 0, this.color(o.paint, 0, 0));
    for (let i = 1; i < n; i++) {
      const t = i / n, a = bend * (t - 0.5 / n);
      y += (Math.cos(a) * o.len) / n; z += (Math.sin(a) * o.len) / n;
      const w = Math.max(0.02, prof(t)) * o.w * 0.5, nx = -Math.cos(a), ny = Math.sin(a);
      const f = fold * w + (o.wave ? Math.sin(t * 14) * o.wave * w : 0), f2 = fold * w - (o.wave ? Math.sin(t * 14 + 1) * o.wave * w : 0);
      const ce = this.color(o.paint, t, 1).clone(), cm = this.color(o.paint, t, 0).clone(), hh = th * 0.5 * (0.4 + 0.6 * prof(t));
      rings.push([
        this.vert(-w, y + ny * f, z + nx * f, ce),
        this.vert(0, y + ny * hh, z + nx * hh, cm),
        this.vert(w, y + ny * f2, z + nx * f2, ce),
        this.vert(0, y - ny * hh, z - nx * hh, cm),
      ]);
    }
    const a = bend;
    y += (Math.cos(a) * o.len) / n; z += (Math.sin(a) * o.len) / n;
    const tip = this.vert(0, y, z, this.color(o.paint, 1, 0));
    const first = rings[0], last = rings[rings.length - 1];
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      this.idx.push(root, first[k], first[k2], tip, last[k2], last[k]);
      for (let i = 0; i + 1 < rings.length; i++) {
        const A = rings[i], B = rings[i + 1];
        this.idx.push(A[k], B[k], B[k2], A[k], B[k2], A[k2]);
      }
    }
  }

  /**
   * Un limbe découpé d'après son contour : `r(a)` donne le rayon pour chaque angle (0 vers la pointe, +Y).
   * Sert aux feuilles rondes, en cœur, trouées ou étoilées. La face regarde -Z, les bords retombent de `cup`.
   */
  blade(size: number, r: (a: number) => number, paint: Paint, n = 20, cup = 0.12, thick = 0.05): void {
    const c0 = this.vert(0, 0, -thick * size, this.color(paint, 0, 0));
    const c1 = this.vert(0, 0, thick * size, this.color(paint, 0, 1));
    const mid: number[] = [], back: number[] = [], rim: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, R = r(a) * size, x = Math.sin(a), y = Math.cos(a), vein = Math.abs(x) < 0.16 ? 0 : 0.5;
      const cm = this.color(paint, 0.5, vein).clone();
      mid.push(this.vert(x * R * 0.55, y * R * 0.55, -thick * size * 0.8 + cup * size * 0.2, cm));
      back.push(this.vert(x * R * 0.55, y * R * 0.55, thick * size * 0.6 + cup * size * 0.2, cm));
      rim.push(this.vert(x * R, y * R, cup * size, this.color(paint, 1, 1).clone()));
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.idx.push(c0, mid[i], mid[j], mid[i], rim[i], rim[j], mid[i], rim[j], mid[j]);
      this.idx.push(c1, back[j], back[i], back[i], rim[j], rim[i], back[i], back[j], rim[j]);
    }
  }

  /** Une tige qui suit des points, de `r0` à `r1` de rayon. */
  tube(pts: THREE.Vector3[], r0: number, r1: number, paint: Paint, sides = 5): void {
    const rings: number[][] = [];
    const t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
    pts.forEach((p, i) => {
      t.copy(pts[Math.min(pts.length - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
      u.set(1, 0, 0).addScaledVector(t, -t.x);
      if (u.lengthSq() < 0.01) u.set(0, 0, 1).addScaledVector(t, -t.z);
      u.normalize(); w.crossVectors(t, u);
      const k = i / (pts.length - 1), r = r0 + (r1 - r0) * k, c = this.color(paint, k, 1).clone(), ring: number[] = [];
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2, cu = Math.cos(a) * r, cw = Math.sin(a) * r;
        ring.push(this.vert(p.x + u.x * cu + w.x * cw, p.y + u.y * cu + w.y * cw, p.z + u.z * cu + w.z * cw, c));
      }
      rings.push(ring);
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let s = 0; s < sides; s++) {
      const s2 = (s + 1) % sides, A = rings[i], B = rings[i + 1];
      this.idx.push(A[s], A[s2], B[s2], A[s], B[s2], B[s]);
    }
    const p = pts[pts.length - 1], cap = this.vert(p.x, p.y, p.z, this.color(paint, 1, 1)), L = rings[rings.length - 1];
    for (let s = 0; s < sides; s++) this.idx.push(cap, L[s], L[(s + 1) % sides]);
  }

  /** Jupe dentelée de sapin : pointe en `y1`, bord en dents de scie autour de `y0`. */
  skirt(y0: number, y1: number, r: number, n: number, top: Paint, under: number): void {
    const apex = this.vert(0, y1, 0, this.color(top, 1, 1)), below = this.vert(0, y0 + (y1 - y0) * 0.3, 0, inkColor(under)), mid: number[] = [], rim: number[] = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2, out = i % 2 ? 0.74 : 1, x = Math.sin(a), z = Math.cos(a);
      mid.push(this.vert(x * r * 0.52, y0 + (y1 - y0) * 0.52, z * r * 0.52, this.color(top, 0.55, 1)));
      rim.push(this.vert(x * r * out, y0 + (i % 2 ? 0.16 : 0) * (y1 - y0), z * r * out, this.color(top, 0, 1)));
    }
    for (let i = 0; i < n * 2; i++) { const j = (i + 1) % (n * 2); this.idx.push(apex, mid[i], mid[j], mid[i], rim[i], rim[j], mid[i], rim[j], mid[j], below, rim[j], rim[i]); }
  }

  /** Volume de révolution : liste de [rayon, hauteur] du bas vers le haut. */
  lathe(prof: [number, number][], paint: Paint, sides = 10): void {
    const n = prof.length;
    const rings = prof.map(([r, y], i) => {
      const c = this.color(paint, i / (n - 1), 1).clone();
      if (r < 1e-4) return [this.vert(0, y, 0, c)];
      return Array.from({ length: sides }, (_, s) => { const a = (s / sides) * Math.PI * 2; return this.vert(Math.sin(a) * r, y, Math.cos(a) * r, c); });
    });
    for (let i = 0; i + 1 < n; i++) for (let s = 0; s < sides; s++) {
      const s2 = (s + 1) % sides, A = rings[i], B = rings[i + 1];
      if (A.length === 1) this.idx.push(A[0], B[s2], B[s]);
      else if (B.length === 1) this.idx.push(A[s], A[s2], B[0]);
      else this.idx.push(A[s], A[s2], B[s2], A[s], B[s2], B[s]);
    }
  }

  /** Une boule, étirée et éventuellement bosselée. `bump(direction)` renvoie un facteur de rayon. */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, paint: Paint, detail = 6, bump?: (d: THREE.Vector3) => number): void {
    const H = detail, W = Math.round(detail * 1.6), d = new THREE.Vector3(), rows: number[][] = [];
    for (let i = 0; i <= H; i++) {
      const th = (i / H) * Math.PI, row: number[] = [];
      const c = this.color(paint, 1 - i / H, 1).clone();
      for (let j = 0; j < (i === 0 || i === H ? 1 : W); j++) {
        const ph = (j / W) * Math.PI * 2;
        d.set(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
        const b = bump ? bump(d) : 1;
        row.push(this.vert(x + d.x * rx * b, y + d.y * ry * b, z + d.z * rz * b, c));
      }
      rows.push(row);
    }
    for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
      const j2 = (j + 1) % W, A = rows[i], B = rows[i + 1];
      if (i === 0) this.idx.push(A[0], B[j2], B[j]);
      else if (i === H - 1) this.idx.push(A[j], A[j2], B[0]);
      else this.idx.push(A[j], A[j2], B[j2], A[j], B[j2], B[j]);
    }
  }

  /** Fond le tout en un modèle. */
  mesh(shadow = true): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, paintMat());
    m.castShadow = shadow;
    m.receiveShadow = true;
    // Déjà lissé et soudé : `finish` n'a rien à y faire.
    m.userData.raw = true;
    m.userData.own = true;
    return m;
  }
}
