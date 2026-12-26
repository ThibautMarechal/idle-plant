/**
 * Se souvenir. La brume efface parfois l'étiquette d'une plante déjà étudiée : on réécrit son nom de mémoire.
 * Les rappels s'espacent, et l'on en montre de moins en moins : la plante entière, puis sa feuille, puis sa fleur.
 */
import { SPECIES } from './data';
import { known } from './knowledge';
import type { State } from './sim';

/** Rappels réussis d'affilée, et moment du dernier (secondes de jeu réel). */
export interface Memory { n: number; t: number }
/** Au troisième rappel, la plante est sue par cœur. */
export const HEART = 3;
/** Temps d'attente avant de redemander une plante, selon ce qu'on en a déjà retenu. */
const WAIT = [0, 20 * 3600, 3 * 86400, 14 * 86400];
/** Étiquettes effacées en attente, au plus. Personne ne revient pour une pile de devoirs. */
export const MAX_BLANK = 3;
export const RECALL_COINS = 30;

const now = (s: State) => s.lastTick / 1000;
export const memoryOf = (s: State, id: string): Memory => s.memory?.[id] ?? { n: 0, t: 0 };
export const byHeart = (s: State, id: string): boolean => memoryOf(s, id).n >= HEART;
export const heartCount = (s: State): number => SPECIES.filter((sp) => byHeart(s, sp.id)).length;
/** Les plantes que l'on peut redemander : feuille et fleur déjà vues, et assez de temps passé. */
export function due(s: State): string[] {
  return SPECIES.map((sp) => sp.id).filter((id) => {
    const m = memoryOf(s, id);
    return known(s, id, 'feuille') && known(s, id, 'fleur') && !s.blank?.includes(id) && now(s) - m.t >= WAIT[Math.min(HEART, m.n)];
  });
}
/** La brume efface jusqu'à `n` étiquettes. Il faut connaître assez de plantes pour que le choix ait un sens. Rend le nombre effacé. */
export function erase(s: State, n: number, rng: () => number = Math.random): number {
  if (SPECIES.filter((sp) => known(s, sp.id, 'feuille') && known(s, sp.id, 'fleur')).length < 3) return 0;
  const blank = (s.blank ??= []);
  let done = 0;
  for (; done < n && blank.length < MAX_BLANK; done++) {
    // D'abord celles qu'on a commencé à retenir, puis les autres au hasard.
    const list = due(s).sort((a, b) => Math.min(1, memoryOf(s, b).n) - Math.min(1, memoryOf(s, a).n) || rng() - 0.5);
    if (!list.length) break;
    blank.push(list[0]);
  }
  return done;
}
/** Une étiquette par matin de jeu, si l'on est là pour la voir. */
export function dawn(s: State, day: number, rng: () => number = Math.random): void {
  if (s.blankDay === day) return;
  if (erase(s, 1, rng) || s.blank?.length) s.blankDay = day;
}
/** Ce que l'on montre : la plante entière, puis sa feuille seule, puis sa fleur seule. */
export const shown = (s: State, id: string): 'plante' | 'feuille' | 'fleur' => (['plante', 'feuille', 'fleur'] as const)[Math.min(2, memoryOf(s, id).n)];

export interface Recalled { coins: number; n: number; /** Sue par cœur à l'instant. */ heart: boolean }
/** Le nom est réécrit. Du premier coup, la mémoire avance ; sinon elle reste où elle était et l'on redemandera demain. */
export function rewrite(s: State, id: string, first: boolean): Recalled {
  const m = memoryOf(s, id), was = m.n;
  const n = first ? Math.min(HEART, was + 1) : was;
  (s.memory ??= {})[id] = { n, t: now(s) - (first ? 0 : Math.max(0, WAIT[Math.min(HEART, was)] - WAIT[1])) };
  if (s.blank) s.blank = s.blank.filter((x) => x !== id);
  const heart = n === HEART && was < HEART, coins = ((first ? RECALL_COINS * (was + 1) : RECALL_COINS / 2) + (heart ? 100 : 0)) * (1 + Math.floor((s.level ?? 1) / 5));
  s.coins += coins;
  return { coins, n, heart };
}
