/** Une plante que l'on fait tourner du doigt, pour la regarder de tous les côtés avant de dire son nom. */
import { SPECIES_BY_ID } from './data';
import { photo } from './icons';
import { buildPlant } from './plants3d';

/** Une plante regarde vers +z : la photo se prend de face. */
const STEPS = 20;
/** Remplit `host` ; rend faux si l'appareil ne sait pas dessiner la plante. */
export function turntable(host: HTMLElement, id: string): boolean {
  const plant = buildPlant(SPECIES_BY_ID[id], 4, 1), shots: (HTMLCanvasElement | null)[] = [];
  const shot = (k: number) => (shots[k] ??= photo(plant, 400, Math.PI + (k / STEPS) * Math.PI * 2)), first = shot(0);
  if (!first) return false;
  const el = document.createElement('canvas'), c = el.getContext('2d')!;
  el.width = first.width; el.height = first.height;
  host.replaceChildren(el);
  let turn = 0, shown = -1, from: number | null = null;
  const draw = () => {
    const k = ((Math.round(turn) % STEPS) + STEPS) % STEPS;
    if (k === shown) return;
    const s = shot(k);
    if (!s) return;
    shown = k; c.clearRect(0, 0, el.width, el.height); c.drawImage(s, 0, 0);
  };
  draw();
  host.addEventListener('pointerdown', (e) => { from = e.clientX; host.classList.add('held'); try { host.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } });
  host.addEventListener('pointermove', (e) => { if (from === null) return; turn += (e.clientX - from) / 14; from = e.clientX; draw(); });
  for (const k of ['pointerup', 'pointercancel']) host.addEventListener(k, () => { from = null; });
  return true;
}
/** La feuille se retourne en la poussant sur le côté. `back` est le dessin du dessous. */
export function flipping(host: HTMLElement, back: HTMLCanvasElement, done: () => void): void {
  const front = host.querySelector('canvas')!, face = document.createElement('canvas'), c = face.getContext('2d')!;
  face.width = front.width; face.height = front.height;
  face.getContext('2d')!.drawImage(front, 0, 0);
  front.replaceWith(face);
  host.classList.add('live');
  let from: number | null = null, k = 0, side = 0, over = false;
  const set = (v: number, w: number) => {
    k = v;
    const s = Math.abs(v) > 0.5 ? 1 : 0;
    if (s !== side) { side = s; c.clearRect(0, 0, face.width, face.height); c.drawImage(s ? back : front, 0, 0, face.width, face.height); }
    face.style.transition = w ? `transform ${w}s` : 'none';
    face.style.transform = `perspective(600px) rotateY(${(v - (s ? Math.sign(v) : 0)) * 180}deg)`;
  };
  host.addEventListener('pointerdown', (e) => { if (over) return; from = e.clientX; try { host.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } });
  host.addEventListener('pointermove', (e) => { if (from !== null && !over) set(Math.max(-1, Math.min(1, (e.clientX - from) / (host.clientWidth * 0.75))), 0); });
  for (const n of ['pointerup', 'pointercancel']) host.addEventListener(n, () => {
    if (from === null || over) return;
    from = null;
    if (Math.abs(k) > 0.5) { over = true; set(Math.sign(k), 0.2); host.classList.remove('live'); done(); } else set(0, 0.25);
  });
}
