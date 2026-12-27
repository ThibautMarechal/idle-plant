import * as THREE from 'three';
import type { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { borrow, fit } from './stage';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BIOMES, LAND_BIOMES, SPECIES_BY_ID, TREK_TIME } from './data';
import type { TrekSetup } from './sim';
import { buildPlant } from './plants3d';
import { finish, mat, soft } from './styles';
import { plantOf } from './flora';
import { buildPerson, CAST, stride } from './people';
import { cloud, lantern } from './props';
import { grad, Sculpt } from './sculpt';

/** Un objet du monde : sa place sur la carte, et le groupe qu'on enroule sur la planète. */
/** `tall` : un arbre, qui s'efface quand il passe devant le personnage (`low`, 0..1). */
interface Thing { x: number; z: number; obj: THREE.Object3D; spin: number; tall?: boolean; low?: number }
interface Find {
  id: string;
  tier: number;
  thing: Thing;
  /** Ce qui s'anime (envol, dépliage) sans gêner l'enroulement. */
  inner: THREE.Group;
  /** Fourré qui cache la plante : on le frotte pour l'écarter avant de pouvoir cueillir. */
  cover: THREE.Group | null;
  rub: number;
  taken: boolean;
  fly: number;
}
interface Spot { x: number; z: number; r: number }
/** Une clairière telle que l'interface la décrit : où, ce qu'on y a planté, et si la brume la couvre. */
export interface Glade { ring: number; x: number; z: number; beds: (string | null)[]; asleep: boolean }
interface GladeView extends Glade {
  mounds: { x: number; z: number; inner: THREE.Group; plant: THREE.Object3D | null; pop: number }[];
  mist: { thing: Thing; inner: THREE.Object3D; phase: number }[];
  bloom: THREE.Object3D[];
  /** 1 endormie, 0 réveillée. */
  sleep: number;
}
/** Rayon d'une clairière, et des trois buttes autour de sa borne. */
const GLADE = 4.4;
const MOUNDS = 1.9;

/**
 * Rayon de la boule qu'on voit sous ses pieds, et limites des régions sur la carte (mètres depuis la serre).
 * Le monde est une grande carte plate ; seule l'image est enroulée, comme dans une vidéo « petite planète ».
 */
const R = 14;
export const RINGS = [30, 60, 92];
/** Au-delà de cet angle, un objet est derrière la planète : on ne le dessine pas. De près, l'horizon est bien plus court. */
const VIS = 2.3;
const VIS_NEAR = 1.5;
/** Distance à laquelle on peut cueillir, et rayon du parvis de la serre. */
const REACH = 2.4;
export const CAMP = 4.6;
const SPEED = 4.4;
/**
 * Teinte du décor, par continent et par région : les mêmes arbres et rochers prennent les couleurs du lieu.
 * [couleur vers laquelle on tire, force, saturation ajoutée]
 */
const TINTS: ([number, number, number] | null)[][] = [
  [null, null, null],
  [[0x2f9a4a, 0.12, 0.04], [0x2f8a7a, 0.14, 0.03], [0x3c3436, 0.72, -0.08]],
  [[0xdfeaf0, 0.2, -0.05], [0xd9d8b8, 0.4, -0.05], [0xffffff, 0.68, 0]],
];
let TINT: [number, number, number] | null = null;
const _t1 = new THREE.Color(), _t2 = new THREE.Color();
function tinted(color: number): number {
  if (!TINT) return color;
  _t1.setHex(color).lerp(_t2.setHex(TINT[0]), TINT[1]);
  if (TINT[2]) _t1.offsetHSL(0, TINT[2], 0);
  return _t1.getHex();
}
const MIST = new THREE.Color(0xf4f8fa);
const UP = new THREE.Vector3(0, 1, 0);
const WATER = soft(0x58c4dc);

function mesh(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat(tinted(color)));
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
/** Une calotte qui épouse la planète : mare, plaque de sable. `s` est son rayon au sol, `h` sa hauteur au-dessus du sol. */
const caps = new Map<string, THREE.BufferGeometry>();
function cap(s: number, h: number): THREE.BufferGeometry {
  const key = `${s.toFixed(1)}-${h}`;
  let g = caps.get(key);
  if (!g) { g = new THREE.SphereGeometry(R + h, 22, 5, 0, Math.PI * 2, 0, s / R).translate(0, -R, 0); caps.set(key, g); }
  return g;
}
const group = (...parts: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...parts); return g; };

/** Formes partagées par tout le décor : des centaines d'arbres, trois géométries. */
let GEO: ReturnType<typeof makeGeo> | null = null;
function makeGeo() {
  // Une touffe d'herbe : trois brins en un seul morceau, pour ne pas multiplier les objets à dessiner.
  const blades = [-1, 0, 1].map((i) => new THREE.ConeGeometry(0.05, 0.45, 4).rotateZ(-i * 0.35).translate(i * 0.07, 0.22, 0));
  return {
    tuft: mergeGeometries(blades),
    // La tête d'un palmier : six palmes retombantes.
    crown: mergeGeometries([0, 1, 2, 3, 4, 5].map((i) => new THREE.ConeGeometry(0.2, 1.3, 4).scale(1, 1, 0.35).rotateZ(-1.9).translate(0.55, -0.12, 0).rotateY((i / 6) * Math.PI * 2))),
    log: new THREE.CylinderGeometry(0.22, 0.24, 1.6, 8).rotateZ(Math.PI / 2), reed: new THREE.CylinderGeometry(0.025, 0.03, 1.1, 5).translate(0, 0.55, 0), reedTop: new THREE.CylinderGeometry(0.06, 0.06, 0.28, 6).translate(0, 1.05, 0),
    petal: new THREE.IcosahedronGeometry(0.11, 0).translate(0, 0.3, 0), stalk: new THREE.CylinderGeometry(0.02, 0.02, 0.3, 4).translate(0, 0.15, 0),
    trunk: new THREE.CylinderGeometry(0.16, 0.24, 1, 7), cone: new THREE.ConeGeometry(1, 1, 7), ball: new THREE.IcosahedronGeometry(1, 1), rock: new THREE.IcosahedronGeometry(1, 0),
    stem: new THREE.CylinderGeometry(0.1, 0.12, 0.26, 7), cap: new THREE.SphereGeometry(0.24, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2),
    spike: new THREE.ConeGeometry(0.24, 0.8, 5), disc: new THREE.CylinderGeometry(1, 1, 0.05, 14), pad: new THREE.CylinderGeometry(0.25, 0.25, 0.03, 10), cactus: new THREE.CylinderGeometry(0.2, 0.22, 1, 8),
    arm: new THREE.CylinderGeometry(0.1, 0.1, 0.5, 6), dome: new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), clod: new THREE.IcosahedronGeometry(0.26, 0), coin: new THREE.CylinderGeometry(0.24, 0.24, 0.06, 12),
    base: new THREE.CylinderGeometry(0.34, 0.4, 0.08, 10), glint: new THREE.CylinderGeometry(0.08, 0.4, 9, 8, 1, true), slab: new THREE.BoxGeometry(0.5, 1.6, 0.35),
  };
}


/** La serre vue du dehors : un pavillon de verre à huit pans. */
export function buildHouse(): THREE.Group {
  const house = group(mesh(new THREE.CylinderGeometry(1.75, 1.85, 0.35, 8), 0xf4efe4, 0, 0.17, 0), mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.5, 8), 0xbfe9f2, 0, 1.1, 0),
    mesh(new THREE.ConeGeometry(2.0, 1.3, 8), 0x7fd0c0, 0, 2.5, 0), mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.12, 8), 0xfdfaf2, 0, 1.87, 0),
    mesh(new THREE.SphereGeometry(0.2, 8, 6), 0xf2c94c, 0, 3.25, 0), mesh(new THREE.BoxGeometry(0.75, 1.25, 0.1), 0x3f8a6a, 0, 0.95, -1.5, false));
  for (let i = 0; i < 8; i++) {
    const pa = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const rib = mesh(new THREE.BoxGeometry(0.1, 0.1, 2.25), 0xfdfaf2, Math.sin(pa) * 0.95, 2.52, Math.cos(pa) * 0.95, false);
    rib.rotation.set(0.56, pa, 0, 'YXZ');
    house.add(mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), 0xfdfaf2, Math.sin(pa) * 1.62, 1.1, Math.cos(pa) * 1.62), rib);
  }
  return house;
}

/** Le personnage, chapeau de paille et sac à dos, avec l'équipement qu'il porte : on voit ses progrès d'un coup d'œil. */
export function buildHero(g: TrekSetup['gear']): THREE.Group {
  const total = Object.values(g).reduce((a, b) => a + (b ?? 0), 0);
  const p = buildPerson({ ...CAST.jardinier, boots: g.boots ? [0x8a5638, 0x4f6f8a, 0xc8443a, 0x3f8a5a, 0xe8b840][g.boots - 1] : 0x7a5a48, gloves: g.gloves ? [0x7fbf6a, 0x6fa8d6, 0xb0703c, 0x3f9a6a, 0xe8b840][g.gloves - 1] : undefined, band: total >= 30 ? 0xe8b840 : total >= 20 ? 0xe2574c : total >= 12 ? 0x3f9a6a : 0x4f8ad6 });
  // Tout l'équipement se porte dans le dos ou à la ceinture ; le personnage regarde vers -Z.
  const s = new Sculpt(), v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  s.ball(0, 0.72, -0.27, 0.21, 0.25, 0.14, grad(0xa84a3a, 0xd8604a), 8);
  s.ball(0, 0.92, -0.26, 0.2, 0.075, 0.15, 0xe8806a, 6);
  s.ball(0, 0.62, -0.38, 0.14, 0.1, 0.06, 0xb8503e, 6);
  for (const e of [-1, 1]) { s.ball(e * 0.1, 0.8, -0.4, 0.022, 0.028, 0.014, 0xe8b840, 4); s.tube([v(e * 0.13, 0.95, -0.14), v(e * 0.15, 0.98, 0.04), v(e * 0.16, 0.8, 0.17), v(e * 0.17, 0.62, 0.02)], 0.022, 0.022, 0x8a5638, 4); }
  s.place(-0.21, 1.01, -0.27, 0, 0, -Math.PI / 2, 1, () => s.lathe([[0, 0], [0.075, 0.005], [0.075, 0.41], [0, 0.42]], 0x5a9a6a, 9));
  if (g.machete) s.place(-0.16, 0.86, -0.4, 0, 0, -0.55, 1, () => { s.tube([v(0, -0.1, 0), v(0, 0.12, 0)], 0.026, 0.026, 0x7a4a30, 6); s.place(0, 0.12, 0, 0, 0, 0, 1, () => s.leaf({ len: 0.26 + g.machete! * 0.05, w: 0.11, shape: 'oval', bend: 0.3, thick: 0.25, paint: g.machete! >= 5 ? 0xf2d060 : 0xd8e2ea, seg: 4 })); });
  if (g.shovel) s.place(0.15, 0.62, -0.4, 0, 0, 0.18, 1, () => {
    s.tube([v(0, 0, 0), v(0, 0.72, 0)], 0.02, 0.02, 0xb8804f, 6);
    if (g.shovel! > 2) s.tube([v(-0.2, 0.66, 0), v(0, 0.74, 0), v(0.2, 0.66, 0)], 0.035, 0.03, g.shovel! >= 5 ? 0xf2d060 : 0xa8bccc, 5);
    else s.place(0, 0.7, 0, 0, 0, 0, 1, () => s.leaf({ len: 0.24, w: 0.17, shape: 'oval', thick: 0.2, paint: 0xa8bccc, seg: 4 }));
  });
  if (g.compass) s.ball(0, 0.72, 0.235, 0.05 + g.compass * 0.006, 0.05 + g.compass * 0.006, 0.02, g.compass >= 4 ? 0x5fbf8a : 0xe8b840, 7);
  p.add(s.mesh());
  const h = new THREE.Group();
  p.rotation.y = Math.PI;
  p.scale.setScalar(0.94);
  h.add(p);
  h.userData.body = p;
  if (g.lantern) {
    const lamp = lantern(-0.36, 0.42, 0.05);
    lamp.scale.setScalar(0.85);
    p.add(lamp);
    h.userData.lamp = new THREE.PointLight(0xffc860, 0, 4 + g.lantern * 1.5, 1.6);
    h.userData.lamp.position.set(0.33, 0.6, 0);
    h.add(h.userData.lamp);
    // Halo autour de la flamme et flaque de lumière au sol : on voit la lanterne de loin.
    const glow = (geo: THREE.BufferGeometry) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.userData.raw = true; (m.material as THREE.Material).userData.outlineParameters = { visible: false }; m.castShadow = false; return m; };
    const halo = glow(new THREE.SphereGeometry(0.22, 12, 8));
    halo.position.set(0.33, 0.55, 0);
    const pool = glow(new THREE.CircleGeometry(1.4 + g.lantern * 0.45, 28));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.04;
    h.add(halo, pool);
    h.userData.glow = [halo, pool];
  }
  return h;
}

/**
 * L'expédition : un grand monde qu'on parcourt à pied, vu comme une petite planète qui roule sous les pas.
 * La serre est au centre de la carte. La forêt l'entoure, le marais vient ensuite, les dunes sont tout au bout :
 * plus on s'éloigne, plus les plantes sont rares, mais il faut être rentré avant la nuit, sinon on perd la moitié du panier.
 * La cueillette elle-même est un petit jeu d'adresse que l'interface présente (`onPick`) et dont elle rend le résultat (`resolve`).
 * La scène ne touche jamais à la partie : l'interface lit le panier au retour.
 */
export class Planet {
  active = false;
  basket: string[] = [];
  /** Une graine en plus par cueillette parfaite. */
  bonus: string[] = [];
  cap = 4;
  left = 0;
  /** Plante à portée de main (-1 : aucune). */
  near = -1;
  /** Région où l'on se trouve : 0 forêt, 1 marais, 2 dunes. */
  biome = 0;
  /** Effets de l'équipement : vitesse gardée dans les ronces, aisance à la cueillette, butin multiplié, boussole. */
  slow = 0.35;
  ease = 0;
  lootMul = 1;
  compass = 0;
  private gear: TrekSetup['gear'] = {};
  private lamp: THREE.PointLight | null = null;
  private dark = false;
  /** Continent où l'on marche : ses trois régions sont BIOMES[land * 3 + région]. */
  land = 0;
  /** Vrai pendant le jeu de cueillette : le monde et le jour attendent. */
  picking = false;
  /** Manette sous le pouce, en pixels : origine et écart. */
  stick: { x: number; y: number; dx: number; dy: number } | null = null;
  /** Ramassé en chemin : argile et pièces. */
  loot = { clay: 0, coins: 0 };
  /** Vrai si la nuit est tombée loin de la serre. */
  lost = false;
  /** Le jour attend la première cueillette. */
  calm = false;
  /** Dit si une plante est encore à reconnaître : la loupe du bandeau mène à la plus proche. */
  unknown: (id: string) => boolean = () => false;
  /** On s'est éloigné de la serre : pousser sa porte veut maintenant dire rentrer. */
  private out = false;
  /** Depuis combien de temps on pousse la porte. */
  private push = 0;
  slowed = false;
  onChange: () => void = () => {};
  /** Le doigt a creusé la butte `k` de la clairière `ring` : à l'interface de dire quelle plante y va (ou null). */
  onBed: (ring: number, k: number) => string | null = () => null;
  /** Les trois plantes sont en terre et la brume s'est levée. */
  onWake: (ring: number) => void = () => {};
  /** Butte à portée de main : clairière et numéro (null : aucune). */
  bed: { ring: number; k: number } | null = null;
  private glades: GladeView[] = [];
  private wall: { thing: Thing; inner: THREE.Object3D }[] = [];
  private oldWall: { thing: Thing; inner: THREE.Object3D }[] = [];
  private dig = 0;
  /** Secondes restantes de la scène de réveil. */
  private waking = 0;
  private wokenRing = -1;
  private seat: (list: { id: string; hidden: boolean; tier: number; ring: number }[]) => void = () => {};
  private raise: () => void = () => {};
  onEvent: (kind: 'dig' | 'goto' | 'pick' | 'perfect' | 'miss' | 'reveal' | 'slow' | 'dusk' | 'clay' | 'coins' | 'wall' | 'region', id?: string) => void = () => {};
  /** La plante à portée vient d'être touchée : à l'interface de lancer le jeu de cueillette. */
  onPick: (id: string) => void = () => {};
  onEnd: () => void = () => {};

  private total = TREK_TIME;
  private speed = 1;
  /** Élan de la marche, 0..1. */
  private run = 0.3;
  /** Nombre de régions ouvertes : au-delà, une mer de nuages barre le passage. */
  private reach = 1;
  private renderer: THREE.WebGLRenderer | null = null;
  private outline: OutlineEffect | null = null;
  private scene = new THREE.Scene();
  private world = new THREE.Group();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.5, 200);
  private things: Thing[] = [];
  private finds: Find[] = [];
  private solids: Spot[] = [];
  private slows: Spot[] = [];
  private pickups: { thing: Thing; inner: THREE.Object3D; kind: 'clay' | 'coins'; n: number; got: boolean; lift: number }[] = [];
  private glints: THREE.Mesh[] = [];
  private sway: THREE.Object3D[] = [];
  private clouds = new THREE.Group();
  /** Modèles partagés de la mer de nuages. */
  private puffs: THREE.Mesh[] = [];
  private hero = new THREE.Group();
  private ground: THREE.Mesh | null = null;
  private uni: { uP: { value: THREE.Vector2 }; uEdge: { value: number }; uG: { value: THREE.Vector3[] } } | null = null;
  /** Pour chaque sommet du sol : son décalage sur la carte par rapport au personnage. */
  private offs = new Float32Array(0);
  /** Position sur la carte, et direction du regard. */
  private px = 0;
  private pz = -3.4;
  private fx = 0;
  private fz = -1;
  private zoom = 66;
  /** Secondes de vue d'ensemble avant que la caméra ne plonge. */
  private intro = 0;
  private raf = 0;
  private last = 0;
  private down: { x: number; y: number; sx: number; sy: number; t: number; rub: boolean } | null = null;
  private sun: THREE.DirectionalLight | null = null;
  private amb: THREE.AmbientLight | null = null;
  private ended = false;
  private dusk = false;
  private step = 0;
  private gait = 0;
  private wallAt = 0;
  /** Ce qu'on a touché de loin : on y marche tout seul. */
  private goto: { x: number; z: number; plant: number; since: number; dist: number } | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.scene.add(this.world);
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, (e) => this.onUp(e as PointerEvent));
    window.addEventListener('resize', () => { if (this.active) this.resize(); });
  }

  open(finds: { id: string; hidden: boolean; tier: number; ring: number }[], setup: Partial<TrekSetup> & { time: number; speed: number; cap: number; reach: number; land?: number; glades?: Glade[] }): void {
    this.slow = setup.slow ?? 0.35;
    this.ease = setup.ease ?? 0;
    this.lootMul = setup.loot ?? 1;
    this.compass = setup.compass ?? 0;
    this.gear = setup.gear ?? {};
    this.land = setup.land ?? 0;
    this.dark = !!setup.dark;
    this.total = setup.time;
    this.speed = setup.speed;
    this.reach = Math.max(1, setup.reach);
    this.loot = { clay: 0, coins: 0 };
    ({ renderer: this.renderer, outline: this.outline } = borrow(this.canvas));
    this.cap = setup.cap;
    this.basket = [];
    this.bonus = [];
    this.left = setup.time;
    this.near = -1;
    this.goto = null;
    this.biome = 0;
    this.picking = false;
    this.stick = null;
    this.down = null;
    this.ended = false;
    this.lost = false;
    this.out = false;
    this.dusk = false;
    this.slowed = false;
    // On sort de la serre, dos à elle : on la voit juste derrière soi.
    this.px = 0; this.pz = -3.4;
    this.fx = 0; this.fz = -1;
    this.zoom = 66;
    this.intro = 1.3;
    this.build(finds, setup.glades ?? []);
    this.active = true;
    this.resize();
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.frame);
  }

  close(): void {
    this.active = false;
    cancelAnimationFrame(this.raf);
    this.scene.remove(this.world);
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.things = [];
    this.finds = [];
    this.sway = [];
    this.solids = [];
    this.slows = [];
    this.pickups = [];
    this.glints = [];
    this.glades = [];
    this.wall = [];
    this.oldWall = [];
    this.bed = null;
    this.dig = 0;
    this.waking = 0;
    this.wokenRing = -1;
    this.clouds = new THREE.Group();
    this.hero = new THREE.Group();
    this.ground = null;
  }

  resize(): void {
    if (!this.renderer) return;
    const { w, h } = fit(this.canvas);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------- la carte ----------

  /** Région d'un point de la carte : 0 forêt, 1 marais, 2 dunes, avec des frontières ondulées. */
  private ringAt(x: number, z: number): number {
    const d = Math.hypot(x, z) + Math.sin(Math.atan2(x, -z) * 7) * 2.2 + Math.sin(x * 0.9) * Math.sin(z * 0.8) * 0.9;
    return d < RINGS[0] ? 0 : d < RINGS[1] ? 1 : 2;
  }
  /** Jusqu'où l'on peut marcher : le bord de la dernière région ouverte. */
  private get edge(): number {
    return RINGS[this.reach - 1];
  }

  private add(obj: THREE.Object3D, x: number, z: number, spin = 0): Thing {
    const t = { x, z, obj, spin };
    obj.visible = false;
    this.things.push(t);
    this.world.add(obj);
    return t;
  }

  /** Enroule un objet de la carte sur la planète, autour du personnage qui en occupe toujours le sommet. */
  private wrap(t: Thing): void {
    const dx = t.x - this.px, dz = t.z - this.pz, d = Math.hypot(dx, dz), f = d / R;
    if (f > (this.zoom > 18 ? VIS : VIS_NEAR)) { t.obj.visible = false; return; }
    t.obj.visible = true;
    if (d < 0.001) { t.obj.position.set(0, R, 0); t.obj.rotation.set(0, t.spin, 0); return; }
    const cx = dx / d, cz = dz / d, s = Math.sin(f), c = Math.cos(f);
    const up = _a.set(s * cx, c, s * cz);
    // Les axes de la carte, couchés sur la boule à cet endroit.
    const ax = _b.set(c * cx * cx + cz * cz, -s * cx, c * cx * cz - cz * cx);
    const az = _c.crossVectors(ax, up);
    t.obj.position.copy(up).multiplyScalar(R);
    t.obj.quaternion.setFromRotationMatrix(_m.makeBasis(ax, up, az)).multiply(_q.setFromAxisAngle(UP, t.spin));
  }

  private build(list: { id: string; hidden: boolean; tier: number; ring: number }[], glades: Glade[]): void {
    const w = this.world;
    const rnd = Math.random;
    const L = this.land;
    const ground = [0, 1, 2].map((k) => new THREE.Color(BIOMES[L * LAND_BIOMES + k].ground));
    const tint = (ring: number) => { TINT = ring < 0 ? null : TINTS[L]?.[ring] ?? null; };
    tint(-1);
    const G = GEO ?? (GEO = makeGeo());
    const skin = (name: Parameters<typeof plantOf>[0], v: number) => plantOf(name, v % 4, `${L}|${TINT?.join() ?? ''}`, tinted);
    /** Pose une copie sculptée, à l'échelle voulue. */
    const put = (name: Parameters<typeof plantOf>[0], v: number, x: number, z: number, k = 1, ky = k) => { const m = skin(name, v); m.scale.set(k, ky, k); this.add(group(m), x, z, rnd() * 6); return m; };
    const part = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, shadow = true) => { const m = mesh(geo, color, x, y, z, shadow); m.scale.set(sx, sy, sz); return m; };
    this.amb = new THREE.AmbientLight(0xdcd8ff, 1.75);
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 70;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.04;
    sun.target.position.set(0, R, 0);
    this.sun = sun;
    w.add(this.amb, sun, sun.target);

    // Le sol : une boule dont la peinture défile sous les pas, région par région.
    const geo = new THREE.SphereGeometry(R, 96, 64);
    const pos = geo.getAttribute('position');
    this.offs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = Math.hypot(x, z) || 1;
      const d = Math.acos(Math.max(-1, Math.min(1, pos.getY(i) / R))) * R;
      this.offs[i * 2] = (x / h) * d;
      this.offs[i * 2 + 1] = (z / h) * d;
    }
    geo.setAttribute('aOff', new THREE.BufferAttribute(this.offs, 2));
    // La peinture se calcule au pixel près d'après la carte : frontières nettes, cernées d'un trait, quel que soit le maillage.
    const gm = mat(0xffffff).clone() as THREE.MeshToonMaterial;
    const uni = { uP: { value: new THREE.Vector2() }, uEdge: { value: this.edge }, uC0: { value: ground[0] }, uC1: { value: ground[1] }, uC2: { value: ground[2] }, uMist: { value: MIST }, uG: { value: [0, 1, 2].map((k) => { const g = glades.find((x) => x.ring === k); return new THREE.Vector3(g?.x ?? 9999, g?.z ?? 9999, g?.asleep ? 1 : 0); }) } };
    this.uni = uni;
    gm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOff;\nvarying vec2 vOff;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOff = aOff;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uP;\nuniform float uEdge;\nuniform vec3 uC0;\nuniform vec3 uC1;\nuniform vec3 uC2;\nuniform vec3 uMist;\nuniform vec3 uG[3];\nvarying vec2 vOff;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 m = uP + vOff;
          float d0 = length(m);
          float d = d0 + sin(atan(m.x, -m.y) * 7.0) * 2.2 + sin(m.x * 0.9) * sin(m.y * 0.8) * 0.9;
          float r0 = ${RINGS[0].toFixed(1)}, r1 = ${RINGS[1].toFixed(1)};
          vec3 g = d < r0 ? uC0 : d < r1 ? uC1 : uC2;
          // Grandes taches claires et petits points sombres : le sol n'est pas un aplat.
          if (sin(m.x * 0.45) * sin(m.y * 0.38 + m.x * 0.1) > 0.3) g *= 1.05;
          if (sin(m.x * 2.3 + m.y * 0.7) * sin(m.y * 2.1 - m.x * 0.5) > 0.9) g *= 0.93;
          // Entre deux régions : un trait d'encre, bordé d'un liseré clair du côté de la serre.
          float b = min(abs(d - r0), abs(d - r1));
          if (b < 0.09) g *= 0.42;
          else if (b < 0.55 && (d < r0 || (d > r0 + 1.0 && d < r1))) g = mix(g, vec3(1.0), 0.22);
          if (d0 < ${CAMP.toFixed(1)}) g *= 1.1;
          // Clairières : terre grise et lilas tant que la brume y dort, herbe tendre une fois réveillées.
          for (int i = 0; i < 3; i++) {
            float q = length(m - uG[i].xy) + sin(atan(m.y - uG[i].y, m.x - uG[i].x) * 5.0) * 0.3;
            if (q < 4.4) g = mix(vec3(0.36, 0.72, 0.28) * (q < 3.0 ? 1.12 : 1.0), vec3(0.42, 0.38, 0.56) * (q < 3.0 ? 1.1 : 1.0), smoothstep(0.0, 1.0, uG[i].z * 6.0 - q));
            if (abs(q - 4.4) < 0.07) g *= 0.45;
          }
          if (d0 > uEdge + 0.3) g = uMist;
          diffuseColor.rgb = g;
        }`);
    };
    gm.customProgramCacheKey = () => 'planet-ground';
    this.ground = new THREE.Mesh(geo, gm);
    this.ground.receiveShadow = true;
    this.ground.userData.raw = true;
    w.add(this.ground);

    // Les plantes sauvages d'abord : le décor s'installe autour d'elles.
    const tierPart: [number, number][] = [[0.3, 0.6], [0.5, 0.85], [0.8, 0.95]];
    const place = (list: { id: string; hidden: boolean; tier: number; ring: number }[]): Find[] => {
    const count: Record<string, number> = {};
    return list.map((f) => {
      const key = `${f.ring}-${f.tier}`;
      const k = count[key] = (count[key] ?? -1) + 1;
      const n = list.filter((o) => o.ring === f.ring && o.tier === f.tier).length;
      // Les trois premières se voient dès la porte : on sait tout de suite quoi faire dehors.
      const door = f.ring === 0 && f.tier === 0 && k < 3;
      const a = door ? (k - 1) * 0.62 + (rnd() - 0.5) * 0.12 : (k / n) * Math.PI * 2 + f.tier * 0.9 + f.ring * 0.4 + (rnd() - 0.5) * 0.6;
      const r0 = f.ring ? RINGS[f.ring - 1] : 0, span = RINGS[f.ring] - r0;
      // Près de la serre, les plantes communes sont à deux pas ; les paliers rares touchent le bord de la région.
      const r = door ? 7.5 + (k % 2) * 1.5 : f.ring === 0 && f.tier === 0 ? 7 + rnd() * 14 : r0 + span * (tierPart[f.tier][0] + rnd() * (tierPart[f.tier][1] - tierPart[f.tier][0]));
      const inner = new THREE.Group();
      const plant = buildPlant(SPECIES_BY_ID[f.id], 4, 1, 0);
      plant.scale.setScalar(1.25);
      // Une plaque de terre à peine bombée : dehors, rien ne pousse en pot.
      inner.add(plant, part(G.base, 0x7a5c3a, 0, 0.004, 0, 1.25, 0.3, 1.05, false));
      let cover: THREE.Group | null = null;
      if (f.hidden) {
        cover = new THREE.Group();
        const leaves = skin('buisson', Math.floor(rnd() * 4));
        leaves.scale.setScalar(1.55);
        cover.add(leaves);
        inner.add(cover);
        plant.visible = false;
      }
      // Une lueur monte des plantes rares : on la voit dépasser de l'horizon.
      if (f.tier > 0) {
        const glint = new THREE.Mesh(G.glint, new THREE.MeshBasicMaterial({ color: f.tier === 2 ? 0xffd84d : 0xbfe9ff, transparent: true, opacity: f.tier === 2 ? 0.4 : 0.26, depthWrite: false, side: THREE.DoubleSide }));
        glint.position.y = 4.5;
        glint.userData.raw = true;
        inner.add(glint);
        this.glints.push(glint);
      }
      let fx = Math.sin(a) * r, fz = -Math.cos(a) * r;
      // Jamais dans une clairière : on la pousse juste au bord.
      for (const g of glades) { const dx = fx - g.x, dz = fz - g.z, d = Math.hypot(dx, dz) || 1; if (d < GLADE + 1.5) { fx = g.x + (dx / d) * (GLADE + 1.6); fz = g.z + (dz / d) * (GLADE + 1.6); } }
      const thing = this.add(group(inner), fx, fz, rnd() * 6);
      return { id: f.id, tier: f.tier, thing, inner, cover, rub: 0, taken: false, fly: 0 };
    });
    };
    this.finds = place(list);
    this.seat = (more) => { const add = place(more); for (const f of add) { finish(f.thing.obj); this.wrap(f.thing); } this.finds.push(...add); };

    // Place libre : ni sur le parvis de la serre, ni sur une plante, ni dans un tronc.
    const free = (x: number, z: number, r: number) => Math.hypot(x, z) > CAMP + r + 0.6 && this.finds.every((f) => Math.hypot(f.thing.x - x, f.thing.z - z) > r + 1.5) && glades.every((g) => Math.hypot(g.x - x, g.z - z) > GLADE + r * 0.6) && this.solids.every((s) => Math.hypot(s.x - x, s.z - z) > r + s.r)
      // Seules les herbes et les roseaux poussent dans l'eau et les ronces.
      && (r < 0.3 || this.slows.every((s) => Math.hypot(s.x - x, s.z - z) > r + s.r));
    /** Sème `n` objets entre deux distances de la serre. */
    const scatter = (n: number, r0: number, r1: number, size: number, make: (x: number, z: number, k: number) => void) => {
      for (let k = 0; k < n; k++) {
        for (let tries = 0; tries < 6; tries++) {
          // Tirage uniforme en surface : pas d'entassement près du centre.
          const a = rnd() * Math.PI * 2, r = Math.sqrt(r0 * r0 + rnd() * (r1 * r1 - r0 * r0));
          const x = Math.sin(a) * r, z = -Math.cos(a) * r;
          if (!free(x, z, size)) continue;
          make(x, z, k);
          break;
        }
      }
    };
    const high = () => { this.things[this.things.length - 1].tall = true; };
    const solid = (x: number, z: number, r: number) => this.solids.push({ x, z, r });
    const slow = (x: number, z: number, r: number) => this.slows.push({ x, z, r });
    const flat = (m: THREE.Mesh) => { m.userData.flat = true; m.castShadow = false; return m; };
    const tuft = (x: number, z: number, _c: number, s = 1) => { const g = put('herbe', Math.floor(rnd() * 4), x, z, s * 1.1); g.castShadow = false; this.sway.push(g); };
    const rock = (x: number, z: number, _c: number, s = 0.3 + rnd() * 0.45) => { put('rocher', Math.floor(rnd() * 4), x, z, s * 2); solid(x, z, s + 0.15); };
    const pine = (x: number, z: number, k: number, h = 1.7 + rnd() * 1.1) => { put('sapin', k, x, z, h * 0.72); high(); solid(x, z, 0.2 + h * 0.1); };
    const pond = (x: number, z: number, s: number) => {
      s = Math.round(s * 10) / 10;
      const water = new THREE.Mesh(cap(s, 0.06), WATER);
      water.receiveShadow = true;
      // Une berge sombre déborde sous l'eau : la mare est cernée, et posée sur la courbure.
      this.add(group(flat(mesh(cap(s + 0.22, 0.03), 0x3f6f6a, 0, 0, 0, false)), flat(water), flat(part(G.pad, 0x5fae68, s * 0.3, 0.09, s * 0.12, 1.1)), flat(part(G.pad, 0x6fbf78, -s * 0.35, 0.09, -s * 0.1, 0.8))), x, z, rnd() * 6);
      slow(x, z, s);
    };
    const bush = (x: number, z: number, _a: number, _b: number, s = 0.45 + rnd() * 0.3) => { put('buisson', Math.floor(rnd() * 4), x, z, s * 1.7); solid(x, z, s * 0.9); };
    const palm = (x: number, z: number) => { const h = 0.95 + rnd() * 0.5; put('palmier', Math.floor(rnd() * 4), x, z, h); high(); solid(x, z, 0.3); };
    const [F, M, D] = RINGS;
    /** Un arbre à tête ronde : feuillu de la jungle, arbre du marais. */
    const broad = (x: number, z: number, k: number, h = 1.5 + rnd() * 0.9) => { put('feuillu', k, x, z, h * 0.62); high(); solid(x, z, 0.3 + h * 0.06); };
    /** Une aiguille de glace, pour les cimes. */
    const ice = (x: number, z: number) => { put('glace', Math.floor(rnd() * 4), x, z, 0.6 + rnd() * 0.7); solid(x, z, 0.4); };
    // Les arbres du continent : sapins chez soi et dans le nord, feuillus et palmiers dans l'archipel.
    const tree = L === 1 ? (x: number, z: number, k: number) => (k % 3 ? broad(x, z, k, 2.2 + rnd() * 1.4) : palm(x, z)) : pine;

    // Trois repères qu'on reconnaît de loin : l'arbre géant, le grand lac, les pierres levées.
    tint(0);
    if (L === 1) broad(-13, -17, 0, 6); else pine(-13, -17, 0, 6.5);
    tint(1);
    pond(34, 30, 6);
    tint(2);
    if (L === 1) {
      // Dans l'archipel, c'est un volcan qui fume au bout du monde.
      this.add(group(plantOf('volcan', 0, '', (c) => c)), -52, 52);
      solid(-52, 52, 6.2);
    } else for (let i = 0; i < 7; i++) {
      const sa = (i / 7) * Math.PI * 2;
      const x = -52 + Math.sin(sa) * 3.2, z = 52 + Math.cos(sa) * 3.2;
      this.add(group(skin('menhir', i)), x, z, -sa);
      solid(x, z, 0.45);
    }

    // Forêt : sapins, rochers, champignons, et des ronces qui ralentissent.
    tint(0);
    scatter(170, 5, F - 1, 0.9, tree);
    scatter(40, 5, F, 0.7, (x, z) => rock(x, z, 0x9a9a92));
    scatter(40, 5, F, 0.4, (x, z) => put('champignon', Math.floor(rnd() * 4), x, z, 0.8 + rnd() * 0.5));
    scatter(24, 8, F - 2, 1.7, (x, z) => {
      put('ronces', Math.floor(rnd() * 4), x, z, 1.15);
      slow(x, z, 1.6);
    });
    scatter(150, 2, F, 0.2, (x, z, k) => tuft(x, z, k % 2 ? 0x6fae5a : 0x7fbf6a));
    scatter(50, 5, F, 0.7, (x, z, k) => bush(x, z, k % 2 ? 0x5fae68 : 0x4f9a5c, 0x6fbf78));
    scatter(18, 6, F, 1.1, (x, z) => { put('souche', Math.floor(rnd() * 4), x, z, 1); solid(x, z, 0.55); });
    scatter(70, 4, F, 0.2, (x, z) => { put('fleur', Math.floor(rnd() * 4) , x, z, 1.1).castShadow = false; });

    // Marais : des mares où l'on patauge, des arbres à grosse tête, des roseaux.
    tint(1);
    scatter(L === 2 ? 30 : 80, F + 2, M - 2, 2.2, (x, z) => pond(x, z, 1.3 + rnd() * 1.3));
    scatter(L === 2 ? 90 : 300, F + 1, M - 1, 0.9, (x, z, k) => {
      // La toundra n'a presque plus d'arbres : quelques sapins rabougris.
      if (L === 2) { pine(x, z, k, 0.9 + rnd() * 0.6); return; }
      put('saule', k, x, z, 0.85 + rnd() * 0.45);
      solid(x, z, 0.4);
    });
    scatter(320, F, M, 0.2, (x, z, k) => tuft(x, z, k % 2 ? 0x8fb86a : 0x7fa85a, 2));
    scatter(260, F, M, 0.2, (x, z) => { put('roseau', Math.floor(rnd() * 4), x, z, 0.8 + rnd() * 0.4).castShadow = false; });
    scatter(110, F + 1, M, 0.7, (x, z, k) => bush(x, z, k % 2 ? 0x5f946c : 0x4f8a7a, 0x6fa27a));
    scatter(60, F + 1, M, 0.7, (x, z) => rock(x, z, 0x7f8f86));
    scatter(60, F, M, 0.4, (x, z) => put('champignon', Math.floor(rnd() * 4), x, z, 0.9 + rnd() * 0.6));

    // Dunes : cactus, pierres chaudes, bosses de sable et plaques de sable mou.
    tint(2);
    scatter(90, M + 2, D - 1, 1.8, (x, z) => { const s = Math.round((1.3 + rnd() * 1.0) * 10) / 10; this.add(group(flat(mesh(cap(s, 0.04), 0xc9a86a, 0, 0, 0, false))), x, z); slow(x, z, s); });
    // Des oasis : une mare et ses palmiers.
    scatter(9, M + 5, D - 4, 5, (x, z) => { pond(x, z, 2.4); for (let i = 0; i < 4; i++) { const a = i * 1.6 + rnd(); (L === 2 ? ice : palm)(x + Math.sin(a) * 3.3, z + Math.cos(a) * 3.3); } });
    scatter(150, M + 1, D + 4, 1.6, (x, z, k) => { const s = 1.8 + rnd(); this.add(group(flat(part(G.dome, k % 2 ? 0xf0dcae : 0xe6cd96, 0, -0.1, 0, s, s * 0.35, s, false))), x, z); });
    scatter(380, M + 1, D + 4, 0.8, (x, z, k) => {
      if (L === 2) { ice(x, z); return; }
      put('cactus', k, x, z, 0.8 + rnd() * 0.5);
      solid(x, z, 0.4);
    });
    scatter(240, M + 1, D + 4, 0.7, (x, z) => rock(x, z, 0xc9a27a));
    scatter(90, M + 1, D + 4, 0.6, L === 2 ? (x, z) => rock(x, z, 0x9aa4ac, 0.6 + rnd() * 0.7) : palm);
    scatter(140, M + 1, D + 4, 0.6, (x, z, k) => bush(x, z, k % 2 ? 0xb9a86a : 0xa9985a, 0xc9b87a, 0.3 + rnd() * 0.2));
    scatter(300, M, D + 4, 0.2, (x, z, k) => tuft(x, z, k % 2 ? 0xb9b86a : 0xa9a85a, 0.9));

    tint(-1);
    // À ramasser en marchant : des mottes d'argile et des pièces perdues, plus généreuses loin de la serre.
    scatter(10 + this.reach * 12, 7, this.edge - 2, 0.6, (x, z, k) => {
      const kind = k % 2 ? 'clay' : 'coins', far = Math.hypot(x, z);
      const inner = new THREE.Group();
      if (kind === 'clay') inner.add(part(G.clod, 0xb9744f, 0, 0.2, 0), part(G.clod, 0xc98360, 0.24, 0.12, 0.1, 0.6));
      else {
        const coin = part(G.coin, 0xf2c94c, 0, 0.55, 0);
        coin.rotation.x = Math.PI / 2;
        inner.add(coin);
      }
      this.pickups.push({ thing: this.add(group(inner), x, z), inner, kind, n: kind === 'clay' ? (far > RINGS[1] ? 3 : far > RINGS[0] ? 2 : 1) : Math.round(far / 10) * 5 + 10, got: false, lift: 0 });
    });

    // Au bord de la dernière région ouverte, une mer de nuages cache la suite.
    // Elle commence là où l'on est arrêté : on bute dans les nuages, jamais dans le vide.
    this.puffs = this.puffs.length ? this.puffs : [1, 2, 3, 4, 5].map((k) => cloud(0.95, k));
    this.raise = () => {
      const n = Math.round((this.edge * Math.PI * 2) / 1.1);
      for (let k = 0; k < n; k++) {
        const s = 1.0 + rnd() * 0.6, a = (k / n) * Math.PI * 2, r = this.edge - 0.3 + (k % 3) * 1.2 + rnd() * 0.5;
        const puff = this.puffs[k % 5].clone();
        puff.scale.setScalar(s);
        this.wall.push({ thing: this.add(group(puff), Math.sin(a) * r, -Math.cos(a) * r, rnd() * 6), inner: puff });
      }
    };
    this.raise();
    this.glades = glades.map((g) => this.buildGlade(g, rnd));

    // La serre, au centre de la carte : un pavillon de verre. C'est là qu'il faut être quand la nuit tombe.
    const house = buildHouse();
    house.scale.setScalar(1.25);
    this.add(house, 0, 0);
    solid(0, 0, 2.3);
    for (let i = 0; i < 5; i++) this.add(group(flat(part(G.disc, 0xd9cdb8, 0, 0.04, 0, 0.34, 1, 0.34, false))), (i % 2) * 0.3 - 0.15, -3.0 - i * 0.7);

    // Le personnage : chapeau de paille, sac à dos. Il reste au sommet de la planète, c'est elle qui roule.
    this.hero = buildHero(this.gear);
    this.lamp = this.hero.userData.lamp ?? null;
    this.hero.position.set(0, R, 0);
    w.add(this.hero);

    // Des nuages tournent lentement autour de la planète.
    this.clouds = new THREE.Group();
    for (let k = 0; k < 14; k++) {
      const puff = cloud(1.1 + rnd() * 0.9, k + 2);
      const d = new THREE.Vector3().setFromSphericalCoords(R + 7 + rnd() * 3, 0.9 + rnd() * 1.8, rnd() * Math.PI * 2);
      puff.position.copy(d);
      puff.quaternion.setFromUnitVectors(UP, d.clone().normalize());
      this.clouds.add(puff);
    }
    w.add(this.clouds);

    finish(w);
    // Ce qui est à plat sur le sol ne prend pas de contour encré : il ferait une bande noire.
    w.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.userData.flat) return;
      m.material = (m.material as THREE.Material).clone();
      m.material.userData.outlineParameters = { visible: false };
    });
    this.paint();
    for (const t of this.things) this.wrap(t);
  }

  /** Une clairière : sa borne gravée, trois buttes de terre, un cercle de pierres, et la brume ou les fleurs. */
  private buildGlade(g: Glade, rnd: () => number): GladeView {
    const view: GladeView = { ...g, beds: [...g.beds], mounds: [], mist: [], bloom: [], sleep: g.asleep ? 1 : 0 };
    const s = new Sculpt();
    s.ball(0, 0.05, 0, 0.55, 0.16, 0.5, grad(0x8f88a4, 0xb4acc4), 7);
    s.place(0, 0, 0, 0.12, 0, 0.05, 1, () => s.lathe([[0.3, 0], [0.27, 0.9], [0.2, 1.12], [0, 1.2]], grad(0x9a94ac, 0xcac4d4), 7));
    // Une feuille gravée : la marque de Mélisse.
    s.place(0, 0.45, 0.26, 0, 0.05, 0, 1, () => s.leaf({ len: 0.5, w: 0.26, shape: 'oval', thick: 0.35, paint: 0xf2c94c, seg: 6 }));
    this.add(group(s.mesh()), g.x, g.z, 0.3);
    this.solids.push({ x: g.x, z: g.z, r: 0.4 });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.2;
      const m = plantOf('rocher', k % 4, `${this.land}|glade`, (c) => c);
      m.scale.setScalar(0.5 + (k % 3) * 0.12);
      this.add(group(m), g.x + Math.sin(a) * (GLADE - 0.35), g.z + Math.cos(a) * (GLADE - 0.35), k);
    }
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI / 3, x = g.x + Math.sin(a) * MOUNDS, z = g.z + Math.cos(a) * MOUNDS;
      const d = new Sculpt();
      d.ball(0, 0, 0, 0.55, 0.22, 0.55, grad(0x5a3f34, 0x8a6248), 9, (v) => 1 + 0.08 * Math.sin(v.x * 9 + k) * Math.cos(v.z * 8));
      const inner = group(d.mesh());
      this.add(group(inner), x, z, 0);
      view.mounds.push({ x, z, inner, plant: null, pop: 0 });
      if (g.beds[k]) this.setPlant(view, k, g.beds[k]!);
    }
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, r = k % 3 ? GLADE - 0.5 : 1.1;
      const puff = this.puffs[k % 5].clone();
      puff.scale.setScalar(0.55 + (k % 4) * 0.14);
      view.mist.push({ thing: this.add(group(puff), g.x + Math.sin(a) * r, g.z + Math.cos(a) * r, rnd() * 6), inner: puff, phase: k * 0.8 });
    }
    for (let k = 0; k < 26; k++) {
      const a = rnd() * 6.28, r = 0.8 + rnd() * (GLADE - 1.2);
      const x = g.x + Math.sin(a) * r, z = g.z + Math.cos(a) * r;
      if (view.mounds.some((m) => Math.hypot(m.x - x, m.z - z) < 0.75)) continue;
      const f = plantOf(k % 4 ? 'fleur' : 'herbe', k % 4, `${this.land}|glade`, (c) => c);
      f.castShadow = false;
      const h = new THREE.Group();
      h.add(f);
      h.userData.k = 0.9 + rnd() * 0.5;
      h.scale.setScalar(view.sleep ? 0.001 : h.userData.k);
      this.add(group(h), x, z, rnd() * 6);
      view.bloom.push(h);
    }
    this.gladeMist(view, 0);
    return view;
  }
  private setPlant(v: GladeView, k: number, id: string): void {
    const m = v.mounds[k], p = finish(buildPlant(SPECIES_BY_ID[id], 4, 1, 0));
    p.scale.setScalar(1.15);
    p.position.y = 0.16;
    m.inner.add(p);
    m.plant = p;
    v.beds[k] = id;
  }
  /** La brume d'une clairière : elle flotte sur place, puis monte et s'efface au réveil. */
  private gladeMist(v: GladeView, t: number): void {
    v.mist.forEach((o, k) => {
      const base = 0.55 + (k % 4) * 0.14;
      o.inner.visible = v.sleep > 0.01;
      o.inner.position.y = 0.25 + Math.sin(t * 0.7 + o.phase) * 0.14 + (1 - v.sleep) * 4;
      o.inner.scale.setScalar(Math.max(0.001, base * Math.min(1, v.sleep * 1.6)));
    });
  }
  /** Clairière endormie la plus proche parmi les régions ouvertes : direction et distance. */
  get story(): { angle: number; dist: number } | null {
    let best: { angle: number; dist: number } | null = null;
    for (const g of this.glades) {
      if (!g.asleep || g.ring >= this.reach) continue;
      const dist = Math.hypot(g.x - this.px, g.z - this.pz);
      if (!best || dist < best.dist) best = { angle: Math.atan2(g.x - this.px, -(g.z - this.pz)), dist };
    }
    return best;
  }
  /** Position à l'écran de la butte à portée. */
  bedRect(): { x: number; y: number } | null {
    const g = this.bed && this.glades.find((x) => x.ring === this.bed!.ring);
    if (!g || !this.bed) return null;
    const m = g.mounds[this.bed.k], q = this.screen(m.inner.parent!.position.clone().multiplyScalar(1 + 1.1 / R));
    return q.ok ? q : null;
  }
  get digging(): number { return Math.min(1, this.dig / 0.7); }
  /** Pose la plante choisie dans la butte creusée ; à la troisième, la clairière se réveille. */
  private plantBed(): void {
    const at = this.bed, g = at && this.glades.find((x) => x.ring === at.ring);
    this.dig = 0;
    this.down = null;
    if (!at || !g) return;
    const id = this.onBed(at.ring, at.k);
    if (!id) return;
    this.setPlant(g, at.k, id);
    g.mounds[at.k].pop = 1;
    this.bed = null;
    if (g.beds.every(Boolean)) { this.waking = 4.6; this.wokenRing = at.ring; g.asleep = false; }
    this.onChange();
  }
  /** Ouvre la région suivante sans quitter l'expédition : la mer de nuages recule, de nouvelles plantes apparaissent. */
  extend(list: { id: string; hidden: boolean; tier: number; ring: number }[]): void {
    if (this.reach >= RINGS.length) return;
    this.reach++;
    this.oldWall = this.wall;
    this.wall = [];
    this.raise();
    this.seat(list);
    for (const th of this.things) this.wrap(th);
  }

  /** Fait défiler la peinture du sol sous le personnage. */
  private paint(): void {
    this.uni?.uP.value.set(this.px, this.pz);
  }

  // ---------- lecture pour l'interface ----------

  private screen(q: THREE.Vector3): { x: number; y: number; ok: boolean } {
    const c = q.clone().applyMatrix4(this.camera.matrixWorldInverse);
    const s = q.clone().project(this.camera);
    return { x: (s.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (1 - (s.y * 0.5 + 0.5)) * this.canvas.clientHeight, ok: c.z < -0.3 };
  }
  private above(f: Find, h: number): THREE.Vector3 {
    return f.thing.obj.position.clone().multiplyScalar(1 + h / R);
  }

  /** Position écran de la plante à portée, pour y accrocher son étiquette. */
  nearRect(): { x: number; y: number } | null {
    const f = this.finds[this.near];
    if (!f) return null;
    const s = this.screen(this.above(f, -0.35));
    return s.ok ? s : null;
  }
  /** Toucher l'étiquette vaut toucher la plante. */
  touchNear(): void {
    const f = this.finds[this.near];
    if (f && !f.taken && !f.cover && !this.picking && !this.ended) this.take(f);
  }
  get nearHidden(): boolean {
    return !!this.finds[this.near]?.cover;
  }
  get nearId(): string {
    return this.finds[this.near]?.id ?? '';
  }
  get full(): boolean {
    return this.basket.length >= this.cap;
  }
  /** Distance à la serre, en mètres. */
  /**
   * Ce que vise l'aiguille dorée de la boussole, selon son niveau : la plante rare la plus proche à 25 m, puis 50 m,
   * puis partout ; ensuite les exotiques et légendaires d'abord ; au dernier niveau, elle dit laquelle.
   */
  get rare(): { angle: number; dist: number; id: string | null } | null {
    const lv = this.compass;
    if (!lv) return null;
    const range = lv === 1 ? 25 : lv === 2 ? 50 : Infinity;
    let best: Find | null = null, bd = Infinity;
    for (const f of this.finds) {
      if (f.taken || f.tier < 1 || Math.hypot(f.thing.x, f.thing.z) > this.edge) continue;
      const d = Math.hypot(f.thing.x - this.px, f.thing.z - this.pz);
      if (d > range) continue;
      // Au niveau 4, une trouvaille lointaine passe avant une rare ordinaire.
      const score = d - (lv >= 4 && f.tier === 2 ? 1000 : 0);
      if (score < bd) { bd = score; best = f; }
    }
    if (!best) return null;
    return { angle: Math.atan2(-(best.thing.x - this.px), best.thing.z - this.pz), dist: Math.hypot(best.thing.x - this.px, best.thing.z - this.pz), id: lv >= 5 ? best.id : null };
  }
  /** La plante à découvrir la plus proche, buissons compris une fois qu'il n'y a plus rien à découvert. */
  get seek(): { angle: number; dist: number } | null {
    if (this.full) return null;
    let best: Find | null = null, bd = Infinity;
    for (const f of this.finds) {
      if (f.taken || !this.unknown(f.id) || Math.hypot(f.thing.x, f.thing.z) > this.edge) continue;
      const d = Math.hypot(f.thing.x - this.px, f.thing.z - this.pz) + (f.cover ? 40 : 0);
      if (d < bd) { bd = d; best = f; }
    }
    return best ? { angle: Math.atan2(best.thing.x - this.px, -(best.thing.z - this.pz)), dist: Math.hypot(best.thing.x - this.px, best.thing.z - this.pz) } : null;
  }
  /** Une clairière réveillée sert d'étape : le ballon d'Ama y attend. */
  get atStop(): boolean { return this.glades.some((g) => !g.asleep && Math.hypot(g.x - this.px, g.z - this.pz) < GLADE + 1.2); }
  /** On arrive en ballon au bord d'une clairière réveillée, le regard vers la suite. */
  land0(ring: number, to: { x: number; z: number }): void {
    const g = this.glades.find((v) => v.ring === ring);
    if (!g) return;
    const d = Math.hypot(to.x - g.x, to.z - g.z) || 1;
    this.fx = (to.x - g.x) / d; this.fz = (to.z - g.z) / d;
    this.px = g.x + this.fx * (GLADE + 0.8); this.pz = g.z + this.fz * (GLADE + 0.8);
    this.out = true;
  }
  /** Le ballon ramène à la serre sans refaire le chemin. */
  lift(): void { if ((this.atStop || (this.atCamp && this.out)) && !this.picking && !this.ended) this.finish(); }
  get campDist(): number {
    return Math.hypot(this.px, this.pz);
  }
  /** On s'est éloigné au moins une fois : la serre propose de rentrer. */
  get canEnter(): boolean { return this.atCamp && this.out; }
  get atCamp(): boolean {
    return this.campDist < CAMP;
  }
  /** Angle de la serre à l'écran : 0 vers le haut, positif à droite. */
  get campAngle(): number {
    return Math.atan2(-this.px, this.pz);
  }
  /** 0 en plein jour, 1 à la nuit tombée. Partie de nuit, la sortie reste dans le noir. */
  get night(): number {
    const n = Math.max(0, Math.min(1, 1 - this.left / (TREK_TIME * 0.45)));
    return this.dark ? Math.max(0.9, n) : n;
  }
  get lantern(): number {
    return this.gear.lantern ?? 0;
  }
  /** Le personnage à l'écran, pour centrer la lumière de la lanterne. */
  get heroScreen(): { x: number; y: number } {
    const s = this.screen(new THREE.Vector3(0, R + 0.6, 0));
    return { x: s.x, y: s.y };
  }
  /** Part du jour qui reste, 0..1. */
  get day(): number {
    return this.left / this.total;
  }

  // ---------- gestes ----------

  private at(e: PointerEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  private onPlant(p: { x: number; y: number }): boolean {
    const f = this.finds[this.near];
    if (!f) return false;
    const s = this.screen(this.above(f, 0.6));
    return s.ok && Math.hypot(p.x - s.x, p.y - s.y) < 62;
  }

  private onDown(e: PointerEvent): void {
    if (!this.active || this.ended || this.picking || this.waking > 0) return;
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.at(e);
    const onPlant = this.onPlant(p);
    this.down = { x: p.x, y: p.y, sx: p.x, sy: p.y, t: performance.now(), rub: onPlant && this.nearHidden };
    const spot = this.bedRect();
    if (spot && Math.hypot(p.x - spot.x, p.y - spot.y - 34) < 70) { this.dig = 0.001; this.fx = 0; this.fz = -1; this.onChange(); return; }
    if (!onPlant) this.stick = { x: p.x, y: p.y, dx: 0, dy: 0 };
    this.onChange();
  }

  private onMove(e: PointerEvent): void {
    const d = this.down;
    if (!d || !this.active) return;
    const p = this.at(e);
    if (this.dig > 0) { if (Math.hypot(p.x - d.sx, p.y - d.sy) > 60) this.dig = 0; return; }
    if (d.rub) {
      // On frotte le fourré pour écarter ses branches.
      const f = this.finds[this.near];
      if (f?.cover) {
        f.rub += Math.hypot(p.x - d.x, p.y - d.y);
        f.cover.rotation.z = Math.sin(f.rub * 0.08) * 0.12;
        f.cover.scale.setScalar(1 - Math.min(0.35, f.rub / 900));
        if (f.rub > 320) {
          f.inner.remove(f.cover);
          f.cover = null;
          f.inner.children[0].visible = true;
          f.fly = -1;
          this.down = null;
          this.onEvent('reveal', f.id);
          this.onChange();
        }
      }
    } else if (this.stick) {
      const dx = p.x - this.stick.x, dy = p.y - this.stick.y, len = Math.hypot(dx, dy), k = len > 70 ? 70 / len : 1;
      this.stick.dx = dx * k;
      this.stick.dy = dy * k;
      this.onChange();
    }
    d.x = p.x; d.y = p.y;
  }

  private onUp(e: PointerEvent): void {
    const d = this.down;
    this.down = null;
    if (this.dig > 0) { this.dig = 0; this.onChange(); return; }
    const hadStick = !!this.stick;
    this.stick = null;
    if (hadStick) this.onChange();
    if (!d || !this.active || this.ended || d.rub || this.picking) return;
    const p = this.at(e);
    this.goto = null;
    // Une touche brève sur la plante à portée : la cueillette commence.
    if (Math.hypot(p.x - d.sx, p.y - d.sy) > 12 || performance.now() - d.t > 400) return;
    const f = this.finds[this.near];
    // Une plante qu'on voit mais qui n'est pas à portée : on y va.
    if (!this.onPlant(p)) { this.aim(p); return; }
    this.take(f);
  }
  /** Le personnage marche vers la plante ou la butte qu'on vient de toucher. */
  private aim(p: { x: number; y: number }): void {
    let best = 62;
    const see = (t: Thing, h: number, plant: number) => {
      if (!t.obj.visible) return;
      const s = this.screen(t.obj.position.clone().multiplyScalar(1 + h / R)), d = Math.hypot(s.x - p.x, s.y - p.y);
      if (s.ok && d < best) { best = d; this.goto = { x: t.x, z: t.z, plant, since: 0, dist: Infinity }; }
    };
    this.finds.forEach((f, i) => { if (!f.taken) see(f.thing, 0.6, i); });
    for (const k of this.pickups) if (!k.got) see(k.thing, 0.3, -1);
    if (this.goto) this.onEvent('goto');
  }
  private take(f: Find | undefined): void {
    if (!f || f.cover) return;
    if (this.full) { this.onChange(); return; }
    this.picking = true;
    this.fx = f.thing.x - this.px; this.fz = f.thing.z - this.pz;
    this.onChange();
    this.onPick(f.id);
  }

  /** Résultat du jeu de cueillette : 0 la plante est abîmée, 1 elle est cueillie, 2 cueillette parfaite (une graine en plus). */
  resolve(score: number): void {
    const f = this.finds[this.near];
    this.picking = false;
    this.last = performance.now();
    if (!f || f.taken) return;
    f.taken = true;
    this.near = -1;
    if (score <= 0) {
      f.fly = 0.5;
      this.onEvent('miss', f.id);
    } else {
      f.fly = 1;
      this.basket.push(f.id);
      if (score >= 2) { this.bonus.push(f.id); this.onEvent('perfect', f.id); }
      else this.onEvent('pick', f.id);
    }
    this.onChange();
  }

  private finish(): void {
    if (this.ended) return;
    this.ended = true;
    this.stick = null;
    setTimeout(() => this.onEnd(), this.lost ? 1400 : 300);
  }

  /** Un pas vers le but. Arrivé, on s'occupe de la plante ; coincé, on renonce. */
  private towards(g: NonNullable<Planet['goto']>, dt: number): { x: number; z: number } {
    const dx = g.x - this.px, dz = g.z - this.pz, d = Math.hypot(dx, dz);
    g.since = d < g.dist - 0.02 ? 0 : g.since + dt;
    g.dist = Math.min(g.dist, d);
    if (d < REACH * 0.62 || g.since > 0.9) {
      this.goto = null;
      if (d < REACH && g.plant >= 0 && !this.finds[g.plant].taken) { this.near = g.plant; this.onChange(); this.take(this.finds[g.plant]); }
      return { x: 0, z: 0 };
    }
    return { x: dx / d, z: dz / d };
  }

  // ---------- image ----------

  private frame = (now: number): void => {
    if (!this.active) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t = now / 1000;
    const cam = this.camera;

    if (!this.ended && !this.picking && this.waking <= 0) {
      const before = Math.ceil(this.left);
      // Le soleil attend celui qui plante : personne n'est chassé d'une clairière à moitié ravivée.
      const planting = this.glades.some((g) => g.asleep && g.ring < this.reach && g.beds.some(Boolean) && Math.hypot(g.x - this.px, g.z - this.pz) < GLADE + 1);
      if ((!this.calm || this.basket.length) && !planting) this.left = Math.max(0, this.left - dt);
      if (Math.ceil(this.left) !== before) this.onChange();
      if (!this.dusk && this.left < 35) { this.dusk = true; this.onEvent('dusk'); }
      if (this.left <= 0) {
        if (!this.atCamp && !this.atStop) {
          // Surpris par la nuit : on rentre à tâtons en semant la moitié du panier.
          this.lost = true;
          this.basket = this.basket.slice(0, Math.ceil(this.basket.length / 2));
          this.onChange();
        }
        this.finish();
      }
    }

    // Marche : le personnage va là où pousse le pouce, et la planète roule sous lui.
    let moving = false;
    if (this.stick && Math.hypot(this.stick.dx, this.stick.dy) > 12 || this.bed) this.goto = null;
    if ((this.stick || this.goto) && !this.picking && !this.ended && this.waking <= 0) {
      const way = this.goto ? this.towards(this.goto, dt) : this.stick ? { x: this.stick.dx / 70, z: this.stick.dy / 70 } : { x: 0, z: 0 };
      const sx = way.x, sz = way.z, len = Math.hypot(sx, sz);
      if (len > 0.12) {
        moving = true;
        const slowed = this.slows.some((o) => Math.hypot(o.x - this.px, o.z - this.pz) < o.r);
        if (slowed && !this.slowed) this.onEvent('slow');
        this.slowed = slowed;
        // Le pas s'allonge en une demi-seconde, et ralentit près d'une plante, d'une butte ou de la serre : on ne dépasse plus son but.
        this.run = Math.min(1, this.run + dt * 1.6);
        const close = this.near >= 0 || this.bed || (this.out && this.campDist < 5);
        const v = this.run * (close ? 0.7 : 1) * Math.min(1, len) * SPEED * this.speed * (slowed ? this.slow : 1) * dt;
        this.fx = sx / len; this.fz = sz / len;
        this.px += this.fx * v; this.pz += this.fz * v;
        this.step += v;
        // On contourne les troncs, les rochers et la serre.
        for (const o of this.solids) {
          const dx = this.px - o.x, dz = this.pz - o.z, d = Math.hypot(dx, dz), min = o.r + 0.4;
          if (d < min && d > 0.001) { this.px = o.x + (dx / d) * min; this.pz = o.z + (dz / d) * min; }
        }
        // Le bout du monde connu : la mer de nuages, ou le bord de la carte.
        const far = Math.hypot(this.px, this.pz), lim = this.edge + 0.2;
        if (far > lim) {
          this.px *= lim / far; this.pz *= lim / far;
          if (now - this.wallAt > 5000) { this.wallAt = now; this.onEvent('wall', this.reach < RINGS.length ? 'lock' : 'end'); }
        }
        // Rentrer, c'est revenir pousser la porte de la serre.
        if (far > 4.4) this.out = true;
        // Il faut pousser un instant : frôler le mur en passant ne met pas fin à la sortie.
        this.push = far < 3.05 && this.out && -(this.fx * this.px + this.fz * this.pz) > 0.6 * far ? this.push + dt : 0;
        if (this.push > 0.8) this.finish();
        const ring = Math.min(this.reach - 1, this.ringAt(this.px, this.pz));
        if (ring !== this.biome) { this.biome = ring; this.onEvent('region', String(ring)); }
      }
    }
    if (!moving) this.run = 0.3;
    this.hero.rotation.y = Math.atan2(-this.fx, -this.fz);
    this.hero.position.y = R + (moving ? Math.abs(Math.sin(this.step * 2.6)) * 0.07 : 0);
    this.gait += ((moving ? 1 : 0) - this.gait) * Math.min(1, dt * 9);
    stride(this.hero.userData.body, this.step * 2.6, this.gait, t);
    if (moving || this.zoom > 16) { this.paint(); for (const th of this.things) this.wrap(th); }
    // Un arbre qui passe entre l'œil et le personnage se fait tout petit : on ne se perd jamais de vue.
    for (const th of this.things) {
      if (!th.tall || !th.obj.visible) continue;
      const dx = Math.abs(th.x - this.px), dz = th.z - this.pz, low = this.zoom < 20 && dz > 0.15 && dz < 6.5 && dx < 1.5 + dz * 0.12;
      th.low = (th.low ?? 0) + ((low ? 1 : 0) - (th.low ?? 0)) * Math.min(1, dt * 9);
      th.obj.scale.setScalar(1 - 0.72 * th.low);
    }

    // La caméra : de très haut au départ (on voit toute la planète), puis elle plonge derrière le personnage.
    this.intro = Math.max(0, this.intro - dt);
    const goal = this.intro > 0 ? 66 : this.waking > 0 ? 24 : this.picking ? 9 : this.ended ? 30 : 13;
    this.zoom += (goal - this.zoom) * Math.min(1, dt * (this.zoom > 16 && !this.ended ? 1.6 : 3));
    const z = this.zoom, far = Math.max(0, Math.min(1, (z - 16) / 34));
    // De loin, on regarde la planète entière ; de près, le personnage, un peu en avant de lui.
    cam.position.set(0, R + z * (0.87 + 0.13 * far), z * 0.68 * (1 - far));
    cam.up.set(0, far > 0.5 ? 0 : 1, far > 0.5 ? -1 : 0);
    cam.lookAt(0, (R + 0.6) * (1 - far), -2.0 * (1 - far));
    cam.updateMatrixWorld(true);

    // Clairières : la butte à portée, le doigt qui creuse, la brume qui se lève.
    if (this.dig > 0) {
      this.dig += dt;
      if (Math.floor(this.dig * 6) !== Math.floor((this.dig - dt) * 6)) this.onEvent('dig');
      if (this.dig >= 0.7) this.plantBed();
    } else if (!this.picking && this.waking <= 0) {
      let hit: { ring: number; k: number } | null = null, near = 1.7;
      for (const g of this.glades) if (g.asleep) g.mounds.forEach((m, k) => { const d = Math.hypot(m.x - this.px, m.z - this.pz); if (!g.beds[k] && d < near) { near = d; hit = { ring: g.ring, k }; } });
      const h = hit as { ring: number; k: number } | null;
      if (h?.ring !== this.bed?.ring || h?.k !== this.bed?.k) { this.bed = h; this.onChange(); }
    }
    for (const g of this.glades) {
      if (Math.hypot(g.x - this.px, g.z - this.pz) > 26) continue;
      if (!g.asleep && g.sleep > 0 && this.waking < 3.6) {
        g.sleep = Math.max(0, g.sleep - dt * 0.42);
        this.uni!.uG.value[g.ring].z = g.sleep;
        g.bloom.forEach((b, i) => { const k = Math.max(0, Math.min(1, (1 - g.sleep) * 2.2 - (i / g.bloom.length) * 1.1)); b.scale.setScalar(Math.max(0.001, b.userData.k * k * (1 + 0.35 * Math.sin(k * Math.PI)))); });
      }
      this.gladeMist(g, t);
      g.mounds.forEach((m, k) => {
        const dug = this.dig > 0 && this.bed?.ring === g.ring && this.bed.k === k;
        m.inner.rotation.z = dug ? Math.sin(t * 40) * 0.06 : 0;
        if (m.pop > 0) { m.pop = Math.max(0, m.pop - dt * 1.3); m.plant?.scale.setScalar(1.15 * (1 - m.pop) * (1 + 0.5 * Math.sin(m.pop * Math.PI))); }
      });
    }
    if (this.waking > 0) {
      this.waking -= dt;
      if (this.waking <= 0) { const ring = this.wokenRing; this.waking = 0; this.onWake(ring); }
    }
    if (this.uni && this.uni.uEdge.value < this.edge) this.uni.uEdge.value = Math.min(this.edge, this.uni.uEdge.value + dt * 14);
    if (this.oldWall.length) {
      for (const o of this.oldWall) { o.inner.scale.multiplyScalar(Math.max(0, 1 - dt * 1.1)); o.inner.position.y += dt * 1.2; }
      if (this.oldWall[0].inner.scale.x < 0.03) { const gone = new Set(this.oldWall.map((o) => o.thing)); for (const o of gone) this.world.remove(o.obj); this.things = this.things.filter((o) => !gone.has(o)); this.oldWall = []; }
    }

    // On ramasse ce sur quoi on marche.
    for (const k of this.pickups) {
      if (k.got) { if (k.inner.visible) { k.lift += dt * 4; k.inner.position.y = k.lift; k.inner.scale.multiplyScalar(1 - Math.min(1, dt * 5)); if (k.lift > 1.6) k.inner.visible = false; } continue; }
      if (k.kind === 'coins') k.inner.rotation.y = t * 2.5;
      if (this.ended || Math.hypot(k.thing.x - this.px, k.thing.z - this.pz) > 1.2) continue;
      k.got = true;
      const n = Math.round(k.n * this.lootMul);
      this.loot[k.kind] += n;
      this.onEvent(k.kind, String(n));
    }
    if (this.lamp) this.lamp.intensity = this.night * (2 + (this.gear.lantern ?? 1) * 0.8);
    const glow = this.hero.userData.glow as THREE.Mesh[] | undefined;
    if (glow) {
      const f = 1 + Math.sin(t * 7) * 0.04;
      (glow[0].material as THREE.MeshBasicMaterial).opacity = this.night * 0.55;
      glow[0].scale.setScalar(f);
      (glow[1].material as THREE.MeshBasicMaterial).opacity = this.night * 0.3;
    }
    this.glints.forEach((g, i) => { g.rotation.y = t * 0.6 + i; g.visible = this.zoom < 20; });
    this.clouds.rotation.y = t * 0.02;

    // La plante à portée de main : la plus proche.
    if (!this.picking && !this.bed) {
      let best = -1, bestD = REACH;
      this.finds.forEach((fd, i) => {
        if (fd.taken) return;
        const d = Math.hypot(fd.thing.x - this.px, fd.thing.z - this.pz);
        if (d < bestD) { bestD = d; best = i; }
      });
      if (best !== this.near) { this.near = best; this.onChange(); }
    }

    // Le soir tombe : la lumière baisse et rougit.
    const n = this.night;
    if (this.sun && this.amb) {
      this.sun.intensity = 2.15 - n * 1.7;
      this.sun.color.setHSL(0.11 - n * 0.07, 0.9, 0.82 - n * 0.2);
      this.amb.intensity = 1.75 - n * 1.0;
      this.amb.color.setRGB(0.72 - n * 0.3, 0.69 - n * 0.22, 1);
      this.sun.position.set(9 + n * 10, R + 16 - n * 9, 6);
    }

    this.sway.forEach((g, i) => { if (g.parent?.visible) g.rotation.z = Math.sin(t * 1.4 + i) * 0.12; });
    for (const fd of this.finds) {
      if (fd.fly > 0) {
        // Cueillie : la plante s'envole vers le panier.
        fd.fly = Math.max(0, fd.fly - dt * 2.2);
        fd.inner.position.y = (1 - fd.fly) * 1.6;
        fd.inner.scale.setScalar(Math.max(0.001, fd.fly));
        if (fd.fly === 0) fd.inner.visible = false;
      } else if (fd.fly < 0) {
        // Découverte : elle se déplie.
        fd.fly = Math.min(0, fd.fly + dt * 2.5);
        fd.inner.scale.setScalar(1 + Math.sin(-fd.fly * Math.PI) * 0.25);
      }
    }
    if (this.outline) this.outline.render(this.scene, cam);
    else this.renderer!.render(this.scene, cam);
    // L'étiquette de la plante proche et la boussole suivent chaque image.
    this.onChange();
  };
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
