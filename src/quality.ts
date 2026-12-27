/** Niveau de détail : choisi par le joueur, ou ajusté tout seul d'après la fluidité mesurée. */
export type QualityId = 'auto' | 'belle' | 'legere';
export interface Quality { dpr: number; shadows: boolean; shadowMap: number; dots: boolean; outline: boolean }

const LEVELS: Quality[] = [
  { dpr: 1, shadows: false, shadowMap: 512, dots: false, outline: true },
  { dpr: 1.5, shadows: true, shadowMap: 1024, dots: false, outline: true },
  { dpr: 2, shadows: true, shadowMap: 2048, dots: true, outline: true },
];
let level = 2;
let choice: QualityId = 'auto';
const listeners: (() => void)[] = [];

export const quality = (): Quality => LEVELS[level];
export const qualityLevel = (): number => level;
export function onQuality(fn: () => void): void {
  listeners.push(fn);
}
function setLevel(n: number): void {
  if (n === level) return;
  level = n;
  for (const f of listeners) f();
}
export function chooseQuality(c: QualityId, auto = 2): void {
  choice = c;
  setLevel(c === 'belle' ? 2 : c === 'legere' ? 0 : auto);
}

let acc = 0, n = 0, slow = 0;
/**
 * À appeler à chaque image. En mode automatique, quelques secondes sous 32 images par seconde font baisser le détail
 * d'un cran ; on ne remonte jamais en cours de partie, pour ne pas osciller. Rend vrai quand le niveau vient de changer.
 */
export function measure(dt: number): boolean {
  if (choice !== 'auto' || level === 0 || dt > 0.4) return false;
  acc += dt; n++;
  if (acc < 1) return false;
  slow = n / acc < 32 ? slow + 1 : 0;
  acc = n = 0;
  if (slow < 4) return false;
  slow = 0;
  setLevel(level - 1);
  return true;
}
