import * as THREE from 'three';
import type { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { borrow, fit } from './stage';
import { SPECIES_BY_ID } from './data';
import type { Family } from './data';
import { buildPlant } from './plants3d';
import { airy, bake, finish, mat, matMap } from './styles';
import { buildPerson, carry, passerby, stride } from './people';
import { ball, box, cloud, css, cyl, jar, painted, tree } from './props';
import { shade } from './sculpt';
import type { Harvest } from './sim';
import { grants } from './knowledge';
import type { Wish } from './knowledge';

interface Item { h: Harvest; root: THREE.Group; home: THREE.Vector3; sold: boolean }
interface Client {
  seat: number;
  wish: Family | Wish | null;
  patience: number;
  max: number;
  /** 'in' il arrive, 'wait' il attend, 'happy' il repart servi, 'angry' il repart déçu. */
  state: 'in' | 'wait' | 'happy' | 'angry';
  root: THREE.Group;
  x: number;
  shake: number;
  hop: number;
  dir: number;
}

const HALF_FOV = 0.42;
const SEATS = [-0.85, 0, 0.85];
const TOP = 0.92;
const CLIENT_Z = -1.3;
const WHITE = 0xf8f6ee;

/**
 * L'étal du fleuriste : on est derrière le comptoir, les plantes de la réserve sont posées devant soi
 * et les clients défilent avec une envie et une patience. On sert en faisant glisser une plante jusqu'au client.
 * Comme l'expédition, la scène ne touche pas à la partie : l'interface encaisse chaque vente par `onSale`.
 */
export class Stall {
  active = false;
  earned = 0;
  served = 0;
  missed = 0;
  combo = 0;
  /** Clients encore à venir. */
  queue = 0;
  /** Plante tenue du doigt (-1 : aucune) et client visé. */
  held = -1;
  target = -1;
  onChange: () => void = () => {};
  /** Encaisse une vente et rend son montant. */
  onSale: (h: Harvest, wish: Family | Wish | null, patience: number, combo: number) => number = () => 0;
  onEvent: (kind: 'sale' | 'great' | 'refuse' | 'leave' | 'arrive', gain?: number, wish?: Family | Wish | null, sp?: string, combo?: number) => void = () => {};
  onEnd: () => void = () => {};
  /** L'envie d'un client : elle doit convenir à l'une des plantes `free`, celles que personne d'autre n'attend. `asked` : déjà entendues. */
  wishOf: (left: Harvest[], free: Harvest[], asked: Set<string>) => Family | Wish | null = () => null;
  /** Le joueur en sait-il assez sur cette plante pour reconnaître qu'elle convient ? */
  sureOf: (w: Wish, sp: string) => boolean = () => true;

  private renderer: THREE.WebGLRenderer | null = null;
  private outline: OutlineEffect | null = null;
  private scene = new THREE.Scene();
  private world = new THREE.Group();
  private camera = new THREE.PerspectiveCamera(70, 1, 0.1, 80);
  private items: Item[] = [];
  private clients: Client[] = [];
  private raf = 0;
  private last = 0;
  private nextIn = 1;
  private ended = 0;
  private count = 0;
  /** Les descriptions déjà entendues aujourd'hui : on n'en répète pas. */
  private asked = new Set<string>();
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TOP + 0.5));

  constructor(private canvas: HTMLCanvasElement) {
    this.scene.add(this.world);
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => this.onUp());
    window.addEventListener('resize', () => { if (this.active) this.resize(); });
  }

  open(stock: Harvest[]): void {
    ({ renderer: this.renderer, outline: this.outline } = borrow(this.canvas));
    this.earned = this.served = this.missed = this.combo = 0;
    this.held = this.target = -1;
    this.ended = 0;
    this.count = 0;
    this.nextIn = 0.8;
    // Pas plus de curieux que de plantes : personne ne repart fâché d'un étal vide.
    this.queue = stock.length;
    this.asked.clear();
    this.build(stock);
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
    this.items = [];
    this.clients = [];
  }

  /** Ferme l'étal : les clients présents repartent, la recette est comptée. */
  shut(): void {
    if (this.active && !this.ended) this.ended = 0.01;
  }

  resize(): void {
    if (!this.renderer) return;
    const { w, h } = fit(this.canvas);
    this.camera.aspect = w / h;
    this.camera.fov = Math.min(96, (2 * Math.atan(Math.tan(HALF_FOV) / this.camera.aspect) * 180) / Math.PI);
    this.camera.position.set(0, 2.55, 2.15);
    this.camera.lookAt(0, 1.5, -1.0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  // ---------- décor ----------

  private build(stock: Harvest[]): void {
    const w = this.world;
    this.scene.fog = null;
    w.add(new THREE.HemisphereLight(0xe4e4ff, 0xd8bcd2, 1.95));
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.2);
    sun.position.set(4, 9, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
    w.add(sun);
    const set = new THREE.Group();
    w.add(set);
    // La place pavée, peinte d'un bloc.
    const square = painted(new THREE.PlaneGeometry(44, 26), 1024, 640, (c) => {
      c.fillStyle = css(0xe6d8c0); c.fillRect(0, 0, 1024, 640);
      for (let y = 0; y < 32; y++) for (let x = -1; x < 40; x++) {
        const v = (x * 7 + y * 13) % 6;
        c.fillStyle = css([0xf0e4cc, 0xe8d8bc, 0xdccaae, 0xeee0c6, 0xe2d0b4, 0xd8c8b4][(v + 6) % 6]);
        c.beginPath(); c.roundRect(x * 27 + (y % 2) * 13, y * 20, 25, 18, 5); c.fill(); c.strokeStyle = 'rgba(110,84,90,.35)'; c.lineWidth = 1.4; c.stroke();
      }
    }, matMap);
    square.rotation.x = -Math.PI / 2;
    square.position.set(0, 0, -5);
    (square.material as THREE.Material).userData.outlineParameters = { visible: false };
    w.add(square);
    // Les façades : volets, jardinières, devantures.
    const fronts = [0xf6dca8, 0xf0a88e, 0xa8d4e4, 0xf8eedc, 0xcfe4a8, 0xecbcd4, 0xf2c890], shut = [0x4f9a90, 0x5a78b8, 0xd8604a, 0x6fa85a];
    for (let k = 0; k < 9; k++) {
      const x = -14 + k * 3.5, h = 4.4 + ((k * 7) % 4) * 0.55, c = fronts[(k * 3) % 7], sh = shut[k % 4], z = -11 + (k % 2) * 0.15;
      set.add(box(3.4, h, 1.6, c, x, h / 2, z - 0.8), box(3.55, 0.16, 1.8, shade(c, 0.35), x, h - 0.1, z - 0.8), box(3.45, 0.5, 0.06, shade(c, -0.12), x, 0.25, z + 0.02, false));
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3.6, 3), mat([0xd8604a, 0xc8703a, 0x7a6ab0][k % 3]));
      roof.rotation.set(Math.PI / 2, 0, Math.PI / 2); roof.scale.set(0.8, 1, 1.05); roof.position.set(x, h + 0.38, z - 0.8);
      set.add(roof, box(0.35, 0.9, 0.35, 0xc8785a, x + 1, h + 1.1, z - 0.9));
      for (const wy of h > 5 ? [h - 1.15, h - 2.5] : [h - 1.25]) for (const wx of [-0.85, 0.85]) {
        set.add(box(0.62, 0.86, 0.06, WHITE, x + wx, wy, z + 0.02, false), box(0.5, 0.74, 0.08, 0x9fdcf0, x + wx, wy, z + 0.02, false), box(0.04, 0.74, 0.1, WHITE, x + wx, wy, z + 0.02, false), box(0.5, 0.04, 0.1, WHITE, x + wx, wy, z + 0.02, false),
          box(0.24, 0.86, 0.07, sh, x + wx - 0.45, wy, z + 0.03, false), box(0.24, 0.86, 0.07, sh, x + wx + 0.45, wy, z + 0.03, false), box(0.7, 0.16, 0.2, 0xb0704a, x + wx, wy - 0.53, z + 0.12, false));
        for (let i = 0; i < 4; i++) set.add(ball(0.09, 0.08, 0.08, [0xf07a9a, 0xe2504a, 0xffffff, 0xf6cf4a][(i + k) % 4], x + wx - 0.24 + i * 0.16, wy - 0.4, z + 0.16, false));
      }
      // Rez-de-chaussée : une porte et une devanture sous son store.
      set.add(box(0.75, 1.6, 0.08, shade(sh, -0.15), x - 1.05, 0.8, z + 0.03, false), box(0.5, 0.6, 0.1, 0xbfe8f4, x - 1.05, 1.15, z + 0.03, false), box(1.6, 1.2, 0.08, WHITE, x + 0.55, 0.95, z + 0.03, false), box(1.45, 1.05, 0.1, 0xb8e8f4, x + 0.55, 0.95, z + 0.03, false));
      for (let i = 0; i < 6; i++) { const cl = box(0.3, 0.05, 0.6, i % 2 ? WHITE : [0xe2504a, 0x4f9a90, 0xf2b84a][k % 3], x - 0.2 + i * 0.3, 1.78, z + 0.33); cl.rotation.x = 0.5; set.add(cl); }
    }
    // Fanions d'une façade à l'autre, réverbères, arbres, fontaine.
    for (let k = 0; k < 26; k++) { const t = (k % 13) / 12, far = k > 12, x = (t - 0.5) * 13; const f = ball(0.13, 0.17, 0.02, [0xe2504a, 0xf2c94c, 0x4fa89a, WHITE, 0x8a7ad0][k % 5], x, (far ? 4.5 : 3.95) - Math.sin(t * Math.PI) * 0.7, far ? -9.6 : -7.2, false); set.add(f); }
    for (const x of [-3.4, 3.4]) set.add(cyl(0.06, 0.1, 3.1, 0x3a4a5a, x, 1.55, -7.4, 8), cyl(0.17, 0.12, 0.34, 0xffe8a0, x, 3.25, -7.4, 8, false), cyl(0.04, 0.22, 0.18, 0x3a4a5a, x, 3.5, -7.4, 8), cyl(0.16, 0.18, 0.2, 0x3a4a5a, x, 0.1, -7.4, 8));
    set.add(tree(-5.4, -7.6, 3.6, 0x7cc06a, 3), tree(5.6, -7.8, 3.8, 0xf4b6cc, 5, 0xffffff), cyl(1.05, 1.15, 0.45, 0xcfc6d8, 0, 0.22, -8.1, 20), cyl(0.92, 0.92, 0.06, 0x58c4dc, 0, 0.44, -8.1, 20, false), cyl(0.12, 0.18, 1.0, 0xcfc6d8, 0, 0.8, -8.1, 10), cyl(0.42, 0.14, 0.16, 0xcfc6d8, 0, 1.3, -8.1, 14), ball(0.16, 0.2, 0.16, 0xa8e8f4, 0, 1.5, -8.1, false));
    // Le comptoir et son auvent rayé.
    set.add(box(4.2, TOP, 1.25, 0xc08a58, 0, TOP / 2, 0), box(4.4, 0.08, 1.4, 0xe8bc80, 0, TOP + 0.04, 0));
    for (let k = 0; k < 8; k++) set.add(box(0.5, 0.05, 1.42, k % 2 ? 0xe8bc80 : 0xdfae70, -1.92 + k * 0.55, TOP + 0.062, 0, false));
    for (const x of [-2.1, 2.1]) set.add(cyl(0.05, 0.05, 3.5, WHITE, x, 1.75, -0.85, 8));
    for (let k = 0; k < 11; k++) {
      const col = k % 2 ? WHITE : 0xe2504a, x = -2.1 + k * 0.42, lip = cyl(0.21, 0.21, 0.04, col, x, 3.18, -0.9, 14, false);
      lip.rotation.x = Math.PI / 2;
      const top = box(0.42, 0.04, 1.5, col, x, 3.5, -0.2);
      top.rotation.x = 0.18;
      top.castShadow = false;
      const band = box(0.42, 0.2, 0.04, col, x, 3.28, -0.9, false);
      for (const m of [lip, band, top]) m.receiveShadow = false;
      set.add(lip, band, top);
    }
    set.add(...jar(-1.9, TOP + 0.08, 0.5, 0xf2b84a, 1.1), box(0.4, 0.26, 0.3, 0x5a9a6a, 1.85, TOP + 0.2, 0.45), box(0.42, 0.05, 0.32, 0xe8b840, 1.85, TOP + 0.35, 0.45, false));
    bake(set);
    for (let k = 0; k < 3; k++) { const c = cloud(1.6, k + 3); c.position.set(-7 + k * 7, 8.2 + (k % 2) * 1.4, -20); w.add(c); }
    // Les plantes de la réserve, emballées de papier kraft.
    const n = stock.length, perRow = n > 5 ? Math.ceil(n / 2) : n;
    // Une grande réserve se serre sur l'étal pour rester entière à l'écran.
    const gap = Math.min(0.36, 1.26 / Math.max(1, perRow - 1)), shrink = gap / 0.36;
    this.items = stock.map((h, i) => {
      const row = i < perRow ? 0 : 1, cnt = row ? n - perRow : perRow, col = row ? i - perRow : i;
      const root = new THREE.Group();
      root.add(cyl(0.2, 0.11, 0.26, 0xe0b884, 0, 0.13, 0, 14), cyl(0.21, 0.2, 0.04, 0xf0d0a0, 0, 0.27, 0, 14), cyl(0.17, 0.17, 0.02, 0x5a3f2c, 0, 0.285, 0, 12, false), cyl(0.152, 0.146, 0.035, [0xe2504a, 0x4fa89a, 0xf2b84a, 0x8a7ad0][i % 4], 0, 0.12, 0, 14));
      const plant = airy(buildPlant(SPECIES_BY_ID[h.sp], 4, 1, h.vr));
      plant.scale.setScalar(0.55);
      root.scale.setScalar(0.85 * shrink);
      plant.position.y = 0.28;
      root.add(plant);
      const home = new THREE.Vector3((col - (cnt - 1) / 2) * gap + (row && cnt < perRow ? 0 : row ? gap / 2 : 0), TOP + 0.08, row ? 0.02 : 0.42);
      root.position.copy(home);
      w.add(root);
      return { h, root, home, sold: false };
    });
    finish(w);
  }

  private spawn(): void {
    const seats = SEATS.map((_, k) => k).filter((k) => !this.clients.some((c) => c.seat === k));
    if (!seats.length) return;
    const seat = seats[Math.floor(Math.random() * seats.length)];
    const root = buildPerson(passerby());
    const dir = Math.random() < 0.5 ? -1 : 1;
    root.scale.multiplyScalar(1.08);
    root.position.set(dir * 5.5, 0, CLIENT_Z - 0.5);
    finish(root);
    this.world.add(root);
    const hurry = Math.max(11, 17 - this.count * 0.8);
    // Une description se lit et se réfléchit : on laisse plus de temps.
    const wish = this.newWish(this.spare());
    const max = wish && typeof wish === 'object' ? hurry * 3 : hurry;
    this.clients.push({ seat, wish, patience: max, max, state: 'in', root, x: SEATS[seat], shake: 0, hop: 0, dir });
    this.count++;
    this.queue--;
  }

  private newWish(free: Item[]): Family | Wish | null {
    const left = this.items.filter((i) => !i.sold), wish = this.wishOf(left.map((i) => i.h), free.map((i) => i.h), this.asked);
    if (wish) this.asked.add(typeof wish === 'object' ? wish.id : wish);
    return wish;
  }

  /** Clients présents, servis ou non par une plante encore sur l'étal. */
  private get present(): Client[] { return this.clients.filter((c) => c.state === 'in' || c.state === 'wait'); }

  /**
   * Donne à chaque client présent une plante à lui, sans en promettre une deux fois.
   * Rend les plantes que personne n'attend ; un client qui n'a plus rien à attendre change d'envie.
   */
  private spare(): Item[] {
    const left = this.items.filter((i) => !i.sold), of = new Map<Item, Client>();
    const seat = (c: Client, seen: Set<Item>): boolean => left.some((i) => {
      if (seen.has(i) || !this.fits(c, i)) return false;
      seen.add(i);
      const other = of.get(i);
      if (other && !seat(other, seen)) return false;
      of.set(i, c);
      return true;
    });
    const lost = this.present.filter((c) => !seat(c, new Set()));
    for (const c of lost) {
      const free = left.filter((i) => !of.has(i));
      if (!free.length) break;
      c.wish = this.newWish(free);
      c.patience = c.max;
      const own = free.find((i) => this.fits(c, i));
      if (own) of.set(own, c);
    }
    return left.filter((i) => !of.has(i));
  }

  // ---------- lecture pour l'interface ----------

  private screen(p: THREE.Vector3): { x: number; y: number } {
    const q = p.clone().project(this.camera);
    return { x: (q.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (1 - (q.y * 0.5 + 0.5)) * this.canvas.clientHeight };
  }

  /** Une bulle par client qui attend : où l'afficher, son envie, sa patience. */
  bubbles(): { seat: number; x: number; y: number; wish: Family | Wish | null; left: number; aim: boolean; fit: boolean }[] {
    const held = this.items[this.held];
    return this.clients.filter((c) => c.state === 'wait').map((c) => {
      const s = this.screen(new THREE.Vector3(c.root.position.x, 2.12, c.root.position.z));
      return { seat: c.seat, ...s, wish: c.wish, left: c.patience / c.max, aim: c.seat === this.target, fit: !!held && this.fits(c, held) && (typeof c.wish !== 'object' || !c.wish || this.sureOf(c.wish, held.h.sp)) };
    });
  }
  /** Espèce de la plante tenue du doigt. */
  get heldId(): string {
    return this.items[this.held]?.h.sp ?? '';
  }
  get left(): number {
    return this.items.filter((i) => !i.sold).length;
  }
  get closing(): boolean {
    return this.ended > 0;
  }

  private fits(c: Client, it: Item): boolean {
    return !c.wish || (typeof c.wish === 'object' ? grants(c.wish, it.h.sp) : SPECIES_BY_ID[it.h.sp].family === c.wish);
  }

  // ---------- gestes ----------

  private at(e: PointerEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private onDown(e: PointerEvent): void {
    if (!this.active || this.ended) return;
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.at(e);
    let best = -1, bestD = 64;
    this.items.forEach((it, i) => {
      if (it.sold) return;
      const s = this.screen(it.home.clone().setY(it.home.y + 0.28));
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bestD) { bestD = d; best = i; }
    });
    this.held = best;
    if (best >= 0) this.onMove(e);
    this.onChange();
  }

  private onMove(e: PointerEvent): void {
    const it = this.items[this.held];
    if (!it || !this.active) return;
    const p = this.at(e);
    this.ray.setFromCamera(new THREE.Vector2((p.x / this.canvas.clientWidth) * 2 - 1, -(p.y / this.canvas.clientHeight) * 2 + 1), this.camera);
    const hit = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.plane, hit)) return;
    it.root.position.set(THREE.MathUtils.clamp(hit.x, -2, 2), TOP + 0.3, THREE.MathUtils.clamp(hit.z, CLIENT_Z + 0.45, 0.7));
    // Passé le bord du comptoir, la plante vise le client le plus proche du doigt.
    let t = -1;
    if (p.y < this.screen(new THREE.Vector3(0, TOP, -0.45)).y) {
      let bd = 90;
      for (const c of this.clients) {
        const d = Math.abs(this.screen(c.root.position.clone().setY(1.5)).x - p.x);
        if (c.state === 'wait' && d < bd) { bd = d; t = c.seat; }
      }
    }
    if (t !== this.target) { this.target = t; this.onChange(); }
  }

  private onUp(): void {
    const it = this.items[this.held], c = this.clients.find((k) => k.seat === this.target && k.state === 'wait');
    this.held = this.target = -1;
    if (it && c && !this.ended) {
      if (this.fits(c, it)) {
        const gain = this.onSale(it.h, c.wish, c.patience / c.max, this.combo);
        it.sold = true;
        c.state = 'happy';
        // Les autres peuvent avoir perdu la plante qu'ils attendaient.
        this.spare();
        this.earned += gain;
        this.served++;
        this.combo++;
        c.hop = 1;
        // Le client repart avec sa plante dans les bras.
        c.root.add(it.root);
        carry(c.root);
        it.root.position.set(0, 0.52, 0.36);
        it.root.scale.setScalar(0.75);
        this.onEvent(c.wish && c.patience / c.max > 0.5 ? 'great' : 'sale', gain, c.wish, it.h.sp);
      } else {
        c.shake = 1;
        c.patience -= c.max * 0.2;
        const had = this.combo;
        this.combo = 0;
        this.onEvent('refuse', 0, c.wish, it.h.sp, had);
      }
    }
    this.onChange();
  }

  // ---------- boucle ----------

  private frame = (now: number): void => {
    if (!this.active) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t = now / 1000;

    if (!this.ended) {
      this.nextIn -= dt;
      if (this.nextIn <= 0 && this.queue > 0 && this.left > 0 && this.present.length < Math.min(3, this.left)) {
        this.spawn();
        this.nextIn = 1.6 + Math.random() * 2.2;
        this.onEvent('arrive');
      }
      const busy = this.present.length > 0;
      if (this.left === 0 || (!busy && this.queue === 0)) this.ended = 0.01;
    } else {
      // Fermeture : on laisse partir tout le monde, puis on compte la recette.
      for (const c of this.clients) if (c.state === 'in' || c.state === 'wait') c.state = 'angry';
      this.ended += dt;
      if (this.ended > 1.3) { this.onEnd(); return; }
    }

    for (const c of this.clients) {
      const r = c.root;
      stride(r, t * 9, c.state === 'wait' || c.hop > 0 ? 0 : 0.8, t);
      if (c.state === 'in') {
        r.position.x += Math.sign(c.x - r.position.x) * Math.min(Math.abs(c.x - r.position.x), dt * 3.2);
        r.position.z += (CLIENT_Z - r.position.z) * Math.min(1, dt * 3);
        r.position.y = Math.abs(Math.sin(t * 9)) * 0.05;
        r.rotation.y = Math.abs(c.x - r.position.x) > 0.1 ? -c.dir * 1.2 : 0;
        if (Math.abs(c.x - r.position.x) < 0.02) { c.state = 'wait'; r.rotation.y = 0; this.onChange(); }
      } else if (c.state === 'wait') {
        // Pendant qu'on tient une plante, on réfléchit : le client patiente.
        c.patience -= dt * (this.held >= 0 ? 0.3 : 1);
        c.shake = Math.max(0, c.shake - dt * 2.5);
        r.position.x = c.x + Math.sin(c.shake * 22) * 0.07 * c.shake;
        r.position.y = Math.sin(t * 2 + c.seat) * 0.015;
        // À bout de patience, il trépigne.
        if (c.patience / c.max < 0.3) r.rotation.z = Math.sin(t * 14) * 0.04;
        if (c.patience <= 0) { c.state = 'angry'; this.combo = 0; this.missed++; r.rotation.z = 0; this.onEvent('leave'); this.onChange(); }
      } else {
        c.hop = Math.max(0, c.hop - dt * 1.6);
        if (c.hop > 0) r.position.y = Math.abs(Math.sin(c.hop * Math.PI * 2)) * 0.22;
        else {
          r.rotation.y = c.dir * 1.2;
          r.position.x += c.dir * dt * (c.state === 'happy' ? 2.6 : 3.4);
          r.position.z -= dt * 0.4;
          r.position.y = Math.abs(Math.sin(t * 9)) * 0.05;
        }
      }
    }
    const gone = this.clients.filter((c) => Math.abs(c.root.position.x) > 6 && c.state !== 'in');
    for (const c of gone) this.world.remove(c.root);
    if (gone.length) this.clients = this.clients.filter((c) => !gone.includes(c));

    this.items.forEach((it, i) => {
      if (it.sold) return;
      if (i !== this.held) it.root.position.lerp(it.home, Math.min(1, dt * 12));
      it.root.rotation.z = i === this.held ? Math.sin(t * 8) * 0.06 : 0;
    });
    if (this.outline) this.outline.render(this.scene, this.camera);
    else this.renderer!.render(this.scene, this.camera);
    this.onChange();
  };
}
