/**
 * La vue rapprochée d'un pot. On n'y remplit pas un formulaire : on pose une graine sur la terre, on incline l'arrosoir,
 * on cueille la fleur et on la porte où l'on veut. Toucher un objet fait la même chose, en un peu moins bien.
 */
import { GARDEN_INDEX, POT_SIZES, RARITIES, SOILS, SPECIES_BY_ID, STAGES } from './data';
import type { Species } from './data';
import { objectPic } from './icons';
import * as journey from './journey';
import * as sim from './sim';
import { play } from './sound';
import { known } from './knowledge';
import { plate } from './plate';
import type { UI } from './ui';
import { $, clock, EMOJI, esc, fillPics, fmt, stars, theSoil, vname } from './uikit';

export type CareMode = 'seed' | 'plant' | 'harvest';
export const isCare = (k: string): k is CareMode => k === 'seed' || k === 'plant' || k === 'harvest';
/** Vitesse à laquelle l'eau monte dans la jauge, en part de pot par seconde. */
const POUR_RATE = 0.42;

interface Tool { id: string; key: string; label: string; note?: string; hot?: boolean; off?: boolean }

export class Care {
  mode: CareMode | '' = '';
  slot = -1;
  private tray = '';
  private plate = '';
  /** Outil au bout du doigt, avec ce qu'il a déjà versé. */
  private held: { id: string; el: HTMLElement; x: number; y: number; sx: number; sy: number; level: number; from: number; poured: boolean } | null = null;
  /** Fleur au bout du doigt. */
  private flower: { x: number; y: number; sx: number; sy: number; on: boolean; target: string } | null = null;
  private swipe: { x: number; y: number } | null = null;
  /** La loupe : ce qu'elle cherche, et depuis combien de temps elle est bien placée. */
  private lens: { el: HTMLCanvasElement; mark: 'feuille' | 'fleur'; k: number; auto: boolean } | null = null;
  private dripAt = 0;
  private later = 0;

  constructor(private ui: UI) {
    $('care').innerHTML = '<div class="cr-zone"></div><div class="cr-plate"></div><div class="cr-say"></div><div class="cr-tube"><i></i><b></b></div><div class="cr-tray"></div><button class="round cr-back" data-act="close" aria-label="Reculer">✕</button>';
    const el = $('care');
    el.addEventListener('pointerdown', (e) => this.down(e));
    el.addEventListener('pointermove', (e) => this.move(e));
    el.addEventListener('pointerup', (e) => this.up(e));
    el.addEventListener('pointercancel', () => this.cancel());
  }

  open(mode: CareMode, i: number): void {
    clearTimeout(this.later);
    this.cancel();
    this.mode = mode;
    this.slot = i;
    this.tray = this.plate = '';
    $('care').className = 'on ' + mode;
    $('app').classList.add('caring');
    this.ui.scene.focus(i);
    this.refresh();
    const t = this.q('.cr-tray');
    t.scrollLeft = 0;
  }
  /** Laisse la place à un panneau de détail, sans quitter le pot des yeux. */
  hide(on: boolean): void { $('care').classList.toggle('away', on); }
  close(): void {
    if (!this.mode) return;
    clearTimeout(this.later);
    this.cancel();
    this.mode = '';
    this.slot = -1;
    $('care').className = '';
    $('app').classList.remove('caring');
    this.ui.scene.focus(-1);
  }
  private q(sel: string): HTMLElement { return $('care').querySelector<HTMLElement>(sel)!; }

  /** Après un semis ou une cueillette, on enchaîne sur le pot voisin qui attend quelque chose, tant qu'il y en a un. */
  follow(): void {
    const i = this.slot, s = this.ui.s, z = sim.zoneIndexOfSlot(i);
    clearTimeout(this.later);
    this.later = window.setTimeout(() => {
      if (!this.mode || this.slot !== i || this.held || this.flower) return;
      const want = (k: number): CareMode | '' => {
        const sl = s.slots[k];
        if (!sl.pot || !sim.slotOpen(s, k) || this.ui.scene.slotRect(k).x < -9000 && k !== i && sim.zoneIndexOfSlot(k) === GARDEN_INDEX) return '';
        if (!sl.plant) return this.sowable(k).length ? 'seed' : '';
        return sl.plant.prog >= 1 ? 'harvest' : '';
      };
      // D'abord le même coin de la serre, puis le plus proche.
      const next = s.slots.map((_, k) => k).filter((k) => want(k) !== '').sort((a, b) => Number(sim.zoneIndexOfSlot(b) === z) - Number(sim.zoneIndexOfSlot(a) === z) || Math.abs(this.ui.scene.bearing({ slot: a })) - Math.abs(this.ui.scene.bearing({ slot: b })))[0] ?? -1;
      if (next < 0) this.ui.close();
      else this.ui.open(want(next) as CareMode, next);
    }, 1050);
  }
  sowable(i: number): string[] {
    const s = this.ui.s, size = sim.potSize(s.slots[i]);
    return Object.keys(s.seeds).filter((id) => s.seeds[id] > 0 && sim.sizeOf(SPECIES_BY_ID[id]) <= size);
  }

  // ---------- contenu ----------

  refresh(): void {
    if (!this.mode) return;
    const s = this.ui.s, p = s.slots[this.slot]?.plant;
    // La plante a pu fleurir ou disparaître pendant qu'on la regardait.
    if (this.mode === 'plant' && p && p.prog >= 1 && !this.held) { this.mode = 'harvest'; $('care').className = 'on harvest'; this.tray = ''; }
    const plate = this.mode === 'seed' ? this.seedPlate() : p ? this.plantPlate(p) : '';
    if (plate !== this.plate) { this.plate = plate; this.q('.cr-plate').innerHTML = plate; }
    const say = this.mode === 'plant' && p && !this.held ? this.mood(p) : '';
    const bubble = this.q('.cr-say');
    if (bubble.textContent !== say) { bubble.textContent = say; bubble.classList.toggle('on', !!say); }
    if (this.held || this.flower) return;
    const tray = this.mode === 'seed' ? this.seedTray() : this.toolTray(this.mode === 'plant' ? this.tools() : this.targets());
    if (tray !== this.tray) { this.tray = tray; const el = this.q('.cr-tray'); el.innerHTML = tray; fillPics(el); }
  }

  private seedPlate(): string {
    const s = this.ui.s, z = sim.zoneOfSlot(this.slot);
    return `<h2>Que semer ici ?</h2><p>${z.icon} ${esc(this.ui.zname(sim.zoneIndexOfSlot(this.slot)))} · ${SOILS[sim.soilOf(s.slots[this.slot])].name.toLowerCase()} <button class="linkb" data-act="soins">Changer</button></p>`;
  }
  private plantPlate(p: sim.Plant): string {
    const s = this.ui.s, sp = SPECIES_BY_ID[p.sp], vr = sim.stageOf(p.prog) >= 2 ? p.vr : 0;
    const name = `<h2>${esc(vname(sp, vr))}</h2>`;
    if (p.prog >= 1) return `${name}<p class="st">${stars(sim.starsOf(s.disc[sp.id]))}</p><p>${sim.qualityWord(p.q)}</p>`;
    const left = ((1 - p.prog) * sp.grow) / sim.growSpeed(s, this.slot);
    return `${name}<div class="cr-grow"><i style="width:${Math.round(p.prog * 100)}%"></i><span>${STAGES[sim.stageOf(p.prog)]} · ${left < 3600 ? clock(left) : `${Math.round(left / 360) / 10} h`.replace('.', ',')}</span></div>`;
  }
  /** Ce que dirait la plante, en une phrase : le plus urgent d'abord. */
  private mood(p: sim.Plant): string {
    const s = this.ui.s, sp = SPECIES_BY_ID[p.sp], slot = s.slots[this.slot], c = sim.zoneClimate(s, sim.zoneOfSlot(this.slot)), soil = sim.soilOf(slot);
    if (p.pests > 0) return 'Au secours, des chenilles !';
    if (p.water <= 0) return 'Ma terre est toute sèche…';
    if (p.water < 0.5) return 'J\'ai soif !';
    if (p.cut === 1) return 'Une petite coupe ?';
    if (c.light > sp.light) return 'Trop de soleil pour moi.';
    if (c.light < sp.light) return 'Il me faudrait plus de lumière.';
    if (c.temp > sp.temp) return 'J\'ai trop chaud ici.';
    if (c.temp < sp.temp) return 'J\'ai un peu froid ici.';
    if (c.hum > sp.hum) return 'L\'air est trop humide.';
    if (c.hum < sp.hum) return 'L\'air est trop sec.';
    if (sp.soil && sp.soil !== soil) return `Je préfère ${theSoil(sp.soil)}.`;
    return 'Je me plais bien ici !';
  }

  private seedTray(): string {
    const s = this.ui.s, c = sim.zoneClimate(s, sim.zoneOfSlot(this.slot)), size = sim.potSize(s.slots[this.slot]), soil = sim.soilOf(s.slots[this.slot]);
    const score = (sp: Species) => (sim.sizeOf(sp) > size ? -9 : 0) + sim.fitOf(sp, c) + (sp.soil === soil ? 0.1 : 0);
    const ids = Object.keys(s.seeds).filter((id) => s.seeds[id] > 0).sort((a, b) => score(SPECIES_BY_ID[b]) - score(SPECIES_BY_ID[a]));
    if (!ids.length) return `<div class="cr-none"><p>Tu n'as plus de graines.</p>${s.packets > 0 ? '<button class="btn gold" data-act="free">Ouvrir un sachet</button>' : `<button class="btn primary" data-act="buypacket" ${s.coins >= sim.PRICES.packet ? '' : 'disabled'}>Un sachet · ${sim.PRICES.packet} 🪙</button>`}</div>`;
    return ids.slice(0, 40).map((id) => {
      const sp = SPECIES_BY_ID[id], big = sim.sizeOf(sp) > size, fit = sim.fitOf(sp, c), fresh = !s.disc[id]?.bloomed;
      const word = big ? POT_SIZES[sim.sizeOf(sp) - 1].name : fit >= 1 ? 'Parfait ici' : fit >= 0.8 ? 'Bien ici' : 'Mal à l\'aise';
      return `<button class="seedcard ${big ? 'big' : fit >= 1 ? 'top' : fit >= 0.8 ? '' : 'bad'}" data-seed="${id}" style="--rar:${RARITIES[sp.rarity].color}">${fresh ? '<i class="new">Nouveau</i>' : ''}<span class="e">${EMOJI[id]}</span><b>${esc(sp.name)}</b><small>${word}</small><u>×${s.seeds[id]}</u></button>`;
    }).join('');
  }

  private tools(): Tool[] {
    const s = this.ui.s, p = s.slots[this.slot].plant!;
    return [
      ...(sim.dripOn(s, this.slot) ? [] : [{ id: 'can', key: 'can', label: 'Arroser', hot: p.water < 0.5 }]),
      ...(p.pests > 0 ? [{ id: 'glove', key: 'glove', label: 'Chasser', hot: true }] : []),
      ...(p.cut === 1 ? [{ id: 'shears', key: 'scissors', label: 'Tailler', hot: true }] : []),
      ...(s.fert > 0 ? [{ id: 'fert', key: 'flask', label: 'Engrais', note: `×${s.fert}` }] : []),
      ...(this.toSee() ? [{ id: 'loupe', key: 'search', label: 'Observer', hot: true }] : []),
      { id: 'soins', key: 'book', label: 'Détails' },
    ];
  }
  /** Ce que la loupe peut encore apprendre de la plante qu'on regarde. */
  private toSee(): 'feuille' | 'fleur' | '' {
    const s = this.ui.s, p = s.slots[this.slot]?.plant;
    if (!p || p.prog < 0.35) return '';
    return !known(s, p.sp, 'feuille') ? 'feuille' : p.prog >= 1 && !known(s, p.sp, 'fleur') ? 'fleur' : '';
  }
  /** Où l'on peut porter une fleur : la vendre, la garder, l'exposer, la livrer, la multiplier. */
  private targets(): Tool[] {
    const s = this.ui.s, p = s.slots[this.slot].plant;
    if (!p) return [];
    const sp = SPECIES_BY_ID[p.sp], up = s.market[sp.family].p, seen = sim.collection(s).bloomed;
    return [
      ...(this.toSee() ? [{ id: 'loupe', key: 'search', label: 'Observer', hot: true }] : []),
      ...(s.order && sim.orderFits(s, p) ? [{ id: 'deliver', key: 'mail', label: s.order.who, note: `+${fmt(sim.saleValue(s, p) + s.order.coins)}`, hot: true }] : []),
      { id: 'sell', key: 'coins', label: 'Vendre', note: `${up >= 1.1 ? '▲ ' : up <= 0.9 ? '▼ ' : ''}+${fmt(sim.saleValue(s, p))}` },
      { id: 'store', key: 'box', label: 'Réserve', note: `${s.stock.length}/${s.stockCap}`, off: s.stock.length >= s.stockCap },
      ...(journey.unlocked(s, 'vitrine') ? [{ id: 'show', key: 'museum', label: 'Vitrine', off: !s.showcase.some((h) => !h) }] : []),
      ...(seen >= 3 ? [{ id: 'cutting', key: 'scissors', label: 'Bouturer' }] : []),
      ...(seen >= 6 && sim.CROSS_FEE[sp.rarity] ? [{ id: 'cross', key: 'dna', label: 'Croiser', note: `${sim.CROSS_FEE[sp.rarity]}` }] : []),
      ...(seen >= 1 ? [{ id: 'soins', key: 'book', label: 'Détails' }] : []),
    ];
  }
  private toolTray(list: Tool[]): string {
    return list.map((t) => `<button class="obj${t.hot ? ' hot' : ''}${t.off ? ' off' : ''}" data-tool="${t.id}" data-key="${t.key}"><span class="pic" data-pic="${t.key}"></span><b>${esc(t.label)}</b>${t.note ? `<small>${t.note}</small>` : ''}</button>`).join('');
  }

  // ---------- gestes ----------

  private at(e: PointerEvent): { x: number; y: number } { const r = $('app').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  private down(e: PointerEvent): void {
    if (!this.mode || this.held || this.flower) return;
    const t = e.target as HTMLElement, { x, y } = this.at(e);
    const seed = t.closest<HTMLElement>('.seedcard'), tool = t.closest<HTMLElement>('.obj');
    clearTimeout(this.later);
    if (this.lens) return;
    if (seed) { this.grab('seed:' + seed.dataset.seed, seed, x, y); return; }
    if (tool?.dataset.tool === 'loupe') { this.lift(tool, x, y); return; }
    if (tool && this.mode === 'plant') { this.grab(tool.dataset.tool!, tool, x, y); return; }
    if (tool) { this.flower = { x, y, sx: x, sy: y, on: false, target: 'tap:' + tool.dataset.tool }; return; }
    if (!t.closest('.cr-zone')) return;
    const r = this.ui.scene.slotRect(this.slot), over = Math.abs(x - r.x) < r.unit * 0.62 && y > r.top - r.unit * 0.3 && y < r.bottom + 20;
    if (this.mode === 'harvest' && over) this.flower = { x, y, sx: x, sy: y, on: false, target: '' };
    else this.swipe = { x, y };
  }

  private grab(id: string, from: HTMLElement, x: number, y: number): void {
    const el = document.createElement('div');
    el.className = 'cr-held' + (id.startsWith('seed:') ? ' seed' : '');
    const src = from.querySelector<HTMLCanvasElement>('.e canvas');
    if (id.startsWith('seed:') && src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d')?.drawImage(src, 0, 0); el.append(c); }
    else el.append(objectPic(from.dataset.key ?? 'sprout'));
    el.style.opacity = '0';
    $('fx').appendChild(el);
    const w = this.ui.s.slots[this.slot].plant?.water ?? 0;
    this.held = { id, el, x, y, sx: x, sy: y, level: w, from: w, poured: false };
    from.classList.add('held');
  }

  /** On prend la loupe : elle montre la plante en grand, juste au-dessus du doigt. */
  private lift(from: HTMLElement, x: number, y: number): void {
    const mark = this.toSee();
    if (!mark) return;
    this.grab('loupe', from, x, y);
    const el = document.createElement('canvas');
    el.width = el.height = 380;
    el.className = 'lens';
    this.held!.el.remove();
    this.held!.el = el;
    el.style.opacity = '0';
    $('fx').append(el);
    this.lens = { el, mark, k: 0, auto: false };
    this.ui.scene.shot = (src) => this.drawLens(src);
  }
  private drawLens(src: HTMLCanvasElement): void {
    const l = this.lens, h = this.held, p = this.ui.s.slots[this.slot]?.plant;
    if (!l || !h || !p) return;
    const c = l.el.getContext('2d')!, R = 190, px = src.width / src.clientWidth, w = 62 * px;
    c.clearRect(0, 0, 380, 380);
    c.save();
    c.beginPath(); c.arc(R, R, 172, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#fdf6e0'; c.fillRect(0, 0, 380, 380);
    c.drawImage(src, h.x * px - w, (h.y - 80) * px - w, w * 2, w * 2, 0, 0, 380, 380);
    // À mesure qu'on tient la loupe au bon endroit, le dessin du botaniste apparaît.
    if (l.k > 0.1) { c.globalAlpha = Math.min(1, l.k * 1.15); c.fillStyle = '#fdf6e0'; c.fillRect(0, 0, 380, 380); c.drawImage(plate(p.sp, l.mark), 58, 58, 264, 264); c.globalAlpha = 1; }
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(130, 92, 70, 26, -0.6, 0, Math.PI * 2); c.fill();
    c.restore();
    for (const [w2, col] of [[24, '#2b2118'], [14, '#f6b92e']] as const) { c.beginPath(); c.arc(R, R, 174, 0, Math.PI * 2); c.lineWidth = w2; c.strokeStyle = col; c.stroke(); }
    c.beginPath(); c.arc(R, R, 174, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, l.k)); c.lineWidth = 14; c.strokeStyle = '#62bf4b'; c.stroke();
  }
  /** Où regarder : le bas du feuillage pour la feuille, le haut de la plante pour la fleur. */
  private spotFor(mark: 'feuille' | 'fleur'): { x: number; y: number; r: number } {
    const r = this.ui.scene.slotRect(this.slot);
    return { x: r.x, y: r.bottom - r.unit * (mark === 'feuille' ? 0.68 : 1.05), r: r.unit * 0.55 };
  }
  private stopLens(): void { this.lens = null; this.ui.scene.shot = null; }
  /** À chaque image : bien placée, la loupe se met au point. */
  private stepLens(dt: number): void {
    const l = this.lens, h = this.held;
    if (!l || !h) return;
    const at = this.spotFor(l.mark);
    if (l.auto) { h.x += (at.x - h.x) * Math.min(1, dt * 6); h.y += (at.y + 80 - h.y) * Math.min(1, dt * 6); }
    const on = Math.hypot(h.x - at.x, h.y - 80 - at.y) < at.r, was = l.k;
    l.k = Math.max(0, l.k + (on ? dt / 1.1 : -dt * 1.5));
    if (on && Math.floor(was * 5) !== Math.floor(l.k * 5)) this.ui.buzz(6);
    if (l.k < 1) return;
    const id = this.ui.s.slots[this.slot].plant!.sp, mark = l.mark;
    this.drop();
    this.ui.buzz(30);
    this.ui.learn.study(id, mark, () => { this.tray = ''; this.refresh(); });
  }

  private move(e: PointerEvent): void {
    const { x, y } = this.at(e), h = this.held, f = this.flower;
    if (h) {
      if (this.lens?.auto) return;
      h.x = x; h.y = y;
      const far = Math.hypot(x - h.sx, y - h.sy) > 14;
      if (far) h.el.style.opacity = '1';
      return;
    }
    if (f) {
      f.x = x; f.y = y;
      if (!f.on && !f.target.startsWith('tap:') && Math.hypot(x - f.sx, y - f.sy) > 12) { f.on = true; this.ui.buzz(18); play('snip'); $('care').classList.add('carrying'); }
      if (!f.on) return;
      this.ui.scene.carry(this.slot, x, Math.min(y - 30, $('app').clientHeight - 190));
      const el = document.elementsFromPoint(e.clientX, e.clientY).map((n) => n.closest<HTMLElement>('.obj:not(.off)')).find(Boolean), id = el?.dataset.tool ?? '';
      if (id !== f.target) {
        f.target = id;
        $('care').querySelectorAll('.obj').forEach((n) => n.classList.toggle('aim', n === el));
        if (id) { this.ui.buzz(10); play('tap'); }
      }
    }
  }

  private up(e: PointerEvent): void {
    const h = this.held, f = this.flower, w = this.swipe, { x, y } = this.at(e), s = this.ui.s, i = this.slot;
    this.swipe = null;
    if (h) {
      const tapped = Math.hypot(x - h.sx, y - h.sy) < 14, over = this.overPlant(h);
      if (h.id === 'loupe' && this.lens) {
        // Un simple toucher : la loupe va se placer toute seule.
        if (tapped) { this.lens.auto = true; h.el.style.opacity = '1'; } else if (!this.lens.auto) this.drop();
        return;
      }
      this.drop();
      if (h.id.startsWith('seed:')) { if (tapped || over) this.sow(h.id.slice(5)); return; }
      if (h.id === 'can') {
        if (tapped) this.autoPour();
        else if (h.poured) this.poured(h.level);
        this.refresh();
        return;
      }
      if (tapped || over) this.use(h.id);
      return;
    }
    if (f) {
      this.flower = null;
      $('care').classList.remove('carrying');
      $('care').querySelectorAll('.aim').forEach((n) => n.classList.remove('aim'));
      const id = f.target.replace('tap:', '');
      this.ui.scene.uncarry();
      if (id) this.ui.act(id === 'soins' ? 'soins' : id, '');
      else if (!f.on && s.slots[i].plant) { this.ui.scene.pop(i); play('tap'); }
      this.refresh();
      return;
    }
    if (!w) return;
    const dx = x - w.x, dy = y - w.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { this.step(dx < 0 ? 1 : -1); return; }
    if (Math.hypot(dx, dy) > 14) return;
    const r = this.ui.scene.slotRect(i);
    if (Math.abs(x - r.x) > r.unit * 0.8 || y < r.top - r.unit * 0.4) this.ui.close();
    else { this.ui.scene.pop(i); if (s.slots[i].plant?.pests) this.use('glove'); else play('tap'); }
  }

  /** Au pot suivant, dans l'ordre où ils se présentent en tournant sur soi-même. */
  private step(dir: number): void {
    const s = this.ui.s, sc = this.ui.scene, here = sc.bearing({ slot: this.slot });
    const all = s.slots.map((sl, k) => ({ k, a: sc.bearing({ slot: k }) - here, ok: sl.pot && k !== this.slot && sim.slotOpen(s, k) && sc.slotRect(k).x > -9000 })).filter((o) => o.ok);
    const wrap = (a: number) => a - Math.floor(a / (2 * Math.PI)) * 2 * Math.PI;
    const next = all.sort((a, b) => wrap(a.a * dir) - wrap(b.a * dir))[0];
    if (!next) return;
    play('page');
    const p = s.slots[next.k].plant;
    this.ui.open(!p ? 'seed' : p.prog >= 1 ? 'harvest' : 'plant', next.k);
  }

  private overPlant(h: { x: number; y: number }): boolean {
    const r = this.ui.scene.slotRect(this.slot);
    return Math.abs(h.x - r.x) < r.unit * 0.95 && h.y > r.top - r.unit * 0.6 && h.y < r.bottom + 30;
  }
  private drop(): void {
    this.stopLens();
    this.held?.el.remove();
    this.held = null;
    $('care').querySelectorAll('.held').forEach((n) => n.classList.remove('held'));
  }
  private cancel(): void {
    this.drop();
    if (this.flower) { this.flower = null; this.ui.scene.uncarry(); $('care').classList.remove('carrying'); }
    this.swipe = null;
  }

  private sow(id: string): void {
    const s = this.ui.s, i = this.slot;
    if (!sim.plantSeed(s, i, id)) { this.ui.toast(`Il lui faut un ${POT_SIZES[sim.sizeOf(SPECIES_BY_ID[id]) - 1].name.toLowerCase()}, à façonner à l'atelier.`); play('bad'); return; }
    play('plant');
    this.ui.buzz(18);
    this.ui.scene.pop(i);
    this.ui.burst(i, 'terre');
    this.ui.open('plant', i);
    this.follow();
  }
  private use(id: string): void {
    const s = this.ui.s, i = this.slot, p = s.slots[i].plant;
    if (!p) return;
    if (id === 'soins') { this.ui.act('soins', ''); return; }
    if (id === 'fert' && sim.fertilize(s, i)) { play('good'); this.ui.burst(i, 'or'); }
    else if (id === 'shears' && sim.prune(s, i)) { play('snip'); this.ui.burst(i, 'feuille'); }
    else if (id === 'glove' && sim.squash(s, i)) { play('bug'); this.ui.burst(i, 'feuille'); if (p.pests > 0) this.ui.float(i, `Encore ${p.pests} !`); else { this.ui.float(i, 'Propre !'); play('good'); } }
    else return;
    this.ui.scene.pop(i);
    this.ui.buzz(18);
    this.ui.refresh(true);
  }

  /** Toucher l'arrosoir verse tout seul, juste ce qu'il faut, mais sans le petit plus d'une main sûre. */
  private autoPour(): void {
    const s = this.ui.s, i = this.slot, p = s.slots[i].plant;
    if (!p) return;
    if (p.water > 0.95) { this.ui.float(i, 'Assez d\'eau'); return; }
    if (sim.drowns(s, i)) { this.ui.toast('Sa terre est encore humide : attends un peu.'); return; }
    if (!sim.water(s, i)) return;
    play('water');
    this.ui.scene.pop(i);
    this.ui.burst(i, 'eau');
    const h = (s.hints ??= {});
    if (!h.pour) { h.pour = true; this.ui.toast('Mieux : garde le doigt sur l\'arrosoir et verse jusqu\'à la zone verte.'); }
  }
  private poured(level: number): void {
    const s = this.ui.s, i = this.slot, r = sim.pour(s, i, level);
    if (r === 'parfait') { play('good'); this.ui.buzz(30); this.ui.float(i, 'Parfait !', 'win'); this.ui.burst(i, 'or'); }
    else if (r === 'trop') { play('bad'); this.ui.buzz(60); this.ui.float(i, 'Trop d\'eau !', 'lose'); this.ui.burst(i, 'eau'); }
    else if (r === 'court') this.ui.float(i, 'Encore un peu ?');
    this.ui.scene.pop(i);
  }

  /** À chaque image : l'outil suit le doigt, l'eau coule tant que l'arrosoir est au-dessus du pot, la bulle suit la plante. */
  tick(dt: number): void {
    if (!this.mode) return;
    const r = this.ui.scene.slotRect(this.slot), h = this.held, p = this.ui.s.slots[this.slot]?.plant;
    const say = this.q('.cr-say');
    say.style.left = Math.min($('app').clientWidth - 182, r.x + r.unit * 0.2) + 'px';
    say.style.top = Math.max(195, r.bottom - r.unit * (0.72 + 0.55 * (p?.prog ?? 0))) + 'px';
    if (h) {
      this.stepLens(dt);
      const over = this.overPlant(h), can = h.id === 'can';
      h.el.style.left = h.x + 'px';
      h.el.style.top = h.y + 'px';
      h.el.classList.toggle('over', over);
      if (can && over && p && Math.hypot(h.x - h.sx, h.y - h.sy) > 14) {
        h.poured = true;
        h.level = Math.min(1.3, h.level + dt * POUR_RATE);
        this.dripAt -= dt;
        if (this.dripAt <= 0) {
          this.dripAt = 0.07;
          const d = document.createElement('i');
          d.className = 'drip';
          d.style.left = h.x + 34 + Math.random() * 12 + 'px';
          d.style.top = h.y - 26 + 'px';
          d.style.setProperty('--fall', Math.max(40, r.bottom - r.unit * 0.5 - h.y + 26) + 'px');
          $('fx').appendChild(d);
          setTimeout(() => d.remove(), 420);
          if (Math.random() < 0.25) play('water');
        }
      }
    }
    const tube = this.q('.cr-tube'), shown = this.mode === 'plant' && !!p, level = h?.id === 'can' ? h.level : p?.water ?? 0;
    tube.classList.toggle('on', shown);
    tube.classList.toggle('live', h?.id === 'can');
    tube.classList.toggle('over', level > sim.POUR_MAX);
    if (shown) (tube.firstElementChild as HTMLElement).style.height = Math.min(100, (level / 1.2) * 100) + '%';
  }
}
