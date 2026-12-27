/** La main qui montre : quand on hésite, elle désigne dans la serre l'endroit où se joue l'objectif du moment. */
import { SPECIES_BY_ID } from './data';
import * as journey from './journey';
import * as sim from './sim';
import { THEME } from './themes';
import type { UI } from './ui';
import { cleared, nextWork, ROOF, waits } from './works';
import { $ } from './uikit';

interface Target { el?: HTMLElement | null; slot?: number; hot?: number; wall?: number }
/** Secondes d'hésitation avant que la main n'apparaisse. */
const IDLE = 3.5;

export class Guide {
  private hand: HTMLElement;
  private idle = 0;
  private asked = 0;

  constructor(private ui: UI) {
    this.hand = document.createElement('div');
    this.hand.id = 'guide';
    this.hand.innerHTML = '<svg viewBox="0 0 48 56"><path d="M18 52c-7-5-12-12-15-18-1.500-4 3.500-6 6.500-3l5.500 6V9c0-5.500 8-5.500 8 0v14c1-3.500 7-3.500 7.500.5 1.500-3 7-2.500 7 1.500 2-2 6.500-1 6.500 3 0 11-2 18-6 24z" fill="#fff" stroke="#2b2118" stroke-width="3.500" stroke-linejoin="round"/><path d="M23 23v8M30.500 24v7M37.500 26v6" stroke="#2b2118" stroke-width="2.200" stroke-linecap="round"/></svg><i></i>';
    $('bottom').before(this.hand);
    $('app').addEventListener('pointerdown', () => { this.idle = 0; this.asked = 0; }, true);
  }

  /** On a touché l'objectif : la vue se tourne vers la cible et la main la montre tout de suite. Faux s'il n'y a rien à montrer. */
  show(): boolean {
    const t = this.target();
    if (!t) return false;
    this.asked = 5;
    const sc = this.ui.scene;
    if (t.slot !== undefined || t.hot !== undefined || t.wall !== undefined) {
      const spot = t.hot !== undefined ? THEME.fp.hot[t.hot].spot : 0;
      if (spot >= 0 && spot !== sc.spot) sc.walk(spot, 0);
      sc.turn(sc.bearing(t));
    }
    return true;
  }

  private target(): Target | null {
    const s = this.ui.s, q = sim.currentQuest(s);
    if (!q || q.done(s)) return null;
    const hot = (act: string): Target | null => { const k = THEME.fp.hot.findIndex((h) => h.act === act); return k >= 0 ? { hot: k } : null; };
    const slot = (i: number): Target | null => (i >= 0 ? { slot: i } : null);
    const ripe = () => slot(s.slots.findIndex((sl) => sl.plant && sl.plant.prog >= 1));
    switch (q.id) {
      case 'open': return { el: $('alerts').querySelector<HTMLElement>('[data-act=free]') };
      case 'plant': return slot(this.ui.nextPot());
      case 'bloom1': case 'bloom2': case 'bloom3': return ripe() ?? slot(s.slots.findIndex((sl, i) => sl.plant && (sl.plant.pests > 0 || (sl.plant.water < 0.5 && !sim.dripOn(s, i))))) ?? slot(this.ui.nextPot());
      case 'look': return ripe() ?? slot(s.slots.findIndex((sl) => (sl.plant?.prog ?? 0) >= 0.35));
      case 'sweep': case 'fix0': case 'fix1': case 'fix2': case 'zone1': case 'fix4': case 'fix5': case 'zone2': {
        const job = nextWork(s);
        return !job || job.wall === ROOF || waits(s, job) && cleared(s, job.wall) ? null : { wall: job.wall };
      }
      case 'store': return ripe();
      case 'wake': return hot('cave');
      case 'trek1': return hot('trek');
      case 'clear1': case 'clear2': case 'clear3': {
        // D'abord réunir les plantes, ensuite sortir.
        const { miss } = journey.promised(s);
        return miss.length ? slot(s.slots.findIndex((sl) => sl.plant && sl.plant.prog >= 1 && miss.includes(SPECIES_BY_ID[sl.plant.sp].family))) : hot('trek');
      }
      case 'shrub': return hot('atelier');
      case 'order': return { el: $('alerts').querySelector<HTMLElement>('[data-act=orderinfo]') };
      default: return null;
    }
  }

  tick(dt: number): void {
    this.idle += dt;
    this.asked = Math.max(0, this.asked - dt);
    const h = this.hand, early = this.ui.s.stats.planted < 12;
    const t = !this.ui.busy && (this.asked > 0 || (early && this.idle > IDLE)) ? this.target() : null;
    const app = $('app').getBoundingClientRect();
    let x = -99, y = -99, side = '';
    if (t?.el) { const r = t.el.getBoundingClientRect(); x = r.left - app.left + r.width / 2; y = r.top - app.top + r.height * 0.3; h.classList.add('down'); }
    else if (t && (t.slot !== undefined || t.hot !== undefined || t.wall !== undefined)) {
      h.classList.remove('down');
      const sc = this.ui.scene, r = t.slot !== undefined ? sc.slotRect(t.slot) : t.hot !== undefined ? sc.hotRect(t.hot) : sc.junkRects().find((j) => j.wall === t.wall && j.x > 24 && j.x < app.width - 24) ?? sc.wallRect(t.wall!);
      const by = 'bottom' in r ? r.bottom - r.unit * 0.55 : r.y + 30, b = sc.bearing(t);
      if (r.x > 24 && r.x < app.width - 24) { x = r.x; y = by; }
      else { side = b > 0 ? 'right' : 'left'; x = b > 0 ? app.width - 34 : 34; y = app.height * 0.5; }
    }
    h.classList.toggle('on', x > 0);
    h.classList.toggle('right', side === 'right');
    h.classList.toggle('left', side === 'left');
    if (x > 0) { h.style.left = x + 'px'; h.style.top = y + 'px'; }
  }
}
