/** Les règles de l'histoire : clairières à raviver, pages du carnet, habitués, brume de saison. Aucune image ici. */
import { BIOMES, LAND_BIOMES, SPECIES_BY_ID } from './data';
import type { Family } from './data';
import * as sim from './sim';
import type { Harvest, State } from './sim';
import { CLEARINGS, PAGES, REGULARS, REGULAR_IDS } from './story';
import { built } from './works';
import type { Letter, Regular } from './story';

export interface Journey {
  /** Plantes déjà mises en terre dans chaque clairière (au plus trois). */
  beds: (Harvest | null)[][];
  /** Planches lues, par identifiant. */
  read: Record<string, boolean>;
  /** Commandes livrées à chaque habitué, et lettres déjà ouvertes. */
  friends: Partial<Record<Regular, number>>;
  letters: Partial<Record<Regular, number>>;
  /** Brume de saison : numéro de la saison où elle est tombée, clairière touchée, et vrai une fois ravivée. */
  fog?: { n: number; b: number; done: boolean; beds: (Harvest | null)[] };
  /** Clairières de saison ravivées en tout. */
  woken?: number;
}

export function journeyOf(s: State): Journey {
  const j = (s.journey ??= { beds: [], read: {}, friends: {}, letters: {} });
  while (j.beds.length < BIOMES.length) j.beds.push([null, null, null]);
  return j;
}
/** Vrai si la clairière d'une région a été ravivée dans l'histoire. */
export function restored(s: State, b: number): boolean {
  return journeyOf(s).beds[b].every(Boolean);
}
export function restoredCount(s: State): number {
  return BIOMES.filter((_, b) => restored(s, b)).length;
}
/** Vrai si la brume de saison couvre cette clairière en ce moment. */
export function fogged(s: State, b: number): boolean {
  const f = journeyOf(s).fog;
  return !!f && !f.done && f.b === b;
}
/** Les trois emplacements d'une clairière tels qu'on les voit aujourd'hui. */
export function bedsOf(s: State, b: number): (Harvest | null)[] {
  return fogged(s, b) ? journeyOf(s).fog!.beds : journeyOf(s).beds[b];
}
export function awake(s: State, b: number): boolean {
  return bedsOf(s, b).every(Boolean);
}

/** La plante de la réserve qui irait à cet emplacement : la moins chère qui convient, pour ne jamais sacrifier un trésor. */
export function candidate(s: State, b: number, k: number): number {
  const w = CLEARINGS[b].want[k];
  let best = -1, low = Infinity;
  s.stock.forEach((h, i) => {
    const sp = SPECIES_BY_ID[h.sp];
    if (sp.family !== w.family || (w.rare && sp.rarity === 'commun')) return;
    const v = sim.saleValue(s, h);
    if (v < low) { low = v; best = i; }
  });
  return best;
}
/** Met en terre une plante de la réserve. Rend la plante, ou null. */
export function replant(s: State, b: number, k: number): Harvest | null {
  const beds = bedsOf(s, b);
  if (!sim.trekOf(s).open[b] || beds[k]) return null;
  const i = candidate(s, b, k);
  if (i < 0) return null;
  const h = s.stock.splice(i, 1)[0];
  beds[k] = h;
  sim.gainXp(s, 10);
  return h;
}
/** Ce que la prochaine clairière ouverte prend dans la réserve (places dans `stock`), et les familles qui manquent encore. */
export function promised(s: State): { keep: number[]; miss: Family[] } {
  const b = asleep(s, sim.landOf(s)), keep: number[] = [], miss: Family[] = [];
  if (b < 0) return { keep, miss };
  const beds = bedsOf(s, b);
  CLEARINGS[b].want.forEach((w, k) => {
    if (beds[k]) return;
    // La moins chère qui convient, comme au moment de planter.
    const fits = s.stock.map((h, n) => n).filter((n) => { const sp = SPECIES_BY_ID[s.stock[n].sp]; return !keep.includes(n) && sp.family === w.family && (!w.rare || sp.rarity !== 'commun'); });
    const i = fits.length ? fits.reduce((a, z) => (sim.saleValue(s, s.stock[z]) < sim.saleValue(s, s.stock[a]) ? z : a)) : -1;
    if (i >= 0) keep.push(i); else miss.push(w.family);
  });
  return { keep, miss };
}
/** Ce que l'étal ne vend pas sans qu'on le demande : les plantes de la mission. */
export const aside = (s: State): number[] => promised(s).keep;
export interface Wake { coins: number; seed: string; opened: number; page: boolean }
/**
 * À appeler quand les trois plantes sont en terre. La première fois, la brume libère la région suivante du continent
 * et rend une page du carnet ; ensuite, c'est la récompense de saison. Rend null si rien n'était à réveiller.
 */
export function wake(s: State, b: number): Wake | null {
  const j = journeyOf(s), c = CLEARINGS[b];
  if (!awake(s, b)) return null;
  const grant = (coins: number, seed: string) => {
    s.coins += coins;
    s.seeds[seed] = (s.seeds[seed] ?? 0) + 1;
    sim.discOf(s, seed).seen = true;
    sim.gainXp(s, 60);
  };
  if (fogged(s, b)) {
    j.fog!.done = true;
    j.woken = (j.woken ?? 0) + 1;
    const coins = Math.round(c.coins * 0.6) + 500;
    grant(coins, c.seed);
    return { coins, seed: c.seed, opened: -1, page: false };
  }
  if (j.read[`w${b}`]) return null;
  j.read[`w${b}`] = true;
  grant(c.coins, c.seed);
  const t = sim.trekOf(s), next = b + 1;
  const opens = next % LAND_BIOMES !== 0 && next < BIOMES.length && !t.open[next];
  if (opens) t.open[next] = true;
  return { coins: c.coins, seed: c.seed, opened: opens ? next : -1, page: true };
}

/** Si l'appli s'est fermée pendant que la brume se levait, on rend ici ce qui était dû. Rend les clairières réglées. */
export function settle(s: State): number[] {
  return BIOMES.map((_, b) => b).filter((b) => {
    const w = wake(s, b);
    if (w?.page) journeyOf(s).read[PAGES[b].id] = true;
    return !!w;
  });
}

/** Première région ouverte dont la clairière dort, sur un continent (-1 : aucune). */
export function asleep(s: State, land: number): number {
  for (let r = 0; r < LAND_BIOMES; r++) {
    const b = land * LAND_BIOMES + r;
    if (sim.trekOf(s).open[b] && !awake(s, b)) return b;
  }
  return -1;
}
/** Prochaine clairière de l'histoire, tous continents confondus (-1 : l'histoire est finie). */
export function nextClearing(s: State): number {
  return BIOMES.findIndex((_, b) => !restored(s, b));
}
export const ended = (s: State): boolean => nextClearing(s) < 0;

/** Une fois l'histoire finie, la brume redescend à chaque saison sur une clairière différente. */
export function stepFog(s: State): void {
  if (!ended(s)) return;
  const j = journeyOf(s), n = sim.seasonOf(s).n;
  if (!j.fog) j.fog = { n, b: 0, done: true, beds: [null, null, null] };
  if (j.fog.n === n || !j.fog.done) return;
  j.fog = { n, b: (n * 4 + 1) % BIOMES.length, done: false, beds: [null, null, null] };
}

// ---------- habitués ----------

export function regularOf(who: string): Regular | null {
  return REGULAR_IDS.find((r) => REGULARS[r] && who.toLowerCase() === r) ?? null;
}
/** Lettre arrivée et pas encore ouverte. */
export function mail(s: State): { from: Regular; letter: Letter } | null {
  const j = journeyOf(s);
  for (const r of REGULAR_IDS) {
    const letter = REGULARS[r].letters[j.letters[r] ?? 0];
    if (letter && (j.friends[r] ?? 0) >= letter.at) return { from: r, letter };
  }
  return null;
}
export function openMail(s: State): { from: Regular; letter: Letter } | null {
  const m = mail(s);
  if (!m) return null;
  const j = journeyOf(s), g = m.letter.gift;
  j.letters[m.from] = (j.letters[m.from] ?? 0) + 1;
  s.coins += g.coins ?? 0;
  s.clay += g.clay ?? 0;
  s.fert += g.fert ?? 0;
  if (g.seed) { s.seeds[g.seed] = (s.seeds[g.seed] ?? 0) + 1; sim.discOf(s, g.seed).seen = true; }
  return m;
}

// ---------- découverte progressive ----------

export type Feature = 'packets' | 'market' | 'trek' | 'almanac' | 'atelier' | 'shop' | 'vitrine' | 'jardin' | 'water' | 'cave' | 'zones' | 'season' | 'orders';
/** Nombre d'espèces fleuries à partir duquel chaque coin de la serre se découvre : une seule nouveauté à la fois, et d'abord ce qui fait connaître les plantes. */
const FROM: Record<Feature, number> = { packets: 0, almanac: 1, trek: 2, market: 3, zones: 4, cave: 5, orders: 8, shop: 7, atelier: 6, season: 10, vitrine: 12, jardin: 14, water: 16 };
/** Le pan de serre où se trouve chaque lieu : tant qu'il n'est pas réparé, le lieu n'existe pas. */
const WALL: Partial<Record<Feature, number>> = { trek: 3, jardin: 3, market: 5, shop: 5, cave: 7, vitrine: 7, atelier: 1, water: 2 };
export function unlocked(s: State, f: Feature): boolean {
  const wall = WALL[f];
  if (wall !== undefined && !built(s, wall)) return false;
  if (sim.collection(s).bloomed >= FROM[f] || s.test) return true;
  // Une ancienne partie garde tout ce qu'elle utilisait déjà.
  if (s.hints?.['f_' + f]) return true;
  if (f === 'cave') return !!s.cave;
  if (f === 'water') return s.upgrades.water;
  if (f === 'trek') return sim.trekOf(s).done > 0;
  return false;
}
/** Ce que répond un lieu encore fermé quand on le touche. */
export function opensAt(s: State, f: Feature): string {
  const n = FROM[f] - sim.collection(s).bloomed;
  return `Ce coin s'ouvrira avec ${n} nouvelle${n > 1 ? 's' : ''} espèce${n > 1 ? 's' : ''} fleurie${n > 1 ? 's' : ''}.`;
}
export const FEATURES = Object.keys(FROM) as Feature[];
