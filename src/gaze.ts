/**
 * Regarder avec les mains. La feuille se frotte sur le papier comme au crayon gras, jusqu'à ce que ses nervures sortent ;
 * la fleur se touche : on compte ses pièces une à une, ou l'on pose le doigt sur celle dont parle la question.
 */
import { BOTANY } from './botany';
import type { Look } from './knowledge';

/** Un endroit de la planche, en part de sa largeur (0 à 1). `why` : ce que c'est, si ce n'est pas la bonne réponse. */
export interface Part { x: number; y: number; r: number; ok: boolean; why: string }
export interface Touch { ask: string; count: boolean; parts: Part[]; why: string }

const TAU = Math.PI * 2;
const around = (n: number, r: number, size: number, ok: boolean, why = '', turn = 0): Part[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + turn; return { x: Math.sin(a) * r, y: -Math.cos(a) * r, r: size, ok, why }; });
const one = (x: number, y: number, r: number, ok: boolean, why = ''): Part => ({ x, y, r, ok, why });

/** Ce que l'on fait du doigt sur la fleur, quand son dessin s'y prête. Les endroits suivent les tracés de `plate.ts`. */
export function touchOf(id: string, q: Look): Touch | null {
  const b = BOTANY[id], [form, n, port] = b.flower;
  let ask = '', parts: Part[] = [], why = q.why, count = false;
  if (q.about[0] === 'cousine') return null;
  if (/^Compte/.test(q.ask)) {
    ask = `${q.ask.replace(/\.$/, '')}, en les touchant une par une.`;
    count = true;
    parts = form === 'griffe' && n === 5 ? [-0.62, 0.62, -1.75, 1.75, Math.PI].map((a) => one(Math.sin(a) * 0.6, -Math.cos(a) * 0.6, 0.34, true)) : around(n, form === 'tube' ? 0.4 : 0.62, form === 'tube' ? 0.26 : 0.34, true);
  } else if (form === 'orchidee' && q.about.includes('labelle')) {
    ask = 'Un pétale ne ressemble pas aux autres : les insectes s\'y posent. Touche-le.';
    const se = 'C\'est un sépale : il protégeait le bouton. Cherche la pièce différente des autres.', pe = 'C\'est un pétale, et il a un jumeau en face. Cherche celui qui est seul de son genre.';
    parts = n === 3 ? [one(0, 0.12, 0.3, true), ...[0, 2.2, -2.2].map((a) => one(Math.sin(a) * 0.65, -Math.cos(a) * 0.65, 0.35, false, se))]
      : [one(0, 0.36, 0.34, true), ...[0, 2.35, -2.35].map((a) => one(Math.sin(a) * 0.66, -Math.cos(a) * 0.66, 0.32, false, se)), ...[1.25, -1.25].map((a) => one(Math.sin(a) * 0.58, -Math.cos(a) * 0.58, 0.36, false, pe))];
    why = 'C\'est le labelle, la piste d\'atterrissage.';
  } else if (form === 'levres' && q.about.includes('levres')) {
    ask = 'Une abeille arrive. Touche l\'endroit où elle va se poser.';
    parts = [one(0, 0.55, 0.5, true), one(0, -0.4, 0.5, false, 'C\'est la lèvre du haut, dressée. Cherche une piste où se poser.')];
    why = 'Sur la lèvre du bas, large et étalée.';
  } else if (form === 'capitule' && q.about.includes('capitule')) {
    ask = 'Des dizaines de fleurs minuscules sont serrées ici. Où ? Touche-les.';
    parts = [one(0, 0, 0.4, true), ...around(8, 0.75, 0.32, false, 'Cette languette n\'est qu\'une seule fleur. Où sont-elles serrées par dizaines ?')];
    why = 'Le cœur est un bouquet. Et chaque languette du tour est une fleur, elle aussi.';
  } else if (form === 'spathe' && q.about.includes('spathe')) {
    ask = 'Les vraies fleurs sont toutes petites. Touche-les.';
    const sp = 'C\'est une feuille colorée, la spathe. Les fleurs sont minuscules, et serrées ensemble.';
    parts = [one(0, 0, 0.17, true), one(0, -0.3, 0.17, true), one(0, 0.32, 0.17, true), one(-0.45, 0, 0.3, false, sp), one(0.45, 0, 0.3, false, sp), one(0, -0.75, 0.2, false, sp)];
    why = 'Elles couvrent la colonne du milieu.';
  } else if (form === 'bractees' && n === 3 && port === 'grappe') {
    ask = 'Les trois grandes pièces sont des feuilles. Touche une vraie fleur.';
    parts = [0, 2.1, -2.1].flatMap((a) => [one(Math.sin(a) * 0.4, 0.1 - Math.cos(a) * 0.4, 0.17, true), one(Math.sin(a) * 0.78, 0.1 - Math.cos(a) * 0.78, 0.22, false, 'C\'est une bractée, une feuille colorée. La fleur est bien plus petite, et pâle.')]);
    why = 'Le petit tube blanc, posé au milieu de sa feuille colorée.';
  } else if (form === 'iris') {
    ask = 'Touche une des trois pièces qui retombent.';
    const up = 'Celle-ci se dresse. Cherche une pièce qui retombe, avec sa barbe jaune.';
    parts = [one(0, 0.55, 0.38, true), ...[2.1, -2.1].map((a) => one(Math.sin(a) * 0.62, 0.05 - Math.cos(a) * 0.62, 0.32, true)), ...[0, 0.42, -0.42].map((a) => one(Math.sin(a) * 0.6, 0.05 - Math.cos(a) * 0.6, 0.28, false, up))];
    why = 'Trois pièces dressées, trois qui retombent : elle compte par trois.';
  } else if (form === 'passion') {
    ask = 'Touche la couronne de filaments.';
    parts = [...around(12, 0.42, 0.2, true), ...around(10, 0.82, 0.18, false, 'C\'est une des pièces blanches du tour. La couronne est faite de fils.'), one(0, 0, 0.18, false, 'C\'est le cœur : il porte le pollen et le futur fruit. Les fils sont autour.')];
  } else if (form === 'spores' && !['osmonde', 'platycerium'].includes(id) && id !== 'autruche') {
    ask = 'Voici le dessous d\'une fronde. Touche un paquet de spores.';
    const leaf = 'C\'est le vert de la fronde. Les spores sont brunes, rangées en paquets.';
    if (id === 'capillaire') parts = [[-0.62, -0.42], [-0.23, -0.68], [0.23, -0.68], [0.62, -0.42]].map(([x, y]) => one(x, y, 0.2, true)).concat(one(0, 0, 0.4, false, leaf));
    else {
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 0.75 - i * 0.26, w = 0.5 - Math.max(0, i - 2) * 0.09; for (const k of [0.45, 0.85]) parts.push(one(s * w * k, y - 0.14 * k + 0.04, 0.12, true)); }
      for (let i = 0; i < 6; i++) parts.push(one(0, 0.8 - i * 0.3, 0.1, false, leaf));
    }
  } else return null;
  // Une fleur en inflorescence est dessinée plus petite, à gauche de sa tige.
  const whole = port === 'seule' || ['spathe', 'bractees', 'spores'].includes(form), k = whole ? (['spathe', 'bractees', 'spores'].includes(form) ? 1 : 0.95) : 0.56, dx = whole ? 0 : -0.4, dy = whole ? 0 : -0.12;
  return { ask, count, why, parts: parts.map((p) => ({ ...p, x: 0.5 + (p.x * k + dx) * 0.45, y: 0.5 + (p.y * k + dy) * 0.45, r: p.r * k * 0.45 })) };
}
/** La partie touchée : la plus proche du doigt, à sa taille près. */
export function hit(t: Touch, x: number, y: number): number {
  let best = -1, d = 1.35;
  t.parts.forEach((p, i) => { const q = Math.hypot(p.x - x, p.y - y) / p.r; if (q < d) { d = q; best = i; } });
  return best;
}

const N = 14;
/** Le papier posé sur la feuille : chaque passage du doigt fait sortir un peu plus du dessin. */
export function rubbing(host: HTMLElement, buzz: (ms: number) => void, done: () => void): void {
  const ink = host.querySelector('canvas')!, paper = document.createElement('canvas'), size = ink.width, c = paper.getContext('2d')!;
  paper.width = paper.height = size;
  paper.className = 'rub';
  c.fillStyle = '#fdf6e2'; c.fillRect(0, 0, size, size);
  // Le relief se devine sous le papier.
  c.globalAlpha = 0.13; c.filter = 'grayscale(1)'; c.drawImage(ink, 0, 0); c.filter = 'none'; c.globalAlpha = 1;
  c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round'; c.lineJoin = 'round';
  ink.classList.add('pencil');
  host.append(paper);
  // On ne compte que les cases où il y a du dessin : frotter la marge ne sert à rien.
  const px = ink.getContext('2d')!.getImageData(0, 0, size, size).data, todo = new Set<number>();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (px[(Math.floor((j + 0.5) * size / N) * size + Math.floor((i + 0.5) * size / N)) * 4 + 3] > 40) todo.add(j * N + i);
  const all = Math.max(1, todo.size), wide = size * 0.24;
  let last: [number, number] | null = null, ticks = 0, over = false;
  const at = (e: PointerEvent): [number, number] => { const r = paper.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * size, ((e.clientY - r.top) / r.height) * size]; };
  const rub = (x: number, y: number) => {
    const [a, b] = last ?? [x - 0.1, y], len = Math.hypot(x - a, y - b);
    // Un trait gras au bord grenu, comme une mine posée à plat.
    for (const [w, al] of [[wide, 0.55], [wide * 0.72, 1]] as const) { c.globalAlpha = al; c.lineWidth = w; c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); }
    for (let s = 0; s <= len; s += size / N / 2) { const u = len ? s / len : 0, cx = a + (x - a) * u, cy = b + (y - b) * u; for (const k of todo) if (Math.hypot(((k % N) + 0.5) * size / N - cx, (Math.floor(k / N) + 0.5) * size / N - cy) < wide * 0.5) todo.delete(k); }
    last = [x, y];
    if (++ticks % 5 === 0) buzz(5);
    if (over || todo.size / all > 0.22) return;
    over = true;
    paper.classList.add('off'); ink.classList.remove('pencil');
    // La suite n'attend pas la fin du fondu : un minuteur en retard laisserait la fiche sans question.
    paper.style.pointerEvents = 'none';
    setTimeout(() => paper.remove(), 380);
    done();
  };
  paper.addEventListener('pointerdown', (e) => { try { paper.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ } last = null; rub(...at(e)); });
  paper.addEventListener('pointermove', (e) => { if (last) rub(...at(e)); });
  for (const k of ['pointerup', 'pointercancel']) paper.addEventListener(k, () => { last = null; });
}
