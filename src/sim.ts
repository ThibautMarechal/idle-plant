import { allBuilt, built, cleared, newWorks, ROOF } from './works';
import type { Works } from './works';
import type { Journey } from './journey';
import type { Nursery, Quiz, Root } from './extras';
import { grants, known, knowMult, totals, WISH_BY_ID, wishFor } from './knowledge';
import type { Wish } from './knowledge';
import { LIVE } from './focus';
import { REGULARS, REGULAR_IDS } from './story';
import { rarityRank, growsIn, TIER_FIRST, TIER_PRICES, MUSH_BY_ID, CAVE_BEDS, MUSH_FLUSHES, SOILS, BASKETS, BIOMES, LANDS, LAND_BIOMES, DAY_LENGTH, TANKS, GARDEN_BASE, GARDEN_EXT, GEAR, TREK_TIME, GARDEN, GARDEN_CLIMATE, GARDEN_FIRST, GARDEN_INDEX, PROF_MAX, PROF_MIN, BASE_SLOTS, SEASONS, SEASON_LENGTH, AT_HOME, CLIENTS, PLACES, FAMILIES, FAMILY_IDS, GLAZES, NEWS, POT_SIZES, RARITIES, SLOT_COUNT, SLOTS_PER_ZONE, SPECIES, SPECIES_BY_ID, ZONES } from './data';
import type { MushId, Family, GearId, Rarity, SoilId, Species, Zone } from './data';

/** `vr` : variante, 0 normale, 1 panachée, 2 dorée. */
/** `cut` : 1 = la plante demande une taille, 2 = taillée (elle pousse plus vite). */
export interface Plant { sp: string; prog: number; water: number; pests: number; q: number; vr: number; cut?: number; soggy?: number; /** part de sa croissance passée au sec, et mangée */ dry?: number; eaten?: number }
/** Un pot façonné : taille 1..3, émail (index de GLAZES) et motif (index de PATTERNS). */
/**
 * `prof` : forme modelée au tour (rayons de bas en haut). `paint` : dessin au pinceau, une lettre par case
 * ('.' = fond, 'a' + index dans PAINTS). `pv` change à chaque coup de pinceau enregistré.
 */
export interface PotDesign { size: number; glaze: number; pat: number; prof?: number[]; paint?: string; pv?: number }
/** `pd` absent : petit pot de base en terre cuite. */
/** `soil` absent : terreau universel. */
export interface Slot { pot: boolean; pd?: PotDesign; plant: Plant | null; soil?: SoilId }
/** `wish` : le client décrit ce qu'il cherche (clé de WISHES) au lieu de nommer une famille. */
export interface Order { who: string; family: Family; minQ: number; coins: number; clay: number; left: number; wish?: string }
export interface Harvest { sp: string; q: number; vr: number }
export interface MarketLine { p: number; hist: number[]; drift: number; driftLeft: number }
export interface NewsItem { t: number; family: Family; dir: 1 | -1; text: string }
export interface Fire { size: number; left: number; prof?: number[]; out?: boolean }
/** Cuire ses pots : d'abord chez Odile, à la pièce et autant qu'on veut ; puis dans son propre four, de mieux en mieux. */
export const OVENS = [
  { name: 'Chez Odile', price: 0, room: 0, speed: 1, text: '' },
  { name: 'Un petit four', price: 900, room: 1, speed: 1, text: 'Un pot à la fois, mais la cuisson ne coûte plus rien.' },
  { name: 'Un four à deux étages', price: 2500, room: 2, speed: 1, text: 'Deux pots cuisent ensemble.' },
  { name: 'Un four à double foyer', price: 6000, room: 3, speed: 2, text: 'Trois pots ensemble, deux fois plus vite.' },
];
/** Ce qu'Odile demande pour cuire un pot, selon sa taille. */
export const ODILE = [30, 80, 180];
export const ODILE_ROOM = 6;
export interface Upgrades { water: boolean; bugs: boolean; mist: boolean; lamp: boolean; heat: boolean; fan: boolean; fastKiln?: boolean; bigClay?: boolean }
export type ClimateGear = 'mist' | 'lamp' | 'heat' | 'fan';
export interface Disc { seen: boolean; bloomed: boolean; sold: number; bestQ: number; vars: boolean[] }

export interface State {
  v: number;
  coins: number;
  slots: Slot[];
  seeds: Record<string, number>;
  stock: Harvest[];
  stockCap: number;
  /** Vrai une fois la réserve de départ passée de 4 à 6 places. */
  stock6?: boolean;
  packets: number;
  /** Secondes avant le prochain sachet gratuit. */
  packetIn: number;
  /** Zones aménagées, dans l'ordre de ZONES. */
  zonesOpen: boolean[];
  /** Espèces dont la fiche vient de progresser, en attente d'être fêtées par l'interface. */
  fresh: string[];
  moved: number;
  /** Vitrine : spécimens exposés aux visiteurs. */
  showcase: (Harvest | null)[];
  tips: number;
  visitors: number;
  /** Doses d'engrais, obtenues en compostant des graines. */
  fert: number;
  composted: number;
  /** Équipements climatiques éteints par le joueur. */
  off: Partial<Record<ClimateGear, boolean>>;
  /** Atelier de poterie. */
  clay: number;
  clayAcc: number;
  /** Pot en cours de cuisson ; `left` à 0 quand il est prêt à défourner. */
  /** Pots en cuisson, dans son four ou chez Odile. */
  fires: Fire[];
  /** Son four : 0 aucun, puis les niveaux d'`OVENS`. */
  oven: number;
  /** La serre à remettre debout ; absent d'une ancienne partie, dont la serre est entière. */
  works?: Works;
  /** Pots façonnés en attente d'être posés. */
  shelf: PotDesign[];
  /** Commande d'un visiteur. */
  order: Order | null;
  orderIn: number;
  /** Dernier jour (AAAA-MM-JJ) où le cadeau quotidien a été reçu, et jours d'affilée. */
  day?: string;
  streak?: number;
  /** Panier de la sortie en cours : si le jeu se ferme dehors, il rentre quand même. */
  out?: { ids: string[]; bonus: string[]; loot: { clay: number; coins: number } };
  /** Espèces dont la page vient d'être complétée : leur prochain semis donnera une variante. */
  gems?: string[];
  /** Expérience et niveau de jardinier. */
  /** Suspensions achetées, une par zone. */
  extra?: boolean[];
  /** Nombre de parcelles ajoutées au jardin. */
  gardenExt?: number;
  /** Temps de jeu écoulé, qui fait tourner les saisons. */
  seasonT?: number;
  /** Concours de la saison : numéro de la saison, floraisons comptées, paliers réclamés. */
  contest?: { n: number; blooms: number; claimed: number };
  xp?: number;
  level?: number;
  trophies?: Record<string, boolean>;
  mute?: boolean;
  market: Record<Family, MarketLine>;
  marketAcc: number;
  news: NewsItem[];
  newsIn: number;
  bugAcc: number;
  upgrades: Upgrades;
  disc: Record<string, Disc>;
  quests: Record<string, boolean>;
  /** Astuces déjà montrées une fois. */
  hints?: Record<string, boolean>;
  /** Ce que l'on a retenu de chaque espèce, étiquettes que la brume vient d'effacer, et jour de la dernière. */
  memory?: Record<string, { n: number; t: number }>;
  blank?: string[];
  blankDay?: number;
  /** Retours après au moins une heure d'absence : ce qui s'est passé change à chaque fois. */
  returns?: number;
  /** Feuillets de Mélisse déjà lus, et dernière plante demandée de mémoire. */
  notes?: number;
  /** Expéditions : repos restant (s), taille du panier, milieux ouverts, sorties faites. */
  trek?: { rest: number; basket: number; open: boolean[]; done: number; boots?: boolean; lantern?: boolean; day?: number; land?: number; gear?: Partial<Record<GearId, number>> };
  /** Horloge du jeu, en secondes : elle fait tourner le jour et la nuit. */
  clock?: number;
  /** L'histoire : clairières ravivées, pages lues, habitués. */
  journey?: Journey;
  /** Marché : jeune plant en vente, familles suivies (1 : j'attends, 2 : déjà prévenu). */
  nursery?: Nursery;
  alerts?: Partial<Record<Family, 1 | 2>>;
  quiz?: Quiz;
  /** Ce que le joueur sait de chaque espèce (bits de knowledge.ts), et les leçons déjà apprises. */
  know?: Record<string, number>;
  notions?: string[];
  /** Papillons apprivoisés, et combien de fois. */
  moths?: Record<string, number>;
  /** Transmission de la serre : combien de fois, racines gagnées en tout, à placer, et placées. */
  legacy?: { n: number; earned: number; left: number; roots: Partial<Record<Root, number>> };
  /** La cave à champignons, une fois achetée : ses bacs et les cueillettes faites. */
  cave?: Cave;
  /** Mode test : pièces, argile et engrais illimités. Les vraies réserves sont mises de côté et rendues à l'arrêt. */
  test?: { coins: number; clay: number; fert: number };
  /** Gradins achetés, un par zone de la serre. */
  tiers?: boolean[];
  /** Arrosage automatique : arrosages restants dans la cuve, taille de la cuve, zones dont la vanne est fermée. */
  tank?: number;
  tankSize?: number;
  dry?: boolean[];
  stats: { sold: number; earned: number; bestMult: number; planted: number; opened: number; crafted: number; painted: number; orders: number; cuttings: number; crossed?: number; contests?: number };
  lastTick: number;
}

export const SAVE_VERSION = 4;
export const SEASON_SPEED = 1.25;
export const EXTRA_PRICES = [250, 400, 600, 900];
export const CONTEST: { need: number; coins: number; clay: number; label: string }[] = [
  { need: 3, coins: 60, clay: 2, label: 'Bronze' },
  { need: 7, coins: 180, clay: 4, label: 'Argent' },
  { need: 12, coins: 450, clay: 6, label: 'Or' },
];
export const CLAY_EVERY = 40;
export const CLAY_CAP = 12;
export const SHELF_CAP = 6;
export const PAINT_PRICE = 15;
export const HARMONY_SPEED = 1.12;
/** Assez long pour semer la bonne graine, partir et revenir la livrer. */
export const ORDER_TIME = 10 * 3600;
/** Chaque plante semée tire sa propre variante : la rareté est celle du spécimen, pas seulement de l'espèce. */
export const VARIANTS = ['', 'panachée', 'dorée', 'pourpre', 'albinos', 'géante', 'cristal'];
export const VARIANT_NAMES = ['Type', 'Panachée', 'Dorée', 'Pourpre', 'Albinos', 'Géante', 'Cristal'];
export const VARIANT_MULT = [1, 2.5, 6, 2, 2.2, 4, 15];
export const VARIANT_RARITY: Rarity[] = ['commun', 'rare', 'exotique', 'rare', 'rare', 'exotique', 'legendaire'];
export const VARIANT_TEXT = ['',
  'Son feuillage est marbré de crème : elle vaut deux fois et demie le prix normal.',
  'Une variante dorée, rarissime : elle vaut six fois plus et fera venir les visiteurs en vitrine.',
  'Fleurs et feuilles teintées de pourpre : deux fois le prix normal.',
  'Une albinos aux fleurs d\'un blanc pur et au feuillage pâle : plus du double du prix.',
  'Un spécimen géant, bien plus grand que ses frères : il vaut quatre fois plus.',
  'Une variante cristal, translucide comme du verre : la plus rare de toutes, quinze fois le prix.'];
/** Chances, sur une plante semée : cristal, dorée, géante, panachée, pourpre, albinos (le reste est du type). */
const VARIANT_ODDS: [number, number][] = [[6, 0.003], [2, 0.015], [5, 0.02], [1, 0.06], [3, 0.05], [4, 0.04]];
export function rollVariant(r: number): number {
  let acc = 0;
  for (const [vr, p] of VARIANT_ODDS) { acc += p; if (r < acc) return vr; }
  return 0;
}
export const SHOWCASE_SIZE = 4;
export const TIP_RATE = 0.0004;
export const TIP_CAP_SECONDS = 10 * 3600;
export const MARKET_TICK = 20; // secondes
export const NEWS_EVERY = 210;
export const WATER_DURATION = 160;
export const PRICE_MIN = 0.5;
export const PRICE_MAX = 2.0;
export const PACKET_SIZE = 3;
export const MAX_PACKETS = 3;
export const PACKET_EVERY = 300;
export const ZONE_PRICES = [150, 400, 0, 0, 600];
export const MAX_OFFLINE = 24 * 3600;

export const PRICES = {
  packet: 60,
  familyPacket: 110,
  water: 300,
  bugs: 450,
  mist: 350,
  lamp: 500,
  heat: 450,
  fan: 400,
  stock: 250,
  fastKiln: 600,
  bigClay: 450,
  prestige: 380,
};
export const CROSS_FEE: Record<string, number> = { commun: 60, rare: 250, exotique: 900 };

export type Rng = () => number;

export interface MushBedState {
  m: MushId;
  /** Avancée de la volée en cours, 0..1. */
  prog: number;
  /** Humidité du support, 0..1 : on la remonte en brumisant. */
  wet: number;
  q: number;
  /** Secondes passées depuis que la volée est mûre : trop attendre la gâte. */
  over: number;
  flush: number;
}
export interface Cave { beds: (MushBedState | null)[]; got: Partial<Record<MushId, number>>; total: number }

export function newState(now: number): State {
  const slots: Slot[] = [];
  for (let i = 0; i < SLOT_COUNT; i++) slots.push({ pot: i === 9 || i === 10, plant: null });
  const market = {} as Record<Family, MarketLine>;
  for (const f of FAMILY_IDS) market[f] = { p: 1, hist: [1, 1], drift: 0, driftLeft: 0 };
  return {
    v: SAVE_VERSION,
    coins: 50,
    slots,
    seeds: {},
    stock: [],
    stockCap: 6,
    stock6: true,
    packets: 2,
    packetIn: PACKET_EVERY,
    zonesOpen: ZONE_PRICES.map((_, z) => z === 3),
    fresh: [],
    moved: 0,
    market,
    marketAcc: 0,
    news: [],
    newsIn: 45,
    bugAcc: 0,
    upgrades: { water: false, bugs: false, mist: false, lamp: false, heat: false, fan: false },
    showcase: Array.from({ length: SHOWCASE_SIZE }, () => null),
    tips: 0,
    visitors: 0,
    fert: 1,
    composted: 0,
    off: {},
    clay: 4,
    clayAcc: 0,
    fires: [],
    oven: 0,
    works: newWorks(),
    shelf: [],
    order: null,
    orderIn: 150,
    disc: {},
    quests: {},
    stats: { sold: 0, earned: 0, bestMult: 0, planted: 0, opened: 0, crafted: 0, painted: 0, orders: 0, cuttings: 0 },
    lastTick: now,
  };
}

export function zoneOfSlot(i: number): Zone {
  return ZONES[zoneIndexOfSlot(i)] ?? GARDEN;
}

export function gearOn(s: State, g: ClimateGear): boolean {
  return s.upgrades[g] && !s.off[g];
}

/** Climat d'une zone, équipements allumés compris. */
export function zoneClimate(s: State, z: Zone): { light: number; temp: number; hum: number } {
  if (z.id === 'jardin') return { ...GARDEN_CLIMATE[seasonOf(s).index] };
  const c = { light: z.light, temp: z.temp, hum: z.hum };
  if (z.id === 'ombre' && gearOn(s, 'mist')) c.hum = 3;
  if (z.id === 'porte' && gearOn(s, 'lamp')) c.light = 3;
  if (z.id === 'porte' && gearOn(s, 'heat')) c.temp = 2;
  if (z.id === 'sud' && gearOn(s, 'fan')) c.temp = 2;
  return c;
}

/** Adéquation 0..1 entre une espèce et un climat. */
/** Accord entre la plante et la terre de son pot : 1 idéale, 0.8 terreau universel, 0.6 mauvaise terre. */
export function soilFit(sp: Species, soil: SoilId = 'universel'): number {
  const want = sp.soil ?? 'universel';
  if (want === soil) return 1;
  if (soil === 'universel') return 0.8;
  if (want === 'universel') return 0.9;
  return 0.6;
}
export function soilOf(slot: Slot): SoilId {
  return slot.soil ?? 'universel';
}
/** Durée (s) pendant laquelle un arrosage tient, selon la soif de la plante. */
export function waterLast(sp: Species): number {
  // Une plante qui met une heure à fleurir ne réclame pas à boire toutes les trois minutes.
  return sp.grow * [1.6, 0.85, 0.55][(sp.thirst ?? 2) - 1];
}
/** Allure d'une plante dont la terre est sèche : une plante qui vit de ses réserves le remarque à peine. */
export const dryPace = (sp: Species): number => (sp.thirst === 1 ? 0.85 : 0.25);
/** Change la terre d'un pot (vide ou planté). Payé en pièces, sauf le terreau universel. */
export function setSoil(s: State, i: number, soil: SoilId): boolean {
  const slot = s.slots[i];
  if (!slot?.pot || soilOf(slot) === soil || s.coins < SOILS[soil].price) return false;
  s.coins -= SOILS[soil].price;
  slot.soil = soil;
  // Un rempotage secoue un peu la plante.
  if (slot.plant && slot.plant.prog < 1) slot.plant.q = Math.max(10, slot.plant.q - 3);
  return true;
}
export function fitOf(sp: Species, c: { light: number; temp: number; hum: number }): number {
  const miss = Math.abs(sp.light - c.light) + Math.abs(sp.temp - c.temp) + Math.abs(sp.hum - c.hum);
  return [1, 0.8, 0.6, 0.45, 0.35, 0.3, 0.3][miss];
}

export function stageOf(prog: number): number {
  return Math.min(4, Math.floor(prog * 4 + 1e-9));
}

export function qualityWord(q: number): string {
  if (q >= 90) return 'Spécimen d\'exposition';
  if (q >= 75) return 'Superbe';
  if (q >= 55) return 'Beau';
  if (q >= 35) return 'Correct';
  return 'Chétif';
}

/** L'air d'une plante, de 0 (jaunie) à 1 (bien verte). Une plante mûre garde la mine de sa qualité : elle ne jaunit plus en attendant. */
export function lookOf(p: Plant, fit: number): number {
  const bug = p.pests > 0 ? 0.85 : 1;
  return p.prog >= 1 ? Math.min(1, 0.55 + (p.q / 100) * 0.55) * bug : Math.min(1, 0.25 + fit * 0.75, p.water > 0 ? 1 : 0.7) * bug;
}

/** Ce qui a manqué à une plante pour être plus belle : une seule raison, la plus lourde. Vide si rien n'a manqué. */
export function whyNot(s: State, i: number): string {
  const p = s.slots[i].plant;
  if (!p || p.q >= 88) return '';
  const sp = SPECIES_BY_ID[p.sp], c = zoneClimate(s, zoneOfSlot(i)), fit = fitOf(sp, c), soil = soilFit(sp, soilOf(s.slots[i]));
  const place = c.light > sp.light ? 'un peu d\'ombre' : c.light < sp.light ? 'de la lumière' : c.temp > sp.temp ? 'de la fraîcheur' : c.temp < sp.temp ? 'de la chaleur' : c.hum > sp.hum ? 'un air plus sec' : 'un air plus humide';
  const list: [number, string][] = [[(p.dry ?? 0) > 0.12 ? (p.dry ?? 0) * 0.4 : 0, 'de l\'eau'], [(p.eaten ?? 0) * 0.5, 'une chasse à la chenille'], [(p.soggy ?? 0) * 0.08, 'moins d\'eau'], [1 - fit, place], [1 - soil, 'sa terre préférée']];
  const [w, why] = list.reduce((a, z) => (z[0] > a[0] ? z : a));
  return w > 0.02 ? `Il lui a manqué ${why}.` : '';
}
export function qualityMult(q: number): number {
  return 0.5 + q / 100;
}

/** Niveau d'une racine, gagnée en transmettant la serre. */
export function root(s: State, k: Root): number {
  return s.legacy?.roots[k] ?? 0;
}
export function saleValue(s: State, h: Harvest): number {
  const sp = SPECIES_BY_ID[h.sp];
  return Math.max(1, Math.round(sp.value * qualityMult(h.q) * VARIANT_MULT[h.vr ?? 0] * (1 + 0.08 * root(s, 'nom')) * knowMult(s, h.sp) * (LIVE.market ? s.market[sp.family].p : 1)));
}

export function potPrice(s: State): number {
  const n = s.slots.filter((x) => x.pot).length;
  return Math.round(60 * Math.pow(1.3, Math.max(0, n - 3)));
}

function clamp(x: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, x));
}

/** Jour de jeu en cours, compté depuis le début de la partie. */
export function dayOf(s: State): number {
  return Math.floor((s.clock ?? 0) / DAY_LENGTH);
}
/** Heure qu'il est dans la serre, de 0 à 24 : la journée commence à 6 h. */
export function hourOf(s: State): number {
  return ((((s.clock ?? 0) % DAY_LENGTH) / DAY_LENGTH) * 24 + 6) % 24;
}
/** Lumière du jour, de 0 (nuit noire) à 1 (plein jour), avec une heure d'aube et une heure de crépuscule. */
export function daylight(s: State): number {
  const h = hourOf(s);
  if (h >= 6 && h < 20) return 1;
  if (h >= 20 && h < 21) return 21 - h;
  if (h >= 5 && h < 6) return h - 5;
  return 0;
}
export function isNight(s: State): boolean {
  return daylight(s) < 0.5;
}
/** Secondes avant la tombée de la nuit (21 h), 0 s'il fait déjà nuit. */
export function untilNight(s: State): number {
  const h = hourOf(s);
  if (isNight(s)) return 0;
  return ((20.5 - h + 24) % 24) / 24 * DAY_LENGTH;
}
/** Secondes avant le prochain lever du jour. */
export function untilDawn(s: State): number {
  return DAY_LENGTH - ((s.clock ?? 0) % DAY_LENGTH);
}
export const NIGHT_SPEED = 0.5;
export const NIGHT_BLOOM = 1.5;
export const FIRST_SPEED = 4;

export function tankCap(s: State): number {
  return TANKS[Math.min(TANKS.length - 1, s.tankSize ?? 0)].cap;
}
/** Arrosages restants dans la cuve. Une installation toute neuve, ou d'avant les cuves, est pleine. */
export function tankOf(s: State): number {
  return s.tank ?? tankCap(s);
}
/** Le goutte-à-goutte arrose-t-il cet emplacement en ce moment ? */
export function dripOn(s: State, i: number): boolean {
  return s.upgrades.water && (!LIVE.tank || (!s.dry?.[zoneIndexOfSlot(i)] && tankOf(s) >= 1));
}
/** Un coup de levier de la pompe à bras : un arrosage de plus dans la cuve. */
export const PUMP_STROKE = 1;
export function pumpStroke(s: State): boolean {
  if (!s.upgrades.water || tankOf(s) >= tankCap(s)) return false;
  s.tank = Math.min(tankCap(s), tankOf(s) + PUMP_STROKE);
  return true;
}
export function buyTank(s: State): boolean {
  const n = (s.tankSize ?? 0) + 1;
  if (!s.upgrades.water || n >= TANKS.length || s.coins < TANKS[n].price) return false;
  s.coins -= TANKS[n].price;
  s.tankSize = n;
  s.tank = tankCap(s);
  return true;
}
/** Ouvre ou ferme la vanne d'une zone. */
export function toggleValve(s: State, z: number): void {
  (s.dry ??= [])[z] = !s.dry[z];
}

const firstBoost = (s: State) => (Object.values(s.disc).some((d) => d.bloomed) ? 1 : FIRST_SPEED);
/** Vitesse de pousse d'un pot, tout compris : 1 dans un coin idéal, un jour ordinaire. */
export function growSpeed(s: State, i: number): number {
  const slot = s.slots[i], p = slot.plant;
  if (!p) return 0;
  const sp = SPECIES_BY_ID[p.sp];
  return firstBoost(s) * (1 + 0.08 * root(s, 'seve')) * fitOf(sp, zoneClimate(s, zoneOfSlot(i))) * soilFit(sp, soilOf(slot)) * (p.water > 0 ? 1 : dryPace(sp)) * (p.pests > 0 ? 0.5 : 1) * (harmony(slot) ? HARMONY_SPEED : 1)
    * (s.works?.done[ROOF] ? 1.1 : 1) * (inSeason(s, sp) ? SEASON_SPEED : 1) * (p.cut === 2 ? PRUNE_SPEED : 1) * (isNight(s) ? (sp.night ? NIGHT_BLOOM : NIGHT_SPEED) : 1);
}

/** Dans combien de secondes la plante s'ouvrira, nuit et soif comprises, si personne n'y touche. Infini au-delà d'une journée. */
export function bloomIn(s: State, i: number): number {
  const p = s.slots[i].plant;
  if (!p || p.prog >= 1) return Infinity;
  const sp = SPECIES_BY_ID[p.sp], night = isNight(s), base = growSpeed(s, i) / (p.water > 0 ? 1 : dryPace(sp)) / (night ? (sp.night ? NIGHT_BLOOM : NIGHT_SPEED) : 1);
  let prog = p.prog, water = p.water;
  for (let t = 0; t < 86400; t += 60) {
    const dark = isNight({ ...s, clock: (s.clock ?? 0) + t });
    prog += (60 / sp.grow) * base * (water > 0 ? 1 : dryPace(sp)) * (dark ? (sp.night ? NIGHT_BLOOM : NIGHT_SPEED) : 1);
    if (prog >= 1) return t + 60;
    water -= (60 / waterLast(sp)) * (dark ? 0.5 : 1);
  }
  return Infinity;
}
/** La prochaine fleur à s'ouvrir dans la serre. */
export function nextBloom(s: State): { slot: number; left: number } | null {
  let best: { slot: number; left: number } | null = null;
  s.slots.forEach((_, i) => { const left = bloomIn(s, i); if (left < (best?.left ?? Infinity)) best = { slot: i, left }; });
  return best;
}

function stepPlants(s: State, dt: number, rng: Rng, offline: boolean): void {
  s.bugAcc += dt;
  const bugKill = s.upgrades.bugs && s.bugAcc >= 8;
  if (s.bugAcc >= 8) s.bugAcc = 0;
  const night = isNight(s), crawl = Object.values(s.disc).filter((d) => d.bloomed).length >= 5;
  s.slots.forEach((slot, i) => {
    const p = slot.plant;
    if (!p) return;
    const sp = SPECIES_BY_ID[p.sp];
    const fit = fitOf(sp, zoneClimate(s, zoneOfSlot(i))) * soilFit(sp, soilOf(slot));
    // La nuit, la terre sèche deux fois moins vite. Le goutte-à-goutte puise dans la cuve dès qu'un pot a soif.
    p.water = Math.max(0, p.water - (dt / waterLast(sp)) * (night ? 0.5 : 1));
    if (p.water < 0.2 && dripOn(s, i)) { p.water = 1; if (LIVE.tank) s.tank = tankOf(s) - 1; }
    // Une plante grasse vit sur ses réserves. Et pendant une absence, la soif ralentit une plante sans l'enlaidir : partir n'est pas une faute.
    const wet = p.water > 0 || sp.thirst === 1 || offline;
    if (p.prog < 1) {
      // Jamais de plante morte : sans eau ou infestée, elle tourne au ralenti.
      // La toute première plante se dépêche : on doit voir une fleur avant de comprendre l'attente.
      const first = firstBoost(s), speed = growSpeed(s, i);
      p.prog = Math.min(1, p.prog + (dt / sp.grow) * speed);
      if (!wet) p.dry = (p.dry ?? 0) + (dt / sp.grow) * speed;
      if (p.pests > 0) p.eaten = (p.eaten ?? 0) + (dt / sp.grow) * speed;
      // À mi-croissance, la plante fait des pousses folles : une taille la relance.
      if (LIVE.prune && !p.cut && p.prog >= 0.45 && p.prog < 1) p.cut = 1;
      const target = 100 * fit * (wet ? 1 : 0.6) * (p.pests > 0 ? 0.5 : 1);
      p.q += (target - p.q) * Math.min(1, (dt / sp.grow) * 2.2 * first);
      if (p.prog >= 1) {
        const d = discOf(s, p.sp);
        const before = starsOf(d), first = !d.bloomed;
        d.bloomed = true;
        d.bestQ = Math.max(d.bestQ, p.q);
        const newVar = !d.vars[p.vr];
        d.vars[p.vr] = true;
        if (starsOf(d) > before || newVar) s.fresh.push(`${p.sp}:${p.vr}${first ? ':n' : ''}`);
        gainXp(s, XP_BLOOM[sp.rarity] * (p.vr > 0 ? 2 : 1));
        if (inSeason(s, sp)) contestOf(s).blooms++;
      }
    } else if (p.pests > 0) {
      p.q = Math.max(10, p.q - dt * 0.05);
    }
    if (p.pests === 0 && p.prog > 0.15) {
      // Une seule visite à la fois, jamais pendant l'absence, et pas avant de connaître quelques plantes.
      if (offline || !crawl || s.slots.some((x) => x.plant && x.plant.pests > 0)) return;
      if (rng() < 1 - Math.exp(-dt * (1.6 - fit) / 1500)) p.pests = 1;
    } else if (p.pests > 0 && bugKill) {
      p.pests--;
    }
  });
}

function marketTick(s: State, rng: Rng): void {
  // La saison pèse sur les cours : ce qui pousse partout se vend moins, ce qui va manquer se vend mieux.
  const se = seasonOf(s), now = SEASONS[se.index].fams, soon = SEASONS[(se.index + 1) % SEASONS.length].fams;
  for (const f of FAMILY_IDS) {
    const m = s.market[f];
    const rest = now.includes(f) ? 0.88 : soon.includes(f) ? 1.14 : 1;
    let d = (rest - m.p) * 0.05 + (rng() - 0.5) * 0.08;
    if (m.driftLeft > 0) {
      d += m.drift;
      m.driftLeft--;
    }
    m.p = clamp(m.p + d, PRICE_MIN, PRICE_MAX);
    m.hist.push(m.p);
    if (m.hist.length > 48) m.hist.shift();
  }
}

function fireNews(s: State, now: number, rng: Rng): void {
  const last = s.news[0];
  let tpl = NEWS[Math.floor(rng() * NEWS.length)];
  for (let k = 0; k < 6 && last && tpl.text === last.text; k++) tpl = NEWS[Math.floor(rng() * NEWS.length)];
  const m = s.market[tpl.family];
  const strength = 0.35 + rng() * 0.3;
  const ticks = 5;
  m.drift = (tpl.dir * strength) / ticks;
  m.driftLeft = ticks;
  s.news.unshift({ t: now, family: tpl.family, dir: tpl.dir, text: tpl.text });
  if (s.news.length > 12) s.news.pop();
}

/** Avance la simulation jusqu'à `now`. Renvoie les secondes simulées. */
export function advance(s: State, now: number, rng: Rng = Math.random): number {
  let dt = (now - s.lastTick) / 1000;
  s.lastTick = now;
  if (dt <= 0) return 0;
  dt = Math.min(dt, MAX_OFFLINE);
  const total = dt;
  if (s.test) fillTest(s);
  const offline = dt > 30;
  const step = Math.max(1, dt / 1500);
  while (dt > 0) {
    const h = Math.min(step, dt);
    dt -= h;
    const day = dayOf(s);
    s.clock = (s.clock ?? 0) + h;
    // Au lever du jour, la pluie de la nuit a rempli la cuve.
    if (dayOf(s) !== day && s.upgrades.water) s.tank = tankCap(s);
    stepPlants(s, h, rng, offline);
    stepCave(s, h);
    s.marketAcc += h;
    while (s.marketAcc >= MARKET_TICK) {
      s.marketAcc -= MARKET_TICK;
      if (LIVE.market) marketTick(s, rng);
    }
    if (LIVE.market) s.newsIn -= h;
    if (s.newsIn <= 0) {
      s.newsIn += NEWS_EVERY * (0.8 + rng() * 0.4);
      fireNews(s, now - dt * 1000, rng);
    }
  }
  // Vitrine : les visiteurs laissent des pourboires, plafonnés pour donner une raison de repasser.
  const rate = showcaseRate(s);
  if (rate > 0) {
    s.tips = Math.min(rate * TIP_CAP_SECONDS, s.tips + rate * total);
    s.visitors += (total / 20) * s.showcase.filter(Boolean).length * (0.5 + rng());
  }
  s.seasonT = (s.seasonT ?? 0) + Math.min(total, SEASON_LENGTH);
  // Atelier : l'argile se dépose toute seule, le four cuit, les commandes passent.
  if (s.clay < clayCap(s)) {
    s.clayAcc += total;
    const n = Math.floor(s.clayAcc / CLAY_EVERY);
    s.clayAcc -= n * CLAY_EVERY;
    s.clay = Math.min(clayCap(s), s.clay + n);
  } else s.clayAcc = 0;
  for (const f of s.fires) f.left = Math.max(0, f.left - total * (f.out ? 1 : OVENS[s.oven].speed));
  if (s.order) {
    // Un client attend qu'on soit là : une commande ne s'éteint pas pendant l'absence.
    if (!offline) s.order.left -= total;
    if (s.order.left <= 0) { s.order = null; s.orderIn = 120; }
  } else {
    s.orderIn -= Math.min(total, 300);
    if (s.orderIn <= 0) s.order = makeOrder(s, rng);
  }
  if (s.packets >= MAX_PACKETS) {
    s.packetIn = PACKET_EVERY;
  } else {
    s.packetIn -= total;
    while (s.packetIn <= 0 && s.packets < MAX_PACKETS) {
      s.packets++;
      s.packetIn += PACKET_EVERY;
    }
    if (s.packets >= MAX_PACKETS) s.packetIn = PACKET_EVERY;
  }
  return total;
}

function makeOrder(s: State, rng: Rng): Order | null {
  // On ne demande que des familles que le joueur sait déjà faire fleurir.
  const fams = FAMILY_IDS.filter((f) => SPECIES.some((sp) => sp.family === f && s.disc[sp.id]?.bloomed));
  if (fams.length === 0) { s.orderIn = 60; return null; }
  // Une commande sur deux vient d'un habitué, qui demande ce qu'il aime.
  const regular = rng() < 0.55 ? REGULAR_IDS[Math.floor(rng() * REGULAR_IDS.length)] : null;
  const liked = regular ? fams.filter((f) => REGULARS[regular].family.includes(f)) : [];
  const from = liked.length ? liked : fams;
  const family = from[Math.floor(rng() * from.length)];
  const hard = rng() < 0.35;
  const n = collection(s).bloomed;
  // Dès qu'on connaît quelques plantes, on nous décrit ce qu'on cherche : à nous de savoir laquelle c'est.
  const wish = n >= 3 ? wishFor(SPECIES.filter((sp) => s.disc[sp.id]?.bloomed && (!liked.length || liked.includes(sp.family))).map((sp) => sp.id), rng) : null;
  const folk = wish && AT_HOME.includes(wish.id) ? CLIENTS.filter((c) => !PLACES.includes(c)) : CLIENTS;
  return {
    ...(wish ? { wish: wish.id } : {}),
    who: regular && liked.length ? regular[0].toUpperCase() + regular.slice(1) : folk[Math.floor(rng() * folk.length)],
    family,
    minQ: hard ? 85 : 60,
    coins: Math.round((30 + n * 6) * (hard ? 2 : 1) * (wish ? 1.4 : 1)),
    clay: hard ? 5 : 3,
    left: ORDER_TIME,
  };
}

export const XP_BLOOM: Record<string, number> = { commun: 10, rare: 25, exotique: 60, legendaire: 200 };
/** Expérience totale nécessaire pour atteindre un niveau. */
export function xpNeed(level: number): number {
  return Math.round(35 * Math.pow(Math.max(0, level - 1), 1.8));
}
export function levelOf(s: State): { level: number; into: number; span: number } {
  const level = s.level ?? 1;
  const base = xpNeed(level), next = xpNeed(level + 1);
  return { level, into: (s.xp ?? 0) - base, span: next - base };
}
/** Ajoute de l'expérience. Chaque niveau gagné offre des pièces, de l'argile et un sachet, et sera fêté par l'interface. */
export function gainXp(s: State, n: number): void {
  if (!LIVE.levels) return;
  s.xp = (s.xp ?? 0) + n;
  s.level = s.level ?? 1;
  while (s.xp >= xpNeed(s.level + 1)) {
    s.level++;
    s.coins += 25 * s.level;
    s.clay += 2;
    s.packets += 1;
    s.fresh.push(`lvl:${s.level}`);
  }
}

export interface Trophy { id: string; icon: string; name: string; text: string; reward: number; at: (s: State) => [number, number] }
const tier = (id: string, icon: string, name: string, text: (n: number) => string, steps: [number, number][], cur: (s: State) => number): Trophy[] =>
  steps.map(([goal, reward], k) => ({ id: `${id}${k + 1}`, icon, name: `${name} ${'I'.repeat(k + 1)}`, text: text(goal), reward, at: (s: State) => [Math.min(goal, cur(s)), goal] as [number, number] }));
export const TROPHIES: Trophy[] = [
  ...tier('bloom', '🌼', 'Botaniste', (n) => `Fais fleurir ${n} espèces différentes`, [[10, 80], [25, 300], [SPECIES.length, 1500]], (s) => collection(s).bloomed),
  ...tier('stars', '⭐', 'Perfectionniste', (n) => `Cumule ${n} étoiles`, [[30, 120], [75, 400], [SPECIES.length * 3, 2000]], (s) => collection(s).stars),
  ...tier('vars', '✨', 'Chasseur de variantes', (n) => `Obtiens ${n} variantes rares`, [[3, 100], [12, 400], [40, 1500]], (s) => collection(s).variants),
  ...tier('sold', '🧺', 'Pépiniériste', (n) => `Vends ${n} plantes`, [[10, 40], [60, 200], [250, 800]], (s) => s.stats.sold),
  ...tier('rich', '🪙', 'Bonne affaire', (n) => `Gagne ${n.toLocaleString('fr-FR')} pièces au total`, [[1000, 80], [10000, 400], [100000, 2000]], (s) => s.stats.earned),
  ...tier('pots', '🏺', 'Potier', (n) => `Façonne ${n} pots`, [[3, 60], [12, 250], [40, 900]], (s) => s.stats.crafted),
  ...tier('paint', '🎨', 'Céramiste', (n) => `Peins ${n} fois un pot`, [[3, 50], [15, 250]], (s) => s.stats.painted),
  ...tier('orders', '📦', 'Fournisseur', (n) => `Livre ${n} commandes`, [[3, 80], [15, 350], [50, 1200]], (s) => s.stats.orders),
  ...tier('cross', '🧬', 'Hybrideur', (n) => `Réussis ${n} croisements`, [[2, 100], [10, 400], [30, 1200]], (s) => s.stats.crossed ?? 0),
  ...tier('cut', '✂️', 'Boutureur', (n) => `Prélève des boutures ${n} fois`, [[3, 50], [20, 300]], (s) => s.stats.cuttings),
  ...tier('visit', '🏛️', 'Conservateur', (n) => `Accueille ${n.toLocaleString('fr-FR')} visiteurs en vitrine`, [[100, 80], [1000, 400], [10000, 1500]], (s) => Math.floor(s.visitors)),
  ...tier('streak', '📅', 'Fidèle', (n) => `Joue ${n} jours d'affilée`, [[3, 100], [7, 400], [30, 2000]], (s) => s.streak ?? 0),
  ...tier('level', '🎓', 'Jardinier', (n) => `Atteins le niveau ${n}`, [[5, 100], [10, 400], [20, 1500]], (s) => s.level ?? 1),
  ...FAMILY_IDS.map((f): Trophy => ({ id: `fam-${f}`, icon: FAMILIES[f].icon, name: `Tout sur les ${FAMILIES[f].name.toLowerCase()}`, text: 'Fais fleurir toutes les espèces de cette famille', reward: 250,
    at: (s) => { const all = SPECIES.filter((sp) => sp.family === f); return [all.filter((sp) => s.disc[sp.id]?.bloomed).length, all.length]; } })),
];
export function trophyReady(s: State, t: Trophy): boolean {
  const [a, b] = t.at(s);
  return a >= b && !s.trophies?.[t.id];
}
export function claimTrophy(s: State, id: string): number {
  const t = TROPHIES.find((x) => x.id === id);
  if (!t || !trophyReady(s, t)) return 0;
  (s.trophies ??= {})[id] = true;
  s.coins += t.reward;
  gainXp(s, 20);
  return t.reward;
}

export function clayCap(s: State): number {
  return s.upgrades.bigClay ? CLAY_CAP * 2 : CLAY_CAP;
}

const NEXT_RARITY: Record<string, Rarity> = { commun: 'rare', rare: 'exotique', exotique: 'legendaire' };
/** Deux plantes en fleur de même famille et de même rareté peuvent être croisées. Renvoie la raison du refus, ou ''. */
export function crossBlock(s: State, i: number, j: number): string {
  const a = s.slots[i]?.plant, b = s.slots[j]?.plant;
  if (i === j || !a || !b || a.prog < 1 || b.prog < 1) return 'Il faut deux plantes en fleur.';
  const x = SPECIES_BY_ID[a.sp], y = SPECIES_BY_ID[b.sp];
  if (x.family !== y.family) return 'Les deux plantes doivent être de la même famille.';
  if (x.rarity !== y.rarity) return 'Les deux plantes doivent être de la même rareté.';
  if (!NEXT_RARITY[x.rarity]) return 'Rien n\'est plus rare qu\'une légendaire.';
  if (s.coins < CROSS_FEE[x.rarity]) return `Il faut ${CROSS_FEE[x.rarity]} pièces pour ce croisement.`;
  return '';
}
/**
 * Pollinisation à la main : le prix est payé et les deux fleurs sont utilisées (les plantes repartent d'un peu plus bas),
 * que la pollinisation réussisse ou non. Rend l'espèce de la mère, ou '' si le croisement est impossible.
 */
export function pollinate(s: State, i: number, j: number): string {
  if (crossBlock(s, i, j)) return '';
  const a = s.slots[i].plant!, b = s.slots[j].plant!;
  s.coins -= CROSS_FEE[SPECIES_BY_ID[a.sp].rarity];
  a.prog = 0.7;
  b.prog = 0.7;
  return a.sp;
}
/** La graine née d'une pollinisation réussie : rareté supérieure, même famille si possible. */
export function crossSeed(s: State, from: string, rng: Rng = Math.random): { id: string; isNew: boolean } {
  const x = SPECIES_BY_ID[from];
  const rar = NEXT_RARITY[x.rarity];
  let pool = SPECIES.filter((sp) => !sp.home && sp.rarity === rar && sp.family === x.family);
  if (pool.length === 0) pool = SPECIES.filter((sp) => !sp.home && sp.rarity === rar);
  const fresh = pool.filter((sp) => !s.disc[sp.id]?.bloomed);
  if (fresh.length) pool = fresh;
  const pick = pool[Math.floor(rng() * pool.length)];
  s.stats.crossed = (s.stats.crossed ?? 0) + 1;
  gainXp(s, 20);
  return grant(s, [pick.id])[0];
}

/** Cadeau du jour : une fois par jour calendaire, plus généreux quand les jours s'enchaînent. */
export function claimDaily(s: State, today: string, yesterday: string): { streak: number; coins: number; clay: number; fert: number; packet: boolean; next: number } | null {
  if (s.day === today) return null;
  // Un jour manqué ne fait rien perdre : la série attend, elle n'avance juste pas.
  const streak = s.day === yesterday ? (s.streak ?? 0) + 1 : Math.max(1, s.streak ?? 0);
  const first = s.day === undefined && s.stats.opened === 0;
  s.day = today;
  s.streak = streak;
  if (first) return null; // toute première partie : on laisse le tutoriel tranquille
  // Cinq sachets d'avance suffisent : au-delà, le cadeau devient des pièces.
  const packet = s.packets < 5, gift = { streak, coins: 20 * Math.min(streak, 7), clay: 2, fert: streak % 3 === 0 ? 1 : 0, packet, next: 20 * Math.min(streak + 1, 7) };
  s.coins += gift.coins + (packet ? 0 : 30);
  s.clay += gift.clay;
  s.fert += gift.fert;
  if (packet) s.packets += 1;
  return gift;
}

export function potSize(slot: Slot): number {
  return slot.pot ? slot.pd?.size ?? 1 : 0;
}
export function sizeOf(sp: Species): number {
  return sp.size ?? 1;
}
/** Un pot émaillé à la couleur préférée de la famille : la plante pousse plus vite. */
export function harmony(slot: Slot): boolean {
  return !!slot.plant && !!slot.pd && (slot.pd.glaze > 0 || !!slot.pd.pv) && FAMILIES[SPECIES_BY_ID[slot.plant.sp].family].glaze === slot.pd.glaze;
}
export function glazeOpen(s: State, g: number): boolean {
  return collection(s).stars >= GLAZES[g].stars;
}

export const ovenFree = (s: State): boolean => s.fires.filter((f) => !f.out).length < OVENS[s.oven].room;
export const odileFree = (s: State): boolean => s.fires.filter((f) => f.out).length < ODILE_ROOM;
export function buyOven(s: State): boolean {
  const o = OVENS[s.oven + 1];
  if (!o || s.coins < o.price) return false;
  s.coins -= o.price;
  s.oven++;
  return true;
}
/** Lance la cuisson d'un pot de la taille demandée (1..3). */
export function startPot(s: State, size: number, prof?: number[], odile = false): boolean {
  const def = POT_SIZES[size - 1];
  if (!def || s.clay < def.clay) return false;
  if (odile ? s.coins < ODILE[size - 1] || !odileFree(s) : !ovenFree(s)) return false;
  s.clay -= def.clay;
  if (odile) s.coins -= ODILE[size - 1];
  const f: Fire = { size, left: def.fire, ...(odile ? { out: true } : {}) };
  s.fires.push(f);
  if (prof) f.prof = prof.map((r) => Math.round(clamp(r, PROF_MIN, PROF_MAX) * 1000) / 1000);
  return true;
}
/** Sort le pot cuit du four et le range sur l'étagère de l'atelier. */
export function collectKiln(s: State): boolean {
  const k = s.fires.findIndex((f) => f.left <= 0);
  if (k < 0 || s.shelf.length >= SHELF_CAP) return false;
  const [f] = s.fires.splice(k, 1);
  s.shelf.push({ size: f.size, glaze: 0, pat: 0, ...(f.prof ? { prof: f.prof } : {}) });
  s.stats.crafted++;
  gainXp(s, 5);
  return true;
}
/** Pose un pot de l'étagère sur un emplacement libre. */
export function placePot(s: State, i: number, k: number): boolean {
  const slot = s.slots[i];
  if (slot.pot || !s.shelf[k] || !slotOpen(s, i)) return false;
  slot.pot = true;
  slot.pd = s.shelf.splice(k, 1)[0];
  return true;
}
/** Range un pot vide sur l'étagère, pour le remplacer par un autre. */
export function stowPot(s: State, i: number): boolean {
  const slot = s.slots[i];
  if (!slot.pot || slot.plant || s.shelf.length >= SHELF_CAP) return false;
  s.shelf.push(slot.pd ?? { size: 1, glaze: 0, pat: 0 });
  slot.pot = false;
  delete slot.pd;
  delete slot.soil;
  return true;
}

/** Enregistre le dessin au pinceau d'un pot, et son émail de fond. */
export function savePaint(s: State, where: 'slot' | 'shelf', k: number, glaze: number, paint: string): boolean {
  if (!GLAZES[glaze] || !glazeOpen(s, glaze) || s.coins < PAINT_PRICE) return false;
  let pd: PotDesign | undefined;
  if (where === 'shelf') pd = s.shelf[k];
  else if (s.slots[k]?.pot) pd = s.slots[k].pd ?? (s.slots[k].pd = { size: 1, glaze: 0, pat: 0 });
  if (!pd) return false;
  pd.glaze = glaze;
  pd.pat = 0;
  if (/[^.]/.test(paint)) pd.paint = paint; else delete pd.paint;
  pd.pv = (pd.pv ?? 0) + 1;
  s.coins -= PAINT_PRICE;
  s.stats.painted++;
  return true;
}

/**
 * Bouturer à la main : la plante mère reste mais repart de plus bas, et les boutures réussies
 * deviennent des graines (0 si la bouture est ratée, 1 si elle prend, 2 pour une coupe parfaite).
 */
export function takeCutting(s: State, i: number, score: number): number {
  const p = s.slots[i].plant;
  if (!p || p.prog < 1) return 0;
  const n = Math.max(0, Math.min(2, Math.round(score)));
  // Une coupe ratée ne coûte rien : la plante garde sa fleur, on peut recommencer.
  if (n) {
    p.prog = 0.7;
    s.seeds[p.sp] = (s.seeds[p.sp] ?? 0) + n;
    s.stats.cuttings++;
  }
  return n;
}
export function orderFits(s: State, p: Plant | null): boolean {
  if (!s.order || !p || p.prog < 1 || p.q < s.order.minQ) return false;
  const w = s.order.wish ? WISH_BY_ID[s.order.wish] : undefined;
  return w ? grants(w, p.sp) : SPECIES_BY_ID[p.sp].family === s.order.family;
}
/** Livre la plante en fleur au client : prix de vente, prime et argile. */
export function deliver(s: State, i: number): number {
  const p = s.slots[i].plant;
  if (!s.order || !orderFits(s, p) || !p) return 0;
  const o = s.order;
  s.slots[i].plant = null;
  const gain = sell(s, { sp: p.sp, q: p.q, vr: p.vr }) + o.coins;
  s.coins += o.coins;
  s.stats.earned += o.coins;
  s.clay = Math.min(clayCap(s) + 6, s.clay + o.clay);
  s.stats.orders++;
  const friend = REGULAR_IDS.find((r) => r === o.who.toLowerCase());
  if (friend) { const f = ((s.journey ??= { beds: [], read: {}, friends: {}, letters: {} }).friends); f[friend] = (f[friend] ?? 0) + 1; }
  gainXp(s, 30);
  s.order = null;
  s.orderIn = 90;
  return gain;
}

export function discOf(s: State, id: string): Disc {
  return (s.disc[id] ??= { seen: false, bloomed: false, sold: 0, bestQ: 0, vars: [false, false, false] });
}

/** Étoiles d'une fiche : 1 à la première floraison, 2 pour un beau spécimen, 3 pour un spécimen d'exposition. */
export function starsOf(d: Disc | undefined): number {
  if (!d || !d.bloomed) return 0;
  return d.bestQ >= 88 ? 3 : d.bestQ >= 70 ? 2 : 1;
}

/** Pourboires par seconde rapportés par la vitrine. */
export function showcaseRate(s: State): number {
  return s.showcase.reduce((a, h) => a + (h ? SPECIES_BY_ID[h.sp].value * qualityMult(h.q) * VARIANT_MULT[h.vr] * TIP_RATE : 0), 0);
}

export function collection(s: State): { seen: number; bloomed: number; stars: number; variants: number } {
  const all = Object.values(s.disc);
  return {
    variants: all.reduce((a, d) => a + d.vars.slice(1).filter(Boolean).length, 0),
    seen: all.filter((d) => d.seen).length,
    bloomed: all.filter((d) => d.bloomed).length,
    stars: all.reduce((a, d) => a + starsOf(d), 0),
  };
}

function rollRarity(rng: Rng): Rarity {
  let r = rng() * 100;
  for (const k of Object.keys(RARITIES) as Rarity[]) {
    r -= RARITIES[k].weight;
    if (r < 0) return k;
  }
  return 'commun';
}

/** Tire les graines d'un sachet. Le contenu penche vers les familles dont le cours est haut. */
export function rollSeeds(s: State, rng: Rng, family?: Family, prestige = false): string[] {
  const out: string[] = [];
  let tries = 0;
  for (let i = 0; i < PACKET_SIZE; i++) {
    let pool: Species[] = [];
    let rar = rollRarity(rng);
    if (prestige && rar === 'commun') rar = rng() < 0.82 ? 'rare' : 'exotique';
    for (let k = 0; k < 4 && pool.length === 0; k++) {
      pool = SPECIES.filter((sp) => !sp.home && sp.rarity === rar && (!family || sp.family === family));
      if (pool.length === 0) rar = 'commun';
    }
    if (pool.length === 0) pool = SPECIES.filter((sp) => !sp.home && sp.family === family);
    const w = pool.map((sp) => Math.pow(s.market[sp.family].p, 1.5));
    let r = rng() * w.reduce((a, b) => a + b, 0);
    let pick = pool[0];
    for (let j = 0; j < pool.length; j++) {
      r -= w[j];
      if (r < 0) { pick = pool[j]; break; }
    }
    // Trois fois la même graine, ce n'est pas une surprise.
    if (out.includes(pick.id) && tries++ < 12) { i--; continue; }
    out.push(pick.id);
  }
  return out;
}

function grant(s: State, ids: string[]): { id: string; isNew: boolean }[] {
  return ids.map((id) => {
    const d = discOf(s, id);
    const isNew = !d.seen;
    d.seen = true;
    s.seeds[id] = (s.seeds[id] ?? 0) + 1;
    return { id, isNew };
  });
}

// ---------- expéditions ----------

export function trekOf(s: State): NonNullable<State['trek']> {
  const t = (s.trek ??= { rest: 0, basket: 0, open: BIOMES.map((b) => b.price === 0), done: 0 });
  while (t.open.length < BIOMES.length) t.open.push(false);
  return t;
}
export function basketCap(s: State): number {
  return BASKETS[trekOf(s).basket].cap;
}
/** Ce qui empêche d'ouvrir un milieu, pièces mises à part ('' : rien). */
export function biomeBlock(s: State, b: number): string {
  const t = trekOf(s), B = BIOMES[b];
  if (!B || t.open[b]) return 'Déjà ouvert';
  // Dans un continent, c'est la brume qui barre la route : on ravive la clairière d'avant, on ne paie rien.
  if (b % LAND_BIOMES > 0) return t.open[b - 1] ? `La brume s'en ira quand tu auras ravivé la clairière : ${BIOMES[b - 1].name.toLowerCase()}` : `Explore d'abord ${BIOMES[b - 1].name.toLowerCase()}`;
  if (B.need && collection(s).bloomed < B.need) return `Fais fleurir ${B.need} espèces (${collection(s).bloomed}/${B.need})`;
  return '';
}
/** Vrai si le continent est accessible : son premier milieu est ouvert. */
export function landOpen(s: State, land: number): boolean {
  return !!trekOf(s).open[land * LAND_BIOMES];
}
/** Continent choisi pour la prochaine expédition. */
export function landOf(s: State): number {
  const l = trekOf(s).land ?? 0;
  return landOpen(s, l) ? l : 0;
}
export function setLand(s: State, land: number): boolean {
  if (!LANDS[land] || !landOpen(s, land)) return false;
  trekOf(s).land = land;
  return true;
}
/** Espèces d'un milieu : sur les autres continents, uniquement celles qui n'existent que là. */
export function biomePool(b: number): Species[] {
  return SPECIES.filter((sp) => growsIn(sp, BIOMES[b]));
}
export function openBiome(s: State, b: number): boolean {
  const t = trekOf(s);
  // On ne paie que le voyage vers un nouveau continent ; les régions suivantes se gagnent en ravivant les clairières.
  if (biomeBlock(s, b) || s.coins < BIOMES[b].price) return false;
  s.coins -= BIOMES[b].price;
  t.open[b] = true;
  return true;
}
/** Niveau d'un équipement (0 : pas encore acheté). Les anciennes bottes et lanterne valent le niveau 1. */
export function gearLv(s: State, k: GearId): number {
  const t = trekOf(s);
  const g = (t.gear ??= {});
  if (g.boots === undefined && t.boots) g.boots = 1;
  if (g.lantern === undefined && t.lantern) g.lantern = 1;
  return g[k] ?? 0;
}
/** Prix du niveau suivant, ou 0 si l'équipement est au maximum. */
export function gearNext(s: State, k: GearId): number {
  return GEAR[k].price[gearLv(s, k)] ?? 0;
}
export function buyTrekGear(s: State, k: GearId): boolean {
  const price = gearNext(s, k);
  if (!price || s.coins < price) return false;
  s.coins -= price;
  trekOf(s).gear![k] = gearLv(s, k) + 1;
  return true;
}
export interface TrekSetup { dark?: boolean; time: number; speed: number; cap: number; slow: number; ease: number; loot: number; compass: number; gear: Partial<Record<GearId, number>> }
/** Durée d'une sortie, vitesse de marche et effets de tout l'équipement. */
export function trekSetup(s: State): TrekSetup {
  const v = (k: GearId) => GEAR[k].v[gearLv(s, k)];
  return { dark: trekNight(s), time: TREK_TIME + v('lantern'), speed: v('boots'), cap: basketCap(s), slow: v('machete'), ease: v('gloves'), loot: v('shovel'), compass: v('compass'), gear: { ...trekOf(s).gear } };
}
/** La nuit, on ne part pas sans lanterne. */
/** On marche de nuit seulement avec une lanterne : sans elle, on part au petit matin. */
export function trekNight(s: State): boolean {
  return isNight(s) && gearLv(s, 'lantern') > 0;
}
// ---------- cave à champignons ----------

/** Le support sèche en un quart d'heure environ. */
export const CAVE_DRY = 900;
/** Mûr, un champignon se garde un moment, puis s'abîme et pourrit. */
export const MUSH_KEEP = 480;
export const MUSH_ROT = 1500;
/** Cueillis de nuit, ils sont plus frais et se vendent mieux. */
export const NIGHT_PICK = 1.25;
/** La trappe s'ouvre : la cave n'a d'abord qu'un seul bac. */
export function openCave(s: State): boolean {
  if (s.cave) return false;
  s.cave = { beds: [null], got: {}, total: 0 };
  return true;
}
/** Les bacs de champignons à montrer. Endormis, ils ne restent que tant qu'il y pousse encore quelque chose. */
export function caveBeds(s: State): (MushBedState | null)[] {
  const beds = s.cave?.beds ?? [];
  return LIVE.mushrooms || beds.some(Boolean) ? beds : [];
}
export function caveBedPrice(s: State): number | null {
  const k = (s.cave?.beds.length ?? 1) - 1;
  return CAVE_BEDS[k] ?? null;
}
export function buyCaveBed(s: State): boolean {
  const p = caveBedPrice(s);
  if (!s.cave || p === null || s.coins < p) return false;
  s.coins -= p;
  s.cave.beds.push(null);
  return true;
}
export function mushOpen(s: State, m: MushId): boolean {
  return (s.cave?.total ?? 0) >= MUSH_BY_ID[m].need;
}
export function mushRate(s: State, b: MushBedState): number {
  const m = MUSH_BY_ID[b.m];
  const night = isNight(s);
  return (night ? 1 : m.glow ? 0 : 0.33) * (b.wet > 0.2 ? 1 : 0.1) / m.grow;
}
export function mushRotten(b: MushBedState): boolean {
  return b.over >= MUSH_ROT;
}
export function seedBed(s: State, i: number, m: MushId): boolean {
  const c = s.cave, d = MUSH_BY_ID[m];
  if (!c || i < 0 || i >= c.beds.length || c.beds[i] || !mushOpen(s, m) || s.coins < d.price) return false;
  s.coins -= d.price;
  c.beds[i] = { m, prog: 0, wet: 0.7, q: 70, over: 0, flush: 0 };
  return true;
}
/** Brumiser un bac du doigt : `amount` d'humidité en plus. */
export function mistBed(s: State, i: number, amount: number): void {
  const b = s.cave?.beds[i];
  if (b) b.wet = Math.min(1, b.wet + amount);
}
/** Ce que rapporterait la volée si on la cueillait maintenant. */
export function mushValue(s: State, b: MushBedState): number {
  if (b.prog < 1 || mushRotten(b)) return 0;
  const m = MUSH_BY_ID[b.m];
  const age = b.over <= MUSH_KEEP ? 1 : Math.max(0.3, 1 - (b.over - MUSH_KEEP) / (MUSH_ROT - MUSH_KEEP));
  return Math.max(1, Math.round(m.value * (0.4 + 0.6 * b.q / 100) * age * (isNight(s) ? NIGHT_PICK : 1)));
}
/** Cueillir la volée mûre d'un bac : rend les pièces gagnées (0 si rien à cueillir). */
export function pickBed(s: State, i: number): number {
  const c = s.cave, b = c?.beds[i];
  if (!c || !b || b.prog < 1) return 0;
  const gain = mushValue(s, b);
  if (mushRotten(b)) { c.beds[i] = null; return 0; }
  s.coins += gain;
  c.got[b.m] = (c.got[b.m] ?? 0) + 1;
  c.total++;
  gainXp(s, 2);
  b.flush++;
  if (b.flush >= MUSH_FLUSHES) c.beds[i] = null;
  else { b.prog = 0.3; b.over = 0; }
  return gain;
}
/** Vider un bac (épuisé ou pourri). */
export function clearBed(s: State, i: number): boolean {
  const c = s.cave;
  if (!c?.beds[i]) return false;
  c.beds[i] = null;
  return true;
}
function stepCave(s: State, dt: number): void {
  const c = s.cave;
  if (!c) return;
  for (const b of c.beds) {
    if (!b) continue;
    b.wet = Math.max(0, b.wet - dt / CAVE_DRY);
    if (b.prog < 1) {
      b.prog = Math.min(1, b.prog + dt * mushRate(s, b));
      // Au sec, la volée s'abîme ; bien humide, elle se fait belle.
      b.q = clamp(b.q + (b.wet > 0.2 ? dt / 30 : -dt / 15), 10, 100);
    } else b.over += dt;
  }
}
export const MUSH_FLUSHES_N = MUSH_FLUSHES;

export function buyBasket(s: State): boolean {
  const t = trekOf(s), next = BASKETS[t.basket + 1];
  if (!next || s.coins < next.price) return false;
  s.coins -= next.price;
  t.basket++;
  return true;
}
/**
 * Ce qui pousse aujourd'hui dans un milieu, du camp vers le lointain :
 * huit plantes proches (`tier` 0), six fourrés à mi-chemin qui cachent au moins du rare (1),
 * quatre trouvailles lointaines, exotiques le plus souvent, parfois légendaires (2).
 */
export function trekFinds(s: State, b: number, rng: Rng): { id: string; hidden: boolean; tier: number }[] {
  if (!trekOf(s).open[b]) return [];
  // Tant qu'on n'a que des petits pots, on ne rencontre que des plantes qu'on pourra semer en rentrant.
  const small = trekOf(s).done < 3 && onlySmallPots(s), all = biomePool(b).filter((sp) => !small || sizeOf(sp) === 1);
  const out: { id: string; hidden: boolean; tier: number }[] = [];
  for (let i = 0; i < 18; i++) {
    const tier = i < 8 ? 0 : i < 14 ? 1 : 2;
    let rar = rollRarity(rng);
    // Sur les autres continents, peu d'espèces par milieu : on mêle des rares aux communes pour varier le panier.
    if (tier === 0 && all[0]?.home && rar === 'commun' && rng() < 0.2) rar = 'rare';
    if (tier === 1 && rar === 'commun') rar = rng() < 0.75 ? 'rare' : 'exotique';
    if (tier === 2) { const r = rng(); rar = r < 0.1 ? 'legendaire' : r < 0.6 ? 'exotique' : 'rare'; }
    let pool = all.filter((sp) => sp.rarity === rar);
    if (!pool.length) pool = all.filter((sp) => sp.rarity === (tier ? 'rare' : 'commun'));
    if (!pool.length) pool = all;
    out.push({ id: pool[Math.floor(rng() * pool.length)].id, hidden: tier === 1 || (tier === 2 && i % 2 === 1), tier });
  }
  return out;
}
/** Plantes de chaque région de la planète, par palier de rareté : la forêt près de la serre, le marais plus loin, les dunes au bout. */
const RING_TIERS = [[0, 0, 0, 0, 0, 0, 1, 1, 2], [0, 0, 0, 1, 1, 1, 2], [0, 1, 1, 2, 2, 2]];
/** Nombre de régions qu'on peut atteindre à pied depuis la serre : on s'arrête à la première qui n'est pas ouverte. */
export function trekReach(s: State, land = landOf(s)): number {
  const o = trekOf(s).open;
  let n = 0;
  while (n < LAND_BIOMES && o[land * LAND_BIOMES + n]) n++;
  return n;
}
/** Ce qui pousse aujourd'hui sur la planète : chaque région atteignable apporte ses plantes (`ring`), plus rares en s'éloignant. */
export function planetFinds(s: State, rng: Rng, land = landOf(s)): { id: string; hidden: boolean; tier: number; ring: number }[] {
  const out: { id: string; hidden: boolean; tier: number; ring: number }[] = [];
  for (let ring = 0; ring < trekReach(s, land); ring++) {
    const all = trekFinds(s, land * LAND_BIOMES + ring, rng);
    // Une plante du carnet dont on ignore encore d'où elle vient : on la croise chez elle, près du chemin.
    const home = SPECIES.filter((sp) => s.disc[sp.id]?.bloomed && !known(s, sp.id, 'milieu') && !s.blank?.includes(sp.id) && s.lastTick / 1000 - (s.memory?.[sp.id]?.t ?? -1e9) > 20 * 3600 && growsIn(sp, BIOMES[land * LAND_BIOMES + ring]));
    if (home.length) { const id = home[Math.floor(rng() * home.length)].id, at = all.findIndex((f) => f.tier === 0); if (at >= 0) all[at] = { id, hidden: false, tier: 0 }; }
    for (const tier of RING_TIERS[ring]) {
      const k = all.findIndex((f) => f.tier === tier);
      if (k >= 0) out.push({ ...all.splice(k, 1)[0], ring });
    }
  }
  return out;
}
/**
 * Retour d'expédition : le panier (limité à sa taille) devient des graines, plus une graine
 * par coupe parfaite (`bonus`). On repart quand on veut.
 */
export function trekEnd(s: State, ids: string[], bonus: string[] = [], loot: { clay: number; coins: number } = { clay: 0, coins: 0 }): { id: string; isNew: boolean }[] {
  const t = trekOf(s);
  // Ce qu'on a ramassé en chemin : de l'argile pour l'atelier, quelques pièces.
  s.clay = Math.max(s.clay, Math.min(clayCap(s), s.clay + loot.clay));
  s.coins += loot.coins;
  t.day = dayOf(s);
  t.done++;
  const kept = ids.slice(0, basketCap(s));
  gainXp(s, kept.length * 2);
  return grant(s, [...kept, ...bonus.filter((id) => kept.includes(id)).slice(0, kept.length)]);
}

/** Le jeu s'est fermé pendant une sortie : le panier est rentré tout seul. Rend ce qu'il contenait. */
export function trekBack(s: State): { got: { id: string; isNew: boolean }[]; clay: number; coins: number } | null {
  const o = s.out;
  delete s.out;
  if (!o || !(o.ids.length || o.loot.clay || o.loot.coins)) return null;
  return { got: trekEnd(s, o.ids, o.bonus, o.loot), ...o.loot };
}

/** Aucun pot moyen ni grand, ni dans la serre ni sur l'étagère. */
const onlySmallPots = (s: State): boolean => !s.slots.some((sl) => potSize(sl) > 1) && !s.shelf.some((p) => p.size > 1);
export function openFreePacket(s: State, rng: Rng = Math.random) {
  if (s.packets <= 0) return null;
  s.packets--;
  s.stats.opened++;
  // Le tout premier sachet garantit de quoi démarrer dans de bonnes conditions : trois plantes qui aiment la table ensoleillée.
  // Et tant qu'on n'a que des petits pots, les premiers sachets ne contiennent rien qu'on ne puisse semer tout de suite.
  const ids = s.stats.opened === 1 ? ['basilic', 'zinnia', 'dahlia'] : rollSeeds(s, rng);
  if (s.stats.opened > 1 && s.stats.opened <= 8 && onlySmallPots(s)) {
    ids.forEach((_, k) => { for (let n = 0; n < 40 && sizeOf(SPECIES_BY_ID[ids[k]]) > 1; n++) ids[k] = rollSeeds(s, rng)[0]; });
  }
  // Les sachets gratuits tiennent compte de la serre : presque toutes leurs graines se plaisent sur une table ouverte.
  const suits = (sp: Species) => ZONES.some((z, k) => s.zonesOpen[k] && fitOf(sp, zoneClimate(s, z)) >= 1), small = onlySmallPots(s);
  if (s.stats.opened > 1 && s.stats.opened <= 60) ids.forEach((_, k) => {
    for (let n = 0; n < 14 && !suits(SPECIES_BY_ID[ids[k]]); n++) { const id = rollSeeds(s, rng)[0]; if (!small || sizeOf(SPECIES_BY_ID[id]) === 1) ids[k] = id; }
  });
  // Au début, chaque sachet contient au moins une plante nouvelle et rapide, pour la table ouverte la moins garnie.
  if (s.stats.opened > 1 && s.stats.opened <= 12) {
    const easy = SPECIES.filter((sp) => !sp.home && sp.rarity === 'commun' && sp.grow <= 290 && !s.disc[sp.id]?.bloomed && !(s.seeds[sp.id] > 0) && (!small || sizeOf(sp) === 1) && suits(sp));
    const busy = (k: number) => s.slots.filter((sl, i) => sl.plant && i < BASE_SLOTS && Math.floor(i / SLOTS_PER_ZONE) === k).length;
    const bare = ZONES.map((_, k) => k).filter((k) => s.zonesOpen[k]).sort((x, y) => busy(x) - busy(y)).map((k) => easy.filter((sp) => fitOf(sp, zoneClimate(s, ZONES[k])) >= 1)).find((l) => l.length);
    if (bare && !ids.some((id) => easy.some((e) => e.id === id))) ids[ids.length - 1] = bare[Math.floor(rng() * bare.length)].id;
  }
  return grant(s, ids);
}

export function buyPacket(s: State, rng: Rng = Math.random, family?: Family) {
  const price = family ? PRICES.familyPacket : PRICES.packet;
  if (s.coins < price) return null;
  s.coins -= price;
  s.stats.opened++;
  return grant(s, rollSeeds(s, rng, family));
}

/** Faire venir la graine de son choix : chère, mais sans hasard. Réservé aux plantes que l'on n'a pas encore fait fleurir. */
export const seedPrice = (sp: Species): number => [600, 2500, 9000, 30000][rarityRank(sp.rarity)];
export function orderSeed(s: State, id: string): boolean {
  const sp = SPECIES_BY_ID[id];
  if (!sp || sp.home || s.disc[id]?.bloomed || s.seeds[id] > 0 || s.coins < seedPrice(sp)) return false;
  s.coins -= seedPrice(sp);
  s.seeds[id] = 1;
  discOf(s, id).seen = true;
  return true;
}

/** Sachet prestige : trois graines, toutes rares ou mieux. Payé en pièces gagnées en jeu uniquement. */
export function buyPrestige(s: State, rng: Rng = Math.random) {
  if (s.coins < PRICES.prestige) return null;
  s.coins -= PRICES.prestige;
  s.stats.opened++;
  return grant(s, rollSeeds(s, rng, undefined, true));
}

/** La variante la moins rare que l'on n'a pas encore vue de cette espèce. */
export function nextVariant(s: State, id: string): number {
  const seen = s.disc[id]?.vars ?? [], all = VARIANT_RARITY.map((r, k) => ({ k, r: rarityRank(r) })).slice(1).sort((a, b) => a.r - b.r || a.k - b.k);
  return (all.find((v) => !seen[v.k]) ?? all[0]).k;
}
/** L'avance d'une graine que l'on sait réveiller. */
export const AWAKE = 0.2;
export function plantSeed(s: State, i: number, id: string, rng: Rng = Math.random): boolean {
  const slot = s.slots[i];
  if (!slot.pot || slot.plant || !(s.seeds[id] > 0) || potSize(slot) < sizeOf(SPECIES_BY_ID[id])) return false;
  discOf(s, id).seen = true;
  s.seeds[id]--;
  if (s.seeds[id] === 0) delete s.seeds[id];
  // Une variante n'étonne que si l'on connaît déjà la plante ordinaire : pas avant trois espèces.
  const roll = rollVariant(rng() / (1 + 0.2 * root(s, 'chance'))), gem = !!s.gems?.includes(id), vr = gem ? nextVariant(s, id) : collection(s).bloomed < 3 ? 0 : roll;
  if (gem) s.gems = s.gems!.filter((x) => x !== id);
  // On sait réveiller cette graine : elle part avec de l'avance, et plus belle.
  const awake = known(s, id, 'graine');
  // Une graine qu'on vient de semer a soif, toujours : chaque pot s'arrose à part, et un goutte-à-goutte s'en charge si on l'a.
  slot.plant = { sp: id, prog: awake ? AWAKE : 0, water: dripOn(s, i) ? 1 : 0.3, pests: 0, q: awake ? 60 : 50, vr };
  s.stats.planted++;
  return true;
}

export function water(s: State, i: number, level = 1): boolean {
  const p = s.slots[i].plant;
  if (!p || p.water > 0.95) return false;
  // Une plante qui craint l'eau souffre d'être arrosée alors que sa terre est encore humide.
  if (drowns(s, i)) { p.q = Math.max(10, p.q - 8); p.soggy = (p.soggy ?? 0) + 1; }
  p.water = Math.max(p.water, level);
  return true;
}
/** Zone verte de l'arrosage à la main : verser jusque-là, pas au-delà. */
/** Au-delà, la terre est encore humide : on n'arrose pas. */
export const WET = 0.76;
export const POUR_GOOD = 0.8, POUR_MAX = 1;
export type Pour = 'rien' | 'court' | 'parfait' | 'trop';
/** Verser à la main jusqu'au niveau `level`. Bien dosé sur une plante qui a soif, l'eau la rend plus belle et la fait avancer. */
export function pour(s: State, i: number, level: number): Pour {
  const p = s.slots[i].plant;
  if (!p || level <= p.water + 0.02) return 'rien';
  const thirsty = p.water < WET;
  if (level > POUR_MAX) {
    p.water = 1;
    p.q = Math.max(10, p.q - (SPECIES_BY_ID[p.sp].thirst === 1 ? 8 : 3));
    p.soggy = (p.soggy ?? 0) + 1;
    return 'trop';
  }
  p.water = level;
  if (level < POUR_GOOD || !thirsty) return 'court';
  p.q = Math.min(100, p.q + 4);
  if (p.prog < 1) p.prog = Math.min(0.999, p.prog + 0.04);
  gainXp(s, 1);
  return 'parfait';
}
/** Une goutte de rosée cueillie du doigt : elle fait gagner quelques secondes de croissance. */
export function dew(s: State, i: number): boolean {
  const p = s.slots[i]?.plant;
  if (!p || p.prog >= 1) return false;
  p.prog = Math.min(0.999, p.prog + Math.min(0.03, 10 / SPECIES_BY_ID[p.sp].grow));
  p.water = Math.min(1, p.water + 0.04);
  return true;
}
/** Vrai si arroser maintenant ferait trop d'eau (plantes de soif 1, terre encore à moitié humide). */
export function drowns(s: State, i: number): boolean {
  const p = s.slots[i].plant;
  return !!p && p.prog < 1 && SPECIES_BY_ID[p.sp].thirst === 1 && p.water > 0.5;
}

export const PRUNE_SPEED = 1.2;
/** Taille au sécateur : la plante gagne en qualité et finit sa croissance plus vite. */
export function prune(s: State, i: number): boolean {
  const p = s.slots[i].plant;
  if (!p || p.cut !== 1 || p.prog >= 1) return false;
  p.cut = 2;
  p.q = Math.min(100, p.q + 6);
  gainXp(s, 2);
  return true;
}

export function squash(s: State, i: number): boolean {
  const p = s.slots[i].plant;
  if (!p || p.pests <= 0) return false;
  p.pests = 0;
  return true;
}

function sell(s: State, h: Harvest, mult = 1): number {
  const sp = SPECIES_BY_ID[h.sp];
  const m = s.market[sp.family];
  const gain = Math.max(1, Math.round(saleValue(s, h) * mult));
  s.coins += gain;
  s.stats.sold++;
  s.stats.earned += gain;
  s.stats.bestMult = Math.max(s.stats.bestMult, m.p);
  discOf(s, h.sp).sold++;
  // L'offre du joueur pèse (légèrement) sur le cours de la famille.
  if (LIVE.market) m.p = clamp(m.p - 0.025, PRICE_MIN, PRICE_MAX);
  return gain;
}

export function harvestSell(s: State, i: number): number {
  const p = s.slots[i].plant;
  if (!p || p.prog < 1) return 0;
  s.slots[i].plant = null;
  return sell(s, { sp: p.sp, q: p.q, vr: p.vr });
}

export function harvestStore(s: State, i: number): boolean {
  const p = s.slots[i].plant;
  if (!p || p.prog < 1 || s.stock.length >= s.stockCap) return false;
  s.slots[i].plant = null;
  s.stock.push({ sp: p.sp, q: p.q, vr: p.vr });
  return true;
}

/** Expose une plante en fleur dans la vitrine. */
export function harvestShow(s: State, i: number): boolean {
  const p = s.slots[i].plant;
  const k = s.showcase.findIndex((h) => !h);
  if (!p || p.prog < 1 || k < 0) return false;
  s.slots[i].plant = null;
  s.showcase[k] = { sp: p.sp, q: p.q, vr: p.vr };
  return true;
}

/** Retire un spécimen de la vitrine et le vend. */
export function sellShowcase(s: State, k: number): number {
  const h = s.showcase[k];
  if (!h) return 0;
  s.showcase[k] = null;
  return sell(s, h);
}

export function collectTips(s: State): number {
  const n = Math.floor(s.tips);
  s.tips -= n;
  s.coins += n;
  s.stats.earned += n;
  return n;
}

/** Composte une graine en trop : elle devient une dose d'engrais. */
/** Combien de chaque graine on garde quand on composte le surplus. */
export const SEED_KEEP = 3;
export function spareSeeds(s: State): number {
  return Object.values(s.seeds).reduce((a, n) => a + Math.max(0, n - SEED_KEEP), 0);
}
export function compostSpare(s: State): number {
  const n = spareSeeds(s);
  for (const id of Object.keys(s.seeds)) s.seeds[id] = Math.min(SEED_KEEP, s.seeds[id]);
  s.fert += n;
  s.composted += n;
  return n;
}
export function compost(s: State, id: string): boolean {
  if (!(s.seeds[id] > 0)) return false;
  s.seeds[id]--;
  if (s.seeds[id] === 0) delete s.seeds[id];
  s.fert++;
  s.composted++;
  return true;
}

/** Une dose d'engrais fait gagner un quart de la croissance. */
export function fertilize(s: State, i: number): boolean {
  const p = s.slots[i].plant;
  if (!p || p.prog >= 1 || s.fert <= 0) return false;
  s.fert--;
  p.prog = Math.min(0.999, p.prog + 0.25);
  return true;
}

export function toggleGear(s: State, g: ClimateGear): void {
  if (s.upgrades[g]) s.off[g] = !s.off[g];
}

export function sellStock(s: State, k: number): number {
  const h = s.stock[k];
  if (!h) return 0;
  s.stock.splice(k, 1);
  return sell(s, h);
}

/**
 * L'étal du fleuriste : l'envie du prochain client. Personne ne sait nommer ce qu'il cherche : tout le monde le décrit.
 * `null` seulement quand il n'y a plus rien à vendre.
 */
export function stallWish(left: Harvest[], rng: Rng = Math.random, free: Harvest[] = left, asked = new Set<string>(), two = 0): Family | Wish | null {
  if (!left.length || !free.length) return null;
  const ids = free.map((h) => h.sp);
  return wishFor(left.map((h) => h.sp), rng, ids, asked, two) ?? SPECIES_BY_ID[ids[Math.floor(rng() * ids.length)]].family;
}
/** Ce que paie un client de l'étal, par rapport au cours : mieux s'il a ce qu'il voulait, vite, et à la suite d'autres clients ravis. */
/** Trouver la plante qu'un client ne sait pas nommer se paie mieux que tout. */
export function stallMult(match: boolean, patience: number, combo: number, clever = false): number {
  return (clever ? 1.4 + 0.2 * clamp(patience, 0, 1) : match ? 1.15 + 0.25 * clamp(patience, 0, 1) : 1.05 + 0.1 * clamp(patience, 0, 1)) + Math.min(0.3, combo * 0.1);
}
/** Vend à l'étal une plante de la réserve ; `mult` vient de `stallMult`. */
export function stallSell(s: State, h: Harvest, mult: number): number {
  const k = s.stock.indexOf(h);
  if (k < 0) return 0;
  s.stock.splice(k, 1);
  return sell(s, h, clamp(mult, 1, 1.9));
}

export function zoneIndexOfSlot(i: number): number {
  return i >= TIER_FIRST ? Math.floor((i - TIER_FIRST) / SLOTS_PER_ZONE) : i >= GARDEN_FIRST ? GARDEN_INDEX : i < BASE_SLOTS ? Math.floor(i / SLOTS_PER_ZONE) : i - BASE_SLOTS;
}
/** Un emplacement est utilisable si sa zone est aménagée et, pour une suspension, si elle est achetée. */
export function slotOpen(s: State, i: number): boolean {
  const z = zoneIndexOfSlot(i);
  if (i >= TIER_FIRST) return !!s.zonesOpen[z] && !!s.tiers?.[z];
  if (i >= GARDEN_FIRST) return !!s.zonesOpen[z] && i - GARDEN_FIRST < GARDEN_BASE * (1 + (s.gardenExt ?? 0));
  // La troisième place de la première table est encombrée tant qu'elle n'est pas réparée.
  if (i === 11 && !built(s, 6)) return false;
  return !!s.zonesOpen[z] && (i < BASE_SLOTS || !!s.extra?.[z]);
}
/** Active ou coupe le mode test. À l'arrêt, on retrouve exactement ses pièces, son argile et son engrais d'avant. */
export const TEST_COINS = 9_999_999;
export function setTestMode(s: State, on: boolean): void {
  if (on && !s.test) {
    s.test = { coins: s.coins, clay: s.clay, fert: s.fert };
    fillTest(s);
  } else if (!on && s.test) {
    Object.assign(s, { coins: s.test.coins, clay: s.test.clay, fert: s.test.fert });
    delete s.test;
  }
}
function fillTest(s: State): void {
  s.coins = Math.max(s.coins, TEST_COINS);
  s.clay = Math.max(s.clay, clayCap(s));
  s.fert = Math.max(s.fert, 99);
  if (s.trek) s.trek.rest = 0;
}
/** Prix du prochain gradin, ou null quand les quatre zones en ont un. */
export function tierPrice(s: State): number | null {
  return TIER_PRICES[(s.tiers ?? []).filter(Boolean).length] ?? null;
}
/** Agrandit la verrière : un gradin de trois pots devant l'établi de la zone. */
export function buyTier(s: State, z: number): boolean {
  const p = tierPrice(s);
  if (p === null || z < 0 || z >= ZONES.length || !s.zonesOpen[z] || s.tiers?.[z] || s.coins < p) return false;
  s.coins -= p;
  (s.tiers ??= [false, false, false, false])[z] = true;
  return true;
}
/** Ajoute la parcelle suivante au jardin. */
export function buyGardenExt(s: State): boolean {
  const n = s.gardenExt ?? 0;
  if (!s.zonesOpen[GARDEN_INDEX] || n >= GARDEN_EXT.length || s.coins < GARDEN_EXT[n].price) return false;
  s.coins -= GARDEN_EXT[n].price;
  s.gardenExt = n + 1;
  return true;
}
export function buyExtra(s: State, z: number): boolean {
  if (!s.zonesOpen[z] || s.extra?.[z] || s.coins < EXTRA_PRICES[z]) return false;
  s.coins -= EXTRA_PRICES[z];
  (s.extra ??= ZONES.map(() => false))[z] = true;
  return true;
}

export function seasonOf(s: State): { n: number; index: number; left: number } {
  const t = s.seasonT ?? 0;
  const n = Math.floor(t / SEASON_LENGTH);
  return { n, index: n % SEASONS.length, left: SEASON_LENGTH - (t % SEASON_LENGTH) };
}
export function inSeason(s: State, sp: Species): boolean {
  return SEASONS[seasonOf(s).index].fams.includes(sp.family);
}
export function contestOf(s: State): { n: number; blooms: number; claimed: number } {
  const n = seasonOf(s).n;
  if (!s.contest || s.contest.n !== n) s.contest = { n, blooms: 0, claimed: 0 };
  return s.contest;
}
/** Réclame le prochain palier du concours de saison, s'il est atteint. */
export function claimContest(s: State): { coins: number; clay: number; label: string } | null {
  const c = contestOf(s);
  const tier = CONTEST[c.claimed];
  if (!tier || c.blooms < tier.need) return null;
  c.claimed++;
  s.stats.contests = (s.stats.contests ?? 0) + 1;
  s.coins += tier.coins;
  s.clay += tier.clay;
  if (c.claimed === CONTEST.length) s.packets += 2;
  gainXp(s, 25);
  return tier;
}

/** Déplace un pot (et sa plante) vers un autre emplacement ; échange si la cible est occupée. */
export function movePot(s: State, from: number, to: number): boolean {
  if (from === to || !s.slots[from].pot || !slotOpen(s, to)) return false;
  const tmp = s.slots[to];
  s.slots[to] = s.slots[from];
  s.slots[from] = tmp;
  s.moved++;
  return true;
}

/** Aménage une nouvelle zone de la serre. */
export function openZone(s: State, z: number): boolean {
  const price = ZONE_PRICES[z];
  if (s.zonesOpen[z] || s.coins < price) return false;
  s.coins -= price;
  s.zonesOpen[z] = true;
  return true;
}
/** Une zone neuve arrive avec de quoi la remplir : une graine nouvelle qui s'y plaît. */
export function zoneGift(s: State, z: number, rng: Rng = Math.random): string | null {
  const fit = SPECIES.filter((sp) => !sp.home && sp.id !== 'semper' && ['commun', 'rare'].includes(sp.rarity) && !s.disc[sp.id]?.bloomed && !(s.seeds[sp.id] > 0) && fitOf(sp, zoneClimate(s, ZONES[z])) >= 1).sort((a, b) => Number(sizeOf(a) > 1) - Number(sizeOf(b) > 1));
  const near = fit.filter((sp) => sizeOf(sp) === sizeOf(fit[0])), got = near[Math.floor(rng() * near.length)];
  if (!got) return null;
  s.seeds[got.id] = (s.seeds[got.id] ?? 0) + 1;
  discOf(s, got.id).seen = true;
  return got.id;
}

export function buyPot(s: State, i: number): boolean {
  const price = potPrice(s);
  if (s.slots[i].pot || s.coins < price || !slotOpen(s, i)) return false;
  s.coins -= price;
  s.slots[i].pot = true;
  delete s.slots[i].pd;
  delete s.slots[i].soil;
  return true;
}

/** Places de réserve au maximum, agrandissements compris. */
export const STOCK_MAX = 12;
export function buyUpgrade(s: State, k: keyof Upgrades | 'stock'): boolean {
  if (!(k in PRICES)) return false;
  const price = PRICES[k];
  if (s.coins < price) return false;
  if (k === 'stock') {
    if (s.stockCap >= STOCK_MAX) return false;
    s.stockCap += 2;
  } else {
    if (s.upgrades[k]) return false;
    s.upgrades[k] = true;
  }
  s.coins -= price;
  return true;
}

export interface Quest { id: string; text: string; reward: number; done: (s: State) => boolean }
export const QUESTS: Quest[] = [
  { id: 'open', text: 'Ouvre ton premier sachet de graines', reward: 10, done: (s) => s.stats.opened >= 1 },
  { id: 'plant', text: 'Sème une graine dans un pot', reward: 10, done: (s) => s.stats.planted >= 1 },
  { id: 'sweep', text: 'Dégage les débris sous ta table', reward: 15, done: (s) => cleared(s, 6) },
  { id: 'bloom1', text: 'Fais fleurir ta première plante', reward: 20, done: (s) => collection(s).bloomed >= 1 },
  { id: 'look', text: 'Observe une plante à la loupe', reward: 20, done: (s) => totals(s).marks >= 1 },
  { id: 'store', text: 'Cueille ta première fleur', reward: 20, done: (s) => s.stock.length > 0 || s.stats.sold > 0 || (s.journey?.beds[0]?.some(Boolean) ?? false) },
  { id: 'fix0', text: 'Répare la table au soleil', reward: 20, done: (s) => built(s, 6) },
  { id: 'bloom2', text: 'Fais fleurir une deuxième espèce', reward: 20, done: (s) => collection(s).bloomed >= 2 },
  { id: 'fix1', text: 'Dégage et répare la porte du dehors', reward: 20, done: (s) => built(s, 3) },
  { id: 'trek1', text: 'Reconnais une plante dehors', reward: 30, done: (s) => (s.trek?.done ?? 0) >= 1 || Object.keys(s.know ?? {}).some((id) => known(s, id, 'milieu')) },
  { id: 'bloom3', text: 'Fais fleurir 3 espèces', reward: 50, done: (s) => collection(s).bloomed >= 3 },
  { id: 'fix2', text: 'Remets l\'étal debout', reward: 30, done: (s) => built(s, 5) },
  { id: 'clear1', text: 'Replante la clairière endormie de la forêt', reward: 120, done: (s) => !!s.journey?.read.w0 },
  { id: 'look8', text: 'Note 8 découvertes dans ton carnet', reward: 80, done: (s) => totals(s).marks >= 8 },
  { id: 'zone1', text: 'Remets la table fraîche en état', reward: 60, done: (s) => built(s, 4) },
  { id: 'fix4', text: 'Dégage le coin de la trappe', reward: 40, done: (s) => built(s, 7) },
  { id: 'wake', text: 'Réveille une graine à la cave', reward: 60, done: (s) => Object.keys(s.know ?? {}).some((id) => known(s, id, 'graine')) },
  { id: 'fix5', text: 'Remets l\'atelier en marche', reward: 60, done: (s) => built(s, 1) },
  { id: 'bloom6', text: 'Fais fleurir 6 espèces', reward: 100, done: (s) => collection(s).bloomed >= 6 },
  { id: 'order', text: 'Livre la commande d\'un client', reward: 80, done: (s) => s.stats.orders >= 1 },
  { id: 'page1', text: 'Complète la page d\'une plante', reward: 150, done: (s) => totals(s).full >= 1 },
  { id: 'rare', text: 'Fais fleurir une plante rare', reward: 120,
    done: (s) => Object.entries(s.disc).some(([id, d]) => d.bloomed && SPECIES_BY_ID[id].rarity !== 'commun') },
  { id: 'shrub', text: 'Fais fleurir un arbuste', reward: 200,
    done: (s) => Object.entries(s.disc).some(([id, d]) => d.bloomed && SPECIES_BY_ID[id].family === 'arbustes') },
  { id: 'clear2', text: 'Ravive l\'île du phare, dans le marais', reward: 250, done: (s) => !!s.journey?.read.w1 },
  { id: 'star3', text: 'Obtiens une plante trois étoiles ⭐⭐⭐', reward: 80, done: (s) => Object.values(s.disc).some((d) => starsOf(d) >= 3) },
  { id: 'zone2', text: 'Remets toute la serre debout', reward: 300, done: (s) => allBuilt(s) },
  { id: 'bloom10', text: 'Fais fleurir 10 espèces', reward: 300, done: (s) => collection(s).bloomed >= 10 },
  { id: 'look30', text: 'Note 30 découvertes dans ton carnet', reward: 300, done: (s) => totals(s).marks >= 30 },
  { id: 'bloom20', text: 'Fais fleurir 20 espèces', reward: 600, done: (s) => collection(s).bloomed >= 20 },
  { id: 'bloom30', text: 'Fais fleurir 30 espèces', reward: 700, done: (s) => collection(s).bloomed >= 30 },
  { id: 'clear3', text: 'Ravive le jardin d\'Odile, au bout des dunes', reward: 500, done: (s) => !!s.journey?.read.w2 },
  { id: 'page10', text: 'Complète 10 pages de ton carnet', reward: 800, done: (s) => totals(s).full >= 10 },
  { id: 'disc14', text: 'Fais fleurir toutes les espèces du carnet', reward: 1000, done: (s) => collection(s).bloomed >= SPECIES.length },
];

export function currentQuest(s: State): Quest | null {
  // On ne demande pas de livrer un client avant qu'il y en ait un.
  return QUESTS.find((q) => !s.quests[q.id] && (q.id !== 'order' || !!s.order || q.done(s))) ?? null;
}

/** Ce que paieront les objectifs déjà atteints, réglés d'un coup. */
export function questDue(s: State): number {
  let sum = 0;
  for (const q of QUESTS) { if (s.quests[q.id]) continue; if (!q.done(s)) break; sum += q.reward; }
  return sum;
}
export function claimQuest(s: State): number {
  // Des objectifs déjà dépassés se règlent ensemble : on ne félicite pas trois fois de suite pour hier.
  let sum = 0;
  for (let q = currentQuest(s); q && q.done(s); q = currentQuest(s)) {
    s.quests[q.id] = true;
    gainXp(s, 15);
    s.coins += q.reward;
    sum += q.reward;
  }
  return sum;
}

const KEY = 'grainier-save-v1';
const SPARE = KEY + '-secours';
let spared = 0;
/** Vrai si cette partie est neuve parce que rien n'a pu être lu au chargement. */
let unread = false;
/** Une partie plus avancée que celle-ci est-elle réapparue, alors qu'on n'avait rien pu lire au démarrage ? */
export function surfaced(s: State): boolean {
  if (!unread) return false;
  try {
    const old = localStorage.getItem(KEY) ?? localStorage.getItem(SPARE), was = old ? parse(old, s.lastTick) : null;
    return !!was && was.stats.opened > s.stats.opened;
  } catch { return false; }
}
/**
 * Écrit la partie. Rend faux, sans rien écrire, si une partie plus avancée a refait surface dans la mémoire du téléphone :
 * une lecture manquée au démarrage ne doit jamais effacer une vraie partie.
 */
export function save(s: State): boolean {
  try {
    if (surfaced(s)) return false;
    unread = false;
    const raw = JSON.stringify(s);
    localStorage.setItem(KEY, raw);
    // Une copie de secours toutes les cinq minutes : si l'appli meurt en pleine écriture, on n'a presque rien perdu.
    if (Date.now() - spared > 300000) { spared = Date.now(); localStorage.setItem(SPARE, raw); }
  } catch { /* stockage plein ou indisponible */ }
  return true;
}
/** Relit la partie ; si elle est abîmée, on reprend la copie de secours plutôt que de tout perdre. */
export function load(now: number): State {
  for (const key of [KEY, SPARE]) {
    try {
      const raw = localStorage.getItem(key), s = raw ? parse(raw, now) : null;
      if (s) { unread = false; return s; }
      if (raw && key === KEY) localStorage.setItem(KEY + '-abimee', raw);
    } catch { /* stockage indisponible */ }
  }
  unread = true;
  return newState(now);
}
/** Remet à niveau une partie enregistrée, quelle que soit sa version. Null si le texte n'en est pas une. */
export function parse(raw: string, now: number): State | null {
  try {
    const s = JSON.parse(raw) as State, whole = s.oven === undefined;
    if (s.v === 1 && Array.isArray(s.slots) && s.slots.length >= BASE_SLOTS) {
      // Sauvegarde de la première version : on garde tout et on ouvre les zones déjà utilisées.
      s.v = 2;
      s.packetIn = PACKET_EVERY;
      s.fresh = [];
      s.moved = 0;
      s.quests = {};
      s.zonesOpen = ZONE_PRICES.map((p, z) => p === 0 || s.slots.slice(z * SLOTS_PER_ZONE, (z + 1) * SLOTS_PER_ZONE).some((x) => x.pot));
      for (const d of Object.values(s.disc)) d.bestQ = d.bloomed ? 60 : 0;
    }
    if (s.v === 2 && Array.isArray(s.slots) && s.slots.length >= BASE_SLOTS) {
      // Sauvegarde de la deuxième version : on complète avec les nouveautés.
      const base = newState(now);
      Object.assign(s, { ...base, ...s, v: SAVE_VERSION, market: { ...base.market, ...s.market }, upgrades: { ...base.upgrades, ...s.upgrades } });
      s.v = 3;
      for (const sl of s.slots) if (sl.plant) sl.plant.vr = 0;
      for (const h of s.stock) h.vr = 0;
      for (const d of Object.values(s.disc)) d.vars = [d.bloomed, false, false];
    }
    if (s.v === 3 && Array.isArray(s.slots) && s.slots.length >= BASE_SLOTS) {
      // Troisième version : atelier, commandes, nouvelle famille. Les pots s'adaptent aux plantes en place.
      const base = newState(now);
      Object.assign(s, { ...base, ...s, v: SAVE_VERSION, market: { ...base.market, ...s.market }, stats: { ...base.stats, ...s.stats } });
      for (const sl of s.slots) {
        const need = sl.plant ? sizeOf(SPECIES_BY_ID[sl.plant.sp]) : 1;
        if (need > 1) sl.pd = { size: need, glaze: 0, pat: 0 };
      }
    }
    if (s.v === SAVE_VERSION && Array.isArray(s.slots) && s.slots.length >= BASE_SLOTS) {
      // Les suspensions sont arrivées après : on complète sans rien toucher d'autre.
      while (s.slots.length < SLOT_COUNT) s.slots.push({ pot: false, plant: null });
      // La réserve de départ est passée de 4 à 6 places : les anciennes parties gagnent les deux places.
      if (!s.stock6) { s.stockCap = Math.min(STOCK_MAX, s.stockCap + 2); s.stock6 = true; }
      // Le four unique d'avant devient le premier niveau ; la serre d'une ancienne partie reste entière.
      const old = s as unknown as { kiln?: Fire | null };
      if (whole) { s.oven = s.upgrades?.fastKiln ? 3 : 1; s.fires = old.kiln ? [old.kiln] : []; s.works = { junk: Array<number>(8).fill(15), done: Array<boolean>(9).fill(true) }; if (!s.zonesOpen[2]) s.zonesOpen[2] = true; }
      delete old.kiln;
      // Une partie recopiée à la main ou venue d'ailleurs : champs absents complétés, espèces inconnues écartées.
      const base = newState(now) as unknown as Record<string, unknown>, mine = s as unknown as Record<string, unknown>;
      for (const k of Object.keys(base)) mine[k] ??= base[k];
      for (const sl of s.slots) if (sl.plant && !SPECIES_BY_ID[sl.plant.sp]) sl.plant = null;
      s.stock = s.stock.filter((h) => SPECIES_BY_ID[h.sp]);
      s.showcase = s.showcase.map((h) => (h && SPECIES_BY_ID[h.sp] ? h : null));
      for (const id of Object.keys(s.seeds)) if (!SPECIES_BY_ID[id]) delete s.seeds[id];
      for (const id of Object.keys(s.disc)) if (!SPECIES_BY_ID[id]) delete s.disc[id];
      return s;
    }
  } catch { /* illisible */ }
  return null;
}
export function wipe(): void {
  try { localStorage.removeItem(KEY); localStorage.removeItem(SPARE); } catch { /* rien */ }
}

/** La partie sous forme de texte, à garder ou à changer de téléphone. */
export function exportSave(s: State): string {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 4096) bin += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return 'GRAINIER3:' + btoa(bin);
}
export function importSave(text: string, now: number): State | null {
  try {
    const clean = text.replace(/\s+/g, '');
    if (!clean.startsWith('GRAINIER3:')) return null;
    const bin = atob(clean.slice(10)), s = parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))), now);
    if (s) s.lastTick = Math.min(s.lastTick, now);
    return s;
  } catch { return null; }
}
