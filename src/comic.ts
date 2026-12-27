/** Les planches de l'histoire : chaque case est une petite scène 3D photographiée avec le trait du jeu, puis mise en page. */
import * as THREE from 'three';
import { SPECIES_BY_ID } from './data';
import { plantOf } from './flora';
import { develop } from './icons';
import { at, buildBalloon } from './pavilion';
import { buildHouse } from './planet';
import { buildPlant } from './plants3d';
import { buildPerson, carry, CAST, stride, wave } from './people';
import { cloud, lantern } from './props';
import { grad, Sculpt, shade } from './sculpt';
import { cloudMat, finish, paintMat, soft } from './styles';
import { PEOPLE } from './story';
import type { Page, Panel, Stage } from './story';
import { $, esc } from './uikit';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Flora = Parameters<typeof plantOf>[0];
/** Chaque paysage : ciel haut et bas, sol, et ce qui y pousse (sorte, nombre, taille, distance mini). */
interface Land { sky: [number, number]; ground: number; grow: [Flora, number, number, number][]; tint?: [number, number] }
const LANDS: Record<Exclude<Stage, 'serre' | 'planete'>, Land> = {
  foret: { sky: [0x7fc8e8, 0xe6f4d8], ground: 0x8fc27a, grow: [['sapin', 16, 1.7, 3.2], ['buisson', 6, 1, 2.4], ['champignon', 5, 0.8, 1.5], ['herbe', 16, 1, 0.9], ['fleur', 8, 1, 1.1]] },
  marais: { sky: [0x8ac4c8, 0xdcefd8], ground: 0x6fa98a, grow: [['saule', 9, 1.3, 3.6], ['roseau', 18, 1.1, 1.5], ['herbe', 14, 1.2, 1], ['buisson', 4, 0.9, 2.6]] },
  dunes: { sky: [0x7cc4ee, 0xfde8bc], ground: 0xe9d3a0, grow: [['cactus', 8, 1.2, 3], ['rocher', 7, 0.9, 2.2], ['palmier', 3, 1.3, 4.5], ['herbe', 6, 0.8, 1.4]] },
  jungle: { sky: [0x6fc6c0, 0xd8f0b8], ground: 0x4fb060, grow: [['feuillu', 9, 1.7, 3.6], ['palmier', 7, 1.5, 3], ['buisson', 10, 1.2, 2], ['herbe', 14, 1.5, 1], ['fleur', 8, 1.3, 1.2]], tint: [0x2f9a4a, 0.12] },
  mangrove: { sky: [0x7fb8c4, 0xcfe8d8], ground: 0x3f9488, grow: [['saule', 11, 1.4, 3], ['roseau', 16, 1.2, 1.4], ['herbe', 10, 1.4, 1.1]], tint: [0x2f8a7a, 0.18] },
  volcan: { sky: [0xe88a5a, 0xfbd8a0], ground: 0x6a5a58, grow: [['rocher', 14, 1, 1.9], ['menhir', 4, 0.9, 4.5]], tint: [0x3c3436, 0.72] },
  taiga: { sky: [0xa8cfe8, 0xf0f4f2], ground: 0xdfe8ec, grow: [['sapin', 20, 1.9, 3], ['rocher', 5, 0.8, 2.4], ['buisson', 4, 0.8, 2.4]], tint: [0xdfeaf0, 0.28] },
  toundra: { sky: [0x9fb8d8, 0xf6e4d0], ground: 0xc4c8a4, grow: [['rocher', 10, 0.8, 2], ['herbe', 18, 1.1, 0.9], ['souche', 2, 1, 3], ['fleur', 7, 0.9, 1.2]], tint: [0xd9d8b8, 0.4] },
  cimes: { sky: [0x6fa8e0, 0xe4eefa], ground: 0xf4f8fb, grow: [['glace', 7, 1.3, 4], ['rocher', 9, 1.1, 2.6], ['sapin', 4, 1.2, 4.5]], tint: [0xffffff, 0.6] },
};
const _a = new THREE.Color(), _b = new THREE.Color();
const mixHex = (a: number, b: number, k: number) => _a.setHex(a).lerp(_b.setHex(b), k).getHex();
/** Hasard reproductible : une case est toujours dessinée pareil. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/** Fond dégradé, peint sur l'intérieur d'une grande boule. */
function backdrop(top: number, low: number): THREE.Mesh {
  const g = new THREE.SphereGeometry(60, 16, 24), p = g.getAttribute('position'), col: number[] = [], a = new THREE.Color(top), b = new THREE.Color(low), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const t = Math.max(0, Math.min(1, p.getY(i) / 60 * 2.2 + 0.12)); c.copy(b).lerp(a, t); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false });
  m.userData.outlineParameters = { visible: false };
  const o = new THREE.Mesh(g, m);
  o.userData.raw = true;
  o.renderOrder = -1;
  return o;
}
function mist(k: number, seed: number, night: boolean): THREE.Mesh {
  const c = cloud(k, seed);
  if (night) c.material = paintMat(); else c.material = cloudMat();
  return c;
}

const EXTRAS: Record<Exclude<NonNullable<Panel['extra']>[number], never>, (night: boolean) => THREE.Object3D> = {
  ballon: () => { const b = buildBalloon(); b.scale.setScalar(0.95); b.position.set(2.0, 1.75, -4.2); return b; },
  phare: (night) => {
    const s = new Sculpt();
    s.ball(0, -0.3, 0, 1.6, 0.8, 1.4, grad(0x7f8f86, 0xa8b4a6), 8);
    for (let i = 0; i < 5; i++) s.place(0, 0.3 + i * 0.75, 0, 0, 0, 0, 1, () => s.lathe([[0.72 - i * 0.07, 0], [0.65 - i * 0.07, 0.75]], i % 2 ? 0xfaf4e8 : 0xe2504a, 16));
    s.place(0, 4.05, 0, 0, 0, 0, 1, () => { s.lathe([[0.2, 0], [0.62, 0], [0.62, 0.12], [0.3, 0.12]], 0x4a4258, 16); s.lathe([[0.3, 0.12], [0.3, 0.62]], night ? 0xfff0a0 : 0xbfe9f2, 12); s.lathe([[0.42, 0.62], [0.3, 0.8], [0, 1.0]], 0xe2504a, 16); s.ball(0, 1.05, 0, 0.07, 0.07, 0.07, 0xe8b840, 6); });
    s.place(0, 0.35, 0.7, 0, 0, 0, 1, () => s.leaf({ len: 0.75, w: 0.42, shape: 'oval', thick: 0.1, paint: 0x4a86c8, seg: 5 }));
    const g = new THREE.Group();
    g.add(s.mesh());
    if (night) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 1.5, 9, 14, 1, true).rotateZ(Math.PI / 2).translate(-4.5, 0, 0), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = 4.4; beam.rotation.y = 0.35; beam.rotation.z = 0.06;
      g.add(beam);
    }
    g.position.set(2.1, 0, -4.6);
    return g;
  },
  four: () => {
    const s = new Sculpt();
    s.ball(0, 0.35, 0, 0.95, 1.0, 0.9, grad(0xb8644a, 0xe08a60), 12);
    s.lathe([[0.22, 1.2], [0.18, 1.75], [0.25, 1.8], [0, 1.78]], 0xa85a40, 12);
    s.ball(0, 0.4, 0.78, 0.34, 0.38, 0.2, 0x5a2a30, 9);
    s.ball(0, 0.32, 0.88, 0.24, 0.24, 0.14, 0xffb040, 8);
    for (const [x, z, k, c] of [[-1.2, 0.5, 1, 0xd9825a], [-1.55, 0.15, 1.25, 0x4fa89a], [1.25, 0.45, 0.9, 0xf2b84a]] as const) s.place(x, 0, z, 0, 0, 0, k, () => s.lathe([[0, 0], [0.16, 0], [0.24, 0.32], [0.28, 0.33], [0.28, 0.4], [0.2, 0.4], [0, 0.3]], c, 14));
    const m = s.mesh();
    m.position.set(-0.6, 0, -2.0);
    return m;
  },
  cabane: (night) => {
    const s = new Sculpt(), g = new THREE.Group();
    for (let i = 0; i < 7; i++) for (const z of [-0.95, 0.95]) s.tube([V(-1.45, 0.15 + i * 0.24, z), V(1.45, 0.15 + i * 0.24, z)], 0.13, 0.13, i % 2 ? 0xa87048 : 0x98623e, 8);
    for (let i = 0; i < 7; i++) for (const x of [-1.3, 1.3]) s.tube([V(x, 0.26 + i * 0.24, -1.1), V(x, 0.26 + i * 0.24, 1.1)], 0.13, 0.13, i % 2 ? 0x98623e : 0xa87048, 8);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 3.3, 3, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 2 * 0), soft(0xf6fafd));
    roof.scale.set(1, 0.62, 1.05); roof.rotation.x = Math.PI; roof.position.y = 2.2; roof.rotation.x = -Math.PI / 6 + Math.PI / 6;
    roof.castShadow = true;
    s.place(0.85, 2.3, -0.4, 0, 0, 0, 1, () => s.lathe([[0.2, 0], [0.2, 0.9], [0.26, 0.92], [0.26, 1.05], [0, 1.05]], 0x8a8088, 8));
    s.ball(-0.55, 0.75, 1.08, 0.36, 0.7, 0.1, 0x4f7a5a, 12);
    s.ball(0.62, 1.0, 1.09, 0.34, 0.34, 0.1, night ? 0xffd860 : 0xbfe9f2, 12);
    s.tube([V(0.62, 0.68, 1.2), V(0.62, 1.32, 1.2)], 0.03, 0.03, 0x6a4a34, 5); s.tube([V(0.3, 1, 1.2), V(0.94, 1, 1.2)], 0.03, 0.03, 0x6a4a34, 5);
    g.add(s.mesh(), roof);
    if (night) { const l = new THREE.PointLight(0xffc860, 4, 7, 1.4); l.position.set(0.7, 1.1, 2); g.add(l); }
    g.position.set(-0.2, 0, -1.7);
    return g;
  },
  the: () => {
    const s = new Sculpt();
    s.lathe([[0, 0.5], [0.42, 0.5], [0.42, 0.56], [0, 0.56]], 0xb07a48, 14);
    s.lathe([[0.14, 0], [0.1, 0.5]], 0x8a5a38, 8);
    s.place(-0.12, 0.56, 0, 0, 0, 0, 1, () => { s.lathe([[0, 0], [0.12, 0.01], [0.16, 0.1], [0.1, 0.2], [0, 0.23]], 0x5a8ad0, 12); s.tube([V(0.12, 0.08, 0), V(0.2, 0.12, 0), V(0.24, 0.2, 0)], 0.03, 0.02, 0x5a8ad0, 6); s.ball(0, 0.25, 0, 0.03, 0.03, 0.03, 0xe8b840, 5); });
    for (const [x, z] of [[0.22, 0.14], [0.12, -0.2]]) s.place(x, 0.56, z, 0, 0, 0, 1, () => s.lathe([[0, 0], [0.05, 0], [0.07, 0.09], [0.055, 0.09], [0, 0.07]], 0xfaf4e8, 10));
    const m = s.mesh();
    m.position.set(0.15, 0, 0.55);
    return m;
  },
  barque: () => {
    const s = new Sculpt();
    s.place(0, 0.05, 0, Math.PI / 2, Math.PI / 2, 0, 1, () => s.leaf({ len: 3, w: 1.1, shape: 'oval', thick: 0.5, fold: -0.7, paint: 0xb07048, seg: 10 }));
    const m = s.mesh();
    m.position.set(-1.6, 0.05, 0.4);
    return m;
  },
  pas: () => {
    const g = new THREE.Group(), mm = new THREE.MeshBasicMaterial({ color: 0x3a4a68, transparent: true, opacity: 0.32, depthWrite: false });
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10).rotateX(-Math.PI / 2).scale(0.75, 1, 1.25), mm); m.position.set((i % 2 ? 0.16 : -0.16) + 0.2 + Math.sin(i * 0.4) * 0.25, 0.025 - Math.pow(2.2 - i * 0.42, 2) / 28, 2.2 - i * 0.42); g.add(m); }
    return g;
  },
  fete: () => new THREE.Group(),
};

function actor(a: NonNullable<Panel['cast']>[number], seed: number): THREE.Object3D {
  const p = buildPerson(CAST[a.who]);
  if (a.pose === 'marche') stride(p, 0.9 + seed, 1);
  else stride(p, 0, 0, seed);
  if (a.pose === 'porte') {
    carry(p);
    const s = new Sculpt();
    s.lathe([[0, 0], [0.11, 0], [0.16, 0.2], [0.19, 0.21], [0.19, 0.27], [0, 0.24]], 0xd9825a, 12);
    const pot = s.mesh();
    pot.position.set(0, 0.62, 0.36);
    const plant = buildPlant(SPECIES_BY_ID[a.who === 'melisse' ? 'pensee' : 'basilic'], 3, 1, 0);
    plant.scale.setScalar(0.42);
    plant.position.set(0, 0.86, 0.36);
    p.add(pot, plant);
  }
  if (a.pose === 'salue') wave(p);
  if (a.pose === 'assis') {
    const l = p.userData.limbs as Record<string, THREE.Object3D>;
    l.legL.rotation.x = l.legR.rotation.x = -1.35;
    p.position.y = -0.36;
  }
  if (a.lamp) {
    const g = lantern(0.36, 0.38, 0.12), l = new THREE.PointLight(0xffc860, 2.6, 5, 1.2);
    g.scale.setScalar(0.85);
    l.position.set(0.55, 0.7, 0.95);
    p.add(g, l);
  }
  const g = new THREE.Group();
  g.add(p);
  g.position.set(a.x, 0, a.z);
  g.rotation.y = ((a.turn ?? 0) * Math.PI) / 180;
  return g;
}

/** Monte puis photographie une case. `room` donne la vraie serre du joueur, pour les scènes d'intérieur. */
function shoot(p: Panel, seed: number, w: number, h: number, text: number, room: () => THREE.Scene): HTMLCanvasElement | null {
  const r = dice(seed * 7919 + 13), root = new THREE.Group(), night = !!p.night;
  const [dist, high, deg, look] = p.cam ?? [5, 1.6, 0, 1.0];
  // Case étroite : on recule pour garder tout le monde dans le cadre. `text` : hauteur prise par le texte (négative s'il est en haut).
  const wide = p.set !== 'planete' && w < h * 1.2 ? 1 + Math.min(0.45, 0.09 * ((p.cast?.length ?? 0) + (p.extra?.length ? 1 : 0)) * (1.6 - w / h)) + Math.abs(text) * 0.35 : 1 + Math.abs(text) * 0.2;
  const cam = new THREE.PerspectiveCamera(w > h ? 34 : 40, w / h, 0.1, 200);
  cam.setViewOffset(w, h, 0, text * h * 0.5, w, h);
  const a = (deg * Math.PI) / 180;
  cam.position.set(Math.sin(a) * dist * wide, high, Math.cos(a) * dist * wide);
  cam.lookAt(0, look, 0);
  p.cast?.forEach((c, k) => root.add(actor(c, k)));
  for (const [id, x, z, k] of p.plants ?? []) {
    const o = buildPlant(SPECIES_BY_ID[id], 4, 1, 0);
    o.scale.setScalar(k * 0.62);
    o.position.set(x, 0, z);
    root.add(o);
  }
  if (p.set === 'serre') {
    const scene = room(), pos = at(45, 0, 0, 2.75 * 1.4);
    // On se tient au centre de la serre, face à l'établi ; les personnages sont entre les deux.
    const holder = new THREE.Group();
    holder.position.set(pos[0], 0, pos[2]);
    holder.rotation.y = -Math.PI / 4;
    root.scale.setScalar(1.25);
    holder.add(root);
    finish(holder);
    scene.add(holder);
    holder.updateMatrixWorld(true);
    cam.position.set(0, high * 1.2, dist * 1.12 * Math.min(1.12, wide)).applyMatrix4(holder.matrixWorld);
    cam.lookAt(V(0, look * 1.25, 0).applyMatrix4(holder.matrixWorld));
    cam.updateMatrixWorld(true);
    const c = develop(scene, cam, w, h);
    scene.remove(holder);
    return c;
  }
  const scene = new THREE.Scene();
  scene.add(root);
  scene.add(new THREE.HemisphereLight(night ? 0x8898e8 : 0xe4e4ff, night ? 0x40386a : 0xd0b6d8, night ? 1.25 : 1.9));
  const sun = new THREE.DirectionalLight(night ? 0xa8b8ff : 0xfff0d0, night ? 0.9 : 2.1);
  sun.position.set(4.5, 6, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  if (p.set === 'planete') {
    const R = 5, joy = !!p.extra?.includes('fete');
    scene.add(backdrop(night ? 0x141838 : 0x3f8fd0, night ? 0x3a4a88 : 0xbfe6f4));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), soft(joy ? 0x8fd07a : 0x5a8a78));
    ball.receiveShadow = true;
    root.add(ball);
    const onTop = (o: THREE.Object3D, th: number, ph: number, k: number) => { const d = new THREE.Vector3().setFromSphericalCoords(1, th, ph); o.position.copy(d).multiplyScalar(R); o.quaternion.setFromUnitVectors(V(0, 1, 0), d); o.scale.multiplyScalar(k); root.add(o); };
    const house = buildHouse();
    house.rotation.y = Math.PI;
    const hold = new THREE.Group(); hold.add(house);
    onTop(hold, 0.0, 0, 0.55);
    if (night) { const l = new THREE.PointLight(0xffc060, 5.5, 6, 1.4); l.position.set(0, R + 1.1, 1.7); root.add(l); }
    const kinds: Flora[] = joy ? ['sapin', 'feuillu', 'buisson', 'palmier', 'fleur', 'cactus', 'champignon', 'fleur', 'buisson'] : ['sapin', 'sapin', 'buisson'];
    for (let i = 0; i < (joy ? 90 : 46); i++) { const th = 0.42 + r() * 1.5, ph = (r() * 2 - 1) * 1.75; const n = kinds[i % kinds.length]; onTop(plantOf(n, i % 4, 'bd|' + joy, (c) => (joy ? c : mixHex(c, 0x6a7ab0, 0.45))), th, ph, n === 'fleur' ? 1.1 : 0.42 + r() * 0.2); }
    if (joy) {
      (['ama', 'basile', 'odile', 'melisse', 'jardinier'] as const).forEach((who, k) => { const o = actor({ who, x: 0, z: 0, turn: 0, pose: 'salue' }, k); const t = new THREE.Group(); t.add(o); const ang = (k - 2) * 0.17; t.position.set(Math.sin(ang) * R, Math.cos(ang) * R * 0.985, 1.15); t.rotation.z = -ang; t.scale.setScalar(0.62); root.add(t); });
      const b = buildBalloon(); b.scale.setScalar(0.42); b.position.set(3.3, R + 2.0, -2); root.add(b);
      ['cosmos', 'tournesol', 'pivoine', 'lotus', 'dahlia', 'rose', 'tulipe', 'gerbera'].forEach((id, k) => { const o = buildPlant(SPECIES_BY_ID[id], 4, 1, 0); o.scale.setScalar(0.5); onTop(o, 0.62 + (k % 3) * 0.14, (k - 3.5) * 0.34, 1); });
    }
    for (let i = 0; i < (joy ? 5 : 16); i++) { const c = mist(0.55 + r() * 0.5, i + 1, night), d = new THREE.Vector3().setFromSphericalCoords(R + (joy ? 1.6 : 0.25), 0.75 + r() * 0.8, (r() * 2 - 1) * 1.7); c.position.copy(d); c.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); root.add(c); }
    if (night) stars(root, r);
    cam.fov = 34; cam.updateProjectionMatrix();
    cam.position.set(0, R + 2.4, 10.5);
    cam.lookAt(0, R + 0.55, 0);
  } else {
    const L = LANDS[p.set];
    const dim = night ? 0.62 : 0;
    scene.add(backdrop(mixHex(L.sky[0], 0x141a40, dim * 1.3), mixHex(L.sky[1], 0x4a58a0, dim * 1.1)));
    const R = 14, ground = new THREE.Mesh(new THREE.SphereGeometry(R, 72, 48), soft(L.ground));
    ground.position.y = -R;
    ground.receiveShadow = true;
    root.add(ground);
    const tone = (c: number) => (L.tint ? mixHex(c, L.tint[0], L.tint[1]) : c);
    const drop = (y: number, x: number, z: number) => y - (x * x + z * z) / (2 * R);
    for (const [kind, n, k, far] of L.grow) {
      for (let i = 0; i < n; i++) {
        // On laisse la scène dégagée devant l'objectif : le décor pousse derrière et sur les côtés.
        const ang = (r() * 1.7 - 0.85) * Math.PI * 0.62 + Math.PI, d = far + r() * 4.5, x = Math.sin(ang) * d * 1.05, z = Math.cos(ang) * d + 0.6;
        if (p.extra?.some((e) => e === 'cabane' || e === 'phare' || e === 'four') && Math.abs(x) < 2.4 && z > -5 && z < 0.6 && kind !== 'herbe') continue;
        const o = plantOf(kind, i % 4, 'bd|' + p.set, tone);
        o.scale.setScalar(k * (0.8 + r() * 0.45));
        o.position.set(x, drop(0, x, z), z);
        o.rotation.y = r() * 6;
        root.add(o);
      }
    }
    if (p.set === 'volcan') { const v = plantOf('volcan', 0, '', (c) => c); v.scale.setScalar(0.85); v.position.set(-3.4, -3.4, -9); root.add(v); }
    if (p.set === 'marais' || p.set === 'mangrove') {
      const water = new THREE.Mesh(new THREE.SphereGeometry(R + 0.03, 40, 8, 0, Math.PI * 2, 0, 0.17), soft(0x58c4dc));
      water.position.y = -R; water.rotation.set(0.1, 0, 0.16); water.userData.raw = true;
      (water.material as THREE.Material) = (water.material as THREE.Material).clone();
      (water.material as THREE.Material).userData.outlineParameters = { visible: false };
      root.add(water);
    }
    for (const e of p.extra ?? []) root.add(EXTRAS[e](night));
    const f = p.fog ?? 0;
    for (let i = 0; i < Math.round(f * 26); i++) {
      const c = mist(0.7 + r() * 0.8, i + 1, night), ang = r() * 6.28, d = 2.2 + r() * 5, x = Math.sin(ang) * d, z = -Math.abs(Math.cos(ang) * d) * 0.9 - 0.2;
      c.position.set(x, drop(-0.1 + r() * 0.35, x, z), z);
      root.add(c);
    }
    if (f > 0.7) for (let i = 0; i < 4; i++) { const c = mist(0.55, i + 9, night); c.position.set((i - 1.5) * 1.35, -0.15, 1.5); root.add(c); }
    if (night) stars(root, r);
  }
  finish(scene);
  cam.updateMatrixWorld(true);
  return develop(scene, cam, w, h);
}
function stars(root: THREE.Group, r: () => number): void {
  const m = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });
  m.userData.outlineParameters = { visible: false };
  const g = new THREE.OctahedronGeometry(0.14, 0);
  for (let i = 0; i < 70; i++) { const o = new THREE.Mesh(g, m); o.position.set((r() * 2 - 1) * 30, 6 + r() * 26, -34 - r() * 8); o.scale.setScalar(0.5 + r()); o.userData.raw = true; root.add(o); }
}

/** Petit portrait rond d'un personnage, pour les commandes et les lettres. */
const faces = new Map<string, string>();
export function face(who: keyof typeof CAST): string {
  let url = faces.get(who);
  if (url === undefined) {
    const scene = new THREE.Scene(), p = buildPerson(CAST[who]), tall = CAST[who].tall ?? 1;
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8bcd0, 2), finish(p));
    const sun = new THREE.DirectionalLight(0xfff1d0, 1.9);
    sun.position.set(2, 3, 4);
    scene.add(sun);
    p.rotation.y = -0.25;
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 10);
    cam.position.set(0, 1.3 * tall, 2.35);
    cam.lookAt(0, 1.24 * tall, 0);
    cam.updateMatrixWorld(true);
    url = develop(scene, cam, 192, 192)?.toDataURL() ?? '';
    if (url) faces.set(who, url);
  }
  return url;
}

/** Affiche une planche plein écran. Les cases arrivent une à une : on touche l'écran pour avancer. */
export class Comic {
  active = false;
  private shown = 0;
  private page: Page | null = null;
  private done: () => void = () => {};
  private at = 0;
  onClose: () => void = () => {};
  onStep: (last: boolean) => void = () => {};

  constructor(private room: () => THREE.Scene) {
    $('comic').addEventListener('pointerup', (e) => { e.stopPropagation(); this.next(); });
  }

  open(page: Page, number: string, done: () => void = () => {}): void {
    this.page = page;
    this.done = done;
    this.shown = 0;
    this.active = true;
    const box = $('comic');
    box.className = 'on';
    box.innerHTML = `<div class="cm-page"><header><small>${esc(number)}</small><b>${esc(page.title)}</b></header><div class="cm-grid">${page.panels.map((p) => `<figure class="cm-p w${p.w}"><canvas></canvas>${p.cap ? `<figcaption>${esc(p.cap)}</figcaption>` : ''}${p.note ? `<p class="cm-note">${esc(p.note)}</p>` : ''}${p.say ? `<p class="cm-say"><b>${esc(PEOPLE[p.say[0]].name)}</b>${esc(p.say[1])}</p>` : ''}</figure>`).join('')}</div><footer>Touche pour continuer</footer></div>`;
    // Les cases se dessinent une par une, pour ne jamais figer l'écran.
    const figs = [...box.querySelectorAll('figure')];
    const draw = (k: number) => {
      if (this.page !== page || k >= figs.length) return;
      const cv = figs[k].querySelector('canvas')!, w = Math.max(120, figs[k].clientWidth), h = Math.max(100, figs[k].clientHeight), q = Math.min(2, window.devicePixelRatio || 1);
      const low = figs[k].querySelector<HTMLElement>('.cm-note, .cm-say'), top = figs[k].querySelector<HTMLElement>('figcaption');
      const text = ((low?.offsetHeight ?? 0) - (top?.offsetHeight ?? 0)) / h;
      const shot = shoot(page.panels[k], page.id.length * 31 + k * 7 + page.id.charCodeAt(1), Math.round(w * q), Math.round(h * q), text, this.room);
      if (shot) { cv.width = shot.width; cv.height = shot.height; cv.getContext('2d')!.drawImage(shot, 0, 0); }
      if (k === 0) this.next();
      setTimeout(() => draw(k + 1), 30);
    };
    setTimeout(() => draw(0), 60);
  }

  private next(): void {
    if (!this.active || !this.page || Date.now() - this.at < 280) return;
    this.at = Date.now();
    const n = this.page.panels.length;
    if (this.shown >= n) { this.close(); return; }
    const figs = $('comic').querySelectorAll('figure');
    figs[this.shown].classList.add('on');
    this.shown++;
    this.onStep(this.shown >= n);
    if (this.shown >= n) $('comic').querySelector('footer')!.innerHTML = '<span class="btn gold">Continuer</span>';
  }

  private close(): void {
    this.active = false;
    this.page = null;
    this.onClose();
    $('comic').className = '';
    $('comic').innerHTML = '';
    const d = this.done;
    this.done = () => {};
    d();
  }
}
