/** Réglages de l'appareil : gardés à part de la partie, pour survivre à une nouvelle serre. */
import { chooseQuality } from './quality';
import type { QualityId } from './quality';
import { setVolumes } from './sound';
import { culprit } from './watch';
import type { Fragile } from './watch';

export interface Prefs { sfx: number; music: number; haptics: boolean; quality: QualityId; calm: boolean; auto?: number }
const KEY = 'grainier-reglages';
export const prefs: Prefs = { sfx: 0.8, music: 0.6, haptics: true, quality: 'auto', calm: false };

export function loadPrefs(): void {
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* réglages par défaut */ }
  if (typeof matchMedia === 'function' && localStorage.getItem(KEY) === null && matchMedia('(prefers-reduced-motion: reduce)').matches) prefs.calm = true;
  // Ce qui a figé la partie précédente est coupé sur cet appareil ; on peut le rétablir dans les réglages.
  cut = culprit();
  if (cut === 'vibration') prefs.haptics = false;
  if (cut === 'son') prefs.sfx = prefs.music = 0;
  if (cut) savePrefs(); else applyPrefs();
}
/** Ce qu'on vient de couper au démarrage, pour le dire au joueur. */
export let cut: Fragile | null = null;
export function applyPrefs(): void {
  setVolumes(prefs.sfx, prefs.music);
  chooseQuality(prefs.quality, prefs.auto ?? 2);
  document.body.classList.toggle('calm', prefs.calm);
}
export function savePrefs(): void {
  applyPrefs();
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* stockage indisponible */ }
}
