/**
 * La rosée : de petites gouttes perlent sur les plantes qui poussent. On les cueille d'un doigt qui glisse, sans se presser ;
 * enchaînées, elles montent une gamme et finissent par rapporter quelques pièces. De quoi s'occuper les mains pendant que ça pousse.
 */
import * as sim from './sim';
import { chime } from './sound';
import type { UI } from './ui';
import { $ } from './uikit';

interface Drop { slot: number; dx: number; dy: number; el: HTMLElement; left: number; x: number; y: number }
/** Secondes entre deux gouttes, gouttes en même temps, durée d'une goutte, portée du doigt, délai pour garder la série. */
const EVERY = 2.6, MOST = 6, STAY = 14, REACH = 42, CHAIN = 3.2;

export class Dew {
  // Des perles rondes et brillantes : la goutte bleue, elle, veut dire que la plante a soif.
  private drops: Drop[] = [];
  private wait = 3;
  private chain = 0;
  private since = 0;
  gathering = false;

  constructor(private ui: UI) {}

  tick(dt: number): void {
    const s = this.ui.s, sc = this.ui.scene, quiet = this.ui.kind !== 'none' || this.ui.busy;
    this.since += dt;
    if (this.since > CHAIN) this.chain = 0;
    this.wait -= dt;
    if (!quiet && this.wait <= 0 && this.drops.length < MOST) {
      this.wait = EVERY * (0.6 + Math.random() * 0.8);
      // Seulement là où l'on regarde : jamais de goutte à chasser dans son dos.
      const w = $('app').clientWidth, seen = s.slots.map((sl, i) => i).filter((i) => { const p = s.slots[i].plant; if (!p || p.prog >= 1 || p.prog < 0.05) return false; const r = sc.slotRect(i); return r.x > 20 && r.x < w - 20 && this.drops.filter((d) => d.slot === i).length < 2; });
      if (seen.length) this.grow(seen[Math.floor(Math.random() * seen.length)]);
    }
    for (const d of [...this.drops]) {
      const p = s.slots[d.slot].plant, r = sc.slotRect(d.slot);
      d.left -= dt;
      if (d.left <= 0 || !p || p.prog >= 1) { this.fade(d); continue; }
      const tall = 0.35 + 0.75 * p.prog;
      d.x = r.x + d.dx * r.unit * (0.2 + 0.35 * p.prog);
      d.y = r.bottom - r.unit * (0.5 + d.dy * tall);
      d.el.style.transform = `translate(${d.x}px, ${d.y}px)`;
      d.el.classList.toggle('off', quiet);
    }
  }
  private grow(slot: number): void {
    const el = document.createElement('div');
    el.className = 'dew';
    el.innerHTML = '<svg viewBox="0 0 24 30"><circle cx="12" cy="16" r="9.500" fill="#f4fdff" stroke="#2b2118" stroke-width="2.200"/><path d="M4.500 17a7.500 7.500 0 0 0 15 0c-3 3-12 3-15 0z" fill="#a9e6fb"/><circle cx="8.700" cy="12.500" r="2.500" fill="#fff"/><path d="M19 2l1.200 3 3 1.200-3 1.200L19 10.400l-1.200-3-3-1.200 3-1.200z" fill="#ffd95c" stroke="#2b2118" stroke-width="1"/></svg>';
    $('overlay').appendChild(el);
    this.drops.push({ slot, dx: Math.random() * 2 - 1, dy: Math.random(), el, left: STAY, x: -99, y: -99 });
  }
  private fade(d: Drop): void {
    this.drops.splice(this.drops.indexOf(d), 1);
    d.el.classList.add('off');
    setTimeout(() => d.el.remove(), 300);
  }

  /** Le doigt se pose : s'il touche une goutte, tout le geste est pour la rosée. */
  start(x: number, y: number): boolean {
    if (!this.drops.some((d) => Math.hypot(d.x - x, d.y - y) < REACH * 0.8)) return false;
    this.gathering = true;
    this.gather(x, y);
    return true;
  }
  gather(x: number, y: number): void {
    const s = this.ui.s;
    for (const d of [...this.drops]) {
      if (Math.hypot(d.x - x, d.y - y) > REACH) continue;
      this.drops.splice(this.drops.indexOf(d), 1);
      if (!sim.dew(s, d.slot)) { d.el.remove(); continue; }
      this.chain++;
      this.since = 0;
      chime(this.chain - 1);
      this.ui.buzz(8);
      d.el.classList.add('got');
      setTimeout(() => d.el.remove(), 380);
      this.ui.scene.pop(d.slot);
      // Toutes les cinq gouttes d'affilée, la série paie.
      if (this.chain % 5 === 0) {
        const gain = Math.min(12, 2 + this.chain / 5);
        s.coins += gain;
        this.ui.float(d.slot, `Rosée ×${this.chain}`, 'gold');
        this.ui.flyCoins(d.x, d.y, 3);
      } else if (this.chain > 1) this.ui.float(d.slot, `×${this.chain}`);
      const h = (s.hints ??= {});
      if (!h.dew) { h.dew = true; this.ui.toast('La rosée fait pousser plus vite. Glisse le doigt de goutte en goutte !'); }
    }
  }
  end(): void { this.gathering = false; }
}
