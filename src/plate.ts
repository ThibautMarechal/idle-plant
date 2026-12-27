/**
 * La planche botanique : la feuille et la fleur de chaque espèce, dessinées à l'encre à partir de leurs vrais traits.
 * Ce qu'on voit ici est ce qu'il faut savoir lire : la forme, le bord, les nervures, le nombre de pièces.
 */
import { BOTANY, PEARLS, square, UNDER } from './botany';
import type { Bloom, Botany, FlowerForm } from './botany';
import { SPECIES_BY_ID } from './data';
import { SEEDS } from './seeds';
import type { Seed } from './seeds';

type C = CanvasRenderingContext2D;
const INK = '#3b2a20';
const TAU = Math.PI * 2;
const hex = (n: number, k = 0): string => {
  const f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
function ink(c: C, fill: string | null, w = 0.035): void {
  if (fill) { c.fillStyle = fill; c.fill(); }
  c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke();
}
function line(c: C, pts: number[], color = INK, w = 0.02): void {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  if (pts.length === 4) c.lineTo(pts[2], pts[3]); else if (pts.length === 6) c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); else c.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]);
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.stroke();
}
function dot(c: C, x: number, y: number, r: number, fill: string, w = 0.02): void { c.beginPath(); c.ellipse(x, y, r, r, 0, 0, TAU); if (w) ink(c, fill, w); else { c.fillStyle = fill; c.fill(); } }
function spin(c: C, x: number, y: number, a: number, k: number, fn: () => void): void { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); fn(); c.restore(); }

// ---------- la feuille ----------

/** Demi-largeur d'un limbe de la base (0) à la pointe (1). */
const PROFILE: Record<string, (t: number) => number> = {
  ovale: (t) => 0.52 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.8),
  lance: (t) => 0.27 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.85),
  ruban: (t) => 0.1 * Math.min(1, t * 8) * Math.pow(1 - t, 0.35),
};
/** Trace un limbe dressé, de (0, 0.8) à (0, -0.9), avec son bord. */
function blade(c: C, prof: (t: number) => number, edge: Botany['leaf'][1]): void {
  const N = edge === 'dente' ? 22 : 40, pts: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, y = 0.8 - t * 1.7;
    let w = prof(t);
    if (edge === 'ondule' && t > 0.04 && t < 0.96) w += Math.sin(t * 34) * 0.035;
    pts.push([w, y]);
    if (edge === 'dente' && i < N && t > 0.06 && t < 0.95) pts.push([prof(t + 0.75 / N) + 0.045, 0.8 - (t + 0.8 / N) * 1.7]);
    if (edge === 'epine' && i % 4 === 2 && t < 0.92) pts.push([w + 0.075, y - 0.05], [w, y - 0.075]);
  }
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  [...pts].reverse().forEach(([x, y]) => c.lineTo(-x, y));
  c.closePath();
}
function veins(c: C, kind: Botany['leaf'][2], prof: (t: number) => number, color: string, pale: string): void {
  if (kind === 'cachees') return;
  if (kind === 'paralleles') { for (const k of [-0.62, -0.32, 0, 0.32, 0.62]) { c.beginPath(); for (let t = 0.03; t <= 0.95; t += 0.04) { const x = prof(t) * k, y = 0.8 - t * 1.7; if (t < 0.05) c.moveTo(x, y); else c.lineTo(x, y); } c.strokeStyle = color; c.lineWidth = 0.018; c.stroke(); } return; }
  line(c, [0, 0.8, 0, -0.8], pale, 0.04);
  for (let i = 1; i < 8; i++) { const t = i / 9, y = 0.8 - t * 1.7, w = prof(Math.min(0.97, t + 0.1)) * 0.86; for (const s of [-1, 1]) line(c, [0, y, s * w * 0.6, y - 0.07, s * w, y - 0.2], color, 0.018); }
}
function hairs(c: C): void {
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.02; c.lineCap = 'round';
  for (let i = 0; i < 90; i++) { const x = Math.sin(i * 12.9) * 0.6, y = Math.sin(i * 7.3 + 1) * 0.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.03, y - 0.09); c.stroke(); }
}
/** Des poils qui dépassent du bord : c'est à contre-jour qu'on voit un duvet. */
function fringe(c: C, prof: (t: number) => number): void {
  for (let i = 1; i < 18; i++) for (const s of [-1, 1]) { const t = i / 19, x = s * prof(t), y = 0.8 - t * 1.7; line(c, [x, y, x + s * 0.05, y - 0.035], 'rgba(90,78,64,.6)', 0.012); }
}
/** Des gouttes bien rondes : sur la cire, l'eau ne s'étale pas. */
function beads(c: C, w: number): void {
  for (const [x, y, r] of [[-0.35, 0.12, 0.085], [0.3, -0.12, 0.11], [-0.12, -0.42, 0.07]]) { dot(c, x * w, y, r, '#c4ecfb', 0.022); dot(c, x * w - r * 0.3, y - r * 0.35, r * 0.28, '#fff', 0); }
}
/** La tige coupée net, vue de trois quarts : quatre faces. */
function squareStem(c: C, base: string, pale: string, dark: string): void {
  c.save(); c.translate(0.68, 0.62);
  c.beginPath(); c.moveTo(-0.2, -0.08); c.lineTo(-0.2, 0.36); c.lineTo(0, 0.46); c.lineTo(0, 0.04); c.closePath(); ink(c, base);
  c.beginPath(); c.moveTo(0.2, -0.08); c.lineTo(0.2, 0.36); c.lineTo(0, 0.46); c.lineTo(0, 0.04); c.closePath(); ink(c, dark);
  c.beginPath(); c.moveTo(0, -0.2); c.lineTo(0.2, -0.08); c.lineTo(0, 0.04); c.lineTo(-0.2, -0.08); c.closePath(); ink(c, pale);
  c.restore();
}
/** L'aspect au toucher : reflet, poussière cireuse, poils ou grains, dans le contour courant. */
function skin(c: C, touch: Botany['leaf'][3]): void {
  c.save(); c.clip();
  c.fillStyle = 'rgba(0,0,0,.09)'; c.fillRect(0, -1.2, 1.4, 2.4);
  if (touch === 'brillant') { c.fillStyle = 'rgba(255,255,255,.38)'; c.beginPath(); c.ellipse(-0.17, -0.25, 0.07, 0.42, 0.12, 0, TAU); c.fill(); }
  else if (touch === 'cire') { c.fillStyle = 'rgba(235,245,255,.3)'; c.fillRect(-1.4, -1.2, 1.4, 2.4); }
  else if (touch === 'duvet') hairs(c);
  else if (touch === 'rugueux') { c.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(Math.sin(i * 9.1) * 0.6, Math.sin(i * 5.7 + 2) * 0.85, 0.013, 0, TAU); c.fill(); } }
  c.restore();
}

/** Quelques plantes ont un trait à elles, que la forme générale ne montre pas. */
const idOf = (b: Botany): string => Object.keys(BOTANY).find((id) => BOTANY[id] === b) ?? '';
const is = (b: Botany, ...ids: string[]): boolean => ids.some((id) => BOTANY[id] === b);

export function drawLeaf(c: C, b: Botany, color: number): void {
  const [form, edge, vein, touch] = b.leaf, base = hex(color), dark = hex(color, -0.42), pale = hex(color, 0.45), stem = hex(color, -0.18);
  const full = (prof: (t: number) => number) => { blade(c, prof, edge); c.fillStyle = base; c.fill(); skin(c, touch); veins(c, vein, prof, dark, pale); if (touch === 'duvet') fringe(c, prof); blade(c, prof, edge); ink(c, null); };
  if (square(b)) squareStem(c, base, pale, stem);
  if (is(b, 'zinnia')) {
    // Deux feuilles face à face, sans queue : leur base embrasse la tige.
    line(c, [0, 1.0, 0, -0.95], INK, 0.12); line(c, [0, 1.0, 0, -0.95], stem, 0.075);
    for (const s of [-1, 1]) spin(c, 0, 0.42, s * 0.95, 1, () => {
      const p = () => { c.beginPath(); c.moveTo(0, 0.05); c.bezierCurveTo(-0.34, -0.02, -0.36, -0.55, 0, -1.02); c.bezierCurveTo(0.36, -0.55, 0.34, -0.02, 0, 0.05); c.closePath(); };
      p(); c.fillStyle = base; c.fill(); skin(c, touch); for (const q of [-0.2, 0, 0.2]) line(c, [0, 0, q * 1.5, -0.45, q * 0.5, -0.88], pale, q ? 0.022 : 0.036); p(); ink(c, null);
    });
    for (const s of [-1, 1]) spin(c, 0, -0.62, s * 0.7, 0.4, () => { c.beginPath(); c.moveTo(0, 0.05); c.bezierCurveTo(-0.34, -0.02, -0.36, -0.55, 0, -1.02); c.bezierCurveTo(0.36, -0.55, 0.34, -0.02, 0, 0.05); c.closePath(); ink(c, hex(color, 0.16), 0.08); line(c, [0, 0, 0, -0.8], pale, 0.06); });
    return;
  }
  if (form === 'ovale' || form === 'lance') { line(c, [0, 1.0, 0, 0.75], stem, 0.07); full(PROFILE[form]); if (PEARLS.has(idOf(b))) beads(c, form === 'lance' ? 0.5 : 1); return; }
  if (is(b, 'dendrobium')) {
    // Une canne à nœuds, et ses feuilles l'une après l'autre, à gauche puis à droite.
    c.save(); c.translate(0, 0.14); c.scale(0.84, 0.84);
    line(c, [0.06, 1.0, -0.06, 0.1, 0.06, -0.72], INK, 0.2); line(c, [0.06, 1.0, -0.06, 0.1, 0.06, -0.72], stem, 0.14);
    for (let i = 0; i < 6; i++) { const y = 0.72 - i * 0.29, s = i % 2 ? 1 : -1; line(c, [-0.08, y, 0.09, y - 0.02], INK, 0.026); spin(c, s * 0.05, y, s * (1.02 - i * 0.1), 0.62 - i * 0.03, () => { c.translate(0, -0.8); full((t) => PROFILE.lance(t) * 0.72); }); }
    c.restore(); return;
  }
  if (is(b, 'thym')) {
    // Un brin dur comme du bois, ses feuilles minuscules deux par deux, et l'une d'elles vue de près.
    line(c, [0.42, 0.3, 0.46, -0.3, 0.4, -0.95], '#8a6040', 0.045);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) spin(c, 0.44, 0.12 - i * 0.2, s * 1.0, 1, () => { c.beginPath(); c.ellipse(0, -0.13, 0.055, 0.13, 0, 0, TAU); ink(c, base, 0.022); });
    c.save(); c.translate(-0.38, 0.05); c.scale(1.5, 0.85); full((t) => PROFILE.ruban(t) * 1.3); c.restore();
    return;
  }
  // La ciboulette : des tubes fins comme des pailles, et une coupe qui montre qu'ils sont creux.
  if (form === 'ruban' && is(b, 'ciboulette')) {
    for (const [x, X, y] of [[-0.3, -0.62, -0.5], [-0.16, -0.3, -0.85], [0, -0.02, -0.95], [0.14, 0.24, -0.72], [0.28, 0.5, -0.4]] as const) { line(c, [x * 0.4, 0.95, x, 0.2, X, y], INK, 0.13); line(c, [x * 0.4, 0.95, x, 0.2, X, y], base, 0.08); }
    dot(c, 0.68, 0.45, 0.24, base, 0.04); dot(c, 0.68, 0.45, 0.13, '#fffdf4', 0.03); return;
  }
  if (form === 'ruban') {
    // Une touffe de trois rubans : on y reconnaît l'herbe, l'iris, le lis.
    for (const [a, k] of [[-0.42, 0.86], [0.42, 0.86], [0, 1]] as const) { c.save(); c.translate(0, 0.85); c.rotate(a); c.scale(k * 1.25, k); c.translate(0, -0.8); full((t) => PROFILE.ruban(t) * (vein === 'paralleles' ? 1.25 : 0.8)); c.restore(); }
    return;
  }
  if (form === 'coeur') {
    const half: [number, number][] = [], bez = (p: number[]) => { for (let i = 1; i <= 14; i++) { const t = i / 14, u = 1 - t; half.push([0, 1].map((k) => u * u * u * p[k] + 3 * u * u * t * p[k + 2] + 3 * u * t * t * p[k + 4] + t * t * t * p[k + 6]) as [number, number]); } };
    bez([0, 0.42, 0.2, 0.72, 0.82, 0.62, 0.72, 0.12]); bez([0.72, 0.12, 0.64, -0.32, 0.2, -0.6, 0, -0.92]);
    const rim = half.map(([x, y], i): [number, number] => (edge === 'dente' && i % 2 && i > 3 && i < 26 ? [x * 1.09 + 0.01, y * 1.03 - 0.05] : [x, y]));
    const path = () => { c.beginPath(); c.moveTo(0, 0.42); for (const [x, y] of rim) c.lineTo(x, y); for (const [x, y] of [...rim].reverse()) c.lineTo(-x, y); c.closePath(); };
    line(c, [0, 1.0, 0.04, 0.7, 0, 0.42], stem, 0.07);
    path(); c.fillStyle = base; c.fill(); skin(c, touch);
    line(c, [0, 0.42, 0, -0.8], pale, vein === 'eventail' ? 0.055 : 0.04);
    if (vein === 'eventail') {
      // Trois grosses nervures sortent ensemble du pétiole : c'est la feuille du tournesol.
      for (const s of [-1, 1]) {
        line(c, [0, 0.42, s * 0.2, 0.2, s * 0.42, -0.02, s * 0.44, -0.36], pale, 0.055);
        line(c, [0, 0.42, s * 0.3, 0.4, s * 0.58, 0.3], pale, 0.04);
        for (const [x, y, X, Y] of [[0.19, 0.18, 0.56, 0.06], [0.35, 0, 0.62, -0.1]]) line(c, [s * x, y, s * X, Y], dark, 0.018);
        for (let i = 0; i < 3; i++) line(c, [0, -0.12 - i * 0.18, s * (0.24 - i * 0.05), -0.32 - i * 0.18], dark, 0.018);
      }
    } else for (let i = 0; i < 5; i++) for (const s of [-1, 1]) line(c, [0, 0.38 - i * 0.18, s * (0.3 - i * 0.045), 0.3 - i * 0.2, s * (0.6 - i * 0.105), 0.22 - i * 0.2 + (i ? 0 : 0.12)], dark, 0.018);
    path(); ink(c, null); return;
  }
  if (form === 'rond' || form === 'pelte') {
    const R = 0.68, n = 16, path = () => { c.beginPath(); for (let i = 0; i <= 96; i++) { const a = (i / 96) * TAU, r = R + (edge === 'ondule' ? Math.sin(a * 11) * 0.035 : edge === 'dente' ? Math.abs(Math.sin(a * n / 2)) * 0.07 : 0); if (i) c.lineTo(Math.sin(a) * r, -0.1 - Math.cos(a) * r); else c.moveTo(0, -0.1 - r); } c.closePath(); };
    if (form === 'rond') line(c, [0, 1.0, 0.04, 0.8, 0, 0.5], stem, 0.07);
    path(); c.fillStyle = base; c.fill(); skin(c, touch);
    const cy = form === 'pelte' ? -0.02 : 0.52;
    if (is(b, 'calathea')) { c.save(); path(); c.clip(); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) line(c, [0, 0.46 - i * 0.18, s * 0.34, 0.34 - i * 0.18, s * 0.75, 0.12 - i * 0.18], '#cfe3cb', 0.075); c.restore(); }
    if (vein === 'pennees') { line(c, [0, 0.55, 0, -0.7], pale, 0.04); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) line(c, [0, 0.4 - i * 0.18, s * 0.3, 0.32 - i * 0.18, s * (i < 1 ? 0.4 : 0.6 - Math.max(0, i - 2) * 0.09), 0.18 - i * 0.18], dark, 0.018); }
    else if (vein === 'paralleles') for (const k of [-0.75, -0.4, 0, 0.4, 0.75]) line(c, [0, 0.55, k * 1.15, 0, k * 0.5, -0.66 + Math.abs(k) * 0.12], dark, 0.018);
    else for (let i = 0; i < (form === 'pelte' ? 9 : 7); i++) { const a = form === 'pelte' ? (i / 9) * TAU : (i / 6 - 0.5) * 2.3, l = form === 'pelte' ? 0.6 : 1.12 - Math.abs(a) * 0.36; line(c, [0, cy, Math.sin(a) * l, cy - Math.cos(a) * l], pale, 0.026); }
    if (is(b, 'pelargonium')) { c.beginPath(); c.ellipse(0, 0.02, 0.4, 0.38, 0, 0, TAU); c.strokeStyle = 'rgba(90,40,40,.42)'; c.lineWidth = 0.13; c.stroke(); }
    path(); ink(c, null);
    // Le pétiole s'attache au milieu : c'est ce qui fait la feuille « peltée ».
    if (form === 'pelte') { dot(c, 0, cy, 0.06, pale, 0.02); line(c, [0.3, 1.0, 0.24, 0.75, 0.2, 0.58], stem, 0.07); }
    return;
  }
  if (form === 'main') {
    const n = 5; line(c, [0, 1.0, 0.03, 0.8, 0, 0.5], stem, 0.07);
    const lobe = (paint: boolean) => { for (const i of [0, 4, 1, 3, 2]) { const a = (i / (n - 1) - 0.5) * 2.7, l = 1 - Math.abs(a) * 0.23; c.save(); c.translate(0, 0.45); c.rotate(a); c.scale(0.72 * l, 0.72 * l); c.translate(0, -0.8); blade(c, (t) => PROFILE.lance(t) * 1.35 + 0.03, edge); if (paint) { c.fillStyle = base; c.fill(); skin(c, touch); line(c, [0, 0.8, 0, -0.7], pale, 0.045); } else ink(c, null, 0.07); c.restore(); } };
    lobe(false); lobe(true); return;
  }
  // Le capillaire : de petits éventails au bout de tiges noires, fines comme des cheveux.
  if (form === 'dentelle' && b.leaf[1] === 'ondule') {
    line(c, [0, 1.0, 0.04, 0.1, 0, -0.72], INK, 0.03);
    const fan = (x: number, y: number, a: number, k: number) => spin(c, x, y, a, k, () => {
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-0.62, -0.62);
      for (let i = 0; i < 4; i++) c.quadraticCurveTo(-0.5 + i * 0.31, -1.02 + Math.abs(i - 1.5) * 0.08, -0.31 + i * 0.31, -0.74 + Math.abs(i - 1) * 0.05);
      c.closePath(); ink(c, base, 0.05);
      for (const q of [-0.36, -0.12, 0.12, 0.36]) line(c, [q * 0.25, -0.2, q, -0.7], INK, 0.022);
    });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const y = 0.62 - i * 0.28, L = 0.62 - i * 0.09;
      line(c, [0, y, s * L * 0.5, y - 0.05, s * L, y - 0.2], INK, 0.018);
      fan(s * L * 0.55, y - 0.1, s * 0.35, 0.2); fan(s * L, y - 0.2, s * 0.95, 0.24);
    }
    fan(0, -0.7, 0, 0.26);
    return;
  }
  // Le persil : trois fois trois folioles, chacune en petite patte dentée.
  if (is(b, 'persil')) {
    line(c, [0, 1.0, 0, -0.2], stem, 0.05);
    const paw = (x: number, y: number, a: number, k: number) => spin(c, x, y, a, k, () => { line(c, [0, 0, 0, -0.4], stem, 0.09); c.beginPath(); c.moveTo(0, -0.3); for (const [px, py] of [[-0.5, -0.5], [-0.72, -0.86], [-0.42, -0.84], [-0.4, -1.12], [-0.14, -1.02], [0, -1.36], [0.14, -1.02], [0.4, -1.12], [0.42, -0.84], [0.72, -0.86], [0.5, -0.5]]) c.lineTo(px, py); c.closePath(); ink(c, base, 0.06); for (const q of [-0.45, 0, 0.45]) line(c, [0, -0.4, q, -0.95 - (q ? 0 : 0.15)], pale, 0.045); });
    for (const [x, y, a] of [[0, 0.35, -1], [0, 0.35, 1], [0, -0.2, 0]]) spin(c, x, y, a * 0.95, 1, () => { line(c, [0, 0, 0, -0.35], stem, 0.04); paw(0, -0.3, 0, 0.42); paw(0, -0.24, -1.15, 0.36); paw(0, -0.24, 1.15, 0.36); });
    return;
  }
  // La fougère plume d'autruche : large vers le haut, courte en bas.
  if (is(b, 'autruche')) {
    line(c, [0, 1.0, 0, -0.85], stem, 0.05);
    for (let i = 0; i < 17; i++) { const t = i / 16, y = 0.82 - t * 1.62, L = 0.1 + 0.58 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.9) * 0.93 + 0.12), 0.9); for (const s of [-1, 1]) spin(c, 0, y, s * 1.1, 1, () => { c.beginPath(); c.moveTo(-0.045, 0); c.quadraticCurveTo(-0.06, -L * 0.6, 0, -L); c.quadraticCurveTo(0.06, -L * 0.6, 0.045, 0); c.closePath(); ink(c, base, 0.022); }); }
    return;
  }
  // L'osmonde royale : deux fois divisée, avec de vraies petites feuilles larges et espacées.
  if (is(b, 'osmonde')) {
    line(c, [0, 1.0, 0, -0.7], stem, 0.05);
    const twig = (x: number, y: number, a: number, L: number) => spin(c, x, y, a, 1, () => {
      line(c, [0, 0, 0, -L], stem, 0.026);
      const n = L > 0.45 ? 4 : 3;
      for (let j = 1; j <= n; j++) for (const u of [-1, 1]) spin(c, 0, -L * (j / (n + 0.6)), u * 1.15, 1, () => { c.beginPath(); c.ellipse(0, -0.115, 0.05, 0.115, 0, 0, TAU); ink(c, base, 0.018); });
      c.beginPath(); c.ellipse(0, -L - 0.05, 0.05, 0.115, 0, 0, TAU); ink(c, base, 0.018);
    });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) twig(0, 0.62 - i * 0.38, s * 1.0, 0.66 - i * 0.11);
    twig(0, -0.62, 0, 0.26);
    return;
  }
  // Le cosmos : une feuille réduite à des fils verts, encrée comme les autres, la pointe entière.
  if (form === 'dentelle' && b.leaf[2] === 'cachees') {
    for (const [w, col] of [[0.075, INK], [0.036, base]] as const) {
      line(c, [0, 1.0, 0, -0.92], col, w + 0.012);
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
        const y = 0.66 - i * 0.25, L = 0.7 - i * 0.1, X = s * L, Y = y - 0.3 + i * 0.01;
        line(c, [0, y, X * 0.5, y - 0.06, X, Y], col, w);
        line(c, [X * 0.4, y - 0.08, X * 0.5, y - 0.24, X * 0.46, y - 0.36], col, w);
        line(c, [X * 0.62, y - 0.15, X * 0.9, y - 0.12, X * 1.16, y - 0.13], col, w);
      }
    }
    return;
  }
  // La clématite : des folioles écartées, chacune au bout de sa queue, et le pétiole qui s'enroule sur ce qu'il trouve.
  if (is(b, 'clematite')) {
    line(c, [0.62, 1.05, 0.62, -0.95], '#a8845e', 0.09);
    const vine = (w: number, col: string) => { line(c, [-0.12, -0.2, -0.05, 0.4, 0.2, 0.62, 0.62, 0.5], col, w); for (const y of [0.42, 0.56]) line(c, [0.52, y + 0.05, 0.62, y + 0.12, 0.72, y - 0.02], col, w); };
    vine(0.085, INK); vine(0.045, stem);
    const heart = (x: number, y: number, a: number, k: number) => spin(c, x, y, a, k, () => { line(c, [0, 0, 0, -0.4], INK, 0.09); line(c, [0, 0, 0, -0.4], stem, 0.045); const p = () => { c.beginPath(); c.moveTo(0, -0.38); c.bezierCurveTo(-0.62, -0.2, -0.6, -0.85, 0, -1.5); c.bezierCurveTo(0.6, -0.85, 0.62, -0.2, 0, -0.38); c.closePath(); }; p(); c.fillStyle = base; c.fill(); for (const q of [-0.3, 0, 0.3]) line(c, [0, -0.4, q * 1.25, -0.8, q * 0.35, -1.3], pale, 0.035); p(); ink(c, null, 0.06); });
    heart(-0.06, 0.2, -1.25, 0.46); heart(-0.04, 0.22, 0.85, 0.36); heart(-0.12, -0.18, -0.12, 0.54);
    return;
  }
  // Le pavot arctique : une seule feuille basse, fendue en lobes ronds jusqu'à la nervure, toute hérissée de poils.
  if (is(b, 'pavot')) {
    line(c, [0, 1.0, 0, 0.5], stem, 0.07);
    const side = [[0.06, 0.62], [0.42, 0.5], [0.46, 0.28], [0.1, 0.3], [0.6, 0.08], [0.6, -0.16], [0.1, -0.02], [0.5, -0.3], [0.44, -0.52], [0.09, -0.32], [0.24, -0.66], [0, -0.92]];
    const p = () => { c.beginPath(); c.moveTo(0, 0.66); const all = [...side, ...side.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [0, 0.66]]; for (let i = 0; i < all.length - 1; i++) { const [x, y] = all[i], [X, Y] = all[i + 1]; c.quadraticCurveTo(x, y, (x + X) / 2, (y + Y) / 2); } c.closePath(); };
    p(); c.fillStyle = base; c.fill();
    line(c, [0, 0.62, 0, -0.75], pale, 0.045); for (const s of [-1, 1]) for (const [y, X, Y] of [[0.46, 0.34, 0.36], [0.18, 0.46, -0.04], [-0.14, 0.38, -0.4]]) line(c, [0, y, s * X, Y], pale, 0.026);
    p(); ink(c, null);
    for (const s of [-1, 1]) for (const [x, y] of side) line(c, [s * x * 0.86, y, s * (x * 0.86 + 0.13), y - 0.09], INK, 0.014);
    return;
  }
  if (form === 'folioles' || form === 'dentelle') {
    if (is(b, 'jade')) {
      line(c, [0, 1.0, 0, 0.1], stem, 0.06);
      const one3 = (a: number, k: number) => spin(c, 0, 0.2, a, k, () => { c.translate(0, -0.8); blade(c, PROFILE.ovale, 'entier'); c.fillStyle = base; c.fill(); skin(c, touch); veins(c, 'pennees', PROFILE.ovale, dark, pale); blade(c, PROFILE.ovale, 'entier'); ink(c, null, 0.05); });
      one3(-1.25, 0.52); one3(1.25, 0.52); one3(0, 0.62); return;
    }
    const rows = form === 'folioles' ? (b.leaf[2] === 'fourchues' ? 10 : 3) : 9, few = rows === 3;
    c.save(); if (few) { c.translate(0, 0.14); c.scale(0.86, 0.86); }
    line(c, [0, 1.0, 0, few ? -0.5 : -0.78], stem, 0.05);
    const one = (x: number, y: number, a: number, k: number) => spin(c, x, y, a, k, () => { c.translate(0, -0.8); blade(c, few ? PROFILE.ovale : (t) => PROFILE.lance(t) * 0.9, few ? edge : 'entier'); c.fillStyle = base; c.fill(); if (few) { skin(c, touch); veins(c, 'pennees', PROFILE.ovale, dark, pale); blade(c, PROFILE.ovale, edge); } else line(c, [0, 0.8, 0, -0.7], pale, 0.05); if (!few) blade(c, (t) => PROFILE.lance(t) * 0.9, 'entier'); ink(c, null, 0.035 / Math.max(0.35, k)); });
    for (let i = 0; i < rows; i++) {
      const t = i / rows, y = few ? 0.52 - i * 0.42 : 0.72 - t * 1.36, l = few ? 0.44 : form === 'dentelle' ? 0.07 + 0.42 * (1 - t) * (i ? 1 : 0.9) : 0.12 + 0.26 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.22));
      for (const s of [-1, 1]) {
        if (form === 'folioles') one(0, y, s * (few ? 1.05 : 1.35), l);
        else { // une fronde deux fois divisée : chaque branche porte ses propres folioles
          const L = l * 1.7; line(c, [0, y, s * L * 0.5, y - 0.03, s * L, y - L * 0.32], stem, 0.022);
          for (let j = 1; j <= 5; j++) for (const u of [-1, 1]) { const q = j / 5.2; c.beginPath(); c.ellipse(s * L * q, y - L * 0.32 * q * q + u * 0.035, 0.05 * (1.25 - q * 0.6), 0.028, u * s * -0.7, 0, TAU); ink(c, base, 0.012); }
        }
      }
    }
    if (form === 'folioles') one(0, -0.66 + (few ? 0.16 : 0), 0, few ? 0.46 : 0.16); else dot(c, 0, -0.78, 0.035, base, 0.012);
    c.restore(); return;
  }
  if (form === 'aiguille') {
    line(c, [0, 1.0, 0, -0.75], '#8a6040', 0.07);
    for (let i = 0; i < 15; i++) for (const s of [-1, 1]) spin(c, 0, 0.75 - i * 0.1, s * (0.95 - i * 0.02), 1, () => { c.beginPath(); c.moveTo(-0.028, 0); c.lineTo(-0.03, -0.36); c.lineTo(0, -0.45); c.lineTo(0.03, -0.36); c.lineTo(0.028, 0); c.closePath(); ink(c, i % 2 ? base : hex(color, 0.16), 0.02); });
    return;
  }
  if (is(b, 'lithops')) {
    // Deux moitiés de caillou, une fente, et une fenêtre marbrée sur chacune.
    for (const s of [-1, 1]) spin(c, s * 0.4, 0.1, s * 0.1, 1, () => { c.beginPath(); c.moveTo(-s * 0.36, 0.62); c.bezierCurveTo(-s * 0.42, -0.3, -s * 0.4, -0.62, 0, -0.62); c.bezierCurveTo(s * 0.5, -0.62, s * 0.52, 0.1, s * 0.16, 0.72); c.closePath(); ink(c, base); c.beginPath(); c.ellipse(s * 0.02, -0.34, 0.31, 0.2, 0, 0, TAU); ink(c, hex(color, -0.35), 0.022); for (const [x, y] of [[-0.12, -0.38], [0.1, -0.42], [0, -0.28], [0.18, -0.3], [-0.18, -0.28]]) dot(c, x, y, 0.035, pale, 0); });
    return;
  }
  if (is(b, 'crassula', 'sedum')) {
    // Des feuilles rondes et dodues, par paires sur la tige.
    line(c, [0, 1.0, 0, -0.5], is(b, 'crassula') ? '#8a6a48' : stem, 0.09);
    const fat = (x: number, y: number, a: number, k: number) => spin(c, x, y, a, k, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.62, -0.2, -0.6, -0.98, 0, -1); c.bezierCurveTo(0.6, -0.98, 0.62, -0.2, 0, 0); c.closePath(); c.fillStyle = base; c.fill(); if (is(b, 'crassula')) { c.strokeStyle = '#d8604a'; c.lineWidth = 0.13; c.stroke(); } ink(c, null, 0.035 / k); c.beginPath(); c.ellipse(-0.18, -0.6, 0.09, 0.2, 0.3, 0, TAU); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill(); });
    for (const [y, k] of [[0.62, 0.72], [0.12, 0.66], [-0.32, 0.54]]) for (const s of [-1, 1]) fat(0, y, s * 1.2, k);
    fat(-0.02, -0.4, 0, 0.5); return;
  }
  if (form === 'charnue') {
    for (const [x, a, k] of [[-0.3, -0.62, 0.72], [0.3, 0.62, 0.72], [0, 0, 1]] as const) spin(c, x * 0.4, 0.8, a, k, () => { c.translate(0, -0.8); const p = (t: number) => 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.7)), 0.7); blade(c, p, edge === 'dente' ? 'entier' : edge); c.fillStyle = base; c.fill(); skin(c, touch === 'rugueux' ? 'lisse' : touch); if (touch === 'rugueux') for (let j = 1; j < 8; j++) { c.fillStyle = '#f4f4ec'; for (let m = -3; m <= 3; m++) { const w = p(j / 9) * 0.78; c.beginPath(); c.arc((m / 3) * w, 0.8 - (j / 9) * 1.7, 0.026, 0, TAU); c.fill(); } } blade(c, p, edge === 'dente' ? 'entier' : edge); ink(c, null, 0.035 / k); });
    return;
  }
  if (form === 'raquette' || form === 'cotes') {
    if (form === 'cotes') {
      c.beginPath(); c.ellipse(0, 0.08, 0.74, 0.7, 0, 0, TAU); ink(c, base);
      for (const k of [-0.95, -0.62, -0.22, 0.22, 0.62, 0.95]) line(c, [0, -0.6, k * 0.95, -0.4, k * 0.95, 0.55, 0, 0.76], dark, 0.022);
      for (const k of [-0.8, -0.42, 0, 0.42, 0.8]) for (let j = 0; j < 5; j++) { const v = -0.38 + j * 0.23, x = k * 0.8 * Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.08) / 0.72, 2))); for (const a of [-0.8, -0.27, 0.27, 0.8]) line(c, [x, v, x + Math.sin(a) * 0.13, v - Math.cos(a) * 0.13], '#d8a020', 0.022); dot(c, x, v, 0.022, '#fff3c0', 0.01); }
      return;
    }
    const pad = (x: number, y: number, a: number, k: number) => spin(c, x, y, a, k, () => { c.beginPath(); if (edge === 'ondule') { c.moveTo(0, 0); for (const s of [1, -1]) for (let i = 0; i <= 30; i++) { const t = s > 0 ? i / 30 : 1 - i / 30; c.lineTo(s * (0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.05)), 0.5) + Math.abs(Math.sin(t * 16)) * 0.05), -t * 1.7); } } else c.ellipse(0, -0.5, 0.34, 0.5, 0, 0, TAU); c.closePath(); ink(c, base); if (edge === 'epine') for (let i = 0; i < 12; i++) { const px = ((i % 3) - 1) * 0.2, py = -0.16 - Math.floor(i / 3) * 0.23; for (const u of [-0.5, 0, 0.5]) line(c, [px, py, px + Math.sin(u) * 0.08, py - 0.07], '#f6ecc0', 0.014); dot(c, px, py, 0.02, '#8a6a3a', 0); } else line(c, [0, 0, 0, -1.6], dark, 0.035); });
    if (edge === 'ondule') pad(0, 0.85, 0, 1); else { pad(0, 0.95, 0, 1.05); pad(-0.18, 0.02, -0.55, 0.8); pad(0.2, 0.04, 0.6, 0.74); }
    return;
  }
  if (form === 'percee') {
    line(c, [0, 1.0, 0.04, 0.7, 0, 0.45], stem, 0.07);
    const path = () => { c.beginPath(); c.moveTo(0, 0.45); for (const s of [1, -1]) { const seq = [[0.3, 0.68], [0.66, 0.55], [0.36, 0.4], [0.82, 0.24], [0.42, 0.14], [0.78, -0.06], [0.38, -0.14], [0.62, -0.38], [0.26, -0.4], [0.36, -0.66], [0, -0.92]]; for (const [x, y] of s > 0 ? seq : [...seq].reverse()) c.lineTo(s * x, y); } c.closePath(); };
    path(); c.lineJoin = 'round'; ink(c, base, 0.09); path(); c.fillStyle = base; c.fill(); skin(c, touch);
    line(c, [0, 0.45, 0, -0.8], pale, 0.045);
    for (const s of [-1, 1]) for (const [x, y] of [[0.17, 0.3], [0.19, 0.05], [0.16, -0.2]]) { c.beginPath(); c.ellipse(s * x, y, 0.085, 0.045, s * -0.4, 0, TAU); ink(c, '#fdf6e4', 0.02); }
    return;
  }
  if (form === 'corne') {
    const horn = (s: number) => { c.beginPath(); c.moveTo(0, 0.3); c.bezierCurveTo(s * 0.1, -0.1, s * 0.3, -0.2, s * 0.22, -0.85); c.lineTo(s * 0.36, -0.42); c.lineTo(s * 0.62, -0.8); c.lineTo(s * 0.55, -0.32); c.lineTo(s * 0.92, -0.42); c.bezierCurveTo(s * 0.6, 0, s * 0.4, 0.2, s * 0.14, 0.45); c.closePath(); ink(c, base); line(c, [s * 0.06, 0.3, s * 0.3, 0, s * 0.42, -0.3], pale, 0.026); };
    horn(-1); horn(1); c.beginPath(); c.ellipse(0, 0.52, 0.5, 0.36, 0, 0, TAU); ink(c, hex(0xb89a6a)); for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) line(c, [0, 0.8, Math.sin(a) * 0.4, 0.55 - Math.cos(a) * 0.24], 'rgba(70,45,25,.6)', 0.02);
    return;
  }
  if (form === 'urne') {
    c.beginPath(); c.moveTo(-0.3, -0.5); c.bezierCurveTo(-0.34, -0.1, -0.52, 0.2, -0.3, 0.62); c.bezierCurveTo(-0.16, 0.88, 0.16, 0.88, 0.3, 0.62); c.bezierCurveTo(0.52, 0.2, 0.34, -0.1, 0.3, -0.5); c.closePath(); c.fillStyle = base; c.fill(); skin(c, touch);
    for (const k of [-0.24, -0.08, 0.08, 0.24]) line(c, [k, 0.7, k * 1.9, 0.2, k * 1.05, -0.42], 'rgba(150,40,50,.7)', 0.026);
    c.beginPath(); c.moveTo(-0.3, -0.5); c.bezierCurveTo(-0.34, -0.1, -0.52, 0.2, -0.3, 0.62); c.bezierCurveTo(-0.16, 0.88, 0.16, 0.88, 0.3, 0.62); c.bezierCurveTo(0.52, 0.2, 0.34, -0.1, 0.3, -0.5); ink(c, null);
    c.beginPath(); c.ellipse(0, -0.5, 0.34, 0.13, 0, 0, TAU); ink(c, hex(0xb03a44)); c.beginPath(); c.ellipse(0, -0.49, 0.24, 0.075, 0, 0, TAU); ink(c, '#4a2030', 0.02);
    const id = b.leafText; if (/couvercle|dents/.test(id) && !/sans couvercle/.test(id)) { c.beginPath(); c.moveTo(0.22, -0.56); c.bezierCurveTo(0.5, -0.95, -0.2, -1.05, -0.36, -0.76); c.bezierCurveTo(-0.2, -0.66, 0.05, -0.64, 0.22, -0.56); ink(c, base); }
    if (/vrille/.test(id)) line(c, [0, 0.82, 0.3, 1.1, 0.62, 0.7, 0.7, -0.2], stem, 0.05);
    if (/cuillère/.test(id)) { line(c, [0.26, -0.5, 0.34, -0.7, 0.26, -0.82], stem, 0.05); dot(c, 0.24, -0.86, 0.075, '#d0483a'); }
    return;
  }
  if (form === 'machoire') {
    line(c, [0, 1.0, 0, 0.3], stem, 0.2); c.beginPath(); c.moveTo(-0.16, 1.0); c.lineTo(-0.2, 0.55); c.lineTo(0, 0.3); c.lineTo(0.2, 0.55); c.lineTo(0.16, 1.0); ink(c, base);
    for (const s of [-1, 1]) spin(c, 0, 0.28, s * 0.5, 1, () => { for (let i = 0; i < 9; i++) { const a = -0.55 + s * 0.2 + (i / 8) * 2.1 * 1 - 0.5; line(c, [Math.sin(a) * 0.4, -0.46 - Math.cos(a) * 0.44, Math.sin(a) * 0.55, -0.46 - Math.cos(a) * 0.62], hex(color, -0.2), 0.03); } c.beginPath(); c.ellipse(0, -0.46, 0.4, 0.46, 0, 0, TAU); ink(c, base); c.beginPath(); c.ellipse(0, -0.44, 0.29, 0.35, 0, 0, TAU); c.fillStyle = '#d8504a'; c.fill(); for (const [x, y] of [[-0.1, -0.34], [0.1, -0.34], [0, -0.56]]) line(c, [x, y, x, y - 0.12], INK, 0.022); });
    return;
  }
  if (form === 'glu') {
    for (const [x, a, k] of [[-0.12, -0.42, 0.85], [0.12, 0.42, 0.85], [0, 0, 1]] as const) spin(c, x, 0.95, a, k, () => { c.beginPath(); c.roundRect(-0.075, -1.7, 0.15, 1.7, 0.07); ink(c, base); for (let i = 0; i < 10; i++) for (const s of [-1, 1]) { const y = -0.72 - i * 0.1; line(c, [s * 0.07, y, s * 0.2, y - 0.05], '#c03a4a', 0.02); dot(c, s * 0.22, y - 0.055, 0.03, '#ffd6dc', 0.012); } });
    return;
  }
  if (form === 'outre') {
    c.fillStyle = 'rgba(120,85,55,.28)'; c.fillRect(-0.95, 0.1, 1.9, 0.85); line(c, [-0.95, 0.1, 0.95, 0.1], '#8a6040', 0.035);
    for (const x of [-0.5, 0, 0.5]) { line(c, [x, 0.1, x, -0.2], stem, 0.04); c.beginPath(); c.arc(x, -0.22, 0.22, Math.PI * 1.12, Math.PI * 1.88); c.lineTo(x, -0.18); c.closePath(); ink(c, base); }
    line(c, [-0.8, 0.45, 0, 0.25, 0.8, 0.5], '#c8b890', 0.03);
    for (const [x, y] of [[-0.55, 0.6], [-0.1, 0.55], [0.36, 0.62]]) { line(c, [x, y - 0.1, x, y - 0.2], '#c8b890', 0.03); c.beginPath(); c.ellipse(x, y, 0.16, 0.12, 0, 0, TAU); ink(c, '#d8ecc8'); line(c, [x + 0.14, y - 0.04, x + 0.24, y - 0.12], INK, 0.016); line(c, [x + 0.15, y, x + 0.26, y - 0.02], INK, 0.016); }
    return;
  }
  // Pas de feuilles : des racines vertes en étoile sur l'écorce.
  c.beginPath(); c.roundRect(-0.42, -1, 0.84, 2, 0.12); ink(c, '#a8845e'); for (const [x, y] of [[-0.2, -0.6], [0.18, -0.1], [-0.1, 0.5], [0.22, 0.75]]) line(c, [x, y, x + 0.04, y + 0.18], '#7a5a3c', 0.03);
  for (const a of [0.2, 1.2, 2.0, 2.9, 3.9, 5.1]) { line(c, [0, 0, Math.sin(a) * 0.5, -Math.cos(a) * 0.4, Math.sin(a + 0.25) * 0.86, -Math.cos(a + 0.25) * 0.84], INK, 0.125); line(c, [0, 0, Math.sin(a) * 0.5, -Math.cos(a) * 0.4, Math.sin(a + 0.25) * 0.86, -Math.cos(a + 0.25) * 0.84], base, 0.08); }
}

// ---------- la fleur ----------

function petals(c: C, n: number, r: number, w: number, fill: string, tip = 1, twist = 0): void {
  for (let i = 0; i < n; i++) { c.save(); c.rotate((i / n) * TAU + twist); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w, -r * 0.35, -w * tip, -r * 0.95, 0, -r); c.bezierCurveTo(w * tip, -r * 0.95, w, -r * 0.35, 0, 0); ink(c, fill, 0.03); line(c, [0, -r * 0.2, 0, -r * 0.62], 'rgba(60,30,30,.35)', 0.016); c.restore(); }
}
/** Une fleur seule, vue de face, dans un rayon de 1. */
function floret(c: C, form: FlowerForm, n: number, col: number, leafCol: number, b?: Botany): void {
  const f = hex(col), light = hex(col, 0.35), dark = hex(col, -0.3), green = hex(leafCol), gold = '#f6c832';
  const heart = (r = 0.16) => { dot(c, 0, 0, r, gold, 0.025); for (let i = 0; i < 6; i++) dot(c, Math.sin(i * 1.05) * r * 0.55, Math.cos(i * 1.05) * r * 0.55, r * 0.13, '#b87818', 0); };
  switch (form) {
    case 'etoile': if (b && is(b, 'buis')) {
      // Le buis : ni pétales ni couleur, une touffe d'étamines jaunes autour d'un petit ovaire vert.
      for (let i = 0; i < 14; i++) { const a = i * 0.449, r = i % 2 ? 0.86 : 0.6; line(c, [Math.sin(a) * 0.12, Math.cos(a) * 0.12, Math.sin(a) * r, Math.cos(a) * r], '#dfe0a0', 0.05); dot(c, Math.sin(a) * r, Math.cos(a) * r, 0.1, '#f0d24a', 0.026); }
      dot(c, 0, 0, 0.24, '#8fb45a'); for (const a of [0, 2.09, 4.19]) dot(c, Math.sin(a) * 0.13, -Math.cos(a) * 0.13, 0.07, '#c8d88a', 0.02);
      break;
    } if (b && is(b, 'magnolia')) {
      // Des rubans souples autour d'un cône vert, sans disque : rien d'une marguerite.
      for (let i = 0; i < 14; i++) spin(c, 0, 0, i * 0.449 + (i % 2) * 0.12, i % 2 ? 0.84 : 1, () => { const s = i % 3 - 1; c.beginPath(); c.moveTo(-0.04, 0); c.bezierCurveTo(-0.2 + s * 0.06, -0.4, -0.12 + s * 0.16, -0.75, s * 0.12, -0.98); c.bezierCurveTo(0.2 + s * 0.12, -0.8, 0.14 + s * 0.02, -0.35, 0.04, 0); c.closePath(); ink(c, i % 2 ? f : light, 0.026); });
      for (let i = 0; i < 20; i++) spin(c, 0, 0, i * 0.314, 1, () => { c.beginPath(); c.ellipse(0, -0.2, 0.026, 0.08, 0, 0, TAU); ink(c, '#f6dca0', 0.014); });
      c.beginPath(); c.ellipse(0, -0.02, 0.11, 0.17, 0, 0, TAU); ink(c, '#8fb45a', 0.025); for (let i = 0; i < 8; i++) line(c, [-0.05 + (i % 2) * 0.09, -0.12 + i * 0.028, -0.02 + (i % 2) * 0.09, -0.15 + i * 0.028], '#4f7a34', 0.018); break;
    }
    petals(c, n || 12, 0.92, n ? Math.min(0.55, 1.75 / n) : 0.13, f, n > 6 || !n ? 0.8 : 1.05); heart(n ? 0.17 : 0.2); break;
    case 'passion': petals(c, 10, 0.95, 0.24, '#f6f4ea', 0.9); for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU; line(c, [Math.sin(a) * 0.16, Math.cos(a) * 0.16, Math.sin(a) * 0.62, Math.cos(a) * 0.62], i % 2 ? '#4a6ad0' : '#7a4ab0', 0.026); } dot(c, 0, 0, 0.16, '#dfe8a0'); for (const a of [0, 2.1, 4.2]) { line(c, [0, 0, Math.sin(a) * 0.32, -Math.cos(a) * 0.32], '#5a2a4a', 0.05); dot(c, Math.sin(a) * 0.34, -Math.cos(a) * 0.34, 0.065, '#5a2a4a'); } break;
    // Un dahlia simple : huit larges languettes et leur doublure. Le zinnia, lui, empile des languettes courtes et raides.
    case 'capitule': if (b && is(b, 'dahlia', 'zinnia')) {
      const zin = is(b, 'zinnia');
      if (zin) for (const [k, r, w] of [[13, 0.95, 0.2], [12, 0.78, 0.2], [10, 0.6, 0.19]] as const) petals(c, k, r, w, r > 0.9 ? dark : r > 0.7 ? f : light, 1.5, r * 5);
      else { petals(c, 8, 0.95, 0.34, dark, 1.0, 0.39); petals(c, 8, 0.93, 0.36, f, 1.0); }
      dot(c, 0, 0, zin ? 0.26 : 0.24, zin ? '#8a3a2a' : '#f2b92c'); for (let i = 0; i < (zin ? 9 : 26); i++) { const a = i * (zin ? TAU / 9 : 2.39996), r = zin ? 0.21 : 0.042 * Math.sqrt(i); dot(c, Math.sin(a) * r, Math.cos(a) * r, zin ? 0.05 : 0.022, zin ? '#ffd84a' : '#c07a18', zin ? 0.014 : 0); }
      break;
    } { const k = n || 21; petals(c, k, 0.95, n ? 0.27 : 0.13, f, n ? 1.15 : 0.95); if (!n) petals(c, 17, 0.68, 0.12, light, 0.95, 0.1); const brown = !b || is(b, 'tournesol'), eye = brown ? '#8a5a24' : is(b!, 'protea') ? '#f0d8d0' : is(b!, 'sabre') ? '#c89a3a' : '#f2b92c'; dot(c, 0, 0, 0.36, eye); for (let i = 1; i < 70; i++) { const a = i * 2.39996, r = 0.042 * Math.sqrt(i); dot(c, Math.sin(a) * r, Math.cos(a) * r, 0.022, brown ? (i % 3 ? gold : '#e09a20') : i % 3 ? '#fff0a0' : '#c07a18', 0); } break; }
    case 'double': for (const [k, r, w] of [[9, 0.95, 0.34], [8, 0.76, 0.3], [6, 0.55, 0.26], [5, 0.34, 0.2]] as const) petals(c, k, r, w, r > 0.7 ? f : light, 1.25, r * 3); heart(0.1); break;
    case 'cloche': if (b && is(b, 'fuchsia')) {
      // Quatre sépales rouges ouverts sur une jupe violette, et des étamines qui pendent.
      line(c, [0, -1.0, 0, -0.6], green, 0.05); for (const x of [-0.16, 0, 0.16]) { line(c, [x * 0.4, 0.2, x, 0.85], '#f4a0b8', 0.028); dot(c, x, 0.88, 0.045, gold, 0.012); }
      c.beginPath(); c.moveTo(-0.16, -0.2); c.bezierCurveTo(-0.42, 0.05, -0.36, 0.4, -0.22, 0.52); c.quadraticCurveTo(0, 0.4, 0.22, 0.52); c.bezierCurveTo(0.36, 0.4, 0.42, 0.05, 0.16, -0.2); c.closePath(); ink(c, '#7a4ac0'); line(c, [0, -0.1, 0, 0.42], '#5a3298', 0.022);
      for (const [a, k] of [[-2.0, 0.95], [2.0, 0.95], [-2.65, 0.8], [2.65, 0.8]] as const) spin(c, 0, -0.26, a, k, () => { c.beginPath(); c.moveTo(-0.12, 0); c.bezierCurveTo(-0.2, -0.35, -0.12, -0.6, 0, -0.86); c.bezierCurveTo(0.12, -0.6, 0.2, -0.35, 0.12, 0); c.closePath(); ink(c, f); });
      c.beginPath(); c.moveTo(-0.1, -0.66); c.bezierCurveTo(-0.12, -0.45, -0.2, -0.35, -0.2, -0.18); c.lineTo(0.2, -0.18); c.bezierCurveTo(0.2, -0.35, 0.12, -0.45, 0.1, -0.66); c.closePath(); ink(c, f); break;
    }
    { c.beginPath(); c.moveTo(-0.16, -0.72); c.bezierCurveTo(-0.62, -0.6, -0.5, 0.1, -0.68, 0.46); const k = Math.max(3, Math.ceil((n || 5) / 2) + 1); for (let i = 0; i < k; i++) { const a = -0.68 + (i / k) * 1.36, b2 = a + 1.36 / k; c.quadraticCurveTo((a + b2) / 2, 0.78, b2, 0.46); } c.bezierCurveTo(0.5, 0.1, 0.62, -0.6, 0.16, -0.72); c.closePath(); ink(c, f); line(c, [-0.3, -0.45, -0.36, 0, -0.42, 0.36], light, 0.06); line(c, [0, 0.56, 0, 0.86], gold, 0.05); dot(c, 0, 0.88, 0.06, gold); c.beginPath(); c.ellipse(0, -0.74, 0.2, 0.1, 0, 0, TAU); ink(c, green); line(c, [0, -0.82, 0, -1.0], green, 0.06); break; }
    case 'trompette': if (b && is(b, 'capucine')) {
      // L'éperon dépasse derrière la fleur : c'est lui qui la signe.
      line(c, [0.05, 0, 0.4, 0.5, 0.62, 0.72, 0.98, 0.98], INK, 0.23); line(c, [0.05, 0, 0.4, 0.5, 0.62, 0.72, 0.98, 0.98], '#f2a03a', 0.16); dot(c, 0.98, 0.98, 0.06, '#c84a1e', 0.02);
      petals(c, 5, 0.86, 0.46, f, 1.25);
      for (let i = 0; i < 5; i++) spin(c, 0, 0, (i / 5) * TAU, 1, () => { for (const x of [-0.1, 0, 0.1]) line(c, [x * 0.5, -0.16, x * 1.5, -0.46], '#8a2a14', 0.024); });
      dot(c, 0, 0, 0.14, '#8a2a14', 0.02); for (let i = 0; i < 5; i++) dot(c, Math.sin(i * 1.257) * 0.08, Math.cos(i * 1.257) * 0.08, 0.035, gold, 0.01);
      break;
    }
    petals(c, n || 14, 0.95, n ? Math.min(0.62, 2.4 / n) : 0.17, f, n ? 1.25 : 0.7); dot(c, 0, 0, 0.26, dark, 0); dot(c, 0, 0, 0.15, hex(col, -0.55), 0);
      // La longue colonne qui porte le pollen : la marque de l'hibiscus. Les autres trompettes ont des étamines libres.
      if (b && is(b, 'hibiscus')) { line(c, [0, 0, 0.12, 0.2, 0.3, 0.3], '#fff2b8', 0.07); for (let i = 0; i < 5; i++) dot(c, 0.2 + i * 0.05, 0.23 + (i % 2) * 0.08 + i * 0.02, 0.04, gold, 0.012); }
      else {
        if (b && is(b, 'gentiane')) for (let i = 0; i < 15; i++) dot(c, Math.sin(i * 1.26 + 0.6) * (0.3 + (i % 3) * 0.07), Math.cos(i * 1.26 + 0.6) * (0.3 + (i % 3) * 0.07), 0.026, '#6fc48a', 0);
        for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.5; line(c, [0, 0, Math.sin(a) * 0.2, Math.cos(a) * 0.2], '#fff2b8', 0.03); dot(c, Math.sin(a) * 0.21, Math.cos(a) * 0.21, 0.04, gold, 0.012); }
      }
      break;
    case 'levres': { c.beginPath(); c.moveTo(-0.14, 0.1); c.bezierCurveTo(-0.6, -0.2, -0.45, -0.85, 0, -0.62); c.bezierCurveTo(0.45, -0.85, 0.6, -0.2, 0.14, 0.1); c.closePath(); ink(c, f); c.beginPath(); c.moveTo(-0.14, 0.05); c.bezierCurveTo(-0.85, 0.2, -0.72, 0.62, -0.36, 0.58); c.bezierCurveTo(-0.3, 0.98, 0.3, 0.98, 0.36, 0.58); c.bezierCurveTo(0.72, 0.62, 0.85, 0.2, 0.14, 0.05); c.closePath(); ink(c, light); for (const [x, y] of [[-0.12, 0.42], [0.1, 0.5], [0, 0.66]]) dot(c, x, y, 0.035, dark, 0); c.beginPath(); c.ellipse(0, 0.06, 0.16, 0.1, 0, 0, TAU); ink(c, dark, 0.02); if (b && is(b, 'basilic')) for (const s of [-1, 1]) { line(c, [s * 0.05, 0.06, s * 0.16, 0.5, s * 0.1, 0.86], '#fff2b8', 0.04); dot(c, s * 0.1, 0.88, 0.05, gold, 0.012); } else { line(c, [0, 0.02, 0.1, -0.3, 0.05, -0.5], '#fff2b8', 0.045); dot(c, 0.05, -0.52, 0.05, gold, 0.012); } break; }
    case 'orchidee': if (b && is(b, 'fantome')) {
      // L'orchidée fantôme : cinq pièces étroites, et un labelle qui finit en deux longues jambes torsadées.
      for (const a of [0, 1.05, -1.05, 1.95, -1.95]) spin(c, 0, -0.3, a, 1, () => { c.beginPath(); c.moveTo(-0.05, 0); c.bezierCurveTo(-0.16, -0.25, -0.1, -0.5, 0, -0.66); c.bezierCurveTo(0.1, -0.5, 0.16, -0.25, 0.05, 0); c.closePath(); ink(c, '#f2f6e6'); });
      for (const s of [-1, 1]) { const leg = [s * 0.1, 0, s * 0.2, 0.35, s * 0.62, 0.4, s * 0.45, 0.72, s * 0.3, 0.98]; line(c, leg, INK, 0.15); line(c, leg, '#fdfef4', 0.09); }
      c.beginPath(); c.moveTo(-0.12, -0.3); c.bezierCurveTo(-0.34, -0.05, -0.24, 0.22, 0, 0.24); c.bezierCurveTo(0.24, 0.22, 0.34, -0.05, 0.12, -0.3); c.closePath(); ink(c, '#fdfef4'); dot(c, 0, -0.26, 0.09, '#dfe8b0', 0.025); break;
    }
    if (b && is(b, 'paphiopedilum')) {
      // Sabot de Vénus : un grand sépale rayé dressé, deux pétales étroits à l'horizontale, et le sabot.
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.75, -0.25, -0.5, -0.95, 0, -1); c.bezierCurveTo(0.5, -0.95, 0.75, -0.25, 0, 0); ink(c, '#eef3cf'); for (const x of [-0.3, -0.15, 0, 0.15, 0.3]) line(c, [x * 0.3, -0.1, x * 1.1, -0.5, x * 0.7, -0.88], '#7d9a4a', 0.025);
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -0.08); c.bezierCurveTo(s * 0.4, -0.3, s * 0.8, -0.2, s * 1.0, 0.18); c.bezierCurveTo(s * 0.7, 0.16, s * 0.35, 0.16, 0, 0.1); c.closePath(); ink(c, f); }
      c.beginPath(); c.moveTo(-0.3, 0.08); c.bezierCurveTo(-0.46, 0.5, -0.3, 0.98, 0, 0.98); c.bezierCurveTo(0.3, 0.98, 0.46, 0.5, 0.3, 0.08); c.closePath(); ink(c, '#a8505a'); c.beginPath(); c.ellipse(0, 0.12, 0.3, 0.13, 0, 0, TAU); ink(c, '#5e2630', 0.035); dot(c, 0, 0.02, 0.12, '#f2e27a', 0.025); break;
    }
    { const lip = hex(col, -0.18); if (b && is(b, 'fantome')) for (const s of [-1, 1]) { line(c, [s * 0.1, 0.4, s * 0.12, 0.7, s * 0.5, 0.6, s * 0.42, 1.02], INK, 0.12); line(c, [s * 0.1, 0.4, s * 0.12, 0.7, s * 0.5, 0.6, s * 0.42, 1.02], f, 0.07); } if (n === 3) { for (const a of [0, 2.2, -2.2]) spin(c, 0, 0, a, 1, () => { c.beginPath(); c.moveTo(-0.3, 0); c.bezierCurveTo(-0.5, -0.5, -0.05, -0.55, 0, -1.05); c.bezierCurveTo(0.05, -0.55, 0.5, -0.5, 0.3, 0); ink(c, f); }); dot(c, 0, 0, 0.3, '#f6e8d8'); dot(c, -0.1, -0.05, 0.05, INK, 0); dot(c, 0.1, -0.05, 0.05, INK, 0); c.beginPath(); c.ellipse(0, 0.12, 0.13, 0.09, 0, 0, TAU); ink(c, '#e8b8a0', 0.02); break; }
      for (const a of [0, 2.35, -2.35]) spin(c, 0, 0, a, 1, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.32, -0.3, -0.26, -0.8, 0, -0.95); c.bezierCurveTo(0.26, -0.8, 0.32, -0.3, 0, 0); ink(c, light); });
      for (const s of [-1, 1]) spin(c, 0, 0, s * 1.25, 1, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.6, -0.2, -0.55, -0.9, 0, -0.95); c.bezierCurveTo(0.55, -0.9, 0.6, -0.2, 0, 0); ink(c, f); });
      c.beginPath(); c.moveTo(-0.1, 0); c.bezierCurveTo(-0.45, 0.2, -0.36, 0.72, 0, 0.62); c.bezierCurveTo(0.36, 0.72, 0.45, 0.2, 0.1, 0); c.closePath(); ink(c, lip); dot(c, 0, 0.28, 0.08, gold, 0); dot(c, 0, -0.02, 0.1, '#fff6d8', 0.02); break; }
    case 'griffe':
      if (n === 6) { petals(c, 6, 0.95, 0.42, f, 1.1); spin(c, 0, 0, 0, 1, () => { c.beginPath(); c.ellipse(0, -0.5, 0.2, 0.26, 0, 0, TAU); c.fillStyle = dark; c.fill(); c.beginPath(); c.ellipse(0, -0.5, 0.09, 0.14, 0, 0, TAU); c.fillStyle = gold; c.fill(); }); heart(0.1); break; }
      if (!n) { c.beginPath(); c.moveTo(-0.5, -0.72); c.bezierCurveTo(-0.1, -0.95, 0.35, -0.5, 0.3, 0.1); c.bezierCurveTo(0.26, 0.5, -0.1, 0.85, -0.62, 0.82); c.bezierCurveTo(-0.2, 0.55, -0.12, 0.2, -0.16, -0.1); c.bezierCurveTo(-0.2, -0.4, -0.34, -0.55, -0.5, -0.72); c.closePath(); ink(c, f); line(c, [-0.2, -0.66, 0.12, -0.3, 0.08, 0.2], light, 0.06); c.beginPath(); c.moveTo(0.05, -0.72); c.bezierCurveTo(0.5, -1.0, 0.85, -0.7, 0.72, -0.3); c.bezierCurveTo(0.6, -0.5, 0.35, -0.5, 0.2, -0.42); c.closePath(); ink(c, light); line(c, [-0.02, -0.74, -0.02, -1.0], '#6a4a7a', 0.09); break; }
      for (const [a, k] of [[-0.62, 0.8], [0.62, 0.8], [-1.75, 0.72], [1.75, 0.72], [Math.PI, 0.9]] as const) spin(c, 0, 0, a, k, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.62, -0.3, -0.5, -1.05, 0, -1.02); c.bezierCurveTo(0.5, -1.05, 0.62, -0.3, 0, 0); ink(c, Math.abs(a) > 3 ? light : f); if (Math.abs(a) > 1) { c.beginPath(); c.ellipse(0, -0.34, 0.2, 0.28, 0, 0, TAU); c.fillStyle = dark; c.fill(); } }); heart(0.1); break;
    case 'coupe': { const k = n || 14;
      if (b && is(b, 'opuntia', 'echinocactus')) {
        // Fleur de cactus : des pièces de soie larges et rondes, une foule d'étamines, un stigmate en étoile.
        const fine = is(b, 'echinocactus');
        for (const [m, r, w, t] of fine ? [[16, 0.95, 0.2, 0], [14, 0.76, 0.19, 0.2]] : [[8, 0.95, 0.5, 0], [6, 0.74, 0.46, 0.4]] as const) petals(c, m, r, w, r > 0.8 ? f : light, fine ? 0.9 : 1.35, t);
        for (let i = 0; i < 44; i++) { const a = i * 2.39996, q = 0.14 + 0.036 * Math.sqrt(i); line(c, [Math.sin(a) * 0.1, Math.cos(a) * 0.1, Math.sin(a) * q, Math.cos(a) * q], '#fff2b8', 0.014); dot(c, Math.sin(a) * q, Math.cos(a) * q, 0.03, gold, 0.01); }
        for (let i = 0; i < 7; i++) spin(c, 0, 0, i * 0.898, 1, () => { c.beginPath(); c.ellipse(0, -0.075, 0.03, 0.07, 0, 0, TAU); ink(c, '#8fcf5a', 0.018); });
        break;
      } if (k <= 5) { petals(c, k, 0.95, Math.min(0.85, 3.3 / k), f, 1.35); for (let i = 0; i < 22; i++) { const a = i * 2.4, q = 0.2 + (i % 3) * 0.06; line(c, [0, 0, Math.sin(a) * q, Math.cos(a) * q], gold, 0.022); dot(c, Math.sin(a) * q, Math.cos(a) * q, 0.034, gold, 0.012); } dot(c, 0, 0, 0.12, hex(leafCol, 0.35), 0.022); } else if (k <= 6) { for (const [x, a] of [[-0.36, -0.3], [0.36, 0.3]] as const) spin(c, x * 0.5, 0.75, a, 1, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.62, -0.35, -0.42, -1.2, 0, -1.55); c.bezierCurveTo(0.42, -1.2, 0.62, -0.35, 0, 0); const flame = b && is(b, 'semper'); ink(c, flame ? '#fff6ee' : dark); if (flame) for (const q of [-0.3, 0, 0.3]) line(c, [q * 0.4, -0.2, q * 1.2, -0.7, q * 0.6, -1.3], '#c8283a', 0.05); }); for (const x of [-0.24, 0.24]) line(c, b && is(b, 'safran') ? [x * 0.3, 0.1, x * 1.5, -0.95] : [x * 0.3, 0.1, x, -0.62], b && is(b, 'safran') ? '#e0382c' : gold, 0.06); if (b && is(b, 'safran')) line(c, [0, 0.1, 0.02, -1.0], '#e0382c', 0.06); for (const [x, a] of [[-0.2, -0.16], [0.2, 0.16]] as const) spin(c, x, 0.78, a, 1, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.55, -0.3, -0.42, -1.0, -0.04, -1.28); c.bezierCurveTo(0.42, -1.0, 0.55, -0.3, 0, 0); ink(c, f); line(c, [0, -0.2, 0, -0.9], light, 0.03); if (b && is(b, 'semper')) for (const q of [-0.26, -0.1, 0.1, 0.26]) line(c, [q * 0.4, -0.12, q * 1.3, -0.5, q * 0.7, -1.0], '#c8283a', 0.045); }); line(c, [0, 0.76, 0, 1.0], green, 0.09); } else { petals(c, k, 0.95, 0.22, f, 1.1); petals(c, k - 3, 0.66, 0.18, light, 1.1, 0.2); heart(0.22); } break; }
    case 'tube': { petals(c, n || 5, 0.62, Math.min(0.42, 1.5 / (n || 5)), f, 1.1); dot(c, 0, 0, 0.13, dark); break; }
    case 'pompon': if (n) { petals(c, n, 0.95, 0.2, f, 0.7); heart(0.12); } else { line(c, [0, 1.0, 0, 0.1], green, 0.05); for (const [col2, w] of [[INK, 0.075], ['', 0.04]] as const) for (let i = 0; i < 80; i++) { const a = i * 2.4, r = 0.45 + (i % 7) * 0.07; line(c, [0, 0.1, Math.sin(a) * r * 0.5, -0.1 - Math.cos(a) * r * 0.5, Math.sin(a) * r, 0.05 - Math.cos(a) * r], col2 || (i % 3 ? '#ffffff' : '#d8d2c4'), w); } dot(c, 0, 0.1, 0.09, '#8a6a48', 0.025); } break;
    case 'iris': for (const s of [-1, 1]) spin(c, 0, 0.05, s * 2.1, 1, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.5, -0.25, -0.5, -0.95, 0, -0.98); c.bezierCurveTo(0.5, -0.95, 0.5, -0.25, 0, 0); ink(c, f); line(c, [0, -0.1, 0, -0.55], gold, 0.09); }); for (const a of [-0.42, 0.42, 0]) spin(c, 0, 0.05, a, 1, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.45, -0.3, -0.36, -1.0, 0, -0.95); c.bezierCurveTo(0.36, -1.0, 0.45, -0.3, 0, 0); ink(c, light); }); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.42, 0.2, -0.45, 0.95, 0, 0.95); c.bezierCurveTo(0.45, 0.95, 0.42, 0.2, 0, 0); ink(c, f); line(c, [0, 0.08, 0, 0.5], gold, 0.1); break;
    default: petals(c, 5, 0.9, 0.35, f); heart();
  }
}
/** Le port : une fleur seule en grand, ou la fleur et la façon dont elles se rangent sur la tige. */
export function drawFlower(c: C, b: Botany, col: number, leafCol: number): void {
  const [form, n, port] = b.flower, green = hex(leafCol), f = hex(col), light = hex(col, 0.35), gold = '#f6c832';
  if (is(b, 'edelweiss')) {
    // L'étoile de feutre : des feuilles blanches inégales autour de petites têtes jaunes.
    for (let i = 0; i < 9; i++) spin(c, 0, 0, i * 0.698 + 0.1, i % 2 ? 0.78 : 0.96, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.26, -0.35, -0.16, -0.8, 0, -1); c.bezierCurveTo(0.16, -0.8, 0.26, -0.35, 0, 0); ink(c, '#f6f4ea', 0.035); for (let k = 0; k < 7; k++) line(c, [(k % 3 - 1) * 0.07, -0.3 - k * 0.08, (k % 3 - 1) * 0.07 + 0.03, -0.36 - k * 0.08], '#c4c0b0', 0.018); });
    for (let i = 0; i < 7; i++) { const a = i * 1.047, r = i ? 0.2 : 0; dot(c, Math.sin(a) * r, Math.cos(a) * r, 0.11, '#e8cf62', 0.022); dot(c, Math.sin(a) * r, Math.cos(a) * r, 0.045, '#b08a28', 0); }
    return;
  }
  if (is(b, 'osmonde', 'autruche')) {
    // Une fronde à part, brune et raide, qui ne porte que des spores.
    line(c, [0, 1.0, 0, -0.9], '#7a4a26', 0.05);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const y = 0.5 - i * 0.16, L = 0.42 - Math.abs(i - 3) * 0.045; line(c, [0, y, s * L, y - 0.14], '#7a4a26', 0.025); for (let k = 1; k < 5; k++) dot(c, s * L * k / 4, y - 0.14 * k / 4, 0.055, k % 2 ? '#a8642e' : '#c07c3c', 0.016); }
    return;
  }
  if (is(b, 'capillaire')) {
    // Une foliole vue de dessous : le bord se replie sur les spores.
    c.beginPath(); c.moveTo(0, 0.8); c.lineTo(-0.85, -0.3); c.bezierCurveTo(-0.6, -0.95, 0.6, -0.95, 0.85, -0.3); c.closePath(); ink(c, hex(leafCol, 0.28));
    for (const q of [-0.6, -0.3, 0, 0.3, 0.6]) line(c, [q * 0.2, 0.5, q, -0.45], hex(leafCol, -0.3), 0.022);
    for (const [x, y, a] of [[-0.62, -0.42, -0.75], [-0.23, -0.68, -0.22], [0.23, -0.68, 0.22], [0.62, -0.42, 0.75]]) spin(c, x, y, a, 1, () => { c.beginPath(); c.roundRect(-0.17, -0.09, 0.34, 0.18, 0.08); ink(c, '#a8642e', 0.025); });
    line(c, [0, 0.8, 0, 1.0], INK, 0.05); return;
  }
  if (is(b, 'platycerium')) {
    for (const s of [-1, 1]) { const horn = () => { c.beginPath(); c.moveTo(s * 0.05, 0.95); c.bezierCurveTo(s * 0.05, 0.3, s * 0.2, 0.1, s * 0.2, -0.85); c.lineTo(s * 0.42, -0.3); c.lineTo(s * 0.8, -0.7); c.bezierCurveTo(s * 0.7, 0.1, s * 0.4, 0.4, s * 0.25, 0.95); c.closePath(); }; horn(); ink(c, hex(leafCol, 0.28)); c.save(); horn(); c.clip(); c.fillStyle = '#9a5c2e'; c.fillRect(-1, -1, 2, 0.95); c.fillStyle = '#b8783c'; for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(Math.sin(i * 9.1) * 0.85, -0.55 + Math.sin(i * 5.7) * 0.45, 0.025, 0, TAU); c.fill(); } c.restore(); horn(); ink(c, null); }
    return;
  }
  if (form === 'spores') {
    // Le dessous d'une fronde, avec ses paquets de spores.
    c.beginPath(); c.moveTo(-0.5, 0.95); c.bezierCurveTo(-0.72, 0.1, -0.4, -0.7, 0, -0.95); c.bezierCurveTo(0.4, -0.7, 0.72, 0.1, 0.5, 0.95); c.closePath(); ink(c, hex(leafCol, 0.28)); line(c, [0, 0.95, 0, -0.85], hex(leafCol, -0.3), 0.045);
    const strips = /lignes/.test(b.flowerText);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 0.75 - i * 0.26, w = 0.5 - Math.max(0, i - 2) * 0.09; if (strips) line(c, [s * 0.08, y, s * w, y - 0.16], '#8a5428', 0.06); else { line(c, [0, y, s * w, y - 0.14], hex(leafCol, -0.3), 0.018); for (const q of [0.45, 0.85]) dot(c, s * w * q, y - 0.14 * q + 0.07, 0.062, '#b8702e', 0.02); } }
    return;
  }
  if (form === 'cone') {
    if (/figue/.test(b.flowerText)) { c.beginPath(); c.moveTo(0, -0.9); c.bezierCurveTo(0.15, -0.5, 0.85, -0.2, 0.72, 0.4); c.bezierCurveTo(0.6, 0.95, -0.6, 0.95, -0.72, 0.4); c.bezierCurveTo(-0.85, -0.2, -0.15, -0.5, 0, -0.9); ink(c, '#7a4a8a'); c.beginPath(); c.moveTo(0, -0.6); c.bezierCurveTo(0.12, -0.35, 0.66, -0.1, 0.56, 0.38); c.bezierCurveTo(0.46, 0.76, -0.46, 0.76, -0.56, 0.38); c.bezierCurveTo(-0.66, -0.1, -0.12, -0.35, 0, -0.6); ink(c, '#f6e4c8', 0.025); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 0.055 * Math.sqrt(i); line(c, [Math.sin(a) * r * 1.02, 0.25 + Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.7, 0.25 + Math.cos(a) * r * 0.6], '#d0485a', 0.035); } return; }
    if (/baies/.test(b.flowerText)) { line(c, [-0.7, 0.7, 0, 0.2, 0.6, -0.7], '#8a6040', 0.07); for (const [x, y, r] of [[-0.35, 0.2, 0.26], [0.2, -0.25, 0.28], [0.25, 0.42, 0.24]]) { dot(c, x, y, r, '#5a70a8', 0.035); dot(c, x - r * 0.3, y - r * 0.35, r * 0.22, 'rgba(255,255,255,.5)', 0); } return; }
    c.beginPath(); c.ellipse(0, 0, 0.42, 0.85, 0, 0, TAU); ink(c, f); for (let r = 0; r < 9; r++) for (let i = 0; i < 4; i++) { const y = -0.68 + r * 0.17, w = 0.4 * Math.sqrt(Math.max(0, 1 - y * y / 0.74)), x = (i - 1.5 + (r % 2) * 0.5) * 0.24; if (Math.abs(x) > w) continue; c.beginPath(); c.arc(x, y, 0.12, 0, Math.PI); ink(c, r % 2 ? f : light, 0.022); } line(c, [0, 0.85, 0, 1.0], '#8a6040', 0.09); return;
  }
  if (form === 'chaton') { for (const [x, a] of [[-0.35, -0.25], [0.35, 0.25]] as const) spin(c, x, 0.75, a, 1, () => { for (let i = 0; i < 12; i++) { const y = -i * 0.12; for (const q of [-1, 0, 1]) { c.beginPath(); c.ellipse(q * 0.11, y, 0.09, 0.075, 0, 0, TAU); ink(c, i % 2 ? '#d8b84a' : '#c09a3a', 0.02); } } }); line(c, [-0.8, 0.95, 0, 0.75, 0.8, 0.95], '#8a6040', 0.08); return; }
  if (form === 'spathe') {
    c.beginPath(); c.moveTo(0, 0.7); c.bezierCurveTo(-1.05, 0.45, -0.75, -0.75, 0, -0.98); c.bezierCurveTo(0.75, -0.75, 1.05, 0.45, 0, 0.7); ink(c, f); line(c, [0, 0.55, -0.1, 0, 0, -0.75], light, 0.03);
    c.beginPath(); c.roundRect(-0.12, -0.5, 0.24, 1.05, 0.12); ink(c, '#f4dc84'); for (let i = 0; i < 24; i++) dot(c, -0.07 + (i % 3) * 0.07, -0.42 + Math.floor(i / 3) * 0.12, 0.02, '#b88a28', 0); line(c, [0, 0.7, 0, 1.0], green, 0.09); return;
  }
  if (form === 'bractees') {
    if (n === 3 && port === 'grappe') { for (const a of [0, 2.1, -2.1]) spin(c, 0, 0.1, a, 1, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.62, -0.2, -0.5, -0.85, 0, -0.95); c.bezierCurveTo(0.5, -0.85, 0.62, -0.2, 0, 0); ink(c, f); line(c, [0, 0, 0, -0.75], light, 0.022); line(c, [0, 0, 0.08, -0.38], '#f4ecd8', 0.075); dot(c, 0.09, -0.44, 0.085, '#fffaf0', 0.02); }); return; }
    if (n === 3) { line(c, [-0.35, 1.0, -0.4, 0.4, -0.3, 0.15], green, 0.1); c.beginPath(); c.moveTo(-0.45, 0.25); c.bezierCurveTo(-0.1, -0.05, 0.5, 0.05, 0.95, 0.12); c.bezierCurveTo(0.5, 0.35, 0, 0.45, -0.45, 0.25); ink(c, green); for (const [a, k] of [[-0.35, 1], [0.05, 1.05], [0.5, 0.9]] as const) spin(c, -0.05, 0.12, a, k, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.24, -0.4, -0.1, -0.8, 0, -1.0); c.bezierCurveTo(0.14, -0.7, 0.2, -0.3, 0, 0); ink(c, f); }); spin(c, 0, 0.1, 0.95, 1, () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(-0.1, -0.6); c.lineTo(0, -0.85); c.lineTo(0.1, -0.6); c.closePath(); ink(c, '#3a4ab8'); }); return; }
    if (port === 'epi') { line(c, [0, -1.0, 0.05, 0, 0, 0.9], '#c83028', 0.06); for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; spin(c, 0, -0.75 + i * 0.29, s * 1.15, 1 - i * 0.07, () => { c.beginPath(); c.moveTo(-0.16, 0); c.bezierCurveTo(-0.24, -0.4, -0.1, -0.7, s * 0.12, -0.85); c.bezierCurveTo(0.16, -0.5, 0.22, -0.2, 0.14, 0); c.closePath(); ink(c, f); c.beginPath(); c.moveTo(-0.08, -0.58); c.lineTo(s * 0.12, -0.85); c.lineTo(0.13, -0.5); c.closePath(); c.fillStyle = gold; c.fill(); }); } return; }
    for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(0, 0.6 - i * 0.14, 0.42 - i * 0.035, 0.13, 0, 0, TAU); ink(c, i % 2 ? green : hex(leafCol, 0.3), 0.028); } for (const [x, y] of [[-0.3, 0.1], [0.3, -0.05], [0, -0.55]]) spin(c, x, y, x, 0.24, () => floret(c, 'levres', 3, col, leafCol)); return;
  }
  if (port === 'seule') { spin(c, 0, 0, 0, 0.95, () => floret(c, form, n, col, leafCol, b)); return; }
  // La fleur en grand, et à côté son port : épi, grappe, ombelle ou boule.
  const small = (x: number, y: number, k: number, a = 0) => spin(c, x, y, a, k, () => floret(c, form, n, col, leafCol, b));
  const tiny = (x: number, y: number, r = 0.06) => dot(c, x, y, r, f, 0.02);
  c.save(); c.translate(0.52, 0.05);
  // Muguet, freesia : toutes les fleurs regardent du même côté.
  if (is(b, 'muguet', 'freesia')) { line(c, [-0.15, 0.95, -0.2, -0.6, 0.3, -0.8], green, 0.045); for (let i = 0; i < 7; i++) { const y = 0.3 - i * 0.17, x = -0.14 + Math.pow(i / 6, 3) * 0.24; line(c, [x, y - 0.06, x + 0.2, y], green, 0.025); tiny(x + 0.23, y + 0.03, 0.07); } }
  // Le dendrobium fleurit sur ses vieilles cannes : deux ou trois fleurs à chaque nœud.
  else if (is(b, 'dendrobium')) {
    line(c, [0, 0.95, -0.06, 0, 0.12, -0.9], INK, 0.15); line(c, [0, 0.95, -0.06, 0, 0.12, -0.9], green, 0.1);
    for (let i = 0; i < 5; i++) { const y = 0.66 - i * 0.34, x = 0.05 * Math.sin(i) - 0.02 + i * 0.015; line(c, [x - 0.06, y, x + 0.06, y - 0.01], INK, 0.025); if (i) for (const [u, v] of i % 2 ? [[0.17, -0.07], [0.25, 0.07]] : [[-0.17, -0.09], [-0.26, 0.03], [-0.15, 0.1]]) { line(c, [x, y, x + u, y + v], green, 0.022); tiny(x + u, y + v, 0.075); } }
  } else if (is(b, 'buis')) {
    // Ses touffes n'ont pas de queue : elles se serrent au pied des feuilles, deux par deux.
    line(c, [0, 0.95, 0, -0.85], '#8a7a4a', 0.05);
    for (let i = 0; i < 4; i++) { const y = 0.6 - i * 0.42; for (const s of [-1, 1]) { spin(c, s * 0.05, y, s * 1.0, 0.36, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.5, -0.4, -0.4, -1, 0, -1.05); c.bezierCurveTo(0.4, -1, 0.5, -0.4, 0, 0); ink(c, green, 0.06); }); for (const [u, v] of [[0.05, 0.01], [0.11, 0.03], [0.08, -0.05]]) dot(c, s * u, y + v, 0.045, '#e6e08a', 0.016); } }
  } else if (is(b, 'myosotis')) {
    // La crosse qui se déroule : fleurs ouvertes en bas, boutons serrés au creux.
    const p = (t: number) => { const a = t * 6, r = 0.4 * (1 - 0.78 * t); return [0.02 - Math.cos(a) * r, -0.42 - Math.sin(a) * r] as const; };
    line(c, [-0.3, 0.95, -0.4, 0.2, ...p(0)], green, 0.045);
    for (let i = 0; i < 30; i++) line(c, [...p(i / 30), ...p((i + 1) / 30)], green, 0.04);
    for (let i = 0; i < 14; i++) { const t = i / 13, [x, y] = p(t), [u, v] = p(1), l = Math.hypot(x - u, y - v) || 1, o = i < 8 ? 0.08 : 0.02; tiny(x + ((x - u) / l) * o, y + ((y - v) / l) * o, 0.088 - t * 0.05); }
  } else PORTS[port](c, green, tiny);
  c.restore();
  small(-0.4, -0.12, 0.56);
}
const PORTS: Record<Exclude<Bloom, 'seule'>, (c: C, green: string, tiny: (x: number, y: number, r?: number) => void) => void> = {
  epi: (c, green, tiny) => { line(c, [0, 0.95, 0, -0.85], green, 0.045); for (let i = 0; i < 11; i++) { const y = -0.85 + i * 0.105, w = 0.05 + i * 0.008; tiny(-w, y); tiny(w, y); } },
  grappe: (c, green, tiny) => { line(c, [0, 0.95, 0, -0.8], green, 0.045); tiny(0, -0.85); for (let i = 0; i < 6; i++) { const y = -0.6 + i * 0.2; for (const s of [-1, 1]) { line(c, [0, y + 0.08, s * 0.2, y], green, 0.025); tiny(s * 0.23, y, 0.065); } } },
  ombelle: (c, green, tiny) => { line(c, [0, 0.95, 0, 0.1], green, 0.045); for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2, x = Math.sin(a) * 0.42, y = 0.1 - Math.cos(a) * 0.72; line(c, [0, 0.1, x, y], green, 0.025); tiny(x, y, 0.075); } },
  boule: (c, green, tiny) => { line(c, [0, 0.95, 0, -0.2], green, 0.045); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.075 * Math.sqrt(21 - i); tiny(Math.sin(a) * r, -0.35 + Math.cos(a) * r, 0.075); } },
};

// ---------- la graine ----------

/** Une graine seule, pointe en haut, dans un rayon d'environ 1. */
function kernel(c: C, w: number, h: number, col: number): void {
  c.beginPath(); c.moveTo(0, -h); c.bezierCurveTo(w * 1.15, -h * 0.55, w * 1.15, h, 0, h); c.bezierCurveTo(-w * 1.15, h, -w * 1.15, -h * 0.55, 0, -h); c.closePath(); ink(c, hex(col));
  c.beginPath(); c.ellipse(-w * 0.34, 0, w * 0.13, h * 0.38, 0.12, 0, TAU); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill();
}
function roots(c: C, y: number): void { for (const x of [-0.26, -0.09, 0.09, 0.26]) line(c, [x * 0.6, y, x * 1.2, y + 0.2, x * 1.1, y + 0.42], '#b8946a', 0.045); }
export function drawSeed(c: C, s: Seed, leafCol: number): void {
  const col = s.color, green = hex(leafCol), light = hex(col, 0.4);
  const put = (list: readonly (readonly [number, number, number, number])[], fn: () => void) => list.forEach(([x, y, a, k]) => spin(c, x, y, a, k, fn));
  switch (s.shape) {
    case 'poudre': case 'spore': {
      // Une pincée de poussière, et un seul grain vu dans un verre grossissant.
      for (let i = 0; i < 150; i++) { const a = i * 2.4, r = 0.062 * Math.sqrt(i); dot(c, -0.22 + Math.sin(a) * r, 0.34 + Math.cos(a) * r * 0.55, 0.016 + (i % 3) * 0.006, i % 4 ? hex(col) : hex(col, -0.35), 0); }
      dot(c, 0.36, -0.36, 0.46, '#fffdf4', 0.045); line(c, [0.02, -0.04, -0.12, 0.2], INK, 0.03);
      if (s.shape === 'spore') { spin(c, 0.36, -0.36, 0.3, 0.27, () => { c.beginPath(); c.ellipse(0, 0, 0.9, 0.72, 0, 0, TAU); ink(c, hex(col), 0.1); line(c, [-0.55, 0, 0, 0.2, 0.55, 0], hex(col, -0.4), 0.09); for (let i = 0; i < 9; i++) dot(c, Math.sin(i * 2.1) * 0.55, Math.cos(i * 1.7) * 0.42, 0.06, light, 0); }); }
      else if (s.wake === 'mycelium') spin(c, 0.36, -0.36, 0.6, 0.36, () => { c.beginPath(); c.moveTo(0, -1.05); c.bezierCurveTo(0.42, -0.4, 0.42, 0.4, 0, 1.05); c.bezierCurveTo(-0.42, 0.4, -0.42, -0.4, 0, -1.05); ink(c, hex(col, 0.35), 0.06); for (const x of [-0.12, 0.12]) line(c, [x * 0.4, -0.8, x * 2, 0, x * 0.4, 0.8], hex(col, -0.4), 0.04); dot(c, 0, 0, 0.2, hex(col, -0.35), 0.05); });
      else spin(c, 0.36, -0.36, 0.5, 0.36, () => kernel(c, 0.5, 0.8, col));
      break;
    }
    case 'grain': put([[-0.42, -0.28, 0.4, 1], [0.38, -0.36, -0.5, 1], [0, 0.12, 0.2, 1.15], [-0.46, 0.52, -0.8, 1], [0.46, 0.5, 0.9, 1]], () => kernel(c, 0.24, 0.24, col)); break;
    case 'ovale': put([[-0.42, -0.2, -0.5, 1], [0.4, -0.3, 0.6, 1], [0.02, 0.42, 1.5, 1.1]], () => kernel(c, 0.24, 0.42, col)); break;
    case 'plate': put([[-0.42, -0.2, -0.5, 1], [0.4, -0.3, 0.6, 1], [0.02, 0.42, 1.5, 1.1]], () => { c.beginPath(); c.moveTo(0, 0.42); c.bezierCurveTo(-0.5, 0.2, -0.5, -0.36, -0.1, -0.4); c.bezierCurveTo(0.42, -0.42, 0.52, 0.1, 0, 0.42); ink(c, hex(col, 0.18)); c.beginPath(); c.ellipse(-0.02, -0.02, 0.17, 0.24, 0.2, 0, TAU); ink(c, hex(col, -0.15), 0.02); }); break;
    case 'raye': put([[-0.46, 0.05, -0.35, 1], [0.44, -0.1, 0.4, 1], [0, 0.2, 0.05, 1.1]], () => { kernel(c, 0.3, 0.66, col); for (const x of [-0.17, 0, 0.17]) line(c, [x * 0.3, -0.5, x * 1.2, 0, x * 0.9, 0.52], '#f2ead8', 0.05); }); break;
    case 'croissant': put([[-0.4, -0.28, 0.2, 1], [0.42, -0.1, 2.4, 1], [-0.08, 0.5, 4.2, 1]], () => { c.beginPath(); c.moveTo(-0.34, 0.2); c.bezierCurveTo(-0.34, -0.42, 0.34, -0.42, 0.34, 0.2); c.bezierCurveTo(0.2, -0.08, -0.2, -0.08, -0.34, 0.2); c.closePath(); ink(c, hex(col)); for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) line(c, [Math.sin(a) * 0.24, -0.02 - Math.cos(a) * 0.2, Math.sin(a) * 0.36, -0.02 - Math.cos(a) * 0.32], INK, 0.028); }); break;
    case 'aiguille': put([[-0.5, 0, -0.35, 1], [-0.16, 0.1, 0.1, 1], [0.18, -0.06, 0.45, 1], [0.5, 0.1, 0.12, 1]], () => { kernel(c, 0.07, 0.62, col); }); break;
    case 'aile': put([[-0.4, -0.2, -0.3, 1], [0.42, 0.1, 0.5, 1]], () => { c.beginPath(); c.moveTo(0, 0.5); c.bezierCurveTo(-0.52, 0.3, -0.42, -0.85, 0.05, -0.8); c.bezierCurveTo(0.5, -0.7, 0.44, 0.3, 0, 0.5); ink(c, '#f4e2bc'); for (const x of [-0.2, 0, 0.2]) line(c, [x * 0.4, 0.2, x * 1.1, -0.3, x * 1.2, -0.62], 'rgba(120,80,40,.5)', 0.02); spin(c, 0, 0.26, 0, 1, () => kernel(c, 0.18, 0.26, col)); }); break;
    case 'helice': for (const e of [-1, 1]) { c.save(); c.scale(e, 1); c.beginPath(); c.moveTo(0.06, -0.2); c.bezierCurveTo(0.4, -0.75, 1.0, -0.5, 0.98, 0.1); c.bezierCurveTo(0.95, 0.5, 0.6, 0.35, 0.2, 0.18); c.closePath(); ink(c, '#f0b88c'); for (let i = 0; i < 5; i++) line(c, [0.24, 0, 0.5, -0.2 + i * 0.06, 0.74 + i * 0.04, -0.34 + i * 0.15], 'rgba(130,60,40,.5)', 0.02); spin(c, 0.17, 0.02, 0.4, 1, () => kernel(c, 0.18, 0.24, col)); c.restore(); } line(c, [0, 0.05, 0, 0.75], '#8a5a3c', 0.06); break;
    case 'aigrette': put([[-0.34, 0.1, -0.35, 1], [0.38, 0.2, 0.4, 0.9]], () => { for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 1.9; line(c, [0, 0.1, Math.sin(a) * 0.3, -0.36, Math.sin(a) * 0.62, 0.02 - Math.cos(a) * 0.98], i % 2 ? '#cfc8ba' : '#f8f4e8', 0.035); if (/chaque bout/.test(s.text)) line(c, [0, 0.62, Math.sin(a) * 0.3, 0.8, Math.sin(a) * 0.5, 0.6 + Math.cos(a) * 0.42], i % 2 ? '#cfc8ba' : '#f8f4e8', 0.03); } spin(c, 0, 0.36, Math.PI, 1, () => kernel(c, 0.13, 0.32, col)); }); break;
    case 'noyau': kernel(c, 0.66, 0.78, col); for (const x of [-0.34, 0, 0.34]) line(c, [x * 0.5, -0.5, x * 1.3, 0, x * 0.9, 0.52], hex(col, -0.35), 0.03); break;
    case 'houppe': put([[-0.36, -0.22, -0.3, 1], [0.4, 0.2, 0.35, 1]], () => { for (let i = 0; i < 13; i++) { const a = (i / 12 - 0.5) * 2.3; line(c, [0, -0.08, Math.sin(a) * 0.3, -0.12 - Math.cos(a) * 0.28, Math.sin(a) * 0.4, -0.1 - Math.cos(a) * 0.46], i % 2 ? hex(col) : light, 0.055); } dot(c, 0, 0.16, 0.27, '#2a221e', 0.04); dot(c, -0.09, 0.06, 0.06, 'rgba(255,255,255,.45)', 0); }); break;
    case 'arille': dot(c, 0, 0.08, 0.78, hex(col), 0.04); dot(c, -0.34, -0.3, 0.12, 'rgba(255,255,255,.5)', 0); c.beginPath(); c.ellipse(0.12, 0.12, 0.46, 0.5, 0, 0, TAU); ink(c, light); spin(c, 0.12, 0.14, 0.3, 1, () => kernel(c, 0.27, 0.38, 0x3a2a24)); break;
    case 'bulbe': roots(c, 0.62); c.beginPath(); c.moveTo(0, -0.75); c.bezierCurveTo(0.12, -0.35, 0.72, -0.2, 0.62, 0.28); c.bezierCurveTo(0.54, 0.74, -0.54, 0.74, -0.62, 0.28); c.bezierCurveTo(-0.72, -0.2, -0.12, -0.35, 0, -0.75); ink(c, hex(col)); for (const x of [-0.7, -0.3, 0.1, 0.5]) line(c, [0, -0.6, x * 0.9, -0.1, x * 0.6, 0.56], hex(col, -0.35), 0.026); line(c, [0, -0.72, 0.02, -0.95], green, 0.12); break;
    case 'rejet': roots(c, 0.36); for (const [a, k] of [[-1.25, 0.8], [1.25, 0.8], [-0.7, 0.95], [0.7, 0.95], [0, 1.05]] as const) spin(c, 0, 0.42, a, k, () => { c.beginPath(); c.moveTo(-0.1, 0); c.bezierCurveTo(-0.26, -0.4, -0.14, -0.85, 0, -1.1); c.bezierCurveTo(0.14, -0.85, 0.26, -0.4, 0.1, 0); c.closePath(); ink(c, hex(col)); line(c, [0, -0.1, 0, -0.85], light, 0.03); }); break;
    case 'racine': c.beginPath(); c.roundRect(-0.85, -0.02, 1.6, 0.36, 0.17); ink(c, hex(col)); for (const x of [-0.6, -0.3, 0, 0.3, 0.56]) { line(c, [x, 0, x + 0.03, 0.32], hex(col, -0.35), 0.03); line(c, [x, 0.32, x - 0.06, 0.55, x + 0.04, 0.8], '#b8946a', 0.04); } for (const [x, k] of [[-0.42, 0.7], [0.5, 1]] as const) spin(c, x, 0.02, 0.1, k, () => { c.beginPath(); c.moveTo(-0.12, 0); c.bezierCurveTo(-0.16, -0.4, -0.04, -0.7, 0.04, -0.86); c.bezierCurveTo(0.14, -0.6, 0.18, -0.3, 0.12, 0); c.closePath(); ink(c, green); }); break;
    default: c.save(); c.translate(0, 0.12); c.scale(0.86, 0.86); line(c, [0.08, 0.98, -0.02, 0.2, 0, -0.55], INK, 0.17); line(c, [0.08, 0.98, -0.02, 0.2, 0, -0.55], hex(col, -0.25), 0.11); for (const [y, a, k] of [[0.3, -1.05, 0.72], [0.06, 1.05, 0.8], [-0.3, -0.85, 0.72], [-0.5, 0.35, 0.72]] as const) spin(c, 0, y, a, k, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.36, -0.3, -0.26, -0.8, 0, -1); c.bezierCurveTo(0.26, -0.8, 0.36, -0.3, 0, 0); ink(c, hex(col)); line(c, [0, -0.06, 0, -0.8], light, 0.03); }); line(c, [-0.02, 1.02, 0.2, 0.94], INK, 0.045); c.restore();
  }
}

/** La vraie couleur de la fleur, quand la teinte de l'espèce dans la serre est celle de son fruit, de son piège ou de sa feuille. */
const BLOOM: Record<string, number> = { olivier: 0xfbf6e0, citronnier: 0xfdfaf0, myrtille: 0xf2b8b8, cephalotus: 0xf4efd8, heliamphora: 0xfbe6ea, erable: 0x9a2f4a, nepenthes: 0x9a6a3a };

/** Une planche prête à poser dans la page : la feuille ou la fleur d'une espèce. */
const cache = new Map<string, HTMLCanvasElement>();
export type Part = 'feuille' | 'fleur' | 'graine' | 'dessous';
export function plate(id: string, part: Part, size = 260): HTMLCanvasElement {
  const key = `${id}:${part}:${size}`, old = cache.get(key);
  if (old) return old;
  const el = document.createElement('canvas'), sp = SPECIES_BY_ID[id];
  el.width = el.height = size;
  const c = el.getContext('2d')!;
  c.translate(size / 2, size / 2); c.scale(size * 0.45, size * 0.45);
  if (part === 'graine') drawSeed(c, SEEDS[id], sp.leaf);
  else if (part === 'dessous') drawLeaf(c, BOTANY[id], UNDER[id]?.color ?? sp.leaf);
  else if (part === 'feuille') drawLeaf(c, BOTANY[id], sp.leaf); else drawFlower(c, BOTANY[id], BLOOM[id] ?? sp.flower, sp.leaf);
  if (cache.size > 90) cache.clear();
  cache.set(key, el);
  return el;
}
/** Remplace les `<span data-plate="espèce:partie">` d'un morceau de page par leur dessin. */
export function fillPlates(root: ParentNode): void {
  for (const n of root.querySelectorAll<HTMLElement>('[data-plate]')) {
    if (n.firstElementChild) continue;
    const [id, part] = n.dataset.plate!.split(':'), src = plate(id, part as Part), el = document.createElement('canvas');
    el.width = src.width; el.height = src.height; el.getContext('2d')!.drawImage(src, 0, 0);
    n.append(el);
  }
}
