import { fragile } from './watch';
import { SOILS, GEAR, GEAR_IDS, BIOMES, LAND_BIOMES, LANDS, GARDEN_EXT, GARDEN_INDEX, SEASONS, FAMILIES, FAMILY_IDS, GLAZES, PAINTS, POT_SIZES, RARITIES, rarityRank, SLOTS_PER_ZONE, SPECIES, SPECIES_BY_ID, STAGES, ZONES } from './data';
import type { Family } from './data';
import type { Scene3D } from './scene';
import { buildPlant } from './plants3d';
import { Studio } from './studio';
import { buildHero } from './planet';
import { TrekUI } from './trekui';
import { potModel } from './pots';
import { bigPic, objectPic, photo } from './icons';
import { BOTANY } from './botany';
import { Care, isCare } from './care';
import * as know from './knowledge';
import { Learn } from './learn';
import { fillPlates } from './plate';
import { Dew } from './dew';
import { Guide } from './guide';
import { Stall } from './stall';
import { CaveUI } from './caveui';
import { Cutting } from './cutting';
import { Pollen } from './pollen';
import { finish } from './styles';
import { THEME } from './themes';
import { Comic, face } from './comic';
import { ALL_PAGES, PEOPLE, PROLOGUE, REGULARS } from './story';
import type { Regular } from './story';
import type { Place } from './music';
import * as journey from './journey';
import * as sim from './sim';
import { chime, play, unlock } from './sound';
import * as extras from './extras';
import { prefs, savePrefs } from './prefs';
import { chooseQuality } from './quality';
import { Visitor } from './visitor';
import { DISCOVER } from './discover';
import { LIVE } from './focus';
import type { State } from './sim';
import { built, clear, cleared, JUNK, junkLeft, nextWork, repair, ROOF, waits, WORKS } from './works';
import { dawn, erase } from './recall';
import { backText, giftText, night, visit } from './returns';

import type { SoilId } from './data';
import { $, clock, delay, EMOJI, esc, fillPics, fmt, hex, pic, potLabel, rarTag, setText, SheetKind, stars, vname } from './uikit';
import { sheetHtml, paintTarget } from './sheets';

/** « Dans 12 min », ou une heure de la journée quand c'est plus loin. */
const soon = (left: number): string => {
  if (left < 1200) return `dans ${Math.max(1, Math.round(left / 60))} min`;
  const d = new Date(Date.now() + left * 1000);
  d.setMinutes(Math.round(d.getMinutes() / 5) * 5);
  return `${d.getDate() === new Date().getDate() ? '' : 'demain '}vers ${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
};
/** « Une aromatique, une fougère » : les familles demandées se nomment, un dessin seul ne se devine pas. */
const TWO_OF: Record<Family, string> = { succulentes: 'deux succulentes', aromatiques: 'deux aromatiques', fougeres: 'deux fougères', orchidees: 'deux orchidées', fleurs: 'deux fleurs de jardin', tropicales: 'deux tropicales', carnivores: 'deux carnivores', arbustes: 'deux arbustes' };
const ONE_OF: Record<Family, string> = { succulentes: 'une succulente', aromatiques: 'une aromatique', fougeres: 'une fougère', orchidees: 'une orchidée', fleurs: 'une fleur de jardin', tropicales: 'une tropicale', carnivores: 'une carnivore', arbustes: 'un arbuste' };
/** Pour chaque objectif : où emmener le joueur quand il le touche, et quoi lui dire. */
const QUEST_GUIDE: Record<string, { sheet?: SheetKind; tip: string }> = {
  open: { sheet: 'packets', tip: 'Ouvre ton sachet gratuit.' },
  plant: { tip: 'Touche un pot vide, puis glisse une graine dessus.' },
  bloom1: { tip: 'Arrose ta plante et laisse-la pousser : elle fleurit toute seule.' },
  look: { tip: 'Touche une plante déjà grande, puis prends la loupe.' },
  store: { tip: 'Touche ta plante en fleur, puis « Réserve » ou « Vendre ».' },
  trek1: { sheet: 'trek', tip: 'Approche une plante inconnue, compare-la à ton carnet, et reviens avec elle.' },
  clear1: { sheet: 'almanac', tip: 'Garde en réserve les trois plantes demandées, puis suis l\'aiguille violette jusqu\'à la clairière.' },
  clear2: { sheet: 'almanac', tip: 'La clairière du marais demande trois plantes de plus.' },
  clear3: { sheet: 'almanac', tip: 'La clairière des dunes demande trois plantes de plus.' },
  wake: { tip: 'Descends à la cave et ouvre un tiroir qui attend sa graine.' },
  sweep: { tip: 'Pousse du doigt les débris qui traînent par terre.' },
  fix0: { sheet: 'work', tip: 'Débarrasse, puis touche le panneau pour réparer.' },
  fix1: { sheet: 'work', tip: 'Débarrasse, puis touche le panneau pour réparer.' },
  fix2: { sheet: 'work', tip: 'Débarrasse, puis touche le panneau pour réparer.' },
  zone1: { sheet: 'work', tip: 'Débarrasse, puis touche le panneau pour réparer.' },
  fix4: { sheet: 'work', tip: 'Débarrasse, puis touche le panneau pour réparer.' },
  fix5: { sheet: 'work', tip: 'Débarrasse, puis touche le panneau pour réparer.' },
  zone2: { sheet: 'work', tip: 'Il reste des coins à remettre debout, puis le toit.' },
  order: { tip: 'Touche le visage du client pour savoir ce qu\'il cherche, puis « Livrer » sur la bonne plante.' },
  page1: { sheet: 'almanac', tip: 'Feuille, fleur, graine, milieu, usage : cinq cases à remplir pour une même plante.' },
  shrub: { sheet: 'atelier', tip: 'Les arbustes demandent un pot moyen ou grand : tourne-en un.' },
};

/** Une graine fermée, dessinée au trait. */
const SEED_SVG = '<svg viewBox="0 0 48 60" aria-hidden="true"><path d="M24 4C38 14 44 28 40 42 37 52 31 57 24 57S11 52 8 42C4 28 10 14 24 4z" fill="#c98f52" stroke="#2b2118" stroke-width="3" stroke-linejoin="round"/><path d="M24 13v36" fill="none" stroke="#9a6534" stroke-width="2.2" stroke-linecap="round"/><path d="M17 19c-4.500 6.500-5.500 14-3.500 21" fill="none" stroke="#f3d6a4" stroke-width="3.500" stroke-linecap="round"/></svg>';

/** Coin du décor → ce qu'il faut avoir découvert pour le voir. */
const HOT_FEATURE: Record<string, journey.Feature> = { atelier: 'atelier', almanac: 'almanac', shop: 'shop', market: 'market', trek: 'trek', water: 'water', cave: 'cave', door: 'jardin' };

/** Panneaux qui parlent du pot qu'on regarde : on y revient en les fermant. */
const DETAILS: SheetKind[] = ['soins', 'soil', 'fiche'];

export class UI {
  kind: SheetKind = 'none';
  arg = 0;
  argId = '';
  /** Onglet choisi dans chaque panneau. */
  tabs: Record<string, string> = {};
  /** Question à laquelle on vient de répondre, et la réponse donnée. */
  quizShown: extras.Question | null = null;
  quizDone: number | null = null;
  importing = false;
  private visitor!: Visitor;
  private lastSheet = '';
  private lastHud = '';
  private lastQuest = '';
  private lastAlerts = '';
  private shown = -1;
  /** Les pièces défilent jusqu'au bon compte au lieu de sauter. */
  private count(): void {
    const c = this.s.coins;
    this.shown = this.shown < 0 || Math.abs(c - this.shown) < 2 ? c : this.shown + (c - this.shown) * 0.45;
    setText('amt', fmt(this.shown));
  }
  /** Pot en cours de peinture : sur un emplacement ou sur l'étagère. */
  paintAt: { where: 'slot' | 'shelf'; k: number } = { where: 'slot', k: 0 };
  private studio!: Studio;
  /** L'expédition et tout son affichage. */
  out!: TrekUI;
  private stall!: Stall;
  private cave!: CaveUI;
  comic!: Comic;
  private cutGame: Cutting | Pollen | null = null;
  private stallHtml = '';
  /** Outil tenu au doigt : arrosoir ou gant, promené au-dessus des plantes. */
  private tool = '';
  private toolEl: HTMLElement | null = null;
  /** Où l'outil a été pris : il ne sert qu'une fois sorti de sa place. */
  private toolFrom: { x: number; y: number } | null = null;
  private toolAt: number[] = [];
  private toolUsed = false;
  private toolCount = 0;
  care!: Care;
  learn!: Learn;
  private dews!: Dew;
  private guide!: Guide;
  /** Pot à retrouver de près quand on referme un panneau de détail. */
  private back = -1;
  private tipAt = 0;
  private viewSlot = -1;
  private pointerDown = false;
  private slotEls: HTMLButtonElement[] = [];
  private lockEls: HTMLButtonElement[] = [];
  private toastTimer = 0;
  private resetAskedAt = 0;
  /** Première plante choisie pour un croisement, ou -1. */
  private crossing = -1;
  private swipedAt = 0;
  private celebrate: string[] = [];
  private drag = -1;
  private dragTarget = -1;
  private doorAt = 0;
  private crossedAt = 0;
  private holdAt: { x: number; y: number; i: number; t: number } | null = null;
  private edgeAt = 0;
  private showEl!: HTMLButtonElement;
  private hotEls: HTMLButtonElement[] = [];
  private junkEls: HTMLButtonElement[] = [];
  private workEl!: HTMLButtonElement;

  constructor(public s: State, readonly scene: Scene3D, private onReset: () => void, private onPass: () => void, private onLoad: (s: State) => void) {
    const overlay = $('overlay');
    ZONES.forEach((_, r) => {
      const b = document.createElement('button');
      b.className = 'zlock';
      b.onclick = () => { if (Date.now() - this.swipedAt > 350) this.open('zone', r); };
      overlay.appendChild(b);
      this.lockEls.push(b);
    });
    this.s.slots.forEach((_, i) => {
      const b = document.createElement('button');
      b.className = 'slot';
      b.innerHTML = '<div class="badge hidden"></div>';
      b.onclick = () => { if (Date.now() - this.swipedAt > 350) this.tapSlot(i); };
      // Glisser un pot : dès que le doigt bouge, le pot se soulève et suit.
      b.addEventListener('pointerdown', (e) => {
        this.holdAt = this.s.slots[i].pot ? { x: e.clientX, y: e.clientY, i, t: Date.now() } : null;
      });
      overlay.appendChild(b);
      this.slotEls.push(b);
    });
    for (let k = 0; k < 8 * JUNK; k++) {
      const b = document.createElement('button'), wall = Math.floor(k / JUNK), n = k % JUNK;
      let from: { x: number; y: number } | null = null;
      b.className = 'junk';
      b.setAttribute('aria-label', 'Débris à enlever');
      // On l'envoie valser d'un geste, ou d'une simple touche.
      const go = (dx: number, dy: number) => { from = null; this.holdAt = null; this.sweep(wall, n, dx, dy); };
      b.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY }; e.stopPropagation(); unlock(); });
      b.addEventListener('pointermove', (e) => { if (!from) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (Math.hypot(dx, dy) > 22) go(Math.max(-1, Math.min(1, dx / 40)), Math.max(-1, Math.min(1, dy / 40))); });
      b.addEventListener('click', () => { if (from) go(n < 2 ? -0.8 : 0.8, -0.3); });
      overlay.appendChild(b);
      this.junkEls.push(b);
    }
    this.workEl = document.createElement('button');
    this.workEl.className = 'worktag';
    this.workEl.onclick = () => { if (Date.now() - this.swipedAt > 350) this.open('work'); };
    overlay.appendChild(this.workEl);
    this.showEl = document.createElement('button');
    this.showEl.className = 'showb';
    this.showEl.onclick = () => { if (Date.now() - this.swipedAt > 350) this.open('vitrine'); };
    overlay.appendChild(this.showEl);
    this.visitor = new Visitor(this.scene, { state: () => this.s, toast: (text) => this.toast(text), buzz: (ms) => this.buzz(ms), busy: () => this.busy });
    this.applyTheme();
    $('studio').innerHTML = '<div class="st-head"><h2 id="st-title"></h2><button class="x" data-act="st-close">✕</button></div><p id="st-hint"></p><canvas id="stgl"></canvas><div id="st-tools"></div>';
    this.studio = new Studio($('stgl') as HTMLCanvasElement);
    this.out = new TrekUI(this.scene, {
      state: () => this.s,
      toast: (text) => this.toast(text),
      buzz: (ms) => this.buzz(ms),
      refresh: () => this.refresh(true),
      packet: (got, title) => this.showPacket(got, title),
      comic: () => this.comic,
      learn: () => this.learn,
    });
    $('stall').innerHTML = '<canvas id="slgl"></canvas><div class="tr-top"><div class="tr-row"><span class="pill" id="sl-earn"></span><span class="pill" id="sl-combo"></span><span class="pill" id="sl-queue"></span><button class="btn small" data-act="stall-close">Fermer</button></div></div><div id="sl-bubbles"></div><p id="sl-hint" class="on"></p>';
    this.stall = new Stall($('slgl') as HTMLCanvasElement);
    // Qui connaît déjà beaucoup de plantes reçoit des clients plus exigeants : deux conditions à la fois.
    this.stall.wishOf = (left, free, asked) => know.useWish(this.s, free.map((h) => h.sp), Math.random, asked) ?? sim.stallWish(left, Math.random, free, asked, Object.keys(this.s.know ?? {}).length >= 10 ? 0.5 : 0);
    this.stall.sureOf = (w, id) => know.sure(this.s, w, id);
    this.stall.onSale = (h, wish, patience, combo) => sim.stallSell(this.s, h, sim.stallMult(!!wish, patience, combo, !!wish && typeof wish === 'object'));
    this.stall.onChange = () => this.stallHud();
    this.stall.onEvent = (kind, gain, wish, sp, combo = 0) => {
      const w = wish && typeof wish === 'object' ? wish : null, lost = combo > 1;
      if (w && sp && (kind === 'great' || kind === 'sale')) { play('rare'); this.buzz(30); this.toast(`Oui ! ${know.because(w, sp)} ${this.told(sp, gain ?? 0, true)}`); return; }
      if (w && sp && kind === 'refuse') { play('tap'); this.buzz(50); this.toast(`${w.no(SPECIES_BY_ID[sp])}${lost ? ' La série repart de zéro.' : ''}`); return; }
      if (kind === 'great') { play('rare'); this.buzz(30); this.toast(`Client ravi ! +${fmt(gain ?? 0)} 🪙`); }
      else if (kind === 'sale') { play('coin'); this.buzz(15); this.toast(`Vendu : +${fmt(gain ?? 0)} 🪙`); }
      else if (kind === 'refuse') { play('tap'); this.buzz(50); this.toast('Ce n\'est pas ce qu\'il cherche.'); }
      else if (kind === 'leave') { play('tap'); this.toast(this.stall.left ? 'Un client repart les mains vides : la série est perdue.' : 'Un client repart les mains vides.'); }
    };
    this.stall.onEnd = () => this.stallEnd();
    this.comic = new Comic(() => this.scene.room);
    // Le doigt qui ferme la planche ne touche pas la serre derrière.
    this.comic.onClose = () => { this.changedAt = Date.now(); };
    this.comic.onStep = () => play('card');
    // Une nouvelle se referme d'une touche n'importe où, une fois lue.
    $('modal').addEventListener('click', (e) => {
      const m = $('modal');
      if (e.target instanceof Element && !e.target.closest('button') && m.querySelector('[data-act=closemodal]') && !m.querySelector('.seeds, .pump') && Date.now() - this.saidAt > 900) { this.act('closemodal', ''); e.stopPropagation(); }
    });
    this.cave = new CaveUI({
      state: () => this.s,
      toast: (text) => this.toast(text),
      buzz: (ms) => this.buzz(ms),
      bumpCoins: () => this.bumpCoins(),
      tell: (id, l, first, done) => { this.learn.tellSeed(id, l, first, done); this.refresh(true); },
      read: (id) => this.learn.readSeed(id),
      closeSheet: () => this.close(),
    });
    $('tools').innerHTML = ([['basket', 'basket'], ['can', 'can']] as const).map(([t, k]) => `<button class="tool" hidden data-tool="${t}"><span data-pic="${k}"></span><small>${t === 'can' ? 'Arrosoir' : 'Panier'}</small></button>`).join('');
    fillPics($('tools'));
    $('tools').querySelectorAll<HTMLElement>('.tool').forEach((b) => b.addEventListener('pointerdown', (e) => {
      this.tool = b.dataset.tool!;
      this.toolUsed = false;
      this.toolAt = [];
      this.toolCount = 0;
      this.toolEl = document.createElement('div');
      this.toolEl.className = 'toolghost';
      this.toolEl.append(objectPic(this.tool));
      $('fx').appendChild(this.toolEl);
      b.classList.add('held');
      // Simple toucher : rien n'est arrosé par mégarde, l'outil sautille et dit comment on s'en sert.
      this.toolFrom = { x: e.clientX, y: e.clientY };
      this.useTool(e.clientX, e.clientY);
    }));
    this.care = new Care(this);
    this.learn = new Learn({ state: () => this.s, toast: (t) => this.toast(t), buzz: (ms) => this.buzz(ms), refresh: () => this.refresh(true) });
    this.dews = new Dew(this);
    this.guide = new Guide(this);
    const app = $('app');
    let sx = 0, sy = 0, onScene = false;
    // Doigts posés sur la serre : un doigt déplace la vue, deux doigts zooment.
    const fingers = new Map<number, { x: number; y: number }>();
    let panning = false, pinch = 0, lastTap = 0;
    const local = (x: number, y: number) => { const r = app.getBoundingClientRect(); return { x: x - r.left, y: y - r.top }; };
    const spread = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), ...local((a.x + b.x) / 2, (a.y + b.y) / 2) }; };
    app.addEventListener('pointerdown', (e) => {
      unlock();
      this.pointerDown = true;
      sx = e.clientX; sy = e.clientY;
      onScene = !(e.target as HTMLElement).closest('#sheet, #modal, #bottom, #hud, #backdrop, #studio, #trek, #stall, #cave, #comic, #care, #learn, #wake');
      panning = false;
      if (!onScene || this.tool) return;
      const from = local(e.clientX, e.clientY);
      if (this.dews.start(from.x, from.y)) { this.holdAt = null; return; }
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) {
        // Un second doigt : on lâche le pot éventuel et on pince.
        this.holdAt = null;
        if (this.drag >= 0) { this.endDrag(); this.refresh(true); }
        pinch = spread().d;
      }
    });
    app.addEventListener('pointermove', (e) => {
      if (this.tool) { this.useTool(e.clientX, e.clientY); return; }
      if (this.dews.gathering) { const p = local(e.clientX, e.clientY); this.dews.gather(p.x, p.y); this.swipedAt = Date.now(); return; }
      const f = fingers.get(e.pointerId);
      if (fingers.size === 2 && f) {
        const before = spread();
        f.x = e.clientX; f.y = e.clientY;
        const now = spread();
        if (pinch > 0 && now.d > 0) this.scene.zoomBy(now.d / before.d);
        this.scene.panBy(now.x - before.x, now.y - before.y);
        this.swipedAt = Date.now();
        return;
      }
      // Un geste vif parti d'un pot est un balayage ; pour prendre le pot, on pose le doigt un instant.
      if (this.drag < 0 && this.holdAt && Date.now() - this.holdAt.t < 320 && Math.hypot(e.clientX - this.holdAt.x, e.clientY - this.holdAt.y) >= 10) this.holdAt = null;
      if (this.drag < 0 && !this.holdAt) {
        // Un doigt sur le décor : la vue suit.
        if (!f) return;
        if (!panning && Math.hypot(e.clientX - sx, e.clientY - sy) < 8) return;
        panning = true;
        this.scene.panBy(e.clientX - f.x, e.clientY - f.y);
        f.x = e.clientX; f.y = e.clientY;
        return;
      }
      if (this.drag < 0) {
        if (!this.holdAt || Math.hypot(e.clientX - this.holdAt.x, e.clientY - this.holdAt.y) < 10) return;
        this.drag = this.holdAt.i;
        this.dragTarget = -1;
        this.scene.lift(this.drag);
        this.buzz(20);
        this.refresh(true);
      }
      // Près d'un bord, la vue glisse pour atteindre un emplacement plus loin sans lâcher le pot.
      const at = local(e.clientX, e.clientY);
      const rect = app.getBoundingClientRect();
      if (Date.now() - this.edgeAt > 30) {
        this.edgeAt = Date.now();
        const px = at.x < 44 ? 14 : at.x > rect.width - 44 ? -14 : 0;
        const py = at.y < 150 ? 14 : at.y > rect.height - 190 ? -14 : 0;
        if (px || py) this.scene.panBy(px, py, true);
      }
      this.moveGhost(e.clientX, e.clientY);
    });
    app.addEventListener('pointerup', (e) => {
      fingers.delete(e.pointerId);
      pinch = 0;
      if (this.tool) { this.dropTool(); return; }
      if (this.dews.gathering) { this.dews.end(); this.pointerDown = false; this.swipedAt = Date.now(); return; }
      this.pointerDown = false;
      this.holdAt = null;
      if (this.drag >= 0) {
        const from = this.drag, to = this.dragTarget;
        this.endDrag();
        this.swipedAt = Date.now();
        if (to >= 0 && to !== from && sim.movePot(this.s, from, to)) {
          this.scene.pop(to);
          this.buzz(15);
        }
        this.refresh(true);
        return;
      }
      if (panning) { panning = false; this.scene.release(); this.swipedAt = Date.now(); this.refresh(true); return; }
      // Double-touche sur le décor : on s'approche, ou on revient à la vue d'ensemble.
      if (onScene && Math.hypot(e.clientX - sx, e.clientY - sy) < 8 && !(e.target as HTMLElement).closest('.slot, .zlock, .showb')) {
        if (Date.now() - lastTap < 320) { const at = local(e.clientX, e.clientY); this.scene.toggleZoom(at.x, at.y); lastTap = 0; this.refresh(true); }
        else lastTap = Date.now();
      }
    });
    app.addEventListener('wheel', (e) => {
      if ((e.target as HTMLElement).closest('#sheet, #modal, #studio, #trek, #stall, #cave')) return;
      this.scene.zoomBy(Math.exp(-e.deltaY * 0.0016));
    }, { passive: true });
    for (const ev of ['pointercancel', 'pointerleave']) app.addEventListener(ev, (e) => { fingers.delete((e as PointerEvent).pointerId); this.dropTool(); this.dews.end(); this.pointerDown = false; this.holdAt = null; if (this.drag >= 0) { this.endDrag(); this.refresh(true); } });
    // Le clic qui suit un écran qu'on vient d'ouvrir ou de fermer sous le doigt ne vise pas ce qui apparaît derrière.
    app.addEventListener('click', (e) => { if (Date.now() - this.changedAt < 350 && e.isTrusted && !(e.target as HTMLElement).closest('#learn')) { e.stopPropagation(); e.preventDefault(); } }, true);
    app.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
      if (t && !t.hasAttribute('disabled')) this.act(t.dataset.act!, t.dataset.arg ?? '');
    });
    $('backdrop').onclick = () => this.close();
    $('sheet').addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement, k = el.dataset.pref as 'sfx' | 'music' | undefined;
      if (!k) return;
      prefs[k] = Number(el.value) / 100;
      savePrefs();
      // La ligne est déjà à jour : on évite de redessiner le panneau sous le doigt.
      el.setAttribute('value', el.value);
      this.lastSheet = sheetHtml(this);
    });
    $('sheet').addEventListener('change', (e) => { if ((e.target as HTMLElement).dataset.pref === 'sfx') play('coin'); });
  }

  private endDrag(): void {
    this.drag = -1;
    this.dragTarget = -1;
    this.scene.lift(-1);
  }

  private moveGhost(cx: number, cy: number): void {
    const rect = $('app').getBoundingClientRect();
    const x = cx - rect.left, y = cy - rect.top;
    // Le pot entier suit le doigt, centré dessous.
    this.scene.dragTo(x, y);
    let best = -1, bestD = Infinity;
    this.s.slots.forEach((_, i) => {
      if (!sim.slotOpen(this.s, i)) return;
      const r = this.scene.slotRect(i);
      const d = Math.hypot(r.x - x, r.bottom - r.unit * 0.45 - y);
      if (d < bestD && d < r.unit * 0.95) { bestD = d; best = i; }
    });
    if (best !== this.dragTarget) { this.dragTarget = best; this.refresh(true); }
    // Le pot tenu un instant devant la porte la franchit avec nous : serre et jardin s'échangent leurs pots.
    const hot = THEME.fp.hot;
    const k = hot.findIndex((h) => h.act === 'door');
    const dr = k >= 0 && this.s.zonesOpen[GARDEN_INDEX] ? this.scene.hotRect(k) : null;
    const over = !!dr && Date.now() - this.crossedAt > 1500 && x > 44 && x < rect.width - 44 && Math.hypot(dr.x - x, dr.y - y) < dr.unit * hot[k].r;
    if (!over) this.doorAt = 0;
    else if (!this.doorAt) this.doorAt = Date.now();
    else if (Date.now() - this.doorAt > 450) {
      this.doorAt = 0;
      this.crossedAt = Date.now();
      this.scene.walk(this.scene.spot ? 0 : 1, this.scene.spot ? 0 : 135);
      play('tap');
      this.buzz(25);
      this.refresh(true);
    }
  }

  /** L'outil suit le doigt et agit sur chaque plante qu'il survole. */
  private useTool(cx: number, cy: number): void {
    const rect = $('app').getBoundingClientRect();
    const x = cx - rect.left, y = cy - rect.top;
    if (this.toolEl) { this.toolEl.style.left = x + 'px'; this.toolEl.style.top = y + 'px'; }
    if (this.toolFrom && Math.hypot(cx - this.toolFrom.x, cy - this.toolFrom.y) < 26) return;
    this.toolFrom = null;
    const s = this.s;
    const now = Date.now();
    const near = (i: number, lift: number, reach: number) => {
      if (!sim.slotOpen(s, i)) return Infinity;
      const r = this.scene.slotRect(i);
      const d = Math.hypot(r.x - x, r.bottom - r.unit * lift - y);
      return d < r.unit * reach ? d : Infinity;
    };
    s.slots.forEach((slot, i) => {
      if (!slot.plant || near(i, 0.7, 0.8) === Infinity || now - (this.toolAt[i] ?? 0) < 280) return;
      let fx = '';
      if (this.tool === 'can') { const wet = sim.drowns(s, i); if (sim.water(s, i)) fx = wet ? '💦 Trop d\'eau !' : '💧'; if (wet) this.drownWarn(i, true); }
      else if (this.tool === 'glove') { if (sim.squash(s, i)) fx = slot.plant.pests > 0 ? '🐛' : '✨ Propre !'; }
      else if (this.tool === 'shears') { if (sim.prune(s, i)) fx = '✂️ Taillée !'; }
      else if (slot.plant.prog >= 1) {
        // Une fleur jamais regardée ne part pas au panier : c'est elle, la découverte.
        if (!know.known(s, slot.plant.sp, 'fleur')) {
          this.toolAt[i] = now + 1e6; this.toolUsed = true;
          this.scene.pop(i); this.float(i, 'Regarde-moi d\'abord !');
          this.toast(`${SPECIES_BY_ID[slot.plant.sp].name} : tu n'as pas encore vu sa fleur. Touche-la, puis passe la loupe.`);
          return;
        }
        if (sim.harvestStore(s, i)) fx = '📦';
        else if (now - this.toolAt[99] > 2000 || !this.toolAt[99]) { this.toolAt[99] = now; this.toast('La réserve est pleine : vends au Marché ou agrandis-la.'); }
      }
      if (!fx) return;
      this.toolAt[i] = now;
      this.toolUsed = true;
      this.scene.pop(i);
      this.float(i, fx);
      // Chaque plante touchée dans le même geste monte d'une note.
      chime(this.toolCount++);
      if (this.tool === 'can') play('water');
      this.burst(i, this.tool === 'can' ? 'eau' : this.tool === 'basket' ? 'petale' : 'feuille');
      this.buzz(10);
      this.refresh(true);
    });
  }

  private dropTool(): void {
    if (!this.tool) return;
    const s = this.s;
    if (!this.toolUsed) {
      this.toast(this.tool === 'can' ? 'Garde le doigt sur l\'arrosoir et promène-le au-dessus des plantes assoiffées.'
        : this.tool === 'shears' ? 'Garde le doigt sur le sécateur et passe sur les plantes qui demandent une taille.'
        : this.tool === 'glove' ? 'Garde le doigt sur le gant et frotte les plantes envahies pour chasser les chenilles.'
        : 'Garde le doigt sur le panier et passe sur les plantes en fleur : elles partent en réserve, à vendre au bon moment.');
    }
    this.tool = '';
    this.toolEl?.remove();
    this.toolEl = null;
    document.querySelectorAll('#tools .held').forEach((b) => b.classList.remove('held'));
    this.refresh(true);
    this.swipedAt = Date.now();
  }

  private goZone(z: number): void {
    this.scene.setView(z);
    this.refresh(true);
  }

  zname(z: number): string {
    return THEME.zones[z] ?? 'Le jardin';
  }

  private applyTheme(): void {
    $('app').style.background = THEME.bg;
    // Objets du décor qui ouvrent un menu : une zone tactile par objet, avec son étiquette.
    this.hotEls.forEach((el) => el.remove());
    this.hotEls = THEME.fp.hot.map((h) => {
      const b = document.createElement('button');
      b.className = 'hot';
      b.innerHTML = `<span>${h.label}</span>`;
      b.onclick = () => {
        if (Date.now() - this.swipedAt < 350) return;
        // Un lieu encore fermé répond quand même : il dit quand il s'ouvrira.
        const need = HOT_FEATURE[h.act];
        if (need && !journey.unlocked(this.s, need) && h.act !== 'door') { play('tap'); this.toast(journey.opensAt(this.s, need)); return; }
        if (h.act.startsWith('gext')) return this.open('gext', Number(h.act.slice(4)) - 1);
        if (h.act === 'cave') return this.act('cave-go', '');
        if (h.act !== 'door') return this.act('nav', h.act);
        // Tant que le jardin n'existe pas, la grande porte mène là où l'on s'attend à aller : dehors.
        if (!this.s.zonesOpen[GARDEN_INDEX]) return journey.unlocked(this.s, 'jardin') ? this.open('zone', GARDEN_INDEX) : this.act('nav', 'trek');
        this.scene.walk(this.scene.spot ? 0 : 1, this.scene.spot ? 315 : 135);
        play('tap');
        this.refresh(true);
      };
      $('overlay').appendChild(b);
      return b;
    });
    document.body.dataset.style = 'bd';
  }

  setState(s: State): void {
    this.s = s;
    this.close();
  }

  get resetAsked(): boolean { return Date.now() - this.resetAskedAt < 4000; }
  private passAt = 0;
  get passAsked(): boolean { return Date.now() - this.passAt < 4000; }
  /** Vrai quand autre chose que la serre occupe l'écran. */
  get away(): boolean {
    return this.out.trek.active || this.stall.active || this.cave.active || !!this.studio.mode || this.comic.active || this.learn.active;
  }
  /** Un écran immobile est ouvert : rien d'autre que la serre ne bouge à l'image. */
  get still(): boolean { return this.learn.active || this.comic.active; }
  get busy(): boolean {
    return this.away || this.kind !== 'none' || $('modal').classList.contains('on');
  }
  /** Où l'on se trouve, pour la musique et l'ambiance. */
  get place(): Place {
    if (this.comic.active) return 'planche';
    if (this.out.trek.active) { const b = this.out.trek.land * 3 + this.out.trek.biome; return b >= 6 ? 'nord' : b === 1 || b === 4 ? 'marais' : b === 2 || b === 5 ? 'dunes' : 'foret'; }
    if (this.stall.active) return 'etal';
    if (this.cave.active) return 'cave';
    if (this.studio.mode) return 'atelier';
    return this.scene.spot ? 'jardin' : 'serre';
  }
  face(who: Regular | 'melisse'): string { return face(who); }

  /** À chaque image, quand la serre est à l'écran. */
  tick(dt: number): void { if (this.shown !== this.s.coins && document.getElementById('amt')) this.count(); this.visitor.tick(dt); this.care.tick(dt); this.dews.tick(dt); this.guide.tick(dt); }

  celebrateLegacy(): void {
    const m = $('modal');
    m.innerHTML = `<div class="mtitle">Une nouvelle verrière</div><div class="newspot">🌱</div><p class="paper">Ta serre est entre de bonnes mains. Tu as gagné ${this.s.legacy?.left ?? 0} racines : place-les pour bien repartir.</p><button class="btn primary" data-act="rootsgo">Placer mes racines</button>`;
    this.saidAt = Date.now();
    m.className = 'on night';
    play('wake');
  }

  /** Au lancement : la planche d'ouverture la première fois, et la vue tournée vers les premiers pots. */
  begin(): void {
    const s = this.s, j = journey.journeyOf(s), fresh = s.stats.planted === 0 && s.stats.opened === 0;
    // Une partie d'avant la version 3 connaît déjà les lieux : on ne lui annonce pas ce qu'elle utilise.
    if (!fresh && !s.hints?.v3) for (const f of journey.FEATURES) if (journey.unlocked(s, f)) (s.hints ??= {})['f_' + f] = true;
    (s.hints ??= {}).v3 = true;
    if (journey.settle(s).length) this.toast('Une clairière s\'est réveillée pendant ton absence. Sa page t\'attend dans le carnet.');
    if (fresh) this.scene.setView(3);
    if (j.read.prologue) return;
    this.comic.open(PROLOGUE, 'Le Grainier', () => {
      j.read.prologue = true;
      sim.save(s);
      if (!fresh) this.toast('Le carnet de Mélisse t\'attend dans l\'almanach. Des clairières dorment, là dehors.');
      this.refresh(true);
    });
  }

  /** Copie la partie dans le presse-papiers ; à défaut, la montre pour qu'on la copie à la main. */
  private copySave(): void {
    const text = sim.exportSave(this.s);
    const show = () => { this.importing = true; this.refresh(true); const b = document.getElementById('savebox') as HTMLTextAreaElement | null; if (b) { b.value = text; b.select(); } this.toast('Copie ce texte et garde-le en lieu sûr.'); };
    if (!navigator.clipboard) return show();
    navigator.clipboard.writeText(text).then(() => this.toast('Partie copiée. Colle-la dans une note pour la garder.'), show);
  }

  private showMail(): void {
    const got = journey.openMail(this.s);
    if (!got) return;
    this.close();
    const g = got.letter.gift, gifts = [g.coins ? `+${fmt(g.coins)} 🪙` : '', g.clay ? `+${g.clay} argile 🧱` : '', g.fert ? `+${g.fert} engrais 🧪` : '', g.seed ? `une graine ${EMOJI[g.seed]} ${SPECIES_BY_ID[g.seed].name}` : ''].filter(Boolean).join(' · ');
    const m = $('modal');
    m.innerHTML = `<div class="letter"><img src="${face(got.from)}" alt=""><b>${PEOPLE[got.from].name}</b><small>${PEOPLE[got.from].role}</small><p>${esc(got.letter.text)}</p><div class="chip ok">${gifts}</div></div><button class="btn primary" data-act="closemodal">Merci !</button>`;
    this.saidAt = Date.now();
    m.className = 'on night';
    play('page');
    sim.save(this.s);
  }

  /** La commande en cours, avec le visage de celui qui la passe. */
  private showOrder(): void {
    const o = this.s.order;
    if (!o) return;
    const r = journey.regularOf(o.who), f = FAMILIES[o.family], w = o.wish ? know.WISH_BY_ID[o.wish] : undefined, fit = this.s.slots.some((_, i) => sim.orderFits(this.s, this.s.slots[i].plant));
    const m = $('modal');
    m.innerHTML = `<div class="letter">${r ? `<img src="${face(r)}" alt="">` : '<div class="big">📦</div>'}<b>${esc(o.who)}</b><small>${r ? PEOPLE[r].role : 'Client'}</small><p>${w ? `« ${esc(w.say)} »` : esc(know.FAMILY_SAY[o.family])}</p>
      <div class="chips center">${w ? '' : `<span class="chip">${f.icon} ${f.name}</span>`}<span class="chip">${sim.qualityWord(o.minQ)} ou mieux</span><span class="chip">${delay(o.left)}</span></div><div class="chip ok">+${fmt(o.coins)} 🪙 · +${o.clay} argile 🧱, en plus du prix</div>
      <p class="sub">${fit ? 'Une de tes plantes convient : touche-la, puis « Livrer ».' : w ? 'À toi de trouver laquelle de tes plantes convient. Le carnet peut t\'aider.' : 'Fais fleurir cette famille, puis touche la plante et choisis « Livrer ».'}</p></div><button class="btn primary" data-act="closemodal">D'accord</button><button class="btn small" data-act="noorder">Pas cette fois</button>`;
    this.saidAt = Date.now();
    m.className = 'on night';
    play('page');
  }

  /** Un coin de la serre se découvre : on le dit une fois, en une phrase, et la vue s'y tourne. */
  private foundAt = 0;
  /** Le prochain lieu à annoncer. L'étal s'annonce le jour où l'on peut vraiment y vendre quelque chose. */
  private nextPlace() {
    const s = this.s;
    return DISCOVER.find((d) => d.text && !s.hints?.['f_' + d.id] && journey.unlocked(s, d.id) && (d.id !== 'zones' || [0, 1, 2, 3].some((z) => !s.zonesOpen[z] && built(s, 2 * z))) && (d.id !== 'market' || s.stock.length > journey.aside(s).length + 1));
  }
  private discover(): void {
    if (this.busy || this.tool || this.drag >= 0 || Date.now() - this.tipAt < 7000 || Date.now() - this.foundAt < 150000) return;
    const s = this.s, h = (s.hints ??= {});
    for (const d of DISCOVER) {
      if (h['f_' + d.id] || !journey.unlocked(s, d.id)) continue;
      // L'étal s'annonce le jour où l'on peut vraiment y vendre quelque chose.
      if (d.id === 'market' && s.stock.length < journey.aside(s).length + 2) continue;
      // Un pan encore en ruine s'annonce à sa réparation, pas avant.
      if (d.id === 'zones' && [0, 1, 2, 3].every((z) => s.zonesOpen[z] || !built(s, 2 * z))) continue;
      if (!d.text) { h['f_' + d.id] = true; continue; }
      this.announce(d);
      return;
    }
  }
  private announce(d: (typeof DISCOVER)[number]): void {
      (this.s.hints ??= {})['f_' + d.id] = true;
      this.tipAt = this.foundAt = Date.now();
      const m = $('modal');
      m.innerHTML = `<div class="mtitle">${d.title}</div><div class="newspot">${d.icon}</div><p class="paper">${d.text}</p><button class="btn primary" data-act="closemodal">D'accord</button>`;
      this.saidAt = Date.now();
    m.className = 'on night place';
      play('rare');
      // La vue se tourne vers le nouveau lieu : on le voit derrière le message, et devant soi une fois refermé.
      const deg = d.id === 'almanac' && !built(this.s, 1) ? 270 : d.deg;
      if (deg !== undefined) this.scene.face(deg);
  }

  // ---------- chantier ----------
  /** Un débris de moins. On ne range qu'un pan à la fois : les autres attendent leur tour. */
  private sweep(wall: number, k: number, dx: number, dy: number): void {
    const s = this.s, job = nextWork(s);
    if (this.busy || !job) return;
    if (job.wall !== wall) { play('tap'); this.toast(job.wall === ROOF ? 'Il ne reste que le toit.' : `Un coin à la fois. D'abord : ${job.name.toLowerCase()}.`); return; }
    const at = this.scene.junkRects().find((r) => r.wall === wall && r.k === k), got = clear(s, wall, k);
    if (!got) return;
    this.swipedAt = Date.now();
    this.scene.toss(wall, k, dx, dy);
    play('plant'); this.buzz(18);
    if (at) {
      const el = document.createElement('div');
      el.className = 'float gold';
      el.textContent = got.kind === 'coins' ? `+${got.n}` : got.kind === 'clay' ? `+${got.n} argile` : got.kind === 'pot' ? 'Un pot !' : 'Un sachet !';
      el.style.left = at.x + 'px'; el.style.top = at.y - 30 + 'px';
      $('fx').appendChild(el);
      setTimeout(() => el.remove(), 1300);
      if (got.kind === 'coins') this.flyCoins(at.x, at.y, 3);
    }
    if (got.kind === 'packet') this.toast('Sous les gravats, un vieux sachet de graines !');
    else if (got.kind === 'pot') this.toast('Un pot encore bon ! Il t\'attend sur l\'étagère.');
    else if (cleared(s, wall)) this.toast(waits(s, job) ? `Voilà qui est net. Pour réparer, fais d'abord fleurir ${waits(s, job)} espèce${waits(s, job) > 1 ? 's' : ''} de plus.` : 'Voilà qui est net. Il ne reste plus qu\'à réparer !');
    this.refresh(true);
  }
  /** Le pan est réparé : on se tourne vers lui, il se remet debout, puis on dit ce qu'il apporte. */
  private rebuild(id: string): void {
    const s = this.s, job = WORKS.find((w) => w.id === id);
    if (!job || !repair(s, id)) { this.toast('Pas assez de pièces.'); return; }
    this.close();
    if (job.wall < ROOF) this.scene.face(job.wall * 45);
    play('level'); this.buzz(40); this.bumpCoins();
    const gift = job.zone !== undefined ? sim.zoneGift(s, job.zone) : null, place = DISCOVER.find((d) => d.text && d.id === ({ porte: 'trek', etal: 'market', trappe: 'cave', atelier: 'atelier' } as Record<string, string>)[id]);
    sim.save(s);
    setTimeout(() => {
      if (place && !this.busy) this.announce(place);
      else if (gift) this.toast(`${job.name} revit ! Dans un tiroir, une graine qui s'y plaira : ${SPECIES_BY_ID[gift].name}.`);
      else this.toast(job.wall === ROOF ? 'Le toit est réparé : toute la serre pousse plus vite.' : `${job.name} revit !`);
    }, 1500);
  }

  // ---------- interactions ----------

  private tapSlot(i: number): void {
    const s = this.s;
    const slot = s.slots[i];
    const p = slot.plant;
    const z = sim.zoneIndexOfSlot(i);
    if (!s.zonesOpen[z]) return this.open('zone', z);
    if (!sim.slotOpen(s, i)) return;
    if (this.crossing >= 0) {
      const from = this.crossing;
      if (from === i) { this.crossing = -1; this.refresh(true); return; }
      const why = sim.crossBlock(s, from, i);
      if (why) { this.toast(why); return; }
      this.crossing = -1;
      this.showPollen(from, i);
      this.refresh(true);
      return;
    }
    if (!slot.pot) return this.open('buypot', i);
    if (!p) return this.open('seed', i);
    this.open(p.prog >= 1 ? 'harvest' : 'plant', i);
  }

  act(name: string, arg: string): void {
    if (name.startsWith('cave-') && this.cave.act(name, arg)) return;
    const s = this.s;
    const n = Number(arg);
    switch (name) {
      case 'close': this.close(); break;
      case 'nav': this.open(arg as SheetKind); break;
      case 'view': this.goZone(n); break;
      case 'show':
        if (sim.harvestShow(s, this.arg)) { play('good'); this.reaped('En vitrine !'); }
        else this.toast('La vitrine est pleine.');
        break;
      case 'unshow': {
        const gain = sim.sellShowcase(s, n);
        if (gain) { this.toast(`Vendu ! +${fmt(gain)} 🪙`); this.bumpCoins(); }
        break;
      }
      case 'tips': {
        const got = sim.collectTips(s);
        if (got) { this.toast(`Les visiteurs ont laissé ${fmt(got)} 🪙`); this.bumpCoins(); this.buzz(20); }
        break;
      }
      case 'compostall': this.toast(`+${sim.compostSpare(s)} doses d'engrais 🧪`); play('plant'); break;
      case 'compost':
        if (sim.compost(s, arg)) { this.toast('Compostée : +1 dose d\'engrais 🧪'); this.buzz(10); }
        break;
      case 'fert':
        if (sim.fertilize(s, this.arg)) { this.scene.pop(this.arg); this.float(this.arg, '🧪'); this.buzz(15); }
        break;
      case 'gear': sim.toggleGear(s, arg as sim.ClimateGear); break;
      case 'pump': this.showPump(); break;
      case 'testmode':
        sim.setTestMode(s, !s.test);
        this.toast(s.test ? 'Mode test activé : tout est illimité.' : 'Mode test coupé : tes vraies réserves sont revenues.');
        this.bumpCoins();
        this.refresh(true);
        break;
      case 'cut-cancel': this.cutGame?.stop(); this.endCard(); break;
      case 'valve': sim.toggleValve(s, Number(arg)); play('tap'); break;
      case 'buytank': if (sim.buyTank(s)) { this.toast('Cuve agrandie et remplie !'); this.buzz(25); play('coin'); } break;
      case 'flip': this.flipNext(); break;
      case 'flipall': this.flipAll(); break;
      case 'buygext': if (sim.buyGardenExt(s)) { this.toast(`${GARDEN_EXT[(s.gardenExt ?? 1) - 1].name} : parcelle aménagée, trois emplacements de plus !`); this.buzz(30); play('coin'); this.close(); this.scene.walk(1, (s.gardenExt ?? 1) === 1 ? 45 : 225); } break;
      case 'trophy': {
        const r = sim.claimTrophy(s, arg);
        if (r) { this.toast(`Trophée obtenu ! +${fmt(r)} 🪙`); play('coin'); this.bumpCoins(); this.buzz(30); }
        break;
      }
      case 'tab': { const [k, v] = arg.split(':'); this.tabs[k] = v; play('page'); $('sheet').querySelector('.sh-body')?.scrollTo(0, 0); break; }
      case 'pref': { const k = arg as 'haptics' | 'calm'; prefs[k] = !prefs[k]; savePrefs(); play('tap'); this.buzz(20); break; }
      case 'quality': prefs.quality = arg as typeof prefs.quality; delete prefs.auto; savePrefs(); chooseQuality(prefs.quality); break;
      case 'page': { const k = Number(arg); this.close(); this.comic.open(ALL_PAGES[k], k ? `Carnet, page ${k}` : 'Prologue', () => this.open('almanac')); break; }
      case 'mail': this.showMail(); break;
      case 'rootsgo': $('modal').className = ''; this.open('legs'); break;
      case 'quiz': {
        this.quizShown = extras.question(s);
        this.quizDone = Number(arg);
        const r = extras.answer(s, this.quizDone);
        play(r.ok ? 'good' : 'bad');
        if (r.ok) { this.toast(`Bien vu ! +${r.coins} 🪙${r.fert ? ` et ${r.fert} doses d'engrais 🧪` : ''}`); this.bumpCoins(); }
        break;
      }
      case 'quiznext': this.quizShown = null; this.quizDone = null; break;
      case 'alert': this.toast(extras.toggleAlert(s, arg as Family) ? `🔔 Je te préviens quand les ${FAMILIES[arg as Family].name.toLowerCase()} dépassent ×1,3.` : 'Alerte retirée.'); play('tap'); break;
      case 'nursery': { const i = extras.buyNursery(s); if (i >= 0) { play('plant'); this.scene.pop(i); this.close(); this.goZone(sim.zoneIndexOfSlot(i)); this.float(i, '🌱'); } break; }
      case 'pass':
        if (Date.now() - this.passAt < 4000) { this.passAt = 0; this.onPass(); }
        else { this.passAt = Date.now(); play('tap'); }
        break;
      case 'root': if (extras.growRoot(s, arg as extras.Root)) { play('level'); this.buzz(25); } break;
      case 'save-copy': this.copySave(); break;
      case 'save-paste': this.importing = !this.importing; break;
      case 'save-load': {
        const box = document.getElementById('savebox') as HTMLTextAreaElement | null, got = box && sim.importSave(box.value, Date.now());
        if (got) { this.importing = false; this.onLoad(got); this.toast('Ta partie est reprise.'); play('level'); }
        else this.toast('Ce texte n\'est pas une partie du Grainier.');
        break;
      }
      case 'tier':
        if (sim.buyTier(s, n)) { this.toast(`La verrière s'agrandit : ${this.zname(n)} gagne un gradin de trois pots.`); play('level'); this.buzz(30); this.close(); this.goZone(n); }
        else this.toast(s.zonesOpen[n] ? 'Pas assez de pièces.' : 'Aménage d\'abord cette zone.');
        break;
      case 'extra':
        if (sim.buyExtra(s, n)) { this.toast(`Suspension installée : ${this.zname(n)} gagne un emplacement.`); play('craft'); this.buzz(25); this.close(); this.goZone(n); }
        else this.toast(s.zonesOpen[n] ? 'Pas assez de pièces.' : 'Aménage d\'abord cette zone.');
        break;
      case 'contest': {
        const r = sim.claimContest(s);
        if (r) { this.toast(`Palier ${r.label} : +${fmt(r.coins)} 🪙 et +${r.clay} argile !`); play('rare'); this.bumpCoins(); this.buzz(40); }
        break;
      }
      case 'cancelmove': this.crossing = -1; break;
      case 'cross':
        this.crossing = this.arg;
        this.close();
        this.toast('Touche une autre plante en fleur de la même famille et de la même rareté.');
        break;
      case 'prestige': {
        const got = sim.buyPrestige(s);
        if (got) this.showPacket(got);
        else this.toast('Pas assez de pièces.');
        break;
      }
      case 'repair': this.rebuild(arg); break;
      case 'openzone':
        if (sim.openZone(s, this.arg)) { const gift = this.arg < ZONES.length ? sim.zoneGift(s, this.arg) : null; this.toast(gift ? `${this.zname(this.arg)} : aménagé ! Dans un tiroir, une graine qui s'y plaira : ${SPECIES_BY_ID[gift].name}.` : `${this.zname(this.arg)} : zone aménagée !`); this.buzz(30); const z = this.arg; this.close(); if (z === GARDEN_INDEX) this.scene.walk(1, 135); else this.goZone(z); }
        else this.toast('Pas assez de pièces.');
        break;
      case 'craft':
        if (sim.startPot(s, n)) { play('craft'); this.toast('Au four ! La cuisson continue même en ton absence.'); this.buzz(15); }
        else this.toast(sim.ovenFree(s) ? 'Pas assez d\'argile.' : 'Le four est plein.');
        break;
      case 'oven':
        if (sim.buyOven(s)) { play('level'); this.buzz(30); this.toast(`${sim.OVENS[s.oven].name} est installé à l'atelier.`); this.refresh(true); }
        else this.toast('Pas assez de pièces.');
        break;
      case 'kiln':
        if (sim.collectKiln(s)) { play('craft'); this.toast('Pot défourné : il t\'attend sur l\'étagère.'); this.buzz(25); }
        else if (s.shelf.length >= sim.SHELF_CAP) this.toast('L\'étagère est pleine : pose un pot dans la serre.');
        break;
      case 'place':
        if (sim.placePot(s, this.arg, n)) { this.scene.pop(this.arg); this.buzz(20); this.open('seed', this.arg); }
        break;
      case 'stow':
        if (sim.stowPot(s, this.arg)) { this.toast('Pot rangé sur l\'étagère de l\'atelier.'); this.close(); }
        else this.toast('L\'étagère est pleine.');
        break;
      case 'paintslot': this.paintAt = { where: 'slot', k: this.arg }; this.openStudio('paint'); break;
      case 'paintshelf': this.paintAt = { where: 'shelf', k: n }; this.openStudio('paint'); break;
      case 'wheel': this.studio.size = n; this.openStudio('wheel'); break;
      case 'admire': this.viewSlot = this.arg; this.openStudio('view'); break;
      case 'st-close':
        // Un dessin commencé ne se perd pas d'un doigt qui glisse.
        if (this.studio.mode !== 'view' && this.studio.touched && Date.now() - this.leaveAt > 4000) { this.leaveAt = Date.now(); this.toast(this.studio.mode === 'paint' ? 'Ton dessin n\'est pas posé. « Terminer » le garde, touche encore la croix pour l\'abandonner.' : 'Ton pot n\'est pas cuit. Touche encore la croix pour abandonner sa forme.'); break; }
        this.closeStudio(); break;
      case 'st-size': this.studio.size = n; this.studioTools(); break;
      case 'st-reset': this.studio.resetWheel(); break;
      case 'st-fire':
        if (sim.startPot(s, this.studio.size, this.studio.prof, arg === 'odile')) { play('craft'); this.closeStudio(); this.toast(arg === 'odile' ? 'Odile emporte ton pot. Elle le rapportera cuit.' : 'Au four ! La cuisson continue même en ton absence.'); this.buzz(15); this.open('atelier'); }
        break;
      case 'st-color':
        if (n > 0 && sim.collection(s).stars < PAINTS[n - 1].stars) { this.toast(`Cette couleur se débloque à ${PAINTS[n - 1].stars} ⭐ dans l'almanach.`); break; }
        this.studio.color = n; this.studio.hand = false; this.studioTools(); break;
      case 'st-brush': this.studio.brush = n; this.studio.hand = false; this.studioTools(); break;
      case 'st-hand': this.studio.hand = !this.studio.hand; this.studioTools(); break;
      case 'st-spin': this.studio.spin = !this.studio.spin; this.studioTools(); break;
      case 'st-base':
        if (!sim.glazeOpen(s, n)) { this.toast(`Cet émail se débloque à ${GLAZES[n].stars} ⭐ dans l'almanach.`); break; }
        this.studio.setBase(n); this.studioTools(); break;
      case 'st-clear': this.studio.clearPaint(); break;
      case 'st-done': {
        if (!this.studio.touched) { this.closeStudio(); break; }
        const r = this.studio.paintResult();
        if (sim.savePaint(s, this.paintAt.where, this.paintAt.k, r.glaze, r.paint)) {
          play('craft'); this.buzz(20); this.closeStudio(); this.toast('Ton pot est peint !');
          if (this.paintAt.where === 'slot') this.scene.pop(this.paintAt.k);
        } else this.toast(s.coins < sim.PAINT_PRICE ? 'Pas assez de pièces.' : 'Ce pot n\'est plus là.');
        break;
      }
      case 'st-paint': this.paintAt = { where: 'slot', k: this.viewSlot }; this.openStudio('paint'); break;
      case 'prune':
        if (sim.prune(s, this.arg)) { this.scene.pop(this.arg); this.float(this.arg, '✂️ Taillée !'); this.buzz(12); }
        break;
      case 'cutting': this.showCutting(this.arg); break;
      case 'deliver': {
        const who = s.order?.who ?? '';
        const clay = s.order?.clay ?? 0;
        const wished = s.order?.wish, sold = s.slots[this.arg].plant?.sp ?? '';
        const gain = sim.deliver(s, this.arg);
        if (gain) { this.coinFx(this.arg, gain); this.toast(wished ? `${who} : « Exactement ce que je cherchais ! » ${this.told(sold, gain)}` : `${who} est aux anges : +${fmt(gain)} 🪙 et +${clay} argile.`); this.reaped(''); }
        break;
      }
      case 'trek-biome':
        if (sim.openBiome(s, n)) {
          play('craft'); this.buzz(25);
          if (n % LAND_BIOMES === 0) { sim.setLand(s, n / LAND_BIOMES); this.toast(`${LANDS[n / LAND_BIOMES].name} : un nouveau continent s'ouvre à toi, avec des plantes qu'on ne trouve que là-bas !`); }
          else this.toast(`${BIOMES[n].name} : la mer de nuages se retire, une nouvelle région t'attend !`);
        } else this.toast(sim.biomeBlock(s, n) || 'Pas assez de pièces.');
        break;
      case 'trek-land':
        if (sim.setLand(s, n)) play('tap');
        break;
      case 'trek-basket':
        if (sim.buyBasket(s)) { play('craft'); this.buzz(20); }
        else this.toast('Pas assez de pièces.');
        break;
      case 'trek-gear': {
        const k = GEAR_IDS[n];
        if (k && sim.buyTrekGear(s, k)) { play('craft'); this.buzz(20); const g = GEAR[k], lv = sim.gearLv(s, k); this.toast(`${g.icon} ${g.names[lv - 1]} : ${g.say(g.v[lv]).replace(/^./, (c) => c.toLowerCase())}`); }
        else this.toast('Pas assez de pièces.');
        break;
      }
      case 'trek-go': {
        this.close();
        this.out.go();
        break;
      }
      case 'stall-go': {
        if (!s.stock.length) { this.toast('Ta réserve est vide : range d\'abord des plantes en fleur.'); break; }
        // Ce que la clairière attend reste à l'abri, sinon l'histoire se vend sans qu'on s'en rende compte.
        const keep = (this.sellAll ? [] : journey.aside(s)), free = s.stock.filter((_, k) => !keep.includes(k));
        if (!free.length) { this.toast('Ces plantes sont gardées pour la clairière. Fais-en fleurir d\'autres pour l\'étal.'); break; }
        this.close();
        if (keep.length) this.toast(`${keep.length > 1 ? `${keep.length} plantes restent` : 'Une plante reste'} à l'abri pour la clairière.`);
        $('stall').className = 'on';
        this.stall.open(free);
        (s.hints ??= {}).stalled = true;
        this.stallHud();
        break;
      }
      case 'sellall': this.sellAll = true; this.open('market'); break;
      case 'seedorder':
        if (sim.orderSeed(s, arg)) { play('rare'); this.buzz(30); this.bumpCoins(); this.showPacket([{ id: arg, isNew: true }]); }
        else this.toast('Pas assez de pièces.');
        break;
      case 'stall-close':
        this.stall.shut();
        break;
      case 'orderinfo': this.showOrder(); break;
      case 'buypot':
        if (sim.buyPot(s, this.arg)) { this.scene.pop(this.arg); this.buzz(20); this.open('seed', this.arg); }
        break;
      case 'soil': this.open('soil', this.arg); break;
      case 'soins': this.open('soins', this.care.slot); break;
      case 'sowgo': { $('modal').className = ''; const i = this.nextPot(); if (i >= 0) this.open('seed', i); break; }
      case 'setsoil': {
        const k = arg as SoilId;
        if (sim.setSoil(s, this.arg, k)) { play('plant'); this.buzz(15); this.scene.pop(this.arg); this.toast(`🟫 ${SOILS[k].name} dans ce pot.`); this.close(); }
        else this.toast('Pas assez de pièces.');
        break;
      }
      case 'water':
        if (this.drownWarn(this.arg)) break;
        if (sim.water(s, this.arg)) { this.scene.pop(this.arg); this.float(this.arg, '💧'); }
        break;
      case 'sell': {
        const sold = s.slots[this.arg].plant, gain = sim.harvestSell(s, this.arg);
        if (gain) {
          this.coinFx(this.arg, gain); this.reaped('');
          // Un pouce qui glisse ne doit rien coûter : la vente se reprend tant que le message est là et le pot vide.
          const i = this.arg;
          this.unsell = () => { if (!sold || s.slots[i].plant || s.coins < gain) return; s.slots[i].plant = sold; s.coins -= gain; s.stats.sold--; this.open('harvest', i); };
          this.toast(`Vendue : +${fmt(gain)} 🪙`, 'Reprendre');
        }
        break;
      }
      case 'store':
        if (sim.harvestStore(s, this.arg)) { play('good'); this.reaped('En réserve'); }
        else this.toast('La réserve est pleine.');
        break;
      case 'sellstock': {
        const gain = sim.sellStock(s, n);
        if (gain) { this.toast(`Vendu ! +${fmt(gain)} 🪙`); this.bumpCoins(); this.buzz(20); }
        break;
      }
      case 'free': {
        const chained = $('modal').classList.contains('on');
        const got = sim.openFreePacket(s);
        if (got) this.showPacket(got, '', true, chained);
        break;
      }
      case 'buypacket': {
        const got = sim.buyPacket(s, Math.random, (arg || undefined) as Family | undefined);
        if (got) this.showPacket(got);
        else this.toast('Pas assez de pièces.');
        break;
      }
      case 'upgrade':
        if (sim.buyUpgrade(s, arg as 'water' | 'bugs' | 'mist' | 'stock')) { this.toast('Installé dans la serre !'); this.buzz(25); }
        else this.toast('Pas assez de pièces.');
        break;
      case 'quest': this.claim(); break;
      case 'questgo': {
        // Toucher l'objectif y emmène, ou dit où aller.
        const q = sim.currentQuest(s);
        const go = q && QUEST_GUIDE[q.id];
        if (!q || q.done(s)) break;
        if (this.guide.show()) break;
        const gap = q.id === 'page1' ? this.pageGap() : null;
        if (gap) { this.act('fiche', gap.id); this.toast(gap.tip); break; }
        if (go?.sheet) this.open(go.sheet);
        this.toast(go?.tip ?? 'Continue à faire fleurir de nouvelles espèces : chaque sachet peut en cacher une.');
        break;
      }
      case 'fiche': this.argId = arg; this.open('fiche', this.arg); break;
      case 'fact': { const note = document.getElementById('wl-note'); if (note) note.textContent = SPECIES_BY_ID[arg].fact; play('tap'); break; }
      case 'recall': this.nextLabel(); break;
      case 'noorder': { const o = s.order; s.order = null; s.orderIn = 240; $('modal').className = ''; this.unsell = () => { if (o && !s.order) { s.order = o; this.refresh(true); } }; this.toast('Commande refusée.', 'Reprendre'); break; }
      case 'unsell': this.unsell?.(); this.unsell = null; $('toast').classList.remove('on'); break;
      case 'closemodal': $('modal').className = ''; break;
      case 'reset':
        // Pas de boîte de dialogue native : deux touches rapprochées valent confirmation.
        if (this.resetAsked) { this.resetAskedAt = 0; this.close(); this.onReset(); }
        else { this.resetAskedAt = Date.now(); play('tap'); }
        break;
    }
    this.refresh(true);
  }

  open(kind: SheetKind, arg = 0): void {
    const was = this.kind;
    this.kind = kind;
    this.arg = arg;
    this.lastSheet = '';
    // Un doigt perdu pendant une sortie ne doit pas empêcher le panneau de se dessiner.
    this.pointerDown = false;
    const near = isCare(kind);
    // Une fiche ouverte depuis le carnet se referme sur le carnet.
    this.fromBook = kind === 'fiche' && was === 'almanac';
    if (near) { this.back = -1; this.care.open(kind, arg); this.care.hide(false); }
    else if (this.care.mode && DETAILS.includes(kind)) { this.back = this.care.slot; this.care.hide(true); }
    else if (this.back < 0 || !DETAILS.includes(kind)) { this.back = -1; this.care.close(); }
    $('sheet').classList.toggle('on', !near);
    $('sheet').dataset.kind = kind;
    $('backdrop').classList.toggle('on', !near);
    this.refresh(true);
    $('sheet').querySelector('.sh-body')?.scrollTo(0, 0);
  }

  /** Les espèces du dernier sachet ouvert : on les propose en premier au semis. */
  drawn: string[] = [];
  /** Le pot vide où la meilleure graine du moment sera le plus à l'aise, ou -1. À égalité, le plus proche. */
  nextPot(): number {
    const ok = this.s.slots.map((_, i) => i).filter((i) => { const sl = this.s.slots[i]; return sl.pot && !sl.plant && sim.slotOpen(this.s, i) && this.care.sowable(i).length > 0; });
    const best = (i: number) => {
      const can = this.care.sowable(i), own = can.filter((id) => this.drawn.includes(id)), c = sim.zoneClimate(this.s, sim.zoneOfSlot(i));
      return (own.length ? 1 : 0) + Math.max(...(own.length ? own : can).map((id) => sim.fitOf(SPECIES_BY_ID[id], c)));
    };
    return ok.sort((a, b) => best(b) - best(a) || Math.abs(this.scene.bearing({ slot: a })) - Math.abs(this.scene.bearing({ slot: b })))[0] ?? -1;
  }

  /** La fleur est partie : des pétales volent, et l'on propose tout de suite de ressemer. */
  private reaped(word: string): void {
    const i = this.arg;
    if (word) this.float(i, word, 'win');
    this.burst(i, 'petale');
    this.buzz(25);
    if (this.care.slot !== i) { this.close(); return; }
    // On reste devant ce pot : il propose aussitôt une nouvelle graine.
    this.open('seed', i);
  }

  private saidAt = 0;
  /** Dernier passage de la vue rapprochée à autre chose, au lever du doigt. */
  changedAt = 0;
  private doneAt = 0;
  /** Objectif atteint : la récompense vient toute seule, sans bouton. */
  private potShots = new Map<string, HTMLCanvasElement>();
  /** Les pots façonnés se montrent tels qu'on les a tournés et peints. */
  private potPics(): void {
    $('sheet').querySelectorAll<HTMLElement>('[data-pot]').forEach((el) => {
      const pd = this.s.shelf[Number(el.dataset.pot)];
      if (!pd) return;
      const key = el.dataset.pot + JSON.stringify(pd);
      let c = this.potShots.get(key);
      if (!c) {
        const shot = photo(finish(potModel(pd, THEME.pot)), 110);
        if (!shot) return;
        c = shot;
        if (this.potShots.size > 24) this.potShots.clear();
        this.potShots.set(key, c);
      }
      el.replaceChildren(c);
    });
  }

  private claim(): void {
    const r = sim.claimQuest(this.s);
    if (!r) return;
    this.doneAt = 0;
    play('coin');
    this.buzz(30);
    const q = $('quest').getBoundingClientRect(), a = $('app').getBoundingClientRect();
    this.flyCoins(q.left - a.left + q.width - 50, q.top - a.top + 20, Math.min(9, 3 + r / 20));
  }

  private openStudio(mode: 'wheel' | 'paint' | 'view'): void {
    const s = this.s;
    const st = this.studio;
    let title = '', hint = '';
    if (mode === 'paint') {
      const pd = paintTarget(this);
      if (!pd) return;
      title = '🎨 Peinture';
      hint = 'Peins au doigt, directement sur le pot. Glisse à côté du pot pour le tourner.';
    } else if (mode === 'wheel') {
      title = '🏺 Tour de potier';
      hint = 'Pose le doigt sur l\'argile : pousse vers le centre pour resserrer, tire vers l\'extérieur pour évaser.';
    } else {
      const slot = s.slots[this.viewSlot];
      if (!slot?.pot) return;
      const p = slot.plant;
      title = p ? `${EMOJI[p.sp]} ${esc(vname(SPECIES_BY_ID[p.sp], sim.stageOf(p.prog) >= 2 ? p.vr : 0))}` : '🏺 Ton pot';
      hint = 'Glisse pour faire tourner.';
    }
    this.back = -1;
    this.close();
    $('st-title').innerHTML = title;
    $('st-hint').textContent = hint;
    $('studio').className = 'on ' + mode;
    // Le canevas doit avoir sa taille d'écran avant que la scène ne se cadre.
    if (mode === 'paint') st.openPaint(paintTarget(this)!);
    else if (mode === 'wheel') st.openWheel(st.size);
    else {
      const slot = s.slots[this.viewSlot];
      const p = slot.plant;
      let plant = null, scale = 1;
      if (p) {
        const sp = SPECIES_BY_ID[p.sp];
        const stage = sim.stageOf(p.prog);
        const fit = sim.fitOf(sp, sim.zoneClimate(s, sim.zoneOfSlot(this.viewSlot)));
        const health = sim.lookOf(p, fit);
        plant = finish(buildPlant(sp, stage, health, stage >= 2 ? p.vr : 0));
        scale = (0.82 + 0.18 * (stage >= 4 ? 1 : p.prog * 4 - stage)) * [1, 1.1, 1.2][(sp.size ?? 1) - 1];
      }
      st.openView(slot.pd, THEME.pot, plant, scale);
    }
    this.studioTools();
    st.resize();
  }

  private leaveAt = 0;
  private closeStudio(): void {
    this.studio.close();
    $('studio').className = '';
  }

  /** Le portrait du personnage avec son équipement, dans le sac à dos de l'expédition. */
  private heroShot: { key: string; c: HTMLCanvasElement } | null = null;
  private heroPic(): void {
    const box = document.getElementById('heropic');
    if (!box) return;
    const gear = sim.trekSetup(this.s).gear, key = JSON.stringify(gear);
    if (this.heroShot?.key !== key) {
      const c = photo(buildHero(gear), 240);
      if (!c) return;
      this.heroShot = { key, c };
    }
    const src = this.heroShot.c, c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    c.getContext('2d')?.drawImage(src, 0, 0);
    box.replaceChildren(c);
  }

  /** Prévient avant d'arroser une plante qui craint l'excès d'eau. Avec l'arrosoir, le mal est fait : on l'explique. */
  private drownAt = 0;
  private drownWarn(i: number, done = false): boolean {
    const p = this.s.slots[i].plant;
    if (!p || !sim.drowns(this.s, i)) return false;
    if (Date.now() - this.drownAt > 3000) {
      this.drownAt = Date.now();
      this.toast(done ? `💦 Trop d'eau ! ${SPECIES_BY_ID[p.sp].name} craint l'excès d'eau : attends que sa terre sèche.` : `${SPECIES_BY_ID[p.sp].name} boit peu : sa terre est encore humide, attends avant d'arroser.`);
    }
    return !done;
  }

  /** Le client dit ce qu'il fera de sa plante : le carnet le note la première fois. */
  private told(id: string, gain: number, short = false): string {
    const l = know.learn(this.s, id, 'usage');
    if (this.stall.active) this.stall.earned += l.coins;
    if (short) return `+${fmt(gain + (l.fresh ? l.coins : 0))} 🪙${l.fresh ? ' et une note de plus au carnet.' : ''}`;
    return l.fresh ? `+${fmt(gain + l.coins)} 🪙 ${SPECIES_BY_ID[id].name}, noté dans le carnet : ${BOTANY[id].useText}` : `Bien trouvé ! +${fmt(gain)} 🪙`;
  }

  /** Bandeau de l'étal : recette, série, clients à venir, et une bulle par client qui attend. */
  private stallHud(): void {
    const t = this.stall;
    if (!t.active) return;
    setText('sl-earn', `🪙 +${fmt(t.earned)}`);
    setText('sl-combo', t.combo > 1 ? `🔥 Série de ${t.combo}` : `🌼 ${t.left} à vendre`);
    setText('sl-queue', `👥 ${t.queue}`);
    const bs = t.bubbles();
    const html = bs.map((b) => `<div class="bub${b.wish ? ' says' : ''}${b.aim ? ' aim' : ''}${b.fit ? ' fit' : ''}${b.left < 0.3 ? ' late' : ''}" data-seat="${b.seat}">${b.wish && typeof b.wish === 'object' ? `<p>${esc(b.wish.say)}</p>` : (b.wish ? `<p>${esc(know.FAMILY_SAY[b.wish as Family])}</p>` : '<p>Je prends ce qu\'il te reste !</p>')}<i><u></u></i></div>`).join('');
    const box = $('sl-bubbles');
    if (html !== this.stallHtml) { this.stallHtml = html; box.innerHTML = html; }
    bs.forEach((b, k) => {
      const el = box.children[k] as HTMLElement;
      // Trois colonnes : deux bulles voisines ne se recouvrent jamais.
      const W = box.clientWidth || 390, col = Math.max(0, Math.min(2, Math.floor((b.x / W) * 3)));
      el.style.left = (W * (col + 0.5)) / 3 + 'px';
      el.style.top = b.y + 'px';
      (el.querySelector('u') as HTMLElement).style.width = Math.max(0, b.left) * 100 + '%';
    });
    setText('sl-hint', t.closing ? 'On ferme l\'étal…' : t.held >= 0 ? (t.target >= 0 ? 'Lâche pour servir ce client.' : `${EMOJI[t.heldId]} ${SPECIES_BY_ID[t.heldId].name} (${FAMILIES[SPECIES_BY_ID[t.heldId].family].name}) : glisse-la jusqu'au client qui la veut.`)
      : t.served + t.missed === 0 ? 'Écoute ce que chacun cherche et glisse-lui la bonne plante. Celles que tu connais bien s\'allument quand elles conviennent.' : '');
    $('sl-hint').className = $('sl-hint').textContent ? 'on' : '';
  }

  /** Fin de la vente : la recette est fêtée, les invendus retournent en réserve. */
  private stallEnd(): void {
    if (!this.stall.active) return;
    const { earned, served, missed, left } = this.stall;
    if (!served && !missed) { this.stall.close(); $('stall').className = ''; this.stallHtml = ''; this.refresh(true); return; }
    this.stall.close();
    $('stall').className = '';
    this.stallHtml = '';
    const m = $('modal');
    m.innerHTML = `<div class="mtitle">${served ? 'Recette du jour' : 'Étal fermé'}</div><div class="take"><b>+${fmt(earned)} 🪙</b><span>${served} client${served > 1 ? 's' : ''} servi${served > 1 ? 's' : ''}${missed ? ` · ${missed} reparti${missed > 1 ? 's' : ''} sans rien` : ''}</span>${left ? `<span>${left} plante${left > 1 ? 's' : ''} retourne${left > 1 ? 'nt' : ''} en réserve.</span>` : ''}</div><button class="btn primary" data-act="closemodal">Retour à la serre</button>`;
    this.saidAt = Date.now();
    m.className = 'on night';
    if (earned) { play('level'); this.bumpCoins(); }
    this.refresh(true);
  }

  /** Les outils sous l'établi, selon ce qu'on y fait. */
  private studioTools(): void {
    const s = this.s;
    const st = this.studio;
    let html = '';
    if (st.mode === 'wheel') {
      const def = POT_SIZES[st.size - 1];
      const fee = sim.ODILE[st.size - 1], short = s.clay < def.clay ? `Il manque ${def.clay - s.clay} 🧱` : '', own = short || (sim.ovenFree(s) ? '' : 'Four plein'), away = short || (!sim.odileFree(s) ? 'Odile est débordée' : s.coins < fee ? `Il manque ${fmt(fee - s.coins)} 🪙` : '');
      html = `<div class="row">${POT_SIZES.map((d, n) => `<button class="btn small ${st.size === n + 1 ? 'primary' : ''}" data-act="st-size" data-arg="${n + 1}">${d.name.replace(/ ?pot ?/i, '').replace(/^./, (c) => c.toUpperCase())} · ${d.clay} 🧱</button>`).join('')}</div>
        <p class="sub center">Tu as ${s.clay} 🧱. La taille décide de ce qui peut y pousser ; la forme, c'est toi.</p>
        <div class="row"><button class="btn" data-act="st-reset">↺ Recommencer</button>${s.oven ? `<button class="btn gold" data-act="st-fire" ${own ? 'disabled' : ''}>${own || '🔥 Au four'}</button>` : ''}${!s.oven || own && !short ? `<button class="btn gold" data-act="st-fire" data-arg="odile" ${away ? 'disabled' : ''}>${away || `Chez Odile<span class="nb">${fee} 🪙</span>`}</button>` : ''}</div>`;
    } else if (st.mode === 'paint') {
      const stars = sim.collection(s).stars;
      const plant = this.paintAt.where === 'slot' ? s.slots[this.paintAt.k].plant : null;
      const fav = plant ? FAMILIES[SPECIES_BY_ID[plant.sp].family] : null;
      const cols = PAINTS.map((c, n) => [stars < c.stars ? 1 : 0, `<button class="pdot${st.color === n + 1 && !st.hand ? ' on' : ''}${stars < c.stars ? ' lock' : ''}" data-act="st-color" data-arg="${n + 1}" style="background:${hex(c.color)}">${stars < c.stars ? '🔒' : ''}</button>`] as [number, string]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('');
      const bases = GLAZES.map((g, n) => `<button class="pdot sq${st.base === n ? ' on' : ''}${stars < g.stars ? ' lock' : ''}" data-act="st-base" data-arg="${n}" style="background:${hex(g.color)}">${stars < g.stars ? '🔒' : fav && fav.glaze === n ? '💚' : ''}</button>`).join('');
      html = `<div class="dots"><button class="pdot gum${st.color === 0 && !st.hand ? ' on' : ''}" data-act="st-color" data-arg="0">🧽</button>${cols}</div>
        <div class="row tools">${[0, 1, 2].map((b) => `<button class="btn small ${st.brush === b && !st.hand ? 'primary' : ''}" data-act="st-brush" data-arg="${b}"><i class="tip" style="width:${6 + b * 6}px;height:${6 + b * 6}px"></i></button>`).join('')}<button class="btn small ${st.hand ? 'primary' : ''}" data-act="st-hand">🖐 Tourner</button><button class="btn small ${st.spin ? 'primary' : ''}" data-act="st-spin">🌀 Tour</button></div>
        <div class="dots"><span class="lbl">Fond</span>${bases}</div>
        ${fav ? `<p class="sub center">💚 Les ${fav.name.toLowerCase()} poussent plus vite sur un fond ${GLAZES[fav.glaze].name.toLowerCase()}.</p>` : ''}
        <div class="row"><button class="btn" data-act="st-clear">Tout effacer</button><button class="btn gold" data-act="st-done">✅ Terminer<span class="nb">${sim.PAINT_PRICE} 🪙</span></button></div>`;
    } else if (st.mode === 'view') {
      const slot = s.slots[this.viewSlot];
      const p = slot.plant;
      html = `${p ? `<div class="kv"><span>${STAGES[sim.stageOf(p.prog)]}</span><b>${sim.qualityWord(p.q)}</b></div>` : ''}
        <div class="kv"><span>Pot</span><b>${potLabel(slot.pd)}${sim.harmony(slot) ? ' 💚' : ''}</b></div>
        <button class="btn primary wide" data-act="st-paint">🎨 Peindre ce pot</button>`;
    }
    $('st-tools').innerHTML = html;
  }

  /** La page la plus avancée du carnet, ce qui lui manque et où le trouver. */
  private pageGap(): { id: string; miss: string; tip: string } | null {
    const s = this.s, id = Object.keys(s.know ?? {}).filter((x) => SPECIES_BY_ID[x] && !know.mastered(s, x)).sort((a, b) => know.marks(s, b) - know.marks(s, a))[0];
    if (!id) return null;
    const m = (['feuille', 'fleur', 'usage', 'graine', 'milieu'] as const).find((x) => !know.known(s, id, x))!, name = SPECIES_BY_ID[id].name;
    return { id, ...{
      feuille: { miss: 'la feuille, à la loupe', tip: `Fais pousser ${name} et passe la loupe sur sa feuille.` },
      fleur: { miss: 'la fleur, à la loupe', tip: `Fais fleurir ${name} et passe la loupe sur sa fleur.` },
      usage: { miss: 'son usage, à l\'étal', tip: 'Garde-la en réserve et propose-la à l\'étal : un client te dira à quoi elle sert.' },
      graine: { miss: 'la graine, à la cave', tip: 'Va réveiller sa graine à la cave.' },
      milieu: { miss: 'son milieu, dehors', tip: `${name} pousse aussi dehors : pars la reconnaître.` },
    }[m] };
  }
  /** L'objectif du moment. Pour une clairière, d'abord les familles qu'il reste à mettre en réserve. */
  private questText(q: sim.Quest): string {
    const miss = q.id.startsWith('clear') ? journey.promised(this.s).miss : [];
    const list = [...new Set(miss)].map((f) => (miss.filter((x) => x === f).length > 1 ? TWO_OF[f] : ONE_OF[f]));
    if (q.id === 'page1') { const g = this.pageGap(); if (g) return `${SPECIES_BY_ID[g.id].name} : il manque ${g.miss}`; }
    if (q.id.startsWith('clear') && !miss.length) return `Tes trois plantes sont prêtes : pars les replanter dans la clairière`;
    return miss.length ? `Pour la clairière, garde en réserve ${list.join(', ').replace(/, ([^,]*)$/, ' et $1')}` : q.text;
  }

  /** Quand il n'y a plus rien à faire de ses mains, on donne rendez-vous : la prochaine fleur, et l'heure. */
  private meetAt = 0;
  private meetText = '';
  private meet(): string {
    const s = this.s, now = Date.now();
    if (now - this.meetAt < 5000) return this.meetText;
    this.meetAt = now;
    this.meetText = '';
    if (s.packets > 0 || s.slots.some((sl) => sl.plant && (sl.plant.prog >= 1 || sl.plant.water <= 0 || sl.plant.pests > 0)) || this.nextPot() >= 0) return '';
    const n = sim.nextBloom(s);
    if (n) this.meetText = `<small class="meet">Prochaine fleur : ${esc(SPECIES_BY_ID[s.slots[n.slot].plant!.sp].name)}, ${soon(n.left)}</small>`;
    return this.meetText;
  }
  /** Au retour : ce qui s'est ouvert sans nous, et la vue tournée vers la table qui a le plus à montrer. */
  welcome(open: number[], away: number, fresh: string[] = [], gift: ReturnType<typeof sim.claimDaily> = null, back: ReturnType<typeof sim.trekBack> = null): void {
    const s = this.s, more = night(s, away), event = visit(s, away), left = sim.nextBloom(s), dry = s.slots.filter((sl) => sl.plant && sl.plant.prog < 1 && sl.plant.water <= 0 && SPECIES_BY_ID[sl.plant.sp].thirst !== 1).length;
    const blank = away < 3 * 3600 ? 0 : (erase(s, away < 20 * 3600 ? 1 : 2), s.blank?.length ?? 0);
    const when = left ? `Prochaine fleur : ${SPECIES_BY_ID[s.slots[left.slot].plant!.sp].name}, ${soon(left.left)}.` : '';
    const zones = open.map((i) => sim.zoneIndexOfSlot(i)), best = zones.length ? zones.reduce((a, z) => (zones.filter((x) => x === z).length > zones.filter((x) => x === a).length ? z : a)) : -1;
    // Rien d'ouvert ? On arrive tout de même devant ses plantes, jamais devant un coin fermé.
    const bare = s.slots.flatMap((sl, i) => (sl.pot && !sl.plant && sim.slotOpen(s, i) ? [i] : [])), free = bare.length, seeds = Object.values(s.seeds).some((n) => n > 0);
    const busy = [0, 1, 2, 3].map((z) => (s.zonesOpen[z] ? s.slots.reduce((a, sl, i) => a + (sim.zoneIndexOfSlot(i) !== z ? 0 : sl.plant ? 1 : sl.pot && sim.slotOpen(s, i) && (seeds || s.packets) ? 1.5 : 0), 0) : -1));
    this.scene.setView(best >= 0 && best < 4 ? best : busy.indexOf(Math.max(...busy)));
    // Un nouveau lieu attend d'être montré : on y vient dès la page refermée, plutôt que plus tard.
    const place = this.nextPlace();
    this.foundAt = Date.now() - (place ? 146000 : 0);
    if (!open.length && !event && !more && !blank && !gift && !back) { if (when) this.toast(`Rien ne s'est encore ouvert. ${when}`); return; }
    const h = Math.floor(away / 3600), days = Math.round(away / 86400), time = h ? `${h} h${away % 3600 >= 60 ? ` ${String(Math.floor((away % 3600) / 60)).padStart(2, '0')}` : ''}` : `${Math.round(away / 60)} min`;
    const show = [...open].sort((a, b) => Number(s.slots[b].plant!.vr > 0) - Number(s.slots[a].plant!.vr > 0) || rarityRank(SPECIES_BY_ID[s.slots[b].plant!.sp].rarity) - rarityRank(SPECIES_BY_ID[s.slots[a].plant!.sp].rarity)).slice(0, [event, gift ?? back, blank].filter(Boolean).length >= 2 ? 2 : 4), m = $('modal');
    const next = place ? `Du nouveau : ${place.title.replace(/^L[ea] |^L'|^Les /, (a) => a.toLowerCase())}.` : when;
    const note = [more ? 'Une nuit entière : un sachet de plus.' : '', dry ? `${dry} pot${dry > 1 ? 's ont' : ' a'} soif.` : '', free && (seeds || s.packets) ? `${free} pot${free > 1 ? 's' : ''} vide${free > 1 ? 's' : ''} (${esc(this.zname(sim.zoneIndexOfSlot(bare[0])).toLowerCase())})${s.packets ? `, ${s.packets} sachet${s.packets > 1 ? 's' : ''} à ouvrir` : ''}.` : '', next].filter(Boolean).join(' ');
    m.innerHTML = `<div class="mtitle">Pendant ton absence</div><p class="sub">${days > 1 ? `Te revoilà, ${days} jours plus tard. ${s.slots.some((sl) => sl.plant) ? open.length ? 'Tes plantes ont poussé une journée, puis t\'ont attendu.' : 'Tes plantes t\'ont attendu.' : ''}` : `Te revoilà, ${time} plus tard.`} ${!open.length ? '' : open.length === 1 ? 'Une plante est à son plus beau.' : `${open.length} plantes sont à leur plus beau.`}</p><div class="opened n${show.length}">${show.map((i) => { const p = s.slots[i].plant!; return `<div data-open="${i}" data-act="fact" data-arg="${p.sp}"><b>${esc(vname(SPECIES_BY_ID[p.sp], p.vr))}</b>${p.vr ? '<span class="chip ok">Variante</span>' : fresh.includes(p.sp) ? '<span class="chip ok">Nouvelle</span>' : ''}</div>`; }).join('')}</div>${event ? `<div class="event">${event.kind === 'ama' ? `<img src="${face('ama')}" alt="">` : event.kind === 'mot' ? pic('book') : event.id ? `<span>${EMOJI[event.id]}</span>` : ''}<p>${event.title ? `<b>${esc(event.title)}</b>` : ''}${esc(event.text)}</p></div>` : ''}${gift || back ? `<div class="event gift"><span>${gift ? '🎁' : '🧺'}</span><p>${[gift ? esc(giftText(gift)) : '', back ? esc(backText(back)) : ''].filter(Boolean).join('<br>')}</p></div>` : ''}${note ? `<p class="paper" id="wl-note">${note}</p>` : ''}${blank ? `<button class="btn gold" data-act="recall">${blank > 1 ? `La brume a effacé ${blank} étiquettes` : 'La brume a effacé une étiquette'}</button>` : ''}${`<button class="btn ${blank ? 'small' : 'primary'}" data-act="closemodal">${open.length ? 'Aller les voir' : 'Entrer dans la serre'}</button>`}`;
    fillPics(m);
    for (const i of show) { const p = s.slots[i].plant!, c = photo(buildPlant(SPECIES_BY_ID[p.sp], 4, 1, p.vr), 200, Math.PI); if (c) m.querySelector(`[data-open="${i}"]`)!.prepend(c); }
    this.saidAt = Date.now();
    m.className = 'on night';
    play('level');
  }

  /** Les étiquettes effacées, l'une après l'autre. */
  /** On a choisi de vendre aussi ce que la clairière attendait, jusqu'à la prochaine ouverture du jeu. */
  sellAll = false;
  private nextLabel(): void {
    const id = this.s.blank?.[0];
    $('modal').className = '';
    if (!id) return;
    this.close();
    this.learn.recall(id, () => { this.bumpCoins(); sim.save(this.s); if (this.s.blank?.length) this.nextLabel(); else this.refresh(true); });
  }
  private fromBook = false;
  close(): void {
    const near = this.back;
    if (this.fromBook && this.kind === 'fiche') { this.fromBook = false; this.open('almanac'); return; }
    this.kind = 'none';
    $('sheet').classList.remove('on');
    $('backdrop').classList.remove('on');
    this.back = -1;
    // Un panneau de détail se referme sur le pot qu'on regardait.
    if (near >= 0 && this.s.slots[near].pot) { const p = this.s.slots[near].plant; this.open(!p ? 'seed' : p.prog >= 1 ? 'harvest' : 'plant', near); return; }
    this.care.close();
  }

  // ---------- effets ----------

  buzz(ms: number): void {
    if (!prefs.haptics) return;
    fragile('vibration', () => { navigator.vibrate?.(ms); });
  }

  /** Message arrivé pendant une planche : il attend qu'elle se referme. */
  private held = '';
  private unsell: (() => void) | null = null;
  toast(text: string, undo = ''): void {
    if (this.comic?.active) { this.held = text; return; }
    const t = $('toast');
    // Jamais de « ! » seul au début d'une ligne, et le temps de lire les messages longs.
    t.textContent = text.replace(/ ([!?:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
    if (undo) t.insertAdjacentHTML('beforeend', ` <button data-act="unsell">${undo}</button>`);
    t.classList.toggle('undo', !!undo);
    t.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => t.classList.remove('on'), 1800 + text.length * 28 + (undo ? 2200 : 0));
  }

  float(i: number, text: string, cls = ''): void {
    const r = this.scene.slotRect(i);
    const el = document.createElement('div');
    el.className = 'float ' + cls;
    el.textContent = text;
    el.style.left = r.x + 'px';
    el.style.top = Math.max(140, r.top + r.unit * 0.35) + 'px';
    $('fx').appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  /** Une gerbe de petits éclats autour d'un pot. */
  burst(i: number, kind: 'terre' | 'eau' | 'or' | 'feuille' | 'petale'): void {
    if (prefs.calm) return;
    const r = this.scene.slotRect(i), n = 12;
    if (r.x < -500) return;
    for (let k = 0; k < n; k++) {
      const el = document.createElement('i'), a = (k / n) * Math.PI * 2 + Math.random() * 0.5, d = r.unit * (0.45 + Math.random() * 0.5);
      el.className = 'bit ' + kind;
      el.style.left = r.x + 'px';
      el.style.top = r.bottom - r.unit * 0.6 + 'px';
      el.style.setProperty('--x', Math.cos(a) * d + 'px');
      el.style.setProperty('--y', Math.sin(a) * d - r.unit * 0.3 + 'px');
      el.style.setProperty('--r', Math.round(Math.random() * 500 - 250) + 'deg');
      $('fx').appendChild(el);
      setTimeout(() => el.remove(), 800);
    }
  }

  /** Des pièces volent d'un point de l'écran jusqu'à la bourse. */
  flyCoins(x: number, y: number, n: number): void {
    const app = $('app').getBoundingClientRect(), p = document.querySelector('.purse .pic')?.getBoundingClientRect();
    const tx = p ? p.left - app.left + p.width / 2 : 60, ty = p ? p.top - app.top + p.height / 2 : 40;
    for (let k = 0; k < Math.round(n); k++) {
      const el = document.createElement('div');
      el.className = 'flycoin';
      el.append(objectPic('coin'));
      $('fx').appendChild(el);
      const mx = x + (Math.random() - 0.5) * 120, my = y - 30 - Math.random() * 60;
      el.animate([{ transform: `translate(${x}px, ${y}px) scale(0.4)` }, { transform: `translate(${mx}px, ${my}px) scale(1)`, offset: 0.35, easing: 'ease-in' }, { transform: `translate(${tx}px, ${ty}px) scale(0.6)` }], { duration: 620 + k * 55, easing: 'ease-out' }).onfinish = () => { el.remove(); if (k === 0) this.bumpCoins(); };
    }
  }

  private bumpCoins(): void {
    const c = document.querySelector('.purse');
    c?.classList.remove('bump');
    void (c as HTMLElement | null)?.offsetWidth;
    c?.classList.add('bump');
  }

  private coinFx(i: number, gain: number): void {
    const r = this.scene.slotRect(i);
    this.float(i, `+${fmt(gain)}`, 'gold');
    this.flyCoins(r.x, r.bottom - r.unit * 0.6, Math.min(12, 3 + gain / 15));
    play('coin');
    this.buzz(25);
  }

  private pack: { id: string; isNew: boolean }[] = [];
  private flipped = 0;

  /** Ouverture façon paquet de cartes : on déchire, puis on retourne les graines une à une. */
  /** Ouvre un mini-jeu dessiné dans une carte, au centre de l'écran. `make` reçoit le canevas et rend le jeu. */
  private playCard(title: string, cancel: string, make: (canvas: HTMLCanvasElement) => Cutting | Pollen): void {
    const m = $('modal');
    m.innerHTML = `<div class="pk-card cut-card"><b>${title}</b><canvas id="ctc"></canvas><p class="sub" id="ct-hint"></p>${cancel ? `<button class="btn small" data-act="cut-cancel">${cancel}</button>` : ''}</div>`;
    this.saidAt = Date.now();
    m.className = 'on night';
    const game = make($('ctc') as HTMLCanvasElement);
    game.onNote((t) => { $('ct-hint').textContent = t; });
    this.cutGame = game;
    requestAnimationFrame(() => game.start());
  }

  /** Fin d'un mini-jeu en carte : on la referme. */
  private endCard(): void {
    this.cutGame = null;
    $('modal').className = '';
  }

  /** Le bouturage à la main : couper sous un nœud, puis repiquer. La plante mère repart de plus bas. */
  private showCutting(i: number): void {
    const p = this.s.slots[i]?.plant;
    if (!p || p.prog < 1) return;
    const sp = SPECIES_BY_ID[p.sp];
    this.close();
    this.playCard(`${esc(sp.name)}<small>Bouture</small>`, 'Laisser la plante', (cv) => new Cutting(cv, sp, rarityRank(sp.rarity), (score) => {
      this.endCard();
      const n = sim.takeCutting(this.s, i, score);
      if (n) { play('plant'); this.buzz(25); this.float(i, `✂️ +${n} graine${n > 1 ? 's' : ''}`); this.toast(n > 1 ? `Coupe parfaite : deux boutures de ${sp.name} prennent racine.` : `La bouture de ${sp.name} prend racine.`); }
      else { play('tap'); this.buzz(60); this.toast('Bouture ratée : elle ne prendra pas. La plante mère, elle, repousse.'); }
      this.refresh(true);
    }));
  }

  /** Le croisement au pinceau : le prix est payé et les fleurs utilisées, que la pollinisation réussisse ou non. */
  private showPollen(i: number, j: number): void {
    const s = this.s, a = s.slots[i]?.plant, b = s.slots[j]?.plant;
    if (!a || !b) return;
    const spa = SPECIES_BY_ID[a.sp], spb = SPECIES_BY_ID[b.sp];
    const fee = sim.CROSS_FEE[spa.rarity];
    const from = sim.pollinate(s, i, j);
    if (!from) return;
    this.close();
    this.scene.pop(i); this.scene.pop(j);
    this.playCard(`${esc(spa.name)} × ${esc(spb.name)}<small>Croisement</small>`, '', (cv) => new Pollen(cv, spa, spb, rarityRank(spa.rarity), (score) => {
      this.endCard();
      if (!score) { play('tap'); this.buzz(60); this.toast(`Pollinisation ratée : les ${fmt(fee)} pièces sont perdues, les deux plantes refleuriront.`); this.refresh(true); return; }
      const got = sim.crossSeed(this.s, from);
      if (score > 1) { this.s.seeds[from] = (this.s.seeds[from] ?? 0) + 1; this.toast(`Pollinisation parfaite : une graine de ${spa.name} en prime.`); }
      this.buzz(30);
      this.showPacket([got]);
      this.refresh(true);
    }));
  }

  /** La pompe à bras : on abaisse le levier du doigt, chaque coup complet verse un arrosage dans la cuve. */
  private showPump(): void {
    const s = this.s;
    if (!s.upgrades.water) return;
    this.close();
    const m = $('modal');
    m.innerHTML = `<div class="mtitle">Pompe à bras</div><p class="sub">Abaisse le levier jusqu'en bas, puis relève-le. Chaque coup verse un arrosage dans la cuve.</p>
      <div class="pump" id="pump"><svg viewBox="0 0 220 240" width="220" height="240">
        <rect x="18" y="168" width="74" height="62" rx="8" fill="#9fc6d6" stroke="#2b2118" stroke-width="4"/>
        <rect id="pw" x="22" y="226" width="66" height="0" fill="#4aa8d8"/>
        <rect x="104" y="60" width="34" height="150" rx="6" fill="#4f6f7a" stroke="#2b2118" stroke-width="4"/>
        <rect x="92" y="204" width="58" height="22" rx="5" fill="#3b4a52" stroke="#2b2118" stroke-width="4"/>
        <path d="M106 96 H62 V150" fill="none" stroke="#2b2118" stroke-width="16" stroke-linecap="round"/>
        <path d="M106 96 H62 V150" fill="none" stroke="#5f8590" stroke-width="9" stroke-linecap="round"/>
        <g id="pdrops" opacity="0"><ellipse cx="62" cy="164" rx="5" ry="8" fill="#4aa8d8" stroke="#2b2118" stroke-width="2"/><ellipse cx="56" cy="182" rx="3.5" ry="6" fill="#4aa8d8" stroke="#2b2118" stroke-width="2"/></g>
        <g id="plever" style="transform-origin:121px 64px"><rect x="121" y="56" width="92" height="16" rx="8" fill="#b5443a" stroke="#2b2118" stroke-width="4"/><circle cx="203" cy="64" r="13" fill="#e2604f" stroke="#2b2118" stroke-width="4"/></g>
        <circle cx="121" cy="64" r="8" fill="#f2c94c" stroke="#2b2118" stroke-width="4"/>
      </svg></div><div class="tankbar pumpbar"><i id="pbar"></i><span id="ptxt"></span></div><button class="btn primary" data-act="closemodal">C'est bon</button>`;
    this.saidAt = Date.now();
    m.className = 'on night';
    const pump = $('pump'), lever = $('plever') as unknown as SVGGElement, drops = $('pdrops') as unknown as SVGGElement;
    let ang = -28, armed = true, from: { y: number; a: number } | null = null, raf = 0;
    const show = () => {
      const cap = sim.tankCap(s), left = sim.tankOf(s);
      ($('pbar') as HTMLElement).style.width = Math.round((100 * left) / cap) + '%';
      $('ptxt').textContent = left >= cap ? `Cuve pleine · ${left} / ${cap}` : `${left} / ${cap} arrosages`;
      ($('pw') as unknown as SVGRectElement).setAttribute('height', String(Math.round((52 * left) / cap)));
      ($('pw') as unknown as SVGRectElement).setAttribute('y', String(226 - Math.round((52 * left) / cap)));
      lever.style.transform = `rotate(${ang}deg)`;
    };
    show();
    pump.onpointerdown = (e) => { pump.setPointerCapture(e.pointerId); from = { y: e.clientY, a: ang }; };
    pump.onpointermove = (e) => {
      if (!from) return;
      ang = Math.max(-28, Math.min(30, from.a + (e.clientY - from.y) * 0.45));
      if (ang > 24 && armed) {
        armed = false;
        if (sim.pumpStroke(s)) {
          play('water'); this.buzz(18);
          drops.style.transition = 'none'; drops.setAttribute('opacity', '1');
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(() => { drops.style.transition = 'opacity 0.5s'; drops.setAttribute('opacity', '0'); });
        } else if (sim.tankOf(s) >= sim.tankCap(s)) this.toast('La cuve est pleine.');
      }
      if (ang < -12) armed = true;
      show();
    };
    const up = () => {
      from = null;
      // Relâché, le levier remonte tout seul.
      let last = performance.now();
      const back = (now: number) => {
        if (from || !m.contains(pump)) return;
        ang = Math.max(-28, ang - Math.min(0.1, (now - last) / 1000) * 220);
        last = now;
        if (ang < -12) armed = true;
        show();
        if (ang > -28) requestAnimationFrame(back);
      };
      requestAnimationFrame(back);
    };
    pump.onpointerup = pump.onpointercancel = up;
  }

  /** Titre d'une cueillette rapportée d'expédition ; vide pour un sachet. */
  private picked = '';
  /** Sachet offert par la serre : s'il en reste, on propose le suivant. */
  private gifted = false;
  /**
   * Un sachet : on le déchire, il se renverse, les graines tombent chacune à sa place, puis on les ouvre une à une.
   * Tout l'écran est posé d'avance (titre, cases, pied) : rien ne bouge quand une graine s'ouvre.
   * Une cueillette (`picked`) n'est pas un sachet : c'est le panier de l'expédition, qui se renverse tout seul.
   */
  private showPacket(got: { id: string; isNew: boolean }[], picked = '', gifted = false, chained = false): void {
    this.close();
    this.picked = picked;
    this.gifted = gifted;
    this.pack = got;
    this.drawn = [...new Set([...got.map((g) => g.id), ...(chained ? this.drawn : [])])];
    this.flipped = 0;
    const m = $('modal'), n = got.length;
    // Le nombre de colonnes suit le nombre de graines : tout tient à l'écran, même après une grosse cueillette.
    const cols = n <= 3 ? n : n === 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : 5;
    m.innerHTML = `<div class="mtitle">${picked || 'Un sachet !'}</div>
      <div class="seeds c${cols}" data-act="flip" style="--cols:${cols}">${got.map((_, k) => this.seedHtml(k)).join('')}</div>
      ${picked ? '<div class="pk2 bask" id="pk"><div class="half"></div></div>' : '<div class="pk2" id="pk"><div class="half top"></div><div class="half low"></div><i class="cutline"></i></div>'}
      <div class="mrowb"><p class="sub">${picked ? 'Voyons ce que tu rapportes…' : 'Déchire le haut du doigt.'}</p></div>`;
    this.saidAt = Date.now();
    m.className = 'on night pack';
    const pk = $('pk'), shot = bigPic(picked ? 'basket' : 'packet');
    pk.querySelectorAll('.half').forEach((el) => { const c = document.createElement('canvas'); c.width = shot.width; c.height = shot.height; c.getContext('2d')?.drawImage(shot, 0, 0); el.append(c); });
    if (picked) { setTimeout(() => { if (!m.contains(pk)) return; play('plant'); pk.classList.add('open'); this.pour(pk); }, 650); return; }
    const top = pk.querySelector<HTMLElement>('.top')!;
    let from: number | null = null, k = 0, done = false;
    const show = () => { top.style.transform = `translate(${k * 26}px, ${-k * 34}px) rotate(${k * 24}deg)`; pk.style.setProperty('--cut', k * 100 + '%'); };
    const tear = () => {
      if (done) return;
      done = true;
      k = 1;
      pk.classList.add('open');
      play('snip');
      this.buzz(40);
      this.pour(pk);
    };
    pk.onpointerdown = (e) => { from = e.clientX; pk.setPointerCapture(e.pointerId); };
    pk.onpointermove = (e) => {
      if (from === null || done) return;
      const d = Math.min(1, Math.abs(e.clientX - from) / 150);
      if (d > k) { if (Math.floor(d * 6) > Math.floor(k * 6)) { play('card'); this.buzz(8); } k = d; show(); }
      if (k >= 1) tear();
    };
    // Tout geste compte : court, long ou de travers, le sachet s'ouvre. C'est la toute première chose que l'on fait dans le jeu.
    pk.onpointerup = pk.onpointercancel = () => { if (from !== null) tear(); from = null; };
    if (chained) setTimeout(tear, 450);
  }

  /** Le sachet ouvert monte, bascule et se secoue ; chaque graine en sort, rebondit et s'arrête dans sa case. */
  private pour(pk: HTMLElement): void {
    const m = $('modal'), box = pk.getBoundingClientRect(), area = m.getBoundingClientRect(), n = this.pack.length;
    const cells = [...m.querySelectorAll<HTMLElement>('.seeds > .sd')];
    // La bouche du sachet, une fois retourné, se tient au-dessus de la première rangée.
    const size = 0.6, cx = area.left + area.width / 2, my = Math.max(area.top + 190, cells[0].getBoundingClientRect().top - 34);
    const up = my - box.height * size * 0.24 - (box.top + box.height / 2), at = (y: number, a: number, s = size) => `translate(0, ${y}px) rotate(${a}deg) scale(${s})`;
    const gap = Math.max(55, Math.min(150, 1300 / n)), pourAt = 430, end = pourAt + n * gap;
    const total = end + 520, f = (t: number) => t / total, shake = [];
    for (let t = pourAt; t < end; t += 90) shake.push({ transform: at(up + (shake.length % 2 ? 9 : -5), 180 + (shake.length % 2 ? 7 : -7)), offset: f(t) });
    pk.animate([{ transform: 'none', offset: 0 }, { transform: at(up - 16, 200), offset: f(pourAt - 80), easing: 'ease-out' }, ...shake, { transform: at(up, 180), offset: f(end), opacity: 1 }, { transform: at(up - 420, 210), offset: 1, opacity: 0 }], { duration: total, fill: 'forwards', easing: 'ease-in-out' });
    cells.forEach((cell, k) => {
      const svg = cell.querySelector('svg')!, r = svg.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2), turn = (k % 2 ? 1 : -1) * (160 + (k * 67) % 200), fall = 330 + Math.min(260, Math.max(0, -dy) * 0.55);
      svg.animate([
        { transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg) scale(.35)`, opacity: 0, offset: 0, easing: 'ease-out' },
        { transform: `translate(${dx * 0.86}px, ${dy + 14}px) rotate(${turn * 0.8}deg) scale(.75)`, opacity: 1, offset: 0.12, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: 'translate(0, 4px) rotate(0deg) scale(1.16, .82)', opacity: 1, offset: 0.6, easing: 'ease-out' },
        { transform: `translate(${k % 2 ? 5 : -5}px, -22px) rotate(${k % 2 ? 14 : -14}deg) scale(.96, 1.05)`, opacity: 1, offset: 0.78, easing: 'ease-in' },
        { transform: 'translate(0, 1px) scale(1.06, .93)', opacity: 1, offset: 0.92 }, { transform: 'none', opacity: 1, offset: 1 },
      ], { duration: fall / 0.6, delay: pourAt + k * gap, fill: 'both' });
      setTimeout(() => { if (m.contains(cell)) { play('tap'); this.buzz(6); } }, pourAt + k * gap + fall);
    });
    const ready = Math.max(total - 260, pourAt + (n - 1) * gap + 900);
    setTimeout(() => { if (!m.contains(pk)) return; pk.remove(); m.classList.add('ready'); this.renderPack(); }, ready);
  }

  private seedHtml(k: number): string {
    const g = this.pack[k], sp = SPECIES_BY_ID[g.id];
    if (k >= this.flipped) return `<button class="sd" data-act="flip" aria-label="Graine à ouvrir">${SEED_SVG}</button>`;
    return `<div class="sd open pop${sp.rarity !== 'commun' ? ' glow' : ''}" style="--glow:${RARITIES[sp.rarity].color}"><i class="half l"></i><i class="half r"></i><span class="disc">${g.isNew ? '<span class="new">NOUVEAU</span>' : ''}<span class="e">${EMOJI[sp.id]}</span></span><b>${esc(sp.name)}</b>${rarTag(sp)}</div>`;
  }

  /** Met à jour l'écran après une graine ouverte. Elle ne touche qu'à sa case : les autres ne bougent pas. */
  private renderPack(): void {
    const s = this.s, m = $('modal'), n = this.pack.length, k = this.flipped, done = k >= n, grid = m.querySelector('.seeds');
    if (!grid) return;
    if (k > 0) grid.children[k - 1].outerHTML = this.seedHtml(k - 1);
    grid.children[k]?.classList.add('next');
    const best = done && this.pack.some((g) => SPECIES_BY_ID[g.id].rarity !== 'commun');
    m.querySelector('.mtitle')!.textContent = this.picked ? this.picked : done ? (best ? 'Belle trouvaille !' : n > 1 ? 'Voilà tes graines' : 'Voilà ta graine') : n > 1 ? `Ouvre tes ${n} graines` : 'Ouvre ta graine';
    m.querySelector('.mrowb')!.innerHTML = done
      ? `${this.gifted && s.packets > 0 ? `<button class="btn gold" data-act="free">Encore un ! (${s.packets})</button>` : ''}${this.nextPot() >= 0 ? '<button class="btn primary" data-act="sowgo">Semer</button><button class="linkb" data-act="closemodal">Plus tard</button>' : `<button class="btn primary" data-act="closemodal">${this.picked ? 'Ranger les graines' : 'Merci !'}</button>`}`
      : `<p class="sub">${n > 1 ? 'Touche-les une à une.' : 'Touche-la.'}</p>${n - k > 1 ? '<button class="btn small" data-act="flipall">Tout ouvrir</button>' : ''}`;
  }

  /** Ouvre toutes les graines restantes, l'une après l'autre. */
  private flipAll(): void {
    if (this.flipped >= this.pack.length) return;
    this.flipNext();
    setTimeout(() => { if ($('modal').classList.contains('on') && $('modal').querySelector('.seeds')) this.flipAll(); }, 170);
  }

  private flipNext(): void {
    // Tant que les graines tombent, on regarde.
    if (this.flipped >= this.pack.length || !$('modal').classList.contains('ready')) return;
    const sp = SPECIES_BY_ID[this.pack[this.flipped].id];
    this.flipped++;
    this.buzz(sp.rarity === 'commun' ? 12 : 60);
    play(sp.rarity === 'commun' ? 'card' : 'rare');
    this.renderPack();
  }

  /** Une grande nouvelle : des rayons tournent derrière, un titre en ruban, et un seul geste pour continuer. */
  private fete(title: string, body: string, sound: Parameters<typeof play>[0], next = 'Continuer'): void {
    const m = $('modal');
    m.innerHTML = `<div class="rays"></div><div class="mtitle">${title}</div>${body}<button class="btn primary" data-act="closemodal">${next}</button>`;
    this.saidAt = Date.now();
    m.className = 'on night fete';
    fillPics(m);
    this.buzz(50);
    play(sound);
  }

  private showLevel(level: number): void {
    this.fete(`Niveau ${level} !`, `<div class="medal big3">${level}</div><div class="chips center"><span class="chip">+${25 * level} 🪙</span><span class="chip">+2 🧱</span><span class="chip">+1 🎁</span></div>`, 'level');
  }

  private showBloom(key: string): void {
    const [id, v, born] = key.split(':');
    if (id === 'lvl') return this.showLevel(Number(v));
    const vr = Number(v) || 0, sp = SPECIES_BY_ID[id], n = sim.starsOf(this.s.disc[id]);
    const title = vr ? `Variante ${sim.VARIANTS[vr]} !` : born ? 'Nouvelle espèce !' : n === 3 ? 'Spécimen d\'exposition !' : 'Encore plus belle !';
    this.fete(title, `<div class="hero-plant">${EMOJI[id]}</div><div class="hname">${esc(vname(sp, vr))}<i>${esc(sp.latin)}</i></div><div class="st">${stars(n)}</div>${vr ? rarTag({ ...sp, rarity: sim.VARIANT_RARITY[vr] }) : rarTag(sp)}
      <p class="paper">${vr ? sim.VARIANT_TEXT[vr] : esc(sp.fact)}</p>`, 'bloom');
    // Une variante se montre telle qu'elle est dans son pot, pas sous sa couleur ordinaire.
    const c = vr ? photo(buildPlant(sp, 4, 1, vr), 260, Math.PI) : null;
    if (c) $('modal').querySelector('.hero-plant')!.replaceChildren(c);
  }

  // ---------- rendu ----------

  /** Recale les zones tactiles sur le décor. Appelé à chaque image : la caméra peut être en mouvement. */
  layout(): void {
    this.s.slots.forEach((_, i) => {
      const el = this.slotEls[i];
      const r = this.scene.slotRect(i);
      el.style.left = r.x + 'px';
      el.style.top = r.top + 'px';
      el.style.width = r.unit * 1.25 + 'px';
      el.style.height = r.bottom - r.top + 'px';
    });
    this.hotEls.forEach((el, k) => {
      const r = this.scene.hotRect(k), h = THEME.fp.hot[k];
      el.style.left = r.x + 'px';
      el.style.top = r.y + 'px';
      el.style.width = el.style.height = r.unit * h.r * 2 + 'px';
    });
    const heaps = this.scene.junkRects();
    this.junkEls.forEach((el, k) => {
      const r = heaps.find((h) => h.wall * JUNK + h.k === k);
      el.hidden = !r;
      if (r) { el.style.left = r.x + 'px'; el.style.top = r.y + 'px'; el.style.width = el.style.height = r.r * 2 + 'px'; }
    });
    const job = nextWork(this.s);
    if (job) { const w = this.scene.wallRect(job.wall); this.workEl.style.left = w.x + 'px'; this.workEl.style.top = w.y + 'px'; }
    const sr = this.scene.showRect(1), sr2 = this.scene.showRect(2);
    this.showEl.style.left = (sr.x + sr2.x) / 2 + 'px';
    this.showEl.style.top = sr.y + 'px';
    this.lockEls.forEach((el, r) => {
      const c = this.scene.zoneCenter(r);
      el.style.left = c.x + 'px';
      el.style.top = c.y + 'px';
    });
  }

  refresh(force = false): void {
    const s = this.s;
    this.layout();
    // Outils à promener : visibles seulement quand ils servent à plusieurs plantes d'un coup. Pour une seule, on la touche.
    const count = (f: (p: sim.Plant, i: number) => boolean) => s.slots.filter((sl, i) => sl.plant && f(sl.plant, i)).length;
    const thirsty = count((p, i) => p.prog < 1 && p.water < 0.5 && !sim.dripOn(s, i)), ripe = count((p) => p.prog >= 1);
    const show: Record<string, boolean> = { basket: ripe > 1, can: thirsty > 1 };
    for (const b of $('tools').children) { const t = (b as HTMLElement).dataset.tool!; const el = b as HTMLElement; el.hidden = !show[t] && !s.hints?.[t]; el.classList.toggle('dim', !show[t] && this.tool !== t); }
    if (!this.tool && this.kind === 'none') {
      // Chaque geste est expliqué une seule fois, au moment où il devient utile.
      const tip = (k: string, on: boolean, text: string) => {
        if (!on || s.hints?.[k] || this.busy || Date.now() - this.tipAt < 9000) return;
        (s.hints ??= {})[k] = true;
        this.tipAt = Date.now();
        this.toast(text);
      };
      tip('can', thirsty > 1, 'Plusieurs plantes ont soif : promène l\'arrosoir au-dessus d\'elles.');
      tip('basket', ripe > 1, 'Passe le panier sur les fleurs : elles filent en réserve d\'un seul geste.');
      tip('door', s.zonesOpen[GARDEN_INDEX] && s.slots.some((sl) => sl.pot), 'Pour sortir un pot au jardin, glisse-le sur la porte et tiens-le là un instant.');
      tip('cavenight', LIVE.mushrooms && sim.isNight(s) && !!s.cave, 'C\'est la nuit : à la cave, tes champignons poussent trois fois plus vite.');
      tip('night', sim.isNight(s), 'La nuit tombe. Tout ralentit, sauf les plantes nocturnes.');
      tip('land', !sim.landOpen(s, 1) && sim.collection(s).bloomed >= 20, 'Un autre continent t\'attend : fais fleurir 25 espèces pour qu\'Ama t\'y emmène.');
    }
    if (this.held && !this.comic.active) { const text = this.held; this.held = ''; this.toast(text); }
    if (LIVE.market) for (const f of extras.ringing(s)) { this.toast(`🔔 ${FAMILIES[f].icon} Les ${FAMILIES[f].name.toLowerCase()} montent à ×${s.market[f].p.toFixed(2).replace('.', ',')}. C'est le moment de vendre !`); play('good'); }
    // Emplacements
    s.slots.forEach((slot, i) => {
      const el = this.slotEls[i], badge = el.firstElementChild as HTMLElement, p = slot.plant, open = sim.slotOpen(s, i);
      el.hidden = !open;
      let cls = '', art = '';
      if (this.drag >= 0) {
        if (i === this.drag) cls = 'hidden';
        else if (i === this.dragTarget) { cls = 'drop aim'; art = 'txt:' + (slot.pot ? '⇄' : '↓'); }
        else if (!slot.pot) { cls = 'drop'; art = 'txt:+'; }
        else cls = 'hidden';
      } else if (!slot.pot) { cls = 'drop'; art = 'txt:+'; }
      else if (!p) { cls = 'sow'; art = 'sprout'; }
      else if (p.pests > 0) { cls = 'need'; art = 'bug'; }
      else if (p.prog >= 1) { cls = 'ripe'; art = 'twinkle'; }
      else if (p.water < 0.5 && !sim.dripOn(s, i)) { cls = 'need'; art = 'drop'; }
      else if (p.cut === 1) { cls = 'need'; art = 'scissors'; }
      else cls = 'hidden';
      cls = `badge ${cls}${slot.pot ? '' : ' low'}`;
      if (badge.className !== cls) badge.className = cls;
      if (badge.dataset.a !== art) {
        badge.dataset.a = art;
        if (art.startsWith('txt:')) badge.textContent = art.slice(4);
        else if (art === 'twinkle') badge.innerHTML = '<i></i><i></i><i></i>';
        else if (art) badge.replaceChildren(objectPic(art));
      }
    });
    // Les étiquettes du décor disent ce qui s'y passe : sachet prêt, four en cours, repos avant la prochaine sortie.
    const pwait = Math.max(0, Math.ceil(s.packetIn));
    const kilnOn = s.fires.length > 0, kilnDone = s.fires.some((f) => f.left <= 0), nextFire = Math.min(...s.fires.map((f) => f.left / (f.out ? 1 : sim.OVENS[s.oven].speed)));
    const marketHot = LIVE.market && FAMILY_IDS.some((f) => s.market[f].p >= 1.25) && s.stock.length > 0;
    this.hotEls.forEach((el, k) => {
      const h = THEME.fp.hot[k];
      let txt = h.label, alert = false;
      if (h.act === 'door' && this.drag >= 0 && s.zonesOpen[GARDEN_INDEX]) { txt = '🚪 Tiens le pot ici'; alert = true; }
      else if (h.act === 'door') txt = !s.zonesOpen[GARDEN_INDEX] ? `🔒 Jardin · ${fmt(sim.ZONE_PRICES[GARDEN_INDEX])} 🪙` : this.scene.spot ? '🚪 Rentrer' : '🌳 Jardin';
      else if (h.act.startsWith('gext')) {
        const n = Number(h.act.slice(4)) - 1, got = s.gardenExt ?? 0;
        txt = n < got ? '' : n === got ? `🔒 ${GARDEN_EXT[n].name} · ${fmt(GARDEN_EXT[n].price)} 🪙` : `🔒 ${GARDEN_EXT[n].name}`;
        alert = n === got && s.coins >= GARDEN_EXT[n].price;
      }
      else if (h.act === 'packets') { alert = false; txt = s.packets > 0 ? '' : `Sachet dans ${clock(pwait)}`; }
      else if (h.act === 'atelier') { alert = kilnDone; txt = kilnDone ? '🏺 Pot cuit !' : kilnOn ? `🔥 ${clock(nextFire)}` : h.label; }
      else if (h.act === 'cave') { alert = !s.cave; txt = !s.cave ? 'Une trappe !' : h.label; }
      else if (h.act === 'water' && !LIVE.tank) txt = s.upgrades.water ? '' : h.label;
      else if (h.act === 'water') {
        const left = sim.tankOf(s), cap = sim.tankCap(s);
        alert = s.upgrades.water && left < 1;
        txt = !s.upgrades.water ? '💧 Arrosage' : left < 1 ? '💧 Cuve vide !' : `💧 ${Math.floor(left)} / ${cap}`;
      }
      else if (h.act === 'market') { alert = marketHot; txt = marketHot ? '📈 Ça grimpe !' : s.stock.length > (this.sellAll ? [] : journey.aside(s)).length ? `💐 Étal · ${s.stock.length - (this.sellAll ? [] : journey.aside(s)).length}` : h.label; }
      const need = HOT_FEATURE[h.act] ?? (h.act.startsWith('gext') ? 'jardin' : null);
      // Un objet sans étiquette se touche quand même : le livre ouvert, la boîte aux lettres.
      const quiet = !txt && (h.act === 'almanac' || h.act === 'packets') && !(need && !journey.unlocked(s, need)) || h.act === 'door' && !!need && !journey.unlocked(s, need) && journey.unlocked(s, 'trek') || h.act !== 'door' && !!HOT_FEATURE[h.act] && !!need && !journey.unlocked(s, need) && h.act !== 'water';
      if (need && !journey.unlocked(s, need)) txt = '';
      // Le carnet n'est qu'à un endroit : sur la première table, puis sur son lutrin à l'atelier.
      const elsewhere = h.act === 'almanac' && (THEME.fp.hot.findIndex((x) => x.act === 'almanac') === k) !== built(s, 1);
      const sp = el.firstElementChild!;
      if (sp.textContent !== txt) sp.textContent = txt;
      sp.classList.toggle('ready', alert);
      sp.toggleAttribute('hidden', !txt);
      el.style.display = (txt || quiet) && !elsewhere ? '' : 'none';
    });
    this.lockEls.forEach((el, r) => {
      el.hidden = s.zonesOpen[r] || !built(s, 2 * r) || !journey.unlocked(s, 'zones');
      const txt = `🔒 ${fmt(sim.ZONE_PRICES[r])} 🪙`;
      if (el.textContent !== txt) el.textContent = txt;
      el.classList.toggle('can', s.coins >= sim.ZONE_PRICES[r]);
    });

    // Le chantier du moment : un seul panneau, sur le pan dont on s'occupe.
    const job = nextWork(s), need = job ? waits(s, job) : 0;
    this.workEl.hidden = !job || s.stats.planted < 1 || this.drag >= 0;
    if (job) {
      const txt = !cleared(s, job.wall) ? `À débarrasser · ${junkLeft(s, job.wall)}` : need ? `Encore ${need} espèce${need > 1 ? 's' : ''}` : `Réparer · ${fmt(job.cost)} 🪙`;
      if (this.workEl.textContent !== txt) this.workEl.textContent = txt;
      this.workEl.classList.toggle('can', cleared(s, job.wall) && !need && s.coins >= job.cost);
    }

    const tips = Math.floor(s.tips);
    const shown = s.showcase.filter(Boolean).length;
    const st = `🏛️ Vitrine ${shown}/${sim.SHOWCASE_SIZE}${tips > 0 ? ` · +${fmt(tips)} 🪙` : ''}`;
    if (this.showEl.textContent !== st) this.showEl.textContent = st;
    this.showEl.classList.toggle('can', tips >= 5);
    this.showEl.hidden = !journey.unlocked(s, 'vitrine');

    // Haut d'écran : la bourse et le niveau, l'heure qu'il est, le carnet. Le reste est dans la serre.
    let info = '';
    if (this.crossing >= 0) info = '<div class="ticker"><span>Avec quelle fleur la croiser ?</span><button class="btn small" data-act="cancelmove">Annuler</button></div>';
    else if (this.scene.zoomed) info = '<button class="round zback" data-act="view" data-arg="-1">⤢</button>';
    const night = sim.isNight(s), rk = know.rank(s), from = know.RANKS.filter((r) => rk.n >= r.at).pop()!.at;
    // La bourse, l'heure, et le carnet avec ce qu'il reste à découvrir avant le prochain rang.
    const book = journey.unlocked(s, 'almanac')
      ? `<button class="hbtn book" data-act="nav" data-arg="almanac" aria-label="Carnet, ${rk.n} découvertes">${pic('book')}<small>${rk.n}${rk.next ? ` / ${rk.next.at}` : ''}</small><i class="ring" style="--p:${rk.next ? Math.round((100 * (rk.n - from)) / (rk.next.at - from)) : 100}%"></i></button>`
      : `<button class="hbtn" data-act="nav" data-arg="reglages" aria-label="Réglages">${pic('gear')}</button>`;
    const hud = `<div class="hudrow"><span class="purse">${pic('coin')}<b id="amt"></b></span><span class="gap"></span>${journey.unlocked(s, 'season') ? `<button class="hbtn" data-act="nav" data-arg="season" aria-label="Saison">${pic(night ? 'moon' : 'sun')}<small>${Math.floor(sim.hourOf(s))} h</small></button>` : ''}${book}</div>${info}`;
    if (hud !== this.lastHud && (force || !this.lastHud || !this.pointerDown)) { $('hud').innerHTML = hud; fillPics($('hud')); this.lastHud = hud; }
    this.count();
    this.care.refresh();

    // Nouvelles fiches à fêter
    if (s.fresh.length) { this.celebrate.push(...s.fresh); s.fresh = []; }
    const calm = !$('modal').classList.contains('on') && !this.out.trek.active && !this.stall.active && !this.cave.active && !this.studio.mode && !this.comic.active;
    if (this.celebrate.length && calm && !this.learn.active && (this.kind === 'none' || this.kind === 'plant' || this.kind === 'harvest') && !this.tool) this.showBloom(this.celebrate.shift()!);
    // Un nouveau coin de la serre ne se montre qu'une fois les fleurs fêtées, et jamais coup sur coup : on laisse jouer entre deux annonces.
    else if (!this.celebrate.length && Date.now() - this.saidAt > 40000) this.discover();

    // Ce qui attend le joueur, posé là où tombe le pouce.
    const o = s.order, who = o ? journey.regularOf(o.who) : null;
    dawn(s, sim.dayOf(s));
    const al = (s.blank?.length ? `<button class="alert label" data-act="recall" aria-label="Étiquette effacée"><span class="tagico"></span><small>Étiquette</small><u>${s.blank.length}</u></button>` : '') + (s.packets > 0 ? `<button class="alert" data-act="free" aria-label="Ouvrir un sachet">${pic('gift')}<small>Sachets</small><u>${s.packets}</u></button>` : `<button class="alert dim" data-act="nav" data-arg="packets" aria-label="Prochain sachet">${pic('gift')}<small>${clock(pwait)}</small></button>`)
      + (journey.mail(s) ? `<button class="alert" data-act="mail" aria-label="Lire la lettre">${pic('mail')}<small>Lettre</small><u>!</u></button>` : '')
      + (kilnDone ? `<button class="alert" data-act="nav" data-arg="atelier" aria-label="Sortir le pot du four">${pic('pot')}<small>Pot cuit</small><u>!</u></button>` : '')
      + (o && journey.unlocked(s, 'orders') ? `<button class="alert who${s.slots.some((sl) => sim.orderFits(s, sl.plant)) ? ' ok' : ''}" data-act="orderinfo" aria-label="Commande">${who ? `<img src="${face(who)}" alt="">` : pic('box')}<small>${delay(o.left)}</small></button>` : '');
    if (al !== this.lastAlerts && (force || !this.pointerDown)) { $('alerts').innerHTML = al; fillPics($('alerts')); this.lastAlerts = al; }

    // L'objectif, sur un bout de papier. Atteint, il se tamponne puis se paie tout seul.
    const q = sim.currentQuest(s), done = !!q && q.done(s);
    if (done && !this.busy && !this.celebrate.length) { if (!this.doneAt) { this.doneAt = Date.now(); play('good'); } else if (Date.now() - this.doneAt > 1300) this.claim(); }
    const qh = q ? `<button class="note${done ? ' done' : ''}" data-act="${done ? 'quest' : 'questgo'}"><span>${esc(done ? q.text : this.questText(q))}${done ? '' : this.meet()}</span><b>+${done ? sim.questDue(s) : q.reward}</b>${pic('coin')}${done ? '<i class="stamp">Fait !</i>' : ''}</button>` : '';
    if (qh !== this.lastQuest && (force || !this.pointerDown)) { $('quest').innerHTML = qh; fillPics($('quest')); this.lastQuest = qh; }

    // Panneau
    if (this.kind !== 'none' && !isCare(this.kind)) {
      const html = sheetHtml(this);
      if (html !== this.lastSheet && (force || !this.pointerDown) && document.activeElement?.id !== 'savebox') {
        const body = $('sheet').querySelector('.sh-body');
        const top = body?.scrollTop ?? 0, fold = !!$('sheet').querySelector('.fold[open]');
        $('sheet').innerHTML = html;
        this.lastSheet = html;
        fillPics($('sheet'));
        fillPlates($('sheet'));
        this.potPics();
        this.heroPic();
        if (fold) $('sheet').querySelector('.fold')?.setAttribute('open', '');
        const nb = $('sheet').querySelector('.sh-body');
        if (nb) nb.scrollTop = top;
      }
    }
  }

}
export { SLOTS_PER_ZONE };

