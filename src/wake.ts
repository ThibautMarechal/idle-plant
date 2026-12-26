/**
 * L'établi de la cave. On ouvre un tiroir, on lit d'où vient la graine, et on lui fait à la main
 * ce que la nature lui ferait : l'hiver, le feu, le ventre d'un oiseau. On ne perd jamais une graine en se trompant.
 */
import { LIVE } from './focus';
import { BOTANY } from './botany';
import { SPECIES, SPECIES_BY_ID } from './data';
import { objectPic } from './icons';
import { known, learn } from './knowledge';
import type { Learned } from './knowledge';
import { drawSeed, fillPlates } from './plate';
import { clue, SEEDS, WAKES } from './seeds';
import type { Wake } from './seeds';
import type { State } from './sim';
import { play } from './sound';
import { $, esc, fillPics, pic } from './uikit';

export interface WakeHost {
  state(): State;
  buzz(ms: number): void;
  /** Montre ce que la graine avait d'étonnant, puis rend la main. */
  tell(id: string, l: Learned, first: boolean, done: () => void): void;
  read(id: string): void;
  /** Le meuble de la cave se met à jour. */
  changed(): void;
}
const TAU = Math.PI * 2;
const TOOLS = Object.keys(WAKES) as Wake[];
/** Les outils que l'on frotte, ceux que l'on tient en place, et le couteau qui tranche d'un geste. */
const RUB: Partial<Record<Wake, number>> = { lime: 1100, eponge: 1000, mousse: 700 };
const HOLD = 1.7;

interface Bit { x: number; y: number; vx: number; vy: number; life: number; r: number; c: string }

export class SeedLab {
  private id = '';
  private tool: Wake | '' = '';
  private ghost: HTMLElement | null = null;
  private at = { x: 0, y: 0 };
  private laid = false;
  /** Avancement du bon geste, puis de la germination. */
  private k = 0;
  private grown = 0;
  private wrong = 0;
  private stay = 0;
  private cut = 0;
  private shake = 0;
  private bits: Bit[] = [];
  private raf = 0;
  private last = 0;
  private c: CanvasRenderingContext2D | null = null;
  private seed: HTMLCanvasElement | null = null;
  private dish = { x: 195, y: 200, r: 130, w: 390, h: 400 };

  constructor(private host: WakeHost) {
    const el = $('wake');
    el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-wake]');
      if (!b) return;
      const [act, arg] = b.dataset.wake!.split(':');
      if (act === 'out') this.close();
      else if (act === 'back') this.drawers();
      else if (act === 'open') { play('page'); this.open(arg); }
      else if (act === 'read') { play('page'); this.host.read(arg); }
    });
    el.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.obj[data-tool]');
      if (b && this.id && !this.grown) this.grab(b.dataset.tool as Wake, e);
    });
    el.addEventListener('pointermove', (e) => this.move(e));
    for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, () => { if (!this.laid) this.release(); });
  }
  get active(): boolean { return $('wake').className !== ''; }
  close(): void {
    this.stop();
    $('wake').className = '';
    $('wake').innerHTML = '';
  }
  private stop(): void {
    cancelAnimationFrame(this.raf);
    this.drop();
    this.id = '';
  }

  // ---------- le meuble ----------

  /** Tous les tiroirs : ceux qui attendent d'abord, puis la collection. */
  drawers(): void {
    this.stop();
    const s = this.host.state(), el = $('wake'), seen = SPECIES.filter((sp) => s.disc[sp.id]?.seen || known(s, sp.id, 'graine'));
    const todo = seen.filter((sp) => !known(s, sp.id, 'graine')), got = seen.filter((sp) => known(s, sp.id, 'graine')), left = SPECIES.length - seen.length;
    const row = (list: typeof seen, act: string) => `<div class="wk-grid">${list.map((sp) => `<button class="wk-drawer ${act}" data-wake="${act}:${sp.id}"><span data-plate="${sp.id}:graine"></span><b>${esc(sp.name)}</b></button>`).join('')}</div>`;
    el.innerHTML = `<div class="wk-top"><h2>Les graines</h2><span class="pill">${got.length} / ${SPECIES.length}</span><button class="round close" data-wake="out">✕</button></div>
      <div class="wk-list">${todo.length ? `<h3>À réveiller</h3>${row(todo, 'open')}` : `<p class="sub">Toutes tes graines sont réveillées. Trouve de nouvelles plantes pour ouvrir d'autres tiroirs.</p>`}
      ${got.length ? `<h3>Réveillées</h3>${row(got, 'read')}` : ''}
      ${left ? `<h3>Encore ${left} tiroir${left > 1 ? 's' : ''} vide${left > 1 ? 's' : ''}</h3><div class="wk-grid empty">${'<i></i>'.repeat(Math.min(left, 12))}</div>` : ''}</div>`;
    el.className = 'on drawers';
    fillPlates(el);
  }

  // ---------- l'établi ----------

  open(id: string): void {
    this.stop();
    this.id = id;
    this.k = this.grown = this.wrong = this.shake = 0;
    this.bits = [];
    const el = $('wake'), sp = SPECIES_BY_ID[id], s = this.host.state(), lab = LIVE.mushrooms && !s.cave?.total;
    el.innerHTML = `<canvas class="wk-dish"></canvas><div class="wk-top"><h2>${esc(sp.name)}</h2><button class="round close" data-wake="back">✕</button></div>
      <div class="wk-say"><p>${esc(clue(id))}</p><small>${esc(BOTANY[id].wild)}</small></div>
      <div class="cr-tray wk-tray">${TOOLS.map((t) => `<button class="obj${t === 'mycelium' && lab ? ' off' : ''}" data-tool="${t}">${pic(WAKES[t].pic)}<b>${WAKES[t].name}</b></button>`).join('')}</div>`;
    el.className = 'on bench';
    fillPics(el);
    const cv = el.querySelector('canvas')!, r = el.getBoundingClientRect(), tray = el.querySelector<HTMLElement>('.wk-tray')!.offsetHeight, say = el.querySelector('.wk-say')!.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    this.c = cv.getContext('2d')!;
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const top = say.bottom - r.top, bot = r.height - tray;
    this.dish = { x: r.width / 2, y: (top + bot) / 2, r: Math.min(136, (bot - top) * 0.42, r.width * 0.36), w: r.width, h: r.height };
    // La graine est dessinée une fois ; l'établi ne fait que la poser, la secouer et la couvrir.
    const px = this.dish.r * 1.5 * dpr, sd = (this.seed = document.createElement('canvas')), q = sd.getContext('2d')!;
    sd.width = sd.height = px; q.translate(px / 2, px / 2); q.scale(px * 0.44, px * 0.44);
    drawSeed(q, SEEDS[id], sp.leaf);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private local(e: PointerEvent): { x: number; y: number } { const r = $('wake').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  private say(text: string, cls = ''): void { const el = $('wake').querySelector('.wk-say'); if (el) { el.innerHTML = `<p>${esc(text)}</p><small>${esc(BOTANY[this.id].wild)}</small>`; el.className = 'wk-say ' + cls; } }
  private inside(): boolean { return Math.hypot(this.at.x - this.dish.x, this.at.y - this.dish.y) < this.dish.r * 1.05; }

  private grab(t: Wake, e: PointerEvent): void {
    if (LIVE.mushrooms && t === 'mycelium' && !this.host.state().cave?.total) { this.say('Fais d\'abord pousser un champignon dans un bac de la cave : ses vieux terreaux nourrissent ce petit monde.'); play('tap'); return; }
    this.drop();
    $('wake').setPointerCapture(e.pointerId);
    this.tool = t; this.stay = this.cut = 0;
    this.at = this.local(e);
    const g = (this.ghost = document.createElement('div'));
    g.className = 'wk-held';
    g.append(objectPic(WAKES[t].pic));
    $('wake').append(g);
    this.place();
    play('tap'); this.host.buzz(8);
  }
  private place(): void { if (this.ghost) { this.ghost.style.left = this.at.x + 'px'; this.ghost.style.top = this.at.y + 'px'; this.ghost.classList.toggle('over', this.inside()); } }
  private move(e: PointerEvent): void {
    if (!this.tool || this.laid) return;
    const p = this.local(e), d = Math.hypot(p.x - this.at.x, p.y - this.at.y), was = this.inside();
    this.at = p;
    this.place();
    if (!was || !this.inside() || this.grown) return;
    const right = this.tool === SEEDS[this.id].wake, need = RUB[this.tool];
    if (!right) { this.stay += d / 260; return; }
    if (need) { this.k = Math.min(1, this.k + d / need); this.spray(d); }
    if (this.tool === 'couteau') { this.cut += d; if (this.cut > this.dish.r * 0.9) this.k = 1; }
  }
  /** Le doigt se lève : un outil qui n'a pas besoin de la main reste posé et travaille seul. */
  private release(): void {
    const t = this.tool;
    if (t && this.id && !this.grown && this.inside() && !RUB[t] && t !== 'couteau') { this.laid = true; return; }
    if (t && this.id && !this.grown && this.k > 0 && t === SEEDS[this.id].wake) this.say(t === 'couteau' ? 'Reprends le couteau et coupe d\'un trait, de haut en bas.' : `Pas encore fini. Reprends l'outil, puis va et viens sur elle sans lever le doigt.`, 'ok');
    this.drop();
  }
  private drop(): void {
    this.laid = false;
    // Relâché loin de la graine sans avoir servi : on rappelle le geste.
    if (this.tool && !this.inside() && !this.k && !this.stay) this.say('Glisse-le sur la graine et garde le doigt dessus.');
    this.tool = '';
    this.ghost?.remove();
    this.ghost = null;
  }
  /** Ce n'était pas ça : la graine se secoue, on dit pourquoi, et rien n'est perdu. */
  private refuse(): void {
    const t = this.tool as Wake;
    this.wrong++;
    this.shake = 0.5;
    // Un rhizome enterré entier repart bel et bien : la réponse n'est pas fausse, elle ne fait que ne pas multiplier.
    const no = t === 'terre' && SEEDS[this.id].wake === 'couteau' ? 'Elle finirait par repartir, mais une plante resterait une plante. Pour en avoir une nouvelle, il faut d\'abord séparer un morceau.' : WAKES[t].no;
    this.say(this.wrong >= 2 ? `${no} Relis bien : « ${clue(this.id)} »` : no, 'no');
    $('wake').querySelector(`[data-tool=${t}]`)?.classList.add('off');
    if (this.wrong >= 3) $('wake').querySelector(`[data-tool=${SEEDS[this.id].wake}]`)?.classList.add('hot');
    play('tap'); this.host.buzz(45);
    this.drop();
  }

  // ---------- l'image ----------

  private spray(d: number): void {
    if (Math.random() > d / 14) return;
    const w = SEEDS[this.id], n = this.tool === 'lime' ? '#e8d8b8' : this.tool === 'mousse' ? '#8a5428' : `#${w.color.toString(16).padStart(6, '0')}`;
    this.bits.push({ x: this.at.x, y: this.at.y, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 90, life: 1, r: this.tool === 'eponge' ? 6 : 3, c: n });
  }
  private frame = (now: number): void => {
    if (!this.id || !this.c) return;
    this.raf = requestAnimationFrame(this.frame);
    this.step(Math.min(0.2, (now - this.last) / 1000), now / 1000);
    this.last = now;
  };
  private step(dt: number, t: number): void {
    const w = SEEDS[this.id].wake;
    this.shake = Math.max(0, this.shake - dt);
    if (this.tool && this.inside() && !this.grown) {
      if (this.tool !== w) { this.stay += dt; if (this.stay > 0.8) this.refuse(); }
      else {
        if (!this.k) this.say(WAKES[w].how, 'ok');
        if (!RUB[w] && w !== 'couteau') this.k = Math.min(1, this.k + dt / HOLD);
        this.k = Math.max(this.k, 0.01);
        const m = { froid: '#ffffff', fumee: '#d2ccd6', eau: '#9adcff' }[w as string];
        if (m && Math.random() < dt * 26) this.bits.push({ x: this.at.x + (Math.random() - 0.5) * 90, y: this.at.y - 20, vx: (Math.random() - 0.5) * 30, vy: w === 'fumee' ? -50 : 90, life: 1, r: w === 'fumee' ? 16 : 5, c: m });
      }
    }
    if (this.k >= 1 && !this.grown) { this.grown = 0.001; this.drop(); play('rare'); this.host.buzz(35); this.say('Elle se réveille !', 'ok'); }
    if (this.grown && this.grown < 2) { this.grown += dt; if (this.grown >= 2) this.finish(); }
    this.draw(t, dt);
  }
  private finish(): void {
    const id = this.id, first = !this.wrong, l = learn(this.host.state(), id, 'graine');
    if (first) { l.coins += 10; this.host.state().coins += 10; }
    this.host.changed();
    this.host.tell(id, l, first, () => this.drawers());
  }
  private draw(t: number, dt: number): void {
    const c = this.c!, { x, y, r, w: W, h: H } = this.dish, d = SEEDS[this.id], k = this.k, w = d.wake, INK = '#2b2118';
    c.clearRect(0, 0, W, H);
    const lamp = c.createRadialGradient(x, y - r * 0.4, r * 0.3, x, y, r * 2.6);
    lamp.addColorStop(0, 'rgba(255,214,140,.55)'); lamp.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = lamp; c.fillRect(0, 0, W, H);
    // La soucoupe.
    c.fillStyle = 'rgba(20,10,4,.4)'; c.beginPath(); c.ellipse(x, y + r * 0.16, r * 1.14, r * 1.1, 0, 0, TAU); c.fill();
    c.lineWidth = 5; c.strokeStyle = INK;
    c.fillStyle = '#e9d9b4'; c.beginPath(); c.arc(x, y, r * 1.1, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = w === 'terre' && k > 0 ? '#8a5f3e' : '#fffaf0'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * 0.95, 0, TAU); c.fill(); c.stroke();
    c.save(); c.beginPath(); c.arc(x, y, r * 0.94, 0, TAU); c.clip();
    const blob = (n: number, f: (i: number) => [number, number, number], col: (i: number) => string) => { for (let i = 0; i < n; i++) { const [a, b, q] = f(i); if (q <= 0) continue; c.fillStyle = col(i); c.beginPath(); c.arc(x + a * r, y + b * r, q * r, 0, TAU); c.fill(); } };
    if (w === 'eau') { c.fillStyle = `rgba(110,200,245,${0.55 * k})`; c.beginPath(); c.arc(x, y, r * (0.4 + 0.6 * k), 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3; for (let i = 0; i < 3; i++) { const q = (t * 0.4 + i / 3) % 1; c.globalAlpha = k * (1 - q); c.beginPath(); c.arc(x, y, r * (0.3 + q * 0.6), 0, TAU); c.stroke(); } c.globalAlpha = 1; }
    if (w === 'mousse') blob(60, (i) => { const a = i * 2.4, q = Math.sqrt(i / 60) * 0.95; return [Math.sin(a) * q, Math.cos(a) * q, 0.17 * Math.min(1, k * 2.4 - q * 0.5)]; }, (i) => (i % 3 ? '#6fb552' : '#8ccc68'));
    if (w === 'lumiere' && k) { c.save(); c.translate(x, y); c.rotate(t * 0.3); c.fillStyle = `rgba(255,214,90,${0.5 * k})`; for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(-r * 0.12, -r); c.lineTo(r * 0.12, -r); c.fill(); } c.restore(); }
    // La graine.
    const sx = this.shake > 0 ? Math.sin(this.shake * 60) * 9 * this.shake * 2 : 0, swell = w === 'eau' ? 1 + k * 0.14 : 1, size = r * 1.5 * swell;
    if (w === 'couteau' && k >= 1) {
      const gap = Math.min(1, this.grown * 3) * 13;
      for (const e of [-1, 1]) { c.save(); c.beginPath(); c.rect(e < 0 ? x - r : x, y - r, r, r * 2); c.translate(e * gap, 0); c.clip(); c.drawImage(this.seed!, x - size / 2, y - size / 2, size, size); c.restore(); }
    } else c.drawImage(this.seed!, x - size / 2 + sx, y - size / 2, size, size);
    if (w === 'couteau' && this.tool === 'couteau' && k < 1) { c.setLineDash([9, 8]); c.strokeStyle = '#d8483c'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y - r * 0.8); c.lineTo(x, y + r * 0.8); c.stroke(); c.setLineDash([]); }
    if (w === 'eponge') blob(26, (i) => { const a = i * 2.4, q = Math.sqrt(i / 26) * 0.56; return [Math.sin(a) * q, Math.cos(a) * q, 0.24 * Math.max(0, 1 - Math.max(0, k * 1.5 - (i % 7) * 0.08))]; }, (i) => `#${d.color.toString(16).padStart(6, '0')}${i % 2 ? 'dd' : 'bb'}`);
    if (w === 'lime' && k) { c.strokeStyle = '#fff3d6'; c.lineWidth = 5; c.lineCap = 'round'; for (let i = 0; i < Math.ceil(k * 8); i++) { const a = -0.24 + i * 0.07; c.beginPath(); c.moveTo(x + r * (a - 0.06), y - r * 0.16 + i * 5); c.lineTo(x + r * (a + 0.13), y - r * 0.28 + i * 5); c.stroke(); } }
    if (w === 'terre') blob(70, (i) => { const a = i * 2.4, q = Math.sqrt(1 - i / 70) * 0.95; return [Math.sin(a) * q, Math.cos(a) * q, k * 70 > i ? 0.15 : 0]; }, (i) => ['#7a5236', '#6a452c', '#8a6040'][i % 3]);
    if (w === 'mycelium' && k) { c.strokeStyle = '#ffffff'; c.lineCap = 'round'; for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + 0.2; c.lineWidth = i % 2 ? 2 : 3.5; c.beginPath(); for (let j = 0; j <= 16; j++) { if (j / 16 > k) break; const q = 0.96 - (j / 16) * 0.72, b = a + Math.sin(j * 0.9 + i * 2) * 0.09; const px = x + Math.sin(b) * q * r, py = y + Math.cos(b) * q * r; if (j) c.lineTo(px, py); else c.moveTo(px, py); } c.shadowColor = '#8a7ab8'; c.shadowBlur = 5; c.stroke(); } c.shadowBlur = 0; }
    if (w === 'froid' && k) { c.fillStyle = `rgba(214,240,255,${0.5 * k * (this.grown ? Math.max(0, 1 - this.grown) : 1)})`; c.fillRect(x - r, y - r, r * 2, r * 2); c.strokeStyle = `rgba(255,255,255,${k * (this.grown ? Math.max(0, 1 - this.grown) : 1)})`; c.lineWidth = 3; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, q = 0.95 - k * (0.25 + (i % 3) * 0.1); c.beginPath(); c.moveTo(x + Math.sin(a) * r, y + Math.cos(a) * r); c.lineTo(x + Math.sin(a) * r * q, y + Math.cos(a) * r * q); for (const e of [-0.16, 0.16]) { const m = (1 + q) / 2; c.moveTo(x + Math.sin(a) * r * m, y + Math.cos(a) * r * m); c.lineTo(x + Math.sin(a + e) * r * (m - 0.1), y + Math.cos(a + e) * r * (m - 0.1)); } c.stroke(); } }
    c.restore();
    if (this.grown) this.sprout(c, x, y, r, Math.min(1, this.grown / 1.3));
    // Avancement du geste, autour de la soucoupe.
    if (k > 0 && !this.grown) { c.lineCap = 'round'; c.lineWidth = 11; c.strokeStyle = INK; c.beginPath(); c.arc(x, y, r * 1.03, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); c.lineWidth = 6; c.strokeStyle = '#7ed35a'; c.stroke(); }
    // Un va-et-vient fantôme montre le geste, tant que le doigt n'a pas pris le pli.
    if (RUB[w] && k > 0 && k < 0.35 && !this.grown) {
      const u = Math.sin(t * 5) * r * 0.55, by = y + r * 0.62;
      c.lineCap = c.lineJoin = 'round';
      for (const [wd, col] of [[13, INK], [7, '#ffd84d']] as const) { c.lineWidth = wd; c.strokeStyle = col; c.beginPath(); c.moveTo(x - r * 0.5, by); c.lineTo(x + r * 0.5, by); for (const e of [-1, 1]) { c.moveTo(x + e * r * 0.36, by - r * 0.1); c.lineTo(x + e * r * 0.5, by); c.lineTo(x + e * r * 0.36, by + r * 0.1); } c.stroke(); }
      c.beginPath(); c.arc(x + u, by, r * 0.1, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
    }
    this.bits = this.bits.filter((b) => { b.life -= dt * 1.5; b.x += b.vx * dt; b.y += b.vy * dt; if (w !== 'fumee' && w !== 'froid') b.vy += 420 * dt; c.globalAlpha = Math.max(0, b.life) * 0.85; c.fillStyle = b.c; c.beginPath(); c.arc(b.x, b.y, b.r * (w === 'fumee' ? 2 - b.life : 1), 0, TAU); c.fill(); c.globalAlpha = 1; return b.life > 0; });
  }
  /** Ce qui sort vraiment : une lame verte chez les fougères, une perle chez les orchidées, une ou deux premières feuilles ailleurs. */
  private sprout(c: CanvasRenderingContext2D, x: number, y: number, r: number, k: number): void {
    const sp = SPECIES_BY_ID[this.id], e = 1 - Math.pow(1 - k, 3), shape = (draw: () => void, col: string) => { c.beginPath(); draw(); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 4; c.strokeStyle = '#2b2118'; c.lineJoin = 'round'; c.stroke(); };
    c.save(); c.translate(x, y); c.scale(e, e);
    if (SEEDS[this.id].wake === 'couteau') { c.restore(); return; }
    if (sp.family === 'fougeres') shape(() => { const q = r * 0.42; c.moveTo(0, q * 0.7); c.bezierCurveTo(-q * 1.5, q * 0.2, -q * 0.9, -q * 1.1, 0, -q * 0.45); c.bezierCurveTo(q * 0.9, -q * 1.1, q * 1.5, q * 0.2, 0, q * 0.7); }, '#8ed65e');
    else if (sp.family === 'orchidees') { shape(() => c.arc(0, 0, r * 0.24, 0, TAU), '#7cc84e'); shape(() => { c.moveTo(-r * 0.07, -r * 0.2); c.quadraticCurveTo(-r * 0.1, -r * 0.5, r * 0.08, -r * 0.56); c.quadraticCurveTo(r * 0.14, -r * 0.34, r * 0.07, -r * 0.2); }, '#a4e078'); }
    else {
      c.lineCap = 'round'; c.lineWidth = 15; c.strokeStyle = '#2b2118'; c.beginPath(); c.moveTo(0, r * 0.1); c.quadraticCurveTo(r * 0.08, -r * 0.3, 0, -r * 0.62); c.stroke(); c.lineWidth = 8; c.strokeStyle = '#a4e078'; c.stroke();
      for (const s of MONO.has(this.id) ? [0.25] : [-1, 1]) { c.save(); c.translate(0, -r * 0.6); c.rotate(s * 1.05); shape(() => { c.moveTo(0, 0); c.bezierCurveTo(-r * 0.22, -r * 0.14, -r * 0.18, -r * 0.42, 0, -r * 0.5); c.bezierCurveTo(r * 0.18, -r * 0.42, r * 0.22, -r * 0.14, 0, 0); }, s < 0 ? '#7ed35a' : '#94de6c'); c.restore(); }
    }
    c.restore();
  }
}
/** Celles qui sortent de terre avec une seule première feuille. */
const MONO = new Set(['ciboulette', 'tulipe', 'muguet', 'strelitzia', 'monstera', 'anthurium', 'alocasia', 'titan', 'linaigrette', 'freesia', 'heliconia']);
