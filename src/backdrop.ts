/** Les fonds peints et les outils de dessin partagés par les jeux de geste (cueillette, bouture, croisement). */
export const INK = '#2b2118';
const TAU = Math.PI * 2;
export const TITLE = "Lilita, system-ui, sans-serif";

export interface Field { w: number; h: number; top: number; bot: number }
/** Le jeu occupe tout l'écran, mais l'action reste entre le titre et la consigne : `h` est la hauteur jouable. */
export function fit(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): Field {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 390, full = canvas.clientHeight || 844;
  const top = Math.min(118, full * 0.15), bot = Math.min(150, full * 0.19);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(full * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, top * dpr);
  return { w, h: full - top - bot, top, bot };
}

/** Un aléa stable : le décor ne tremble pas d'une image à l'autre. */
const seeded = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); };

function cloud(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.fillStyle = '#fff';
  c.beginPath();
  for (const [dx, dy, r] of [[-34, 4, 17], [-12, -8, 24], [16, -4, 20], [36, 5, 14]]) { c.moveTo(x + (dx + r) * s, y + dy * s); c.arc(x + dx * s, y + dy * s, r * s, 0, TAU); }
  c.rect(x - 40 * s, y + 4 * s, 82 * s, 15 * s);
  c.fill();
}
function hill(c: CanvasRenderingContext2D, w: number, y: number, amp: number, k: number, bottom: number, fill: string): void {
  c.beginPath();
  c.moveTo(-8, bottom);
  for (let x = -8; x <= w + 8; x += 8) c.lineTo(x, y + Math.sin(x / 70 + k) * amp + Math.sin(x / 31 + k * 2) * amp * 0.3);
  c.lineTo(w + 8, bottom);
  c.fillStyle = fill; c.fill();
  c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
}
function tree(c: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string): void {
  c.lineWidth = 2.5; c.strokeStyle = INK; c.lineJoin = 'round';
  c.fillStyle = '#8a5a3a'; c.fillRect(x - 4 * s, y - 16 * s, 8 * s, 18 * s); c.strokeRect(x - 4 * s, y - 16 * s, 8 * s, 18 * s);
  for (let k = 0; k < 3; k++) {
    const by = y - (12 + k * 24) * s, r = (30 - k * 7) * s;
    c.beginPath(); c.moveTo(x - r, by); c.lineTo(x, by - 38 * s); c.lineTo(x + r, by); c.closePath();
    c.fillStyle = fill; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x, by - 38 * s); c.lineTo(x + r, by); c.lineTo(x + r * 0.15, by); c.closePath();
    c.fillStyle = 'rgba(20, 50, 60, 0.16)'; c.fill();
  }
}
const sky = (c: CanvasRenderingContext2D, w: number, y0: number, y1: number) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#6fc3e6'); g.addColorStop(1, '#dff3ea');
  c.fillStyle = g; c.fillRect(0, y0, w, y1 - y0);
};

/** Peint une fois sur un canevas à part, puis recollé à chaque image. */
export class Backdrop {
  private img = document.createElement('canvas');
  constructor(private f: Field, paint: (c: CanvasRenderingContext2D, f: Field) => void) {
    const k = Math.min(2, window.devicePixelRatio || 1), full = f.h + f.top + f.bot;
    this.img.width = Math.round(f.w * k); this.img.height = Math.round(full * k);
    const c = this.img.getContext('2d')!;
    c.setTransform(k, 0, 0, k, 0, f.top * k);
    paint(c, f);
  }
  draw(c: CanvasRenderingContext2D): void { c.drawImage(this.img, 0, -this.f.top, this.f.w, this.f.h + this.f.top + this.f.bot); }
}

/** La clairière où l'on cueille. `dig` montre la terre en coupe, pour l'arrachage. */
export const meadow = (ground: number, dig: boolean) => (c: CanvasRenderingContext2D, f: Field): void => {
  const { w } = f, y0 = -f.top, y1 = f.h + f.bot;
  sky(c, w, y0, ground);
  c.fillStyle = '#fff2b8'; c.beginPath(); c.arc(w * 0.82, y0 + f.top + 34, 58, 0, TAU); c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1;
  c.fillStyle = '#ffd95c'; c.beginPath(); c.arc(w * 0.82, y0 + f.top + 34, 36, 0, TAU); c.fill();
  cloud(c, w * 0.2, y0 + f.top + 30, 0.9); cloud(c, w * 0.62, y0 + f.top + 96, 0.65);
  hill(c, w, ground - 120, 18, 1, ground, '#a9d9b4');
  hill(c, w, ground - 74, 14, 3.4, ground, '#8ecb8d');
  for (const [x, dy, s, col] of [[0.06, -34, 1.25, '#3f9272'], [0.2, -48, 0.85, '#4fa67c'], [0.83, -44, 0.95, '#4fa67c'], [0.97, -28, 1.4, '#3f9272']] as const) tree(c, w * x, ground + dy, s, col);
  if (dig) {
    const g = c.createLinearGradient(0, ground, 0, y1);
    g.addColorStop(0, '#a8734a'); g.addColorStop(1, '#6b442c');
    c.fillStyle = g; c.fillRect(0, ground, w, y1 - ground);
    for (let k = 0; k < 26; k++) {
      const x = seeded(k) * w, y = ground + 34 + seeded(k + 50) * (y1 - ground - 44), r = 4 + seeded(k + 90) * 9;
      c.beginPath(); c.ellipse(x, y, r * 1.25, r, seeded(k + 7) * 3, 0, TAU);
      c.fillStyle = k % 3 ? 'rgba(60, 34, 20, 0.28)' : '#cdb79c'; c.fill();
      if (!(k % 3)) { c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
    }
    // Un ver de terre, parce qu'il y en a toujours un.
    c.lineCap = 'round';
    for (const [lw, col] of [[11, INK], [7, '#f19a9a']] as const) { c.beginPath(); c.moveTo(w * 0.76, ground + 78); c.quadraticCurveTo(w * 0.81, ground + 58, w * 0.85, ground + 80); c.quadraticCurveTo(w * 0.88, ground + 96, w * 0.93, ground + 78); c.lineWidth = lw; c.strokeStyle = col; c.stroke(); }
  } else {
    const g = c.createLinearGradient(0, ground, 0, y1);
    g.addColorStop(0, '#8fd06f'); g.addColorStop(1, '#5fa552');
    c.fillStyle = g; c.fillRect(0, ground, w, y1 - ground);
  }
  // La frange d'herbe et quelques fleurs.
  c.beginPath(); c.moveTo(0, ground + 12);
  for (let x = 0; x <= w; x += 9) { const t = seeded(x + 3); c.lineTo(x, ground + 3 - t * 5); c.lineTo(x + 4.5, ground - 9 - t * 9); }
  c.lineTo(w, ground + 12); c.closePath();
  c.fillStyle = '#7cc45c'; c.fill(); c.lineWidth = 2.5; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke();
  c.fillStyle = dig ? '#7cc45c' : '#8fd06f'; c.fillRect(0, ground + 3, w, 10);
  if (!dig) for (let k = 0; k < 13; k++) {
    const x = seeded(k + 200) * w, y = ground + 26 + seeded(k + 300) * (y1 - ground - 40);
    for (let p = 0; p < 5; p++) { c.beginPath(); c.arc(x + Math.cos((p / 5) * TAU) * 4.5, y + Math.sin((p / 5) * TAU) * 4.5, 4, 0, TAU); c.fillStyle = k % 2 ? '#fff' : '#ffb3c7'; c.fill(); }
    c.beginPath(); c.arc(x, y, 3.5, 0, TAU); c.fillStyle = '#ffd95c'; c.fill();
  }
};

/** L'établi devant la verrière : le fond des gestes qu'on fait chez soi. */
export const bench = (table: number) => (c: CanvasRenderingContext2D, f: Field): void => {
  const { w } = f, y0 = -f.top, y1 = f.h + f.bot;
  sky(c, w, y0, table);
  cloud(c, w * 0.24, y0 + f.top + 60, 0.95); cloud(c, w * 0.8, y0 + f.top + 130, 0.7);
  hill(c, w, table - 130, 18, 0.6, table, '#b5dfbf');
  hill(c, w, table - 78, 14, 2.9, table, '#97d08f');
  c.fillStyle = 'rgba(255, 252, 240, 0.34)'; c.fillRect(0, y0, w, table - y0);
  c.fillStyle = '#fdf8ea'; c.strokeStyle = INK; c.lineWidth = 2.5;
  for (const x of [w * 0.06, w * 0.94]) { c.fillRect(x - 7, y0 - 5, 14, table - y0 + 8); c.strokeRect(x - 7, y0 - 5, 14, table - y0 + 8); }
  const yb = y0 + (table - y0) * 0.36;
  c.fillRect(-5, yb - 6, w + 10, 12); c.strokeRect(-5, yb - 6, w + 10, 12);
  c.fillStyle = '#e2a868'; c.fillRect(0, table, w, y1 - table);
  c.fillStyle = '#f2c48a'; c.fillRect(0, table, w, 16);
  c.fillStyle = INK; c.fillRect(0, table - 1.5, w, 3); c.fillRect(0, table + 16, w, 2.5);
  c.strokeStyle = 'rgba(90, 45, 15, 0.28)'; c.lineWidth = 2;
  for (let y = table + 62; y < y1; y += 46) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
};

/** Un mot dessiné comme les titres du jeu : blanc cerné d'encre, ou coloré cerné de blanc. */
export function word(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = '#fff', align: CanvasTextAlign = 'center'): void {
  c.font = `400 ${size}px ${TITLE}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = Math.max(4, size * 0.26);
  c.strokeText(s, x, y); c.strokeText(s, x, y + size * 0.08);
  c.fillStyle = color;
  c.fillText(s, x, y);
}

/** Une jauge arrondie, couchée. `mark` pose un repère. */
export function gauge(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, color: string, mark = 0): void {
  const r = h / 2, part = Math.max(0, Math.min(1, k)) * (w - 6);
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = '#5a3b26'; c.fill();
  if (part > 2) { c.beginPath(); c.roundRect(x + 3, y + 3, Math.max(part, h - 6), h - 6, r - 3); c.fillStyle = color; c.fill(); c.beginPath(); c.roundRect(x + 7, y + 5, Math.max(2, part - 8), 3, 1.5); c.fillStyle = 'rgba(255, 255, 255, 0.45)'; c.fill(); }
  c.beginPath(); c.roundRect(x, y, w, h, r); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  if (mark) { c.fillStyle = '#fff'; c.fillRect(x + w * mark - 1.5, y + 2, 3, h - 4); }
}

/** Une feuille ou un pétale : un corps, une face dans l'ombre, une nervure, un trait. */
export function leaf(c: CanvasRenderingContext2D, len: number, wide: number, color: string, vein = 'rgba(30, 50, 20, 0.45)'): void {
  const body = () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.25, -wide, len * 0.8, -wide * 0.9, len, 0); c.bezierCurveTo(len * 0.8, wide * 0.9, len * 0.25, wide, 0, 0); };
  body(); c.fillStyle = color; c.fill();
  c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0); c.bezierCurveTo(len * 0.8, wide * 0.9, len * 0.25, wide, 0, 0); c.fillStyle = 'rgba(40, 20, 60, 0.14)'; c.fill();
  c.beginPath(); c.moveTo(len * 0.08, 0); c.lineTo(len * 0.86, 0); c.lineWidth = 1.8; c.strokeStyle = vein; c.stroke();
  body(); c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke();
}
