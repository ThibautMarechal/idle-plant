/**
 * La serre à l'abandon : huit pans et un toit à remettre debout, un par un. On débarrasse d'abord les décombres à la main,
 * puis on paie la réparation. Chaque pan réparé rend un lieu : une table, l'étal, la trappe, l'atelier… Aucune image ici.
 */
import type { State } from './sim';

export interface Works {
  /** Décombres déjà enlevés de chaque pan (un bit par morceau), dans l'ordre des pans : tous les 45° depuis le store. */
  junk: number[];
  /** Pans réparés, puis le toit. */
  done: boolean[];
}
export interface Work {
  id: string; wall: number; name: string; text: string; cost: number;
  /** Espèces fleuries à partir desquelles on s'en occupe : un chantier à la fois. */
  from: number;
  /** Zone de culture rendue, et pots trouvés en réparant. */
  zone?: number; pots?: number;
}
export const ROOF = 8;
/** Morceaux à dégager devant chaque pan. */
export const JUNK = 4;
export const WORKS: Work[] = [
  { id: 'sud', wall: 6, name: 'La table au soleil', text: 'Des vitres neuves, et la troisième place de la table. Avec un pot pour la remplir.', cost: 60, from: 1, zone: 3, pots: 1 },
  { id: 'porte', wall: 3, name: 'La porte du dehors', text: 'Une fois les planches enlevées, tu pourras sortir chercher des plantes.', cost: 80, from: 2 },
  { id: 'etal', wall: 5, name: 'L\'étal', text: 'Un comptoir pour servir des clients, qui paient bien mieux que la vente au pot.', cost: 90, from: 3 },
  { id: 'fraiche', wall: 4, name: 'La table fraîche', text: 'Trois places de plus, près de la porte, pour les plantes qui aiment la fraîcheur.', cost: 150, from: 3, zone: 2, pots: 1 },
  { id: 'trappe', wall: 7, name: 'Le coin de la trappe', text: 'Sous les gravats, une trappe. Que cachait Mélisse sous la serre ?', cost: 220, from: 5 },
  { id: 'atelier', wall: 1, name: 'L\'atelier de poterie', text: 'Un tour pour façonner tes pots. Il n\'y a pas de four : Odile les cuira pour toi.', cost: 320, from: 6 },
  { id: 'bassin', wall: 2, name: 'Le bassin', text: 'De l\'eau et de l\'air humide : trois places pour les tropicales et les fougères.', cost: 600, from: 8, zone: 1, pots: 1 },
  { id: 'store', wall: 0, name: 'Le coin d\'ombre', text: 'Un store rayé et trois places à l\'abri du soleil.', cost: 1000, from: 10, zone: 0, pots: 1 },
  { id: 'toit', wall: ROOF, name: 'Le toit de verre', text: 'Plus de bâches ni de courants d\'air : toutes tes plantes poussent 10 % plus vite.', cost: 2000, from: 12 },
];

export const newWorks = (): Works => ({ junk: Array<number>(8).fill(0), done: Array<boolean>(9).fill(false) });
/** Une ancienne partie n'a pas de chantier : sa serre est déjà entière. */
export const built = (s: State, wall: number): boolean => !s.works || s.works.done[wall];
export const allBuilt = (s: State): boolean => WORKS.every((w) => built(s, w.wall));
/** Le prochain chantier, dans l'ordre. */
export const nextWork = (s: State): Work | null => WORKS.find((w) => !built(s, w.wall)) ?? null;
const bloomed = (s: State): number => Object.values(s.disc).filter((d) => d.bloomed).length;
/** Espèces qu'il reste à faire fleurir avant de s'attaquer à ce chantier. */
export const waits = (s: State, w: Work): number => (s.test ? 0 : Math.max(0, w.from - bloomed(s)));
export const cleared = (s: State, wall: number): boolean => wall === ROOF || built(s, wall) || s.works!.junk[wall] === (1 << JUNK) - 1;
export const junkLeft = (s: State, wall: number): number => { let n = 0; if (!built(s, wall) && wall !== ROOF) for (let k = 0; k < JUNK; k++) if (!(s.works!.junk[wall] & (1 << k))) n++; return n; };

export type Find = { kind: 'coins'; n: number } | { kind: 'packet' } | { kind: 'pot' } | { kind: 'clay'; n: number };
/** Enlève un morceau. Sous chacun il y a quelque chose, toujours la même chose au même endroit : on fouille, on ne joue pas. */
export function clear(s: State, wall: number, k: number): Find | null {
  if (built(s, wall) || !s.works || k < 0 || k >= JUNK || s.works.junk[wall] & (1 << k)) return null;
  s.works.junk[wall] |= 1 << k;
  if (k === 1 && (wall === 3 || wall === 7 || wall === 0)) { s.packets++; return { kind: 'packet' }; }
  if (k === 1 && (wall === 4 || wall === 5)) { s.shelf.push({ size: 1, glaze: 0, pat: 0 }); return { kind: 'pot' }; }
  if (k === 2 && wall % 2 === 0) { s.clay += 2; return { kind: 'clay', n: 2 }; }
  const n = 4 + k;
  s.coins += n;
  return { kind: 'coins', n };
}
export function repair(s: State, id: string): boolean {
  const w = WORKS.find((x) => x.id === id);
  if (!w || !s.works || built(s, w.wall) || !cleared(s, w.wall) || waits(s, w) > 0 || s.coins < w.cost) return false;
  s.coins -= w.cost;
  s.works.done[w.wall] = true;
  if (w.zone !== undefined) {
    s.zonesOpen[w.zone] = true;
    let n = w.pots ?? 0;
    for (let i = w.zone * 3 + 2; i >= w.zone * 3 && n > 0; i--) if (!s.slots[i].pot) { s.slots[i].pot = true; n--; }
  }
  return true;
}
