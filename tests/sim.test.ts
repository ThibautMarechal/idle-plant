import { grants } from '../src/knowledge';
import { afterEach, describe, expect, it } from 'vitest';
import { BIOMES, growsIn, SLOT_COUNT, TIER_FIRST, SPECIES, SPECIES_BY_ID, ZONES } from '../src/data';
import { LIVE } from '../src/focus';
import * as sim from '../src/sim';
import * as works from '../src/works';
import * as journey from '../src/journey';
import { learn } from '../src/knowledge';
import { CLEARINGS } from '../src/story';

function rngOf(seed: number): sim.Rng {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

// Les systèmes endormis restent testés : on les réveille le temps d'un essai.
const asleep = { ...LIVE };
afterEach(() => { Object.assign(LIVE, asleep); });

/** Une serre déjà remise debout, avec la table fraîche, trois pots et un petit four. */
function whole(): sim.State {
  const s = sim.newState(0);
  s.works = { junk: Array<number>(8).fill(15), done: Array<boolean>(9).fill(true) };
  s.zonesOpen[2] = true;
  s.slots[7].pot = true;
  s.oven = 1;
  return s;
}

/** Met en terre ce que demande une clairière, puis lève la brume. */
function revive(s: sim.State, b: number): void {
  CLEARINGS[b].want.forEach((w, k) => {
    const sp = SPECIES.find((x) => x.family === w.family && (!w.rare || x.rarity !== 'commun'))!;
    s.stock.push({ sp: sp.id, q: 80, vr: 0 });
    expect(journey.replant(s, b, k)?.sp).toBe(sp.id);
  });
  expect(journey.wake(s, b)?.page).toBe(true);
}

describe('gestes', () => {
  const pot = (over: Partial<sim.Plant> = {}) => {
    const s = sim.newState(0);
    s.slots[10].plant = { sp: 'menthe', prog: 0.3, water: 0.2, pests: 0, q: 70, vr: 0, ...over };
    return { s, p: s.slots[10].plant! };
  };
  it('un arrosage bien dosé embellit la plante, un arrosage trop long la noie', () => {
    const good = pot();
    expect(sim.pour(good.s, 10, 0.9)).toBe('parfait');
    expect(good.p.water).toBeCloseTo(0.9);
    expect(good.p.q).toBe(74);
    expect(good.p.prog).toBeCloseTo(0.34);
    const short = pot();
    expect(sim.pour(short.s, 10, 0.5)).toBe('court');
    expect(short.p.q).toBe(70);
    const flood = pot();
    expect(sim.pour(flood.s, 10, 1.2)).toBe('trop');
    expect(flood.p.water).toBe(1);
    expect(flood.p.q).toBeLessThan(70);
  });
  it('arroser une plante qui n\'a pas soif ne rapporte rien', () => {
    const { s, p } = pot({ water: 0.85 });
    expect(sim.pour(s, 10, 0.86)).toBe('rien');
    expect(sim.pour(s, 10, 0.95)).toBe('court');
    expect(p.q).toBe(70);
  });
  it('la rosée fait avancer une plante sans jamais la faire fleurir', () => {
    const { s, p } = pot();
    expect(sim.dew(s, 10)).toBe(true);
    expect(p.prog).toBeGreaterThan(0.3);
    p.prog = 0.998;
    sim.dew(s, 10);
    expect(p.prog).toBeLessThan(1);
    p.prog = 1;
    expect(sim.dew(s, 10)).toBe(false);
  });
  it('les premiers sachets ne donnent que des plantes qui tiennent dans les pots de départ', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = sim.newState(0), rng = rngOf(seed);
      s.packets = 8;
      for (let n = 0; n < 8; n++) for (const g of sim.openFreePacket(s, rng)!) expect(sim.sizeOf(SPECIES_BY_ID[g.id])).toBe(1);
    }
  });
  it('la première floraison d\'une espèce est signalée comme nouvelle, pas les suivantes', () => {
    const { s } = pot({ prog: 0.999 });
    sim.advance(s, 20000, rngOf(3));
    expect(s.fresh.some((f) => f.startsWith('menthe') && f.endsWith(':n'))).toBe(true);
    s.fresh = [];
    s.slots[10].plant = { sp: 'menthe', prog: 0.999, water: 1, pests: 0, q: 100, vr: 0 };
    sim.advance(s, 20000, rngOf(3));
    expect(s.fresh.some((f) => f.startsWith('menthe') && f.endsWith(':n'))).toBe(false);
  });
});

describe('simulation', () => {
  it('la vitrine rapporte des pourboires plafonnés, et un équipement change le climat', () => {
    const s = sim.newState(0);
    s.slots[10].plant = { sp: 'phalaenopsis', prog: 1, water: 1, pests: 0, q: 90, vr: 1 };
    expect(sim.harvestShow(s, 10)).toBe(true);
    sim.advance(s, 600 * 1000, rngOf(7));
    expect(s.tips).toBeGreaterThan(15);
    sim.advance(s, 10 * 3600 * 1000, rngOf(7));
    expect(s.tips).toBeLessThanOrEqual(sim.showcaseRate(s) * sim.TIP_CAP_SECONDS + 1e-6);
    const got = sim.collectTips(s);
    expect(s.coins).toBe(50 + got);
    s.upgrades.fan = true;
    expect(sim.zoneClimate(s, ZONES[3]).temp).toBe(2);
    sim.toggleGear(s, 'fan');
    expect(sim.zoneClimate(s, ZONES[3]).temp).toBe(3);
  });

  it('composter donne de l\'engrais, qui accélère sans faire fleurir d\'un coup', () => {
    const s = sim.newState(0);
    s.seeds.basilic = 2;
    expect(sim.compost(s, 'basilic')).toBe(true);
    sim.plantSeed(s, 10, 'basilic', () => 0.5);
    for (let k = 0; k < 2; k++) sim.fertilize(s, 10);
    expect(s.fert).toBe(0);
    expect(s.slots[10].plant!.prog).toBeCloseTo(0.5);
    expect(s.slots[10].plant!.vr).toBe(0);
  });

  it('un pot se déplace avec sa plante, et seulement vers une zone aménagée', () => {
    const s = whole();
    s.seeds.menthe = 1;
    sim.plantSeed(s, 10, 'menthe');
    expect(sim.movePot(s, 10, 0)).toBe(false);
    expect(sim.movePot(s, 10, 6)).toBe(true);
    expect(s.slots[6].plant!.sp).toBe('menthe');
    expect(s.slots[10].pot).toBe(false);
  });

  it('les sachets gratuits reviennent toutes les cinq minutes, jusqu\'à trois', () => {
    const s = sim.newState(0);
    s.packets = 0;
    sim.advance(s, 301 * 1000, rngOf(4));
    expect(s.packets).toBe(1);
    sim.advance(s, 3600 * 1000, rngOf(4));
    expect(s.packets).toBe(sim.MAX_PACKETS);
  });

  it('une zone s\'aménage contre des pièces', () => {
    const s = whole();
    expect(sim.openZone(s, 0)).toBe(false);
    s.coins = 260;
    expect(sim.openZone(s, 0)).toBe(true);
    expect(s.coins).toBe(110);
    expect(sim.buyPot(s, 0)).toBe(true);
  });

  it('le premier sachet permet de démarrer', () => {
    const s = sim.newState(0);
    const got = sim.openFreePacket(s, rngOf(1))!;
    expect(got.map((g) => g.id)).toEqual(['basilic', 'zinnia', 'dahlia']);
    expect(s.packets).toBe(1);
  });

  it('une plante bien placée fleurit, bien notée, sans jamais mourir', () => {
    const s = whole();
    s.seeds.menthe = 1;
    const porte = ZONES.findIndex((z) => z.id === 'porte') * 3 + 1;
    expect(sim.plantSeed(s, porte, 'menthe')).toBe(true);
    s.upgrades.water = true;
    s.upgrades.bugs = true;
    sim.advance(s, 20 * 1000, rngOf(2));
    sim.advance(s, 40 * 1000, rngOf(2));
    for (let t = 60; t <= 400; t += 20) sim.advance(s, t * 1000, rngOf(t));
    const p = s.slots[porte].plant!;
    expect(p.prog).toBe(1);
    expect(p.q).toBeGreaterThan(70);
    expect(s.disc.menthe.bloomed).toBe(true);
    expect(sim.starsOf(s.disc.menthe)).toBeGreaterThanOrEqual(2);
    expect(s.fresh.some((f) => f.startsWith('menthe:'))).toBe(true);
  });

  it('une plante mal placée pousse plus lentement', () => {
    expect(sim.fitOf(SPECIES_BY_ID.menthe, ZONES[3])).toBeLessThan(sim.fitOf(SPECIES_BY_ID.menthe, ZONES[2]));
  });

  it('une longue absence ne tue rien et le marché reste dans sa fourchette', () => {
    LIVE.market = true;
    const s = sim.newState(0);
    s.seeds.echeveria = 1;
    sim.plantSeed(s, 10, 'echeveria');
    sim.advance(s, 10 * 3600 * 1000, rngOf(3));
    expect(s.slots[10].plant).not.toBeNull();
    expect(s.slots[10].plant!.prog).toBe(1);
    for (const m of Object.values(s.market)) {
      expect(m.p).toBeGreaterThanOrEqual(sim.PRICE_MIN);
      expect(m.p).toBeLessThanOrEqual(sim.PRICE_MAX);
    }
    expect(s.news.length).toBeGreaterThan(0);
  });

  it('vendre rapporte selon le cours et fait baisser ce cours', () => {
    LIVE.market = true;
    const s = sim.newState(0);
    s.slots[10].plant = { sp: 'boston', prog: 1, water: 1, pests: 0, q: 100, vr: 0 };
    s.market.fougeres.p = 1.5;
    const gain = sim.harvestSell(s, 10);
    expect(gain).toBe(Math.round(14 * 1.5 * 1.5));
    expect(s.coins).toBe(50 + gain);
    expect(s.market.fougeres.p).toBeLessThan(1.5);
  });

  it('recentré : prix fixes, chenille rare et seule, arrosage sans cuve, rang récompensé', () => {
    const s = sim.newState(0);
    s.market.fougeres.p = 1.5;
    s.slots[10].plant = { sp: 'boston', prog: 1, water: 1, pests: 0, q: 100, vr: 0 };
    expect(sim.saleValue(s, s.slots[10].plant)).toBe(21);
    s.tank = 0; s.upgrades.water = true;
    expect(sim.dripOn(s, 10)).toBe(true);
    const grow = (n: number) => { s.slots.forEach((sl, i) => { sl.pot = true; if (i < n) sl.plant = { sp: 'olivier', prog: 0.2, water: 1, pests: 0, q: 80, vr: 0 }; }); };
    grow(8);
    for (let k = 1; k < 60; k++) sim.advance(s, k * 5000, () => 0.0001);
    expect(s.slots.some((x) => x.plant?.pests)).toBe(false);
    for (const sp of SPECIES.slice(0, 6)) sim.discOf(s, sp.id).bloomed = true;
    for (let k = 60; k < 80; k++) sim.advance(s, k * 5000, () => 0.0001);
    expect(s.slots.filter((x) => x.plant?.pests).length).toBe(1);
    const coins = s.coins, packets = s.packets;
    let paid = 0, rank = 0;
    for (const sp of SPECIES.slice(0, 8)) { const l = learn(s, sp.id, 'feuille'); paid += l.coins; rank += l.prize ?? 0; }
    expect(rank).toBe(100);
    expect(s.coins).toBe(coins + paid + rank);
    expect(s.packets).toBe(packets + 1);
  });

  it('la réserve a une capacité limitée', () => {
    const s = sim.newState(0);
    expect(s.stockCap).toBe(6);
    for (let k = 0; k < 6; k++) s.stock.push({ sp: 'aloe', q: 50, vr: 0 });
    s.slots[10].plant = { sp: 'aloe', prog: 1, water: 1, pests: 0, q: 50, vr: 0 };
    expect(sim.harvestStore(s, 10)).toBe(false);
  });

  it('les sachets ciblés ne donnent que la famille demandée', () => {
    const s = sim.newState(0);
    s.coins = 1000;
    const got = sim.buyPacket(s, rngOf(5), 'orchidees')!;
    expect(got.every((g) => SPECIES_BY_ID[g.id].family === 'orchidees')).toBe(true);
  });

  it('taille : demandée à mi-croissance, elle accélère la suite', () => {
    LIVE.prune = true;
    const s = sim.newState(0);
    const i = s.slots.findIndex((sl) => sl.pot);
    s.slots[i].plant = { sp: 'thym', prog: 0.5, water: 1, pests: 0, q: 50, vr: 0 };
    expect(sim.prune(s, i)).toBe(false);
    sim.advance(s, 1000, () => 0.99);
    expect(s.slots[i].plant!.cut).toBe(1);
    expect(sim.prune(s, i)).toBe(true);
    expect(sim.prune(s, i)).toBe(false);
    expect(s.slots[i].plant!.cut).toBe(2);
  });

  it('tour et pinceau : la forme et le dessin suivent le pot', () => {
    const s = whole();
    s.clay = 5;
    s.coins = 20;
    expect(sim.startPot(s, 1, [0.05, 0.2, 0.3, 0.4, 0.5, 0.9, 0.3])).toBe(true);
    expect(s.fires[0].prof).toEqual([0.15, 0.2, 0.3, 0.4, 0.48, 0.48, 0.3]);
    sim.advance(s, 121_000, () => 0.5);
    expect(sim.collectKiln(s)).toBe(true);
    expect(s.shelf[0].prof).toHaveLength(7);
    expect(sim.savePaint(s, 'shelf', 0, 8, 'a')).toBe(false); // émail verrouillé
    expect(sim.savePaint(s, 'shelf', 0, 1, '..b.')).toBe(true);
    expect(s.shelf[0]).toMatchObject({ glaze: 1, paint: '..b.', pv: 1 });
    expect(s.coins).toBe(5);
    expect(sim.savePaint(s, 'shelf', 0, 1, '....')).toBe(false); // plus assez de pièces
  });

  it('atelier : façonner, défourner, poser, peindre', () => {
    const s = whole();
    s.clay = 9;
    expect(sim.startPot(s, 3)).toBe(true);
    expect(sim.startPot(s, 1)).toBe(false);
    expect(sim.collectKiln(s)).toBe(false);
    sim.advance(s, 901_000, () => 0.5);
    expect(sim.collectKiln(s)).toBe(true);
    expect(s.shelf).toEqual([{ size: 3, glaze: 0, pat: 0 }]);
    expect(sim.placePot(s, 0, 0)).toBe(false); // zone fermée
    expect(sim.placePot(s, 6, 0)).toBe(true);
    expect(sim.potSize(s.slots[6])).toBe(3);
    s.coins = 100;
    expect(sim.savePaint(s, 'slot', 6, 1, 'x')).toBe(true);
    expect(sim.savePaint(s, 'slot', 6, 8, 'x')).toBe(false); // émail verrouillé
    expect(s.coins).toBe(100 - sim.PAINT_PRICE);
  });

  it('un arbuste exige un pot à sa taille', () => {
    const s = whole();
    s.seeds.figuier = 1;
    expect(sim.plantSeed(s, 7, 'figuier', () => 0.5)).toBe(false);
    s.slots[7].pd = { size: 3, glaze: 0, pat: 0 };
    expect(sim.plantSeed(s, 7, 'figuier', () => 0.5)).toBe(true);
  });

  it('boutures et commandes', () => {
    const s = sim.newState(0);
    s.slots[7].plant = { sp: 'basilic', prog: 1, water: 1, pests: 0, q: 90, vr: 0 };
    expect(sim.takeCutting(s, 7, 2)).toBe(2);
    expect(s.seeds.basilic).toBe(2);
    expect(s.slots[7].plant!.prog).toBe(0.7); // la plante mère reste et repart de plus bas
    s.slots[7].plant = { sp: 'basilic', prog: 1, water: 1, pests: 0, q: 90, vr: 0 };
    s.order = { who: 'Test', family: 'aromatiques', minQ: 85, coins: 40, clay: 3, left: 100 };
    const coins = s.coins, clay = s.clay;
    expect(sim.deliver(s, 7)).toBeGreaterThan(40);
    expect(s.coins).toBeGreaterThan(coins + 40);
    expect(s.clay).toBe(clay + 3);
    expect(s.order).toBeNull();
  });

  it('croisement : deux communes de même famille donnent une rare', () => {
    const s = sim.newState(0);
    s.coins = 100;
    s.slots[7].plant = { sp: 'basilic', prog: 1, water: 1, pests: 0, q: 90, vr: 0 };
    s.slots[9].plant = { sp: 'menthe', prog: 1, water: 1, pests: 0, q: 90, vr: 0 };
    s.slots[10].plant = { sp: 'aloe', prog: 1, water: 1, pests: 0, q: 90, vr: 0 };
    expect(sim.crossBlock(s, 7, 10)).not.toBe('');
    const from = sim.pollinate(s, 7, 9);
    expect(from).toBe('basilic');
    expect(s.coins).toBe(100 - sim.CROSS_FEE.commun);
    expect(s.slots[7].plant?.prog).toBe(0.7);
    expect(sim.pollinate(s, 7, 9)).toBe('');
    const got = sim.crossSeed(s, from, () => 0);
    expect(got.id).toBe('lavande');
    expect(s.seeds.lavande).toBe(1);
  });

  it('cadeau du jour : une fois par jour, la série grandit', () => {
    const s = sim.newState(0);
    s.stats.opened = 1;
    expect(sim.claimDaily(s, '2026-11-12', '2026-11-11')?.streak).toBe(1);
    expect(sim.claimDaily(s, '2026-11-12', '2026-11-11')).toBeNull();
    expect(sim.claimDaily(s, '2026-11-13', '2026-11-12')?.coins).toBe(40);
    // Une semaine sans venir : la série attend, elle ne retombe pas.
    expect(sim.claimDaily(s, '2026-11-20', '2026-11-19')?.streak).toBe(2);
  });

  it('niveau : l\'expérience fait monter de niveau et récompense', () => {
    LIVE.levels = true;
    const s = sim.newState(0);
    const coins = s.coins, packets = s.packets;
    sim.gainXp(s, sim.xpNeed(3));
    expect(s.level).toBe(3);
    expect(s.coins).toBe(coins + 50 + 75);
    expect(s.packets).toBe(packets + 2);
    expect(s.fresh).toEqual(['lvl:2', 'lvl:3']);
  });

  it('trophées : réclamés une seule fois, quand l\'objectif est atteint', () => {
    const s = sim.newState(0);
    expect(sim.claimTrophy(s, 'sold1')).toBe(0);
    s.stats.sold = 10;
    expect(sim.claimTrophy(s, 'sold1')).toBe(40);
    expect(sim.claimTrophy(s, 'sold1')).toBe(0);
  });

  it('saisons : les familles de saison poussent plus vite et comptent au concours', () => {
    const s = sim.newState(0);
    expect(sim.seasonOf(s).index).toBe(0);
    s.slots[9].plant = { sp: 'pensee', prog: 0.99, water: 1, pests: 0, q: 90, vr: 0 };
    sim.advance(s, 20_000, () => 0.99);
    expect(sim.contestOf(s).blooms).toBe(1);
    sim.contestOf(s).blooms = 3;
    expect(sim.claimContest(s)?.label).toBe('Bronze');
    expect(sim.claimContest(s)).toBeNull();
    sim.advance(s, 20_000 + 1200_000, () => 0.99);
    expect(sim.seasonOf(s).index).toBe(1);
    expect(sim.contestOf(s).blooms).toBe(0);
  });

  it('suspension : un emplacement de plus par zone aménagée', () => {
    const s = whole();
    expect(s.slots.length).toBe(SLOT_COUNT);
    expect(sim.slotOpen(s, 14)).toBe(false);
    s.coins = 1000;
    expect(sim.buyExtra(s, 0)).toBe(false); // zone pas encore aménagée
    expect(sim.buyExtra(s, 2)).toBe(true);
    expect(sim.slotOpen(s, 14)).toBe(true);
    expect(sim.buyPot(s, 14)).toBe(true);
  });

  it('le jardin s\'achète, ouvre trois emplacements et suit le climat des saisons', () => {
    const s = sim.newState(0);
    expect(sim.slotOpen(s, 16)).toBe(false);
    s.coins = 1000;
    expect(sim.openZone(s, 4)).toBe(true);
    expect(s.coins).toBe(400);
    expect(sim.slotOpen(s, 18)).toBe(true);
    expect(sim.zoneOfSlot(17).id).toBe('jardin');
    const spring = sim.zoneClimate(s, sim.zoneOfSlot(16)).temp;
    s.seasonT = 3 * 20 * 60 + 1;
    expect(sim.zoneClimate(s, sim.zoneOfSlot(16)).temp).toBeLessThan(spring);
  });

  it('chaque espèce se trouve dans exactement une région, et les fougères tropicales ne poussent pas sous les sapins', () => {
    for (const sp of SPECIES) expect(BIOMES.filter((b) => growsIn(sp, b)).length, sp.id).toBe(1);
    expect(growsIn(SPECIES_BY_ID.boston, BIOMES[0])).toBe(false);
  });
  it('expédition : trouvailles du milieu, panier limité, et on repart quand on veut', () => {
    const s = sim.newState(0);
    let k = 0;
    const rng = () => ((k += 0.137) % 1);
    const finds = sim.trekFinds(s, 0, rng);
    expect(finds.length).toBe(18);
    for (const f of finds.filter((x) => x.tier === 2)) expect(SPECIES_BY_ID[f.id].rarity).not.toBe('commun');
    for (const f of finds) expect(growsIn(SPECIES_BY_ID[f.id], BIOMES[0]) && sim.sizeOf(SPECIES_BY_ID[f.id]) === 1).toBe(true);
    for (const f of finds.filter((x) => x.hidden)) expect(SPECIES_BY_ID[f.id].rarity).not.toBe('commun');
    expect(sim.trekFinds(s, 1, rng).length).toBe(0);
    const ids = finds.map((f) => f.id);
    const got = sim.trekEnd(s, ids, [ids[0]]);
    expect(got.length).toBe(sim.basketCap(s) + 1);
    expect(Object.values(s.seeds).reduce((a, b) => a + b, 0)).toBe(5);
    expect(sim.trekFinds(s, 0, rng).length).toBe(18);
    s.coins = 2000;
    expect(sim.buyBasket(s)).toBe(true);
    expect(sim.basketCap(s)).toBe(6);
    expect(sim.buyTrekGear(s, 'lantern')).toBe(true);
    expect(sim.trekSetup(s).time).toBe(180);
    const coins = s.coins;
    sim.advance(s, 4000 * 1000);
    sim.trekEnd(s, [], [], { clay: 2, coins: 40 });
    expect(s.coins).toBe(coins + 40);
  });

  it('vend plus cher à l\'étal quand le client est ravi', () => {
    const s = sim.newState(0);
    const h = { sp: 'thym', q: 80, vr: 0 };
    s.stock.push(h, { sp: 'thym', q: 80, vr: 0 });
    const base = sim.saleValue(s, h);
    expect(sim.stallMult(true, 1, 3)).toBeCloseTo(1.7);
    expect(sim.stallMult(false, 0, 0)).toBeCloseTo(1.05);
    const gain = sim.stallSell(s, h, sim.stallMult(true, 1, 0));
    expect(gain).toBe(Math.round(base * 1.4));
    expect(s.stock.length).toBe(1);
    expect(sim.stallSell(s, h, 1.4)).toBe(0);
    expect(sim.stallWish([], () => 0.9)).toBeNull();
    // Tout le monde décrit sa plante, même devant une seule espèce, et la réponse est sur l'étal.
    const w = sim.stallWish(s.stock, () => 0.9);
    expect(w && typeof w === 'object' && grants(w, 'thym')).toBe(true);
  });

  it('ouvre les régions de la planète de proche en proche', () => {
    const s = sim.newState(0);
    s.coins = 5000;
    s.stockCap = 12;
    expect(sim.trekReach(s)).toBe(1);
    expect(sim.planetFinds(s, Math.random).length).toBe(9);
    // On ne paie plus les régions : c'est en ravivant la clairière d'avant que la brume recule.
    expect(sim.openBiome(s, 1)).toBe(false);
    revive(s, 0);
    expect(sim.trekReach(s)).toBe(2);
    revive(s, 1);
    expect(sim.trekReach(s)).toBe(3);
    const finds = sim.planetFinds(s, Math.random);
    expect(finds.length).toBe(22);
    expect(finds.filter((f) => f.ring === 2 && f.tier === 2).length).toBe(3);
  });
});

describe('extensions du jardin', () => {
  it('ouvre trois emplacements de plus par parcelle, dans l\'ordre et contre des pièces', () => {
    const s = sim.newState(0);
    s.zonesOpen[4] = true;
    expect(sim.slotOpen(s, 18)).toBe(true);
    expect(sim.slotOpen(s, 19)).toBe(false);
    s.coins = 100;
    expect(sim.buyGardenExt(s)).toBe(false);
    s.coins = 6000;
    expect(sim.buyGardenExt(s)).toBe(true);
    expect(s.coins).toBe(4500);
    expect(sim.slotOpen(s, 21)).toBe(true);
    expect(sim.slotOpen(s, 22)).toBe(false);
    expect(sim.buyGardenExt(s)).toBe(true);
    expect(sim.slotOpen(s, 24)).toBe(true);
    expect(sim.buyGardenExt(s)).toBe(false);
  });
});

describe('jour, nuit et arrosage automatique', () => {
  it('fait tourner une journée d\'une heure, de 6 h à 6 h', () => {
    const s = sim.newState(0);
    expect(sim.hourOf(s)).toBe(6);
    expect(sim.isNight(s)).toBe(false);
    sim.advance(s, 2400 * 1000);
    expect(Math.round(sim.hourOf(s))).toBe(22);
    expect(sim.isNight(s)).toBe(true);
    expect(sim.dayOf(s)).toBe(0);
    sim.advance(s, 3700 * 1000);
    expect(sim.dayOf(s)).toBe(1);
    expect(sim.isNight(s)).toBe(false);
  });
  it('puise dans la cuve, s\'arrête quand elle est vide ou la vanne fermée, et se remplit à l\'aube', () => {
    LIVE.tank = true;
    const s = sim.newState(0);
    s.slots[7].plant = { sp: 'calathea', prog: 0.1, water: 0.1, pests: 0, q: 50, vr: 0 };
    s.upgrades.water = true;
    sim.advance(s, 2000, () => 0.99);
    expect(s.slots[7].plant!.water).toBeGreaterThan(0.9);
    expect(sim.tankOf(s)).toBe(sim.tankCap(s) - 1);
    s.tank = 0;
    s.slots[7].plant!.water = 0.1;
    sim.advance(s, 4000, () => 0.99);
    expect(s.slots[7].plant!.water).toBeLessThan(0.2);
    expect(sim.pumpStroke(s)).toBe(true);
    expect(sim.tankOf(s)).toBe(sim.PUMP_STROKE);
    sim.toggleValve(s, sim.zoneIndexOfSlot(7));
    sim.advance(s, 6000, () => 0.99);
    expect(s.slots[7].plant!.water).toBeLessThan(0.2);
    sim.advance(s, 3601 * 1000, () => 0.99);
    expect(sim.tankOf(s)).toBe(sim.tankCap(s));
    s.coins = 1000;
    expect(sim.buyTank(s)).toBe(true);
    expect(sim.tankCap(s)).toBe(500);
  });

  it('continents : débloqués par l\'almanach et les pièces, avec leurs espèces à eux', () => {
    const s = sim.newState(0);
    s.coins = 100000;
    expect(sim.landOpen(s, 1)).toBe(false);
    expect(sim.openBiome(s, 3)).toBe(false);
    expect(sim.biomeBlock(s, 3)).toContain('25');
    for (const sp of SPECIES.filter((x) => !x.home).slice(0, 25)) s.disc[sp.id] = { seen: true, bloomed: true, best: 50, vars: [true, false, false] } as never;
    expect(sim.openBiome(s, 4)).toBe(false);
    expect(sim.openBiome(s, 3)).toBe(true);
    expect(sim.setLand(s, 2)).toBe(false);
    expect(sim.setLand(s, 1)).toBe(true);
    expect(sim.trekReach(s)).toBe(1);
    const finds = sim.planetFinds(s, Math.random);
    expect(finds.length).toBe(9);
    for (const f of finds) expect(SPECIES_BY_ID[f.id].home).toBe('jungle');
    revive(s, 3);
    expect(sim.trekReach(s)).toBe(2);
    expect(sim.planetFinds(s, Math.random).some((f) => SPECIES_BY_ID[f.id].home === 'mangrove')).toBe(true);
    // Chez soi, on ne trouve jamais les plantes des autres continents, ni dans les sachets.
    for (const f of sim.planetFinds(s, Math.random, 0)) expect(SPECIES_BY_ID[f.id].home).toBeUndefined();
    for (let k = 0; k < 40; k++) for (const id of sim.rollSeeds(s, Math.random)) expect(SPECIES_BY_ID[id].home).toBeUndefined();
    // Chaque milieu lointain a de quoi remplir tous les paliers.
    for (const h of ['jungle', 'mangrove', 'volcan', 'taiga', 'toundra', 'cimes']) expect(SPECIES.filter((x) => x.home === h).length).toBeGreaterThanOrEqual(4);
  });

  it('équipement à plusieurs niveaux, et anciennes bottes reprises', () => {
    const s = sim.newState(0);
    s.coins = 100000;
    sim.trekOf(s).boots = true;
    expect(sim.gearLv(s, 'boots')).toBe(1);
    expect(sim.trekSetup(s).speed).toBeCloseTo(1.2);
    for (let k = 0; k < 4; k++) expect(sim.buyTrekGear(s, 'boots')).toBe(true);
    expect(sim.buyTrekGear(s, 'boots')).toBe(false);
    expect(sim.trekSetup(s).speed).toBeCloseTo(1.8);
    expect(sim.trekSetup(s).slow).toBeCloseTo(0.35);
    sim.buyTrekGear(s, 'machete'); sim.buyTrekGear(s, 'shovel'); sim.buyTrekGear(s, 'gloves'); sim.buyTrekGear(s, 'compass');
    const st = sim.trekSetup(s);
    expect([st.slow, st.loot, st.ease, st.compass]).toEqual([0.5, 1.5, 0.5, 1]);
    for (let k = 0; k < 4; k++) sim.buyTrekGear(s, 'compass');
    expect(sim.gearNext(s, 'compass')).toBe(0);
    for (const k of ['boots', 'lantern', 'machete', 'gloves', 'shovel', 'compass'] as const) expect(sim.gearNext(s, k) === 0 || k !== 'compass').toBe(true);
    s.coins = 10;
    expect(sim.buyTrekGear(s, 'lantern')).toBe(false);
  });

  it('terre du pot et soif des plantes', () => {
    const s = sim.newState(0);
    const aloe = SPECIES_BY_ID['aloe'];
    expect(aloe.soil).toBe('sableux');
    expect(aloe.thirst).toBe(1);
    expect(sim.soilFit(aloe, 'sableux')).toBe(1);
    expect(sim.soilFit(aloe, 'universel')).toBeLessThan(1);
    expect(sim.soilFit(aloe, 'humus')).toBeLessThan(sim.soilFit(aloe, 'universel'));
    s.coins = 100;
    const i = s.slots.findIndex((sl) => sl.pot);
    expect(sim.setSoil(s, i, 'sableux')).toBe(true);
    expect(s.coins).toBe(70);
    expect(sim.setSoil(s, i, 'sableux')).toBe(false);
    s.slots[i].plant = { sp: 'aloe', prog: 0.2, water: 0.8, pests: 0, q: 50, vr: 0 };
    expect(sim.drowns(s, i)).toBe(true);
    sim.water(s, i);
    expect(s.slots[i].plant!.q).toBe(42);
    expect(sim.waterLast(aloe)).toBeGreaterThan(sim.waterLast(SPECIES_BY_ID['menthe']));
  });
});

describe('cave à champignons', () => {
  it('pousse surtout la nuit, se cueille en trois volées et pourrit si on attend', () => {
    const s = sim.newState(0);
    s.coins = 5000;
    expect(sim.openCave(s)).toBe(true);
    s.cave!.beds = [null, null, null];
    expect(s.cave!.beds.length).toBe(3);
    expect(sim.seedBed(s, 0, 'pleurote')).toBe(false); // il faut d'abord des cueillettes
    expect(sim.seedBed(s, 0, 'paris')).toBe(true);
    const b = s.cave!.beds[0]!;
    s.clock = 0; // 6 h du matin : le jour
    const day = sim.mushRate(s, b);
    s.clock = 2700; // nuit
    expect(sim.mushRate(s, b)).toBeGreaterThan(day * 2.5);
    b.prog = 1;
    const coins = s.coins;
    const gain = sim.pickBed(s, 0);
    expect(gain).toBeGreaterThan(0);
    expect(s.coins).toBe(coins + gain);
    expect(s.cave!.beds[0]!.flush).toBe(1);
    s.cave!.beds[0]!.prog = 1; sim.pickBed(s, 0);
    s.cave!.beds[0]!.prog = 1; sim.pickBed(s, 0);
    expect(s.cave!.beds[0]).toBeNull();
    expect(s.cave!.total).toBe(3);
    expect(sim.mushOpen(s, 'pleurote')).toBe(true);
    sim.seedBed(s, 1, 'paris');
    const r = s.cave!.beds[1]!;
    r.prog = 1; r.over = sim.MUSH_ROT;
    expect(sim.mushRotten(r)).toBe(true);
    expect(sim.pickBed(s, 1)).toBe(0);
  });
  it('le support sèche et brumiser le remouille', () => {
    const s = sim.newState(0);
    s.coins = 5000;
    sim.openCave(s);
    sim.seedBed(s, 0, 'paris');
    const b = s.cave!.beds[0]!;
    sim.advance(s, 600 * 1000, () => 0.5);
    expect(b.wet).toBeLessThan(0.2);
    sim.mistBed(s, 0, 1);
    expect(b.wet).toBe(1);
  });
});

describe('agrandir la verrière', () => {
  it('un gradin par zone ajoute trois emplacements, de plus en plus cher', () => {
    const s = sim.newState(0);
    s.coins = 50000;
    s.zonesOpen = [true, true, true, true, false];
    const first = TIER_FIRST;
    expect(sim.slotOpen(s, first)).toBe(false);
    expect(sim.zoneIndexOfSlot(first + 4)).toBe(1);
    const p0 = sim.tierPrice(s)!;
    expect(sim.buyTier(s, 1)).toBe(true);
    expect(s.coins).toBe(50000 - p0);
    expect(sim.slotOpen(s, first + 3)).toBe(true);
    expect(sim.slotOpen(s, first)).toBe(false);
    expect(sim.buyTier(s, 1)).toBe(false);
    expect(sim.tierPrice(s)!).toBeGreaterThan(p0);
    expect(s.slots.length).toBe(SLOT_COUNT);
  });
});

describe('mode test', () => {
  it('rend tout illimité puis restitue les vraies réserves', () => {
    const s = sim.newState(0);
    s.coins = 123; s.clay = 2; s.fert = 1;
    sim.setTestMode(s, true);
    expect(s.coins).toBe(sim.TEST_COINS);
    s.coins -= 5000;
    sim.advance(s, 1000);
    expect(s.coins).toBe(sim.TEST_COINS);
    sim.setTestMode(s, false);
    expect([s.coins, s.clay, s.fert]).toEqual([123, 2, 1]);
    expect(s.test).toBeUndefined();
  });
});

describe('la serre à l\'abandon', () => {
  it('on débarrasse, on fait fleurir, on paie : dans cet ordre', () => {
    const s = sim.newState(0), job = works.nextWork(s)!;
    s.coins = 500;
    expect(job.id).toBe('sud');
    expect(sim.slotOpen(s, 11)).toBe(false);
    expect(works.repair(s, 'sud')).toBe(false);
    for (let k = 0; k < works.JUNK; k++) expect(works.clear(s, job.wall, k)).not.toBeNull();
    expect(works.clear(s, job.wall, 0)).toBeNull(); // rien à trouver deux fois
    expect(works.repair(s, 'sud')).toBe(false); // aucune espèce fleurie
    sim.discOf(s, 'menthe').bloomed = true;
    const coins = s.coins;
    expect(works.repair(s, 'sud')).toBe(true);
    expect(s.coins).toBe(coins - job.cost);
    expect(sim.slotOpen(s, 11)).toBe(true);
    expect(s.slots[11].pot).toBe(true);
    expect(works.nextWork(s)!.id).toBe('porte');
  });

  it('un lieu n\'existe qu\'une fois son pan réparé', () => {
    const s = sim.newState(0);
    for (const sp of SPECIES.slice(0, 20)) sim.discOf(s, sp.id).bloomed = true;
    expect(journey.unlocked(s, 'trek')).toBe(false);
    s.works!.done[3] = true;
    expect(journey.unlocked(s, 'trek')).toBe(true);
    expect(journey.unlocked(s, 'cave')).toBe(false);
  });

  it('Odile cuit plusieurs pots à la fois, contre des pièces, puis on s\'équipe', () => {
    const s = sim.newState(0);
    s.clay = 50; s.coins = 200;
    expect(sim.startPot(s, 1)).toBe(false); // pas de four
    for (let k = 0; k < 3; k++) expect(sim.startPot(s, 1, undefined, true)).toBe(true);
    expect(s.coins).toBe(200 - 3 * sim.ODILE[0]);
    expect(s.fires).toHaveLength(3);
    s.coins = 5000;
    expect(sim.buyOven(s)).toBe(true);
    expect(s.oven).toBe(1);
    expect(sim.startPot(s, 1)).toBe(true);
    expect(sim.startPot(s, 1)).toBe(false); // une seule place
    expect(sim.buyOven(s)).toBe(true);
    expect(sim.startPot(s, 1)).toBe(true);
  });

  it('une graine semée a soif, et chaque pot s\'arrose à part', () => {
    const s = sim.newState(0);
    s.seeds.menthe = 2;
    sim.plantSeed(s, 9, 'menthe'); sim.plantSeed(s, 10, 'menthe');
    const dry = s.slots[10].plant!.water;
    expect(dry).toBeLessThan(0.5);
    expect(sim.water(s, 9)).toBe(true);
    expect(s.slots[9].plant!.water).toBe(1);
    expect(s.slots[10].plant!.water).toBe(dry);
  });

  it('une partie d\'avant la version 4 garde sa serre entière et son four', () => {
    const old = JSON.parse(JSON.stringify(sim.newState(0)));
    delete old.works; delete old.oven; delete old.fires;
    old.kiln = { size: 2, left: 40 }; old.upgrades.fastKiln = true;
    const s = sim.importSave(sim.exportSave(old), 0)!;
    expect(works.allBuilt(s)).toBe(true);
    expect(s.oven).toBe(3);
    expect(s.fires).toHaveLength(1);
    expect(s.zonesOpen[2]).toBe(true);
  });
});
