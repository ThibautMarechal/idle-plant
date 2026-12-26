/** Un papillon de passage dans la serre : on pose le doigt près de lui, on ne bouge plus, et il vient s'y poser. */
import { meet, visitor } from './extras';
import type { Moth } from './extras';
import { mothSvg } from './panels';
import type { Scene3D } from './scene';
import type { State } from './sim';
import { play } from './sound';
import { $, esc } from './uikit';

interface Host { state: () => State; toast: (text: string) => void; buzz: (ms: number) => void; busy: () => boolean }
/** Secondes entre deux visites, durée d'une visite, immobilité demandée. */
const EVERY = 150, STAY = 45, STILL = 1.1;

export class Visitor {
  private el: HTMLElement | null = null;
  private moth: Moth | null = null;
  private slot = -1;
  private wait = 40;
  private left = 0;
  private t = 0;
  private x = 0; private y = 0;
  private finger: { x: number; y: number; still: number } | null = null;

  constructor(private scene: Scene3D, private on: Host) {
    const app = $('app'), at = (e: PointerEvent) => { const r = app.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    app.addEventListener('pointerdown', (e) => {
      if (!this.el) return;
      const p = at(e);
      if (Math.hypot(p.x - this.x, p.y - this.y) > 80) return;
      // Le geste est pour le papillon : le pot dessous et la vue ne bougent pas.
      e.stopPropagation();
      this.finger = { ...p, still: 0 };
    }, true);
    app.addEventListener('pointermove', (e) => {
      if (!this.finger) return;
      e.stopPropagation();
      const p = at(e);
      if (Math.hypot(p.x - this.finger.x, p.y - this.finger.y) > 14) { this.finger = { ...p, still: 0 }; this.startle(); }
    }, true);
    for (const ev of ['pointerup', 'pointercancel']) app.addEventListener(ev, () => { this.finger = null; }, true);
  }

  /** Un geste brusque l'éloigne un peu, sans le faire fuir pour de bon. */
  private startle(): void { this.t += 1.7; }

  /** Pour les essais : fait venir quelqu'un tout de suite. */
  invite(): void { this.wait = 0; }

  tick(dt: number): void {
    if (!this.el) {
      if (this.on.busy()) return;
      this.wait -= dt;
      if (this.wait > 0) return;
      const v = visitor(this.on.state());
      this.wait = EVERY * (0.7 + Math.random() * 0.6);
      if (!v) return;
      this.moth = v.moth; this.slot = v.slot; this.left = STAY; this.t = Math.random() * 9;
      this.el = document.createElement('div');
      this.el.className = 'moth-fly';
      this.el.innerHTML = mothSvg(v.moth);
      $('overlay').appendChild(this.el);
      this.x = -60; this.y = 260;
      const h = (this.on.state().hints ??= {});
      if (!h.moth) { h.moth = true; this.on.toast('Un papillon est entré. Trouve la fleur qu\'il préfère, pose le doigt près de lui et ne bouge plus.'); }
      return;
    }
    this.left -= dt;
    this.t += dt;
    const r = this.scene.slotRect(this.slot), seen = r.x > -500, gone = this.left < 0;
    let gx = seen ? r.x + Math.sin(this.t * 1.3) * r.unit * 0.55 : r.x, gy = seen ? r.top + r.unit * 0.1 + Math.sin(this.t * 2.1) * r.unit * 0.3 : -80, speed = 1.6;
    if (gone) { gx = 480; gy = -120; }
    if (this.finger && !gone) {
      this.finger.still += dt;
      gx = this.finger.x; gy = this.finger.y - 26; speed = 3;
      if (this.finger.still > STILL) { this.land(); return; }
    }
    if (!seen && !gone) { this.el.style.opacity = '0'; this.x = -60; return; }
    this.el.style.opacity = '1';
    this.x += (gx - this.x) * Math.min(1, dt * speed);
    this.y += (gy - this.y) * Math.min(1, dt * speed);
    const calm = this.finger ? 1 - Math.min(1, this.finger.still / STILL) * 0.8 : 1;
    this.el.style.transform = `translate(${this.x - 26}px, ${this.y - 24 + Math.sin(this.t * 9) * 5 * calm}px) rotate(${Math.max(-25, Math.min(25, (gx - this.x) * 0.25))}deg)`;
    if (gone && this.left < -3) this.leave();
  }

  private land(): void {
    const m = this.moth!, el = this.el!, r = meet(this.on.state(), m.id);
    this.finger = null;
    play('catch');
    this.on.buzz(30);
    this.on.toast(r.first ? `${m.name} : nouvelle page dans le carnet ! +${r.coins} 🪙` : `${esc(m.name)} se pose sur ton doigt. +${r.coins} 🪙`);
    el.classList.add('kiss');
    this.el = null;
    setTimeout(() => el.remove(), 900);
  }
  private leave(): void { this.el?.remove(); this.el = null; }
}
