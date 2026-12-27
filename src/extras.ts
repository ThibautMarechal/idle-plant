/** Ce qui donne envie de revenir : arrivages, alertes du marché, question du jour, papillons et transmission de la serre. */
import { FAMILIES, FAMILY_IDS, SEASONS, SPECIES, SPECIES_BY_ID, ZONES } from './data';
import type { Family, Species } from './data';
import * as sim from './sim';
import type { State } from './sim';

export type Rng = () => number;
const pick = <T,>(a: T[], rng: Rng): T => a[Math.floor(rng() * a.length)];

// ---------- marché ----------

/** Un jeune plant déjà à mi-chemin, vendu au cours du moment : on l'achète quand sa famille est basse, on le revend quand elle monte. */
export interface Nursery { sp: string; price: number; left: number }
export const NURSERY_EVERY = 420;
export const NURSERY_PROG = 0.6;
export function stepNursery(s: State, dt: number, rng: Rng = Math.random): void {
  const n = s.nursery;
  if (n) n.left -= dt;
  if (n && n.left > 0) return;
  const known = SPECIES.filter((sp) => s.disc[sp.id]?.bloomed && !sp.home && sim.sizeOf(sp) === 1);
  if (!known.length) return;
  // Le pépiniériste brade volontiers la famille la plus basse du moment.
  const low = [...FAMILY_IDS].sort((a, b) => s.market[a].p - s.market[b].p).find((f) => known.some((sp) => sp.family === f));
  const pool = rng() < 0.6 ? known.filter((sp) => sp.family === low) : known;
  const sp = pick(pool, rng);
  s.nursery = { sp: sp.id, price: Math.max(5, Math.round(sp.value * s.market[sp.family].p * 0.55)), left: NURSERY_EVERY };
}
/** Emplacement où poser le plant : un pot vide assez grand, de préférence là où il se plaît (-1 : aucun). */
export function nurserySlot(s: State): number {
  if (!s.nursery) return -1;
  const sp = SPECIES_BY_ID[s.nursery.sp];
  let best = -1, fit = -1;
  s.slots.forEach((sl, i) => {
    if (!sl.pot || sl.plant || !sim.slotOpen(s, i) || sim.potSize(sl) < sim.sizeOf(sp)) return;
    const f = sim.fitOf(sp, sim.zoneClimate(s, sim.zoneOfSlot(i)));
    if (f > fit) { fit = f; best = i; }
  });
  return best;
}
export function buyNursery(s: State): number {
  const n = s.nursery, i = nurserySlot(s);
  if (!n || i < 0 || s.coins < n.price) return -1;
  s.coins -= n.price;
  s.slots[i].plant = { sp: n.sp, prog: NURSERY_PROG, water: 1, pests: 0, q: 62, vr: 0, cut: 1 };
  s.nursery = undefined;
  return i;
}
/** Une famille suivie prévient quand son cours atteint 1,3. */
export const ALERT_AT = 1.3;
export function toggleAlert(s: State, f: Family): boolean {
  const a = (s.alerts ??= {});
  if (a[f]) delete a[f]; else a[f] = 1;
  return !!a[f];
}
/** Familles suivies qui viennent de passer le seuil ; on ne prévient qu'une fois par hausse. */
export function ringing(s: State): Family[] {
  const a = s.alerts ?? {}, out: Family[] = [];
  for (const f of FAMILY_IDS) {
    if (!a[f]) continue;
    const p = s.market[f].p;
    if (a[f] === 1 && p >= ALERT_AT) { a[f] = 2; out.push(f); }
    else if (a[f] === 2 && p < ALERT_AT - 0.12) a[f] = 1;
  }
  return out;
}
/** Ce que la saison annonce pour une famille. */
export function forecast(s: State, f: Family): { dir: 1 | 0 | -1; text: string } {
  const se = sim.seasonOf(s), now = SEASONS[se.index], next = SEASONS[(se.index + 1) % SEASONS.length], nm = FAMILIES[f].name.toLowerCase();
  if (now.fams.includes(f)) return { dir: -1, text: `C'est leur saison : tout le monde en vend, le cours plafonne. Il remontera ensuite.` };
  if (next.fams.includes(f)) return { dir: 1, text: `Rares en ce moment. Vends avant : en ${next.name.toLowerCase()}, les ${nm} seront partout.` };
  return { dir: 0, text: 'Rien d\'annoncé par la saison. Surveille les nouvelles.' };
}

// ---------- question du jour ----------

export interface Quiz { day: number; ask: number; good: number; best?: number }
export interface Question { text: string; mark: string; options: string[]; right: number; why: string }
export const QUIZ_COUNT = 3;
export function quizOf(s: State): Quiz {
  const day = sim.dayOf(s);
  if (!s.quiz || s.quiz.day !== day) s.quiz = { day, ask: 0, good: 0, best: s.quiz?.best };
  return s.quiz;
}
const seeded = (n: number): Rng => () => { n = (n * 48271 + 11) % 2147483647; return (n % 100003) / 100003; };
/** La question suivante, sur une plante que le joueur connaît. Toujours la même tant qu'on n'y a pas répondu. */
export function question(s: State): Question | null {
  const q = quizOf(s), known = SPECIES.filter((sp) => s.disc[sp.id]?.bloomed);
  if (q.ask >= QUIZ_COUNT || known.length < 4) return null;
  const rng = seeded(q.day * 97 + q.ask * 1013 + 7);
  for (let i = 0; i < 5; i++) rng();
  const sp = pick(known, rng), kind = Math.floor(rng() * 5);
  const build = (text: string, good: string, bad: string[], why: string): Question => {
    const uniq = [...new Set(bad.filter((b) => b !== good))].sort(() => rng() - 0.5).slice(0, 2), options = [...uniq, good].sort(() => rng() - 0.5);
    return { text, mark: sp.id, options, right: options.indexOf(good), why };
  };
  const others = (f: (x: Species) => string) => SPECIES.map(f);
  if (kind === 0) return build(`D'où vient ${the(sp)} ?`, sp.origin, others((x) => x.origin), sp.fact);
  if (kind === 1) return build(`Quel est le nom savant de ${the(sp)} ?`, sp.latin, SPECIES.filter((x) => x.family === sp.family).map((x) => x.latin).concat(others((x) => x.latin).slice(0, 6)), sp.fact);
  if (kind === 2) return build(`Quelle lumière préfère ${the(sp)} ?`, ['', 'L\'ombre', 'Une lumière douce', 'Le plein soleil'][sp.light], ['L\'ombre', 'Une lumière douce', 'Le plein soleil'], sp.tip);
  if (kind === 3) return build(`Quel air convient à ${the(sp)} ?`, ['', 'Un air sec', 'Un air normal', 'Un air humide'][sp.hum], ['Un air sec', 'Un air normal', 'Un air humide'], sp.tip);
  return build(`Quelle taille atteint ${the(sp)} ?`, sp.height, others((x) => x.height), sp.fact);
}
const the = (sp: Species) => `cette plante (${sp.name.toLowerCase()})`;
export function answer(s: State, k: number): { ok: boolean; coins: number; fert: number } {
  const q = quizOf(s), a = question(s);
  if (!a) return { ok: false, coins: 0, fert: 0 };
  const ok = a.right === k;
  q.ask++;
  if (ok) q.good++;
  q.best = Math.max(q.best ?? 0, q.good);
  const coins = ok ? 15 + sim.collection(s).bloomed * 3 : 0, fert = ok && q.good === QUIZ_COUNT ? 2 : 0;
  s.coins += coins;
  s.fert += fert;
  if (ok) sim.gainXp(s, 8);
  return { ok, coins, fert };
}

// ---------- papillons ----------

/** Les visiteurs ailés : chacun aime une famille, certains ne sortent que la nuit. Couleurs des ailes : fond, bord, tache. */
export interface Moth { id: string; name: string; likes: Family; night?: boolean; rare?: boolean; wing: [number, number, number]; text: string }
export const MOTHS: Moth[] = [
  { id: 'citron', name: 'Citron', likes: 'fleurs', wing: [0xf6e04a, 0xd8b830, 0xf08a3a], text: 'L\'un des premiers à sortir au printemps. Il vit presque un an, un record chez les papillons.' },
  { id: 'paon', name: 'Paon du jour', likes: 'fleurs', wing: [0xc8443a, 0x5a2a30, 0x4f8ad6], text: 'Ses quatre yeux dessinés font peur aux oiseaux quand il ouvre les ailes d\'un coup.' },
  { id: 'vulcain', name: 'Vulcain', likes: 'arbustes', wing: [0x2a2430, 0xe2574c, 0xffffff], text: 'Grand voyageur : il remonte du bassin méditerranéen jusqu\'en Scandinavie.' },
  { id: 'azure', name: 'Azuré commun', likes: 'aromatiques', wing: [0x6fa8f0, 0xf4f4ff, 0x4a5ab0], text: 'Ses chenilles sont gardées par des fourmis, qui raffolent de leur miellat.' },
  { id: 'machaon', name: 'Machaon', likes: 'aromatiques', rare: true, wing: [0xf8e070, 0x2a2430, 0x4f8ad6], text: 'Sa chenille se nourrit de fenouil et de carotte sauvage. Elle sort deux cornes orange si on l\'embête.' },
  { id: 'aurore', name: 'Aurore', likes: 'fleurs', wing: [0xffffff, 0xf59a3a, 0x8a9a6a], text: 'Seul le mâle a le bout des ailes orange. La femelle passe pour une simple piéride.' },
  { id: 'morpho', name: 'Morpho bleu', likes: 'tropicales', rare: true, wing: [0x2f7af0, 0x14204a, 0x9fd0ff], text: 'Son bleu n\'est pas un pigment : ce sont ses écailles qui jouent avec la lumière.' },
  { id: 'monarque', name: 'Monarque', likes: 'tropicales', wing: [0xf08a2a, 0x2a2430, 0xffffff], text: 'Il parcourt jusqu\'à 4 000 kilomètres pour passer l\'hiver au Mexique.' },
  { id: 'tabac', name: 'Tabac d\'Espagne', likes: 'fougeres', wing: [0xe8943a, 0x7a4a2a, 0x9fc88a], text: 'Il aime les clairières et les ronces en fleur, à l\'orée des bois.' },
  { id: 'apollon', name: 'Apollon', likes: 'succulentes', rare: true, wing: [0xfafaf4, 0xb8b8b8, 0xe2342c], text: 'Papillon des montagnes. Sa chenille ne mange que des sedums et des joubarbes.' },
  { id: 'sphinx', name: 'Grand sphinx', likes: 'orchidees', night: true, wing: [0xa89a88, 0x6a5a5a, 0xe89ab0], text: 'Sa trompe est si longue qu\'il butine en vol stationnaire, comme un colibri.' },
  { id: 'lune', name: 'Papillon lune', likes: 'carnivores', night: true, rare: true, wing: [0xbff0c0, 0x8ab0a0, 0xf0d06a], text: 'Adulte, il n\'a pas de bouche. Il ne vit qu\'une semaine, et seulement la nuit.' },
];
/** Quel papillon viendrait maintenant : il faut une plante en fleur qu'il aime. */
export function visitor(s: State, rng: Rng = Math.random): { moth: Moth; slot: number } | null {
  const night = sim.isNight(s), blooms = s.slots.map((sl, i) => ({ sl, i })).filter((x) => x.sl.plant && x.sl.plant.prog >= 1);
  const ok = MOTHS.filter((m) => !!m.night === night && blooms.some((b) => SPECIES_BY_ID[b.sl.plant!.sp].family === m.likes)).flatMap((m) => {
    const w = (m.rare ? 1 : 3) * (s.moths?.[m.id] ? 1 : 2);
    return Array.from({ length: w }, () => m);
  });
  if (!ok.length) return null;
  const moth = pick(ok, rng), at = pick(blooms.filter((b) => SPECIES_BY_ID[b.sl.plant!.sp].family === moth.likes), rng);
  return { moth, slot: at.i };
}
export function meet(s: State, id: string): { first: boolean; coins: number } {
  const m = (s.moths ??= {}), first = !m[id], moth = MOTHS.find((x) => x.id === id)!;
  m[id] = (m[id] ?? 0) + 1;
  const coins = first ? (moth.rare ? 250 : 80) : moth.rare ? 40 : 15;
  s.coins += coins;
  sim.gainXp(s, first ? 20 : 4);
  return { first, coins };
}

// ---------- transmission ----------

export type Root = 'seve' | 'nom' | 'chance' | 'terre' | 'accueil';
export const ROOTS: Record<Root, { name: string; icon: string; max: number; say: (n: number) => string }> = {
  seve: { name: 'Sève vive', icon: '🌱', max: 5, say: (n) => `Tout pousse ${n * 8} % plus vite.` },
  nom: { name: 'Bonne réputation', icon: '🪙', max: 5, say: (n) => `Tes plantes se vendent ${n * 8} % plus cher.` },
  chance: { name: 'Main heureuse', icon: '✨', max: 5, say: (n) => `Les variantes rares apparaissent ${n * 20} % plus souvent.` },
  terre: { name: 'Terre de famille', icon: '🏺', max: 3, say: (n) => `Tu recommences avec ${3 + n * 2} pots.` },
  accueil: { name: 'Bas de laine', icon: '🎁', max: 5, say: (n) => `Tu recommences avec ${50 + n * 250} pièces.` },
};
export const ROOT_IDS = Object.keys(ROOTS) as Root[];
export const LEGACY_NEED = 30;
/** Racines gagnées si l'on transmettait la serre maintenant : elles récompensent ce qu'on a découvert depuis la dernière fois. */
export function legacyGain(s: State): number {
  const c = sim.collection(s), total = Math.floor(c.stars / 12 + c.variants / 4 + (s.level ?? 1) / 5);
  return Math.max(0, total - (s.legacy?.earned ?? 0));
}
export function canPass(s: State): boolean {
  return sim.collection(s).bloomed >= LEGACY_NEED && legacyGain(s) > 0;
}
/** On recommence une serre neuve en gardant ce qu'on sait : almanach, histoire, amis, papillons, trophées, équipement de marche. */
export function passOn(s: State, now: number): State {
  if (!canPass(s)) return s;
  const gain = legacyGain(s), n = sim.newState(now), old = s.legacy;
  Object.assign(n, {
    disc: s.disc, quests: s.quests, trophies: s.trophies, journey: s.journey, hints: s.hints, moths: s.moths, xp: s.xp, level: s.level, stats: s.stats, streak: s.streak, day: s.day,
    seasonT: s.seasonT, contest: s.contest, clock: s.clock, quiz: s.quiz, alerts: s.alerts, market: s.market, moved: s.moved, composted: s.composted,
    trek: s.trek, legacy: { n: (old?.n ?? 0) + 1, earned: (old?.earned ?? 0) + gain, left: (old?.left ?? 0) + gain, roots: { ...old?.roots } },
  });
  // La nouvelle verrière est neuve : on ne débarrasse pas deux fois.
  n.works = { junk: Array<number>(8).fill(15), done: Array<boolean>(9).fill(true) };
  n.zonesOpen[2] = true;
  settle(n);
  return n;
}
/** Applique à une serre neuve les racines qui changent le départ. */
function settle(s: State): void {
  const r = s.legacy!.roots;
  s.coins = 50 + (r.accueil ?? 0) * 250;
  const order = [7, 9, 10, 6, 8, 11, ...Array.from({ length: ZONES.length * 3 }, (_, i) => i)];
  let pots = 3 + (r.terre ?? 0) * 2;
  s.slots.forEach((sl) => { sl.pot = false; });
  for (const i of order) if (pots > 0 && !s.slots[i].pot && sim.slotOpen(s, i)) { s.slots[i].pot = true; pots--; }
  // Les pots qui n'ont pas encore leur place attendent sur l'étagère.
  for (; pots > 0; pots--) s.shelf.push({ size: 1, glaze: 0, pat: 0 });
}
export function growRoot(s: State, k: Root): boolean {
  const l = s.legacy;
  if (!l || l.left <= 0 || (l.roots[k] ?? 0) >= ROOTS[k].max) return false;
  l.left--;
  l.roots[k] = (l.roots[k] ?? 0) + 1;
  // Le jour même de la transmission, les racines de départ profitent encore à la serre vide.
  if ((k === 'terre' || k === 'accueil') && s.slots.every((x) => !x.plant)) {
    if (k === 'accueil') s.coins += 250;
    else { let n = 2; s.slots.forEach((x, i) => { if (n > 0 && !x.pot && sim.slotOpen(s, i)) { x.pot = true; n--; } }); for (; n > 0; n--) s.shelf.push({ size: 1, glaze: 0, pat: 0 }); }
  }
  return true;
}
