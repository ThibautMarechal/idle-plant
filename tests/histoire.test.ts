import { describe, expect, it } from 'vitest';
import { BIOMES, SEASONS, SPECIES, SPECIES_BY_ID } from '../src/data';
import * as extras from '../src/extras';
import * as journey from '../src/journey';
import * as sim from '../src/sim';
import { ALL_PAGES, CLEARINGS, PAGES, REGULARS, REGULAR_IDS } from '../src/story';

const half = () => 0.5;
/** Une serre où les `n` premières espèces ont déjà fleuri. */
function grown(n: number): sim.State {
  const s = sim.newState(0);
  for (const sp of SPECIES.slice(0, n)) { const d = sim.discOf(s, sp.id); d.seen = d.bloomed = true; d.bestQ = 95; }
  return s;
}
function fill(s: sim.State, b: number): void {
  CLEARINGS[b].want.forEach((w, k) => {
    s.stock.push({ sp: SPECIES.find((x) => x.family === w.family && (!w.rare || x.rarity !== 'commun'))!.id, q: 80, vr: 0 });
    journey.replant(s, b, k);
  });
}

describe('histoire', () => {
  it('chaque région a sa clairière et sa planche, et chaque demande peut être satisfaite', () => {
    expect(CLEARINGS.length).toBe(BIOMES.length);
    expect(PAGES.length).toBe(BIOMES.length);
    expect(new Set(ALL_PAGES.map((p) => p.id)).size).toBe(ALL_PAGES.length);
    for (const c of CLEARINGS) {
      expect(SPECIES_BY_ID[c.seed]).toBeTruthy();
      for (const w of c.want) expect(SPECIES.some((x) => x.family === w.family && (!w.rare || x.rarity !== 'commun'))).toBe(true);
    }
  });

  it('une clairière ne demande que des plantes trouvables avant de l\'atteindre', () => {
    CLEARINGS.forEach((c, b) => {
      const reach = (x: (typeof SPECIES)[number]) => !x.home || BIOMES.findIndex((z) => z.id === x.home) <= b;
      for (const w of c.want) expect(SPECIES.some((x) => x.family === w.family && (!w.rare || x.rarity !== 'commun') && reach(x))).toBe(true);
    });
  });

  it('replanter prend la plante la moins chère et laisse les trésors', () => {
    const s = sim.newState(0), w = CLEARINGS[0].want[0], [cheap, dear] = SPECIES.filter((x) => x.family === w.family).sort((a, b) => a.value - b.value).filter((_, i, a) => i === 0 || i === a.length - 1);
    s.stock.push({ sp: dear.id, q: 95, vr: 2 }, { sp: cheap.id, q: 40, vr: 0 });
    expect(journey.replant(s, 0, 0)?.sp).toBe(cheap.id);
    expect(s.stock.map((h) => h.sp)).toEqual([dear.id]);
  });

  it('la récompense d\'une clairière est fixe et ne tombe qu\'une fois', () => {
    const s = sim.newState(0);
    s.level = 30;
    s.xp = 1e6;
    fill(s, 0);
    const coins = s.coins;
    expect(journey.wake(s, 0)).toMatchObject({ coins: CLEARINGS[0].coins, seed: CLEARINGS[0].seed, opened: 1, page: true });
    expect(s.coins).toBe(coins + CLEARINGS[0].coins);
    expect(journey.wake(s, 0)).toBeNull();
  });

  it('quitter pendant le réveil ne fait rien perdre', () => {
    const s = sim.newState(0);
    fill(s, 0);
    const back = sim.parse(JSON.stringify(s), 0)!;
    expect(journey.settle(back)).toEqual([0]);
    expect(sim.trekReach(back)).toBe(2);
    expect(journey.settle(back)).toEqual([]);
  });

  it('l\'histoire finie, la brume redescend à la saison suivante', () => {
    const s = sim.newState(0);
    BIOMES.forEach((_, b) => { sim.trekOf(s).open[b] = true; fill(s, b); journey.wake(s, b); });
    expect(journey.ended(s)).toBe(true);
    journey.stepFog(s);
    s.seasonT = (s.seasonT ?? 0) + 60 * 20;
    journey.stepFog(s);
    const b = BIOMES.findIndex((_, k) => journey.fogged(s, k));
    expect(b).toBeGreaterThanOrEqual(0);
    fill(s, b);
    expect(journey.wake(s, b)).toMatchObject({ page: false });
    expect(journey.fogged(s, b)).toBe(false);
  });

  it('les lettres arrivent dans l\'ordre, avec leur cadeau', () => {
    const s = sim.newState(0), j = journey.journeyOf(s);
    for (const r of REGULAR_IDS) for (const l of REGULARS[r].letters) {
      j.friends[r] = l.at - 1;
      expect(journey.mail(s)).toBeNull();
      j.friends[r] = l.at;
      const coins = s.coins;
      expect(journey.openMail(s)?.letter).toBe(l);
      expect(s.coins).toBe(coins + (l.gift.coins ?? 0));
    }
  });

  it('les lieux se découvrent un à un', () => {
    const count = (n: number) => { const s = grown(n); s.works!.done.fill(true); return journey.FEATURES.filter((f) => journey.unlocked(s, f)).length; };
    expect(count(0)).toBe(1);
    for (let n = 1; n <= 16; n++) expect(count(n) - count(n - 1)).toBeLessThanOrEqual(1);
    expect(count(16)).toBe(journey.FEATURES.length);
  });
});

describe('envies de revenir', () => {
  it('le pépiniériste vend un plant à mi-croissance', () => {
    const s = grown(12);
    extras.stepNursery(s, 1, half);
    expect(s.nursery).toBeTruthy();
    s.coins = 1000;
    const { price } = s.nursery!, i = extras.buyNursery(s);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(s.coins).toBe(1000 - price);
    expect(s.slots[i].plant?.prog).toBe(extras.NURSERY_PROG);
  });

  it('le surplus de graines se composte en gardant trois de chaque', () => {
    const s = sim.newState(0);
    s.seeds = { menthe: 10, lavande: 2, pensee: 4 };
    expect(sim.compostSpare(s)).toBe(8);
    expect(s.seeds).toEqual({ menthe: 3, lavande: 2, pensee: 3 });
  });

  it('une alerte ne sonne qu\'une fois par hausse', () => {
    const s = sim.newState(0);
    extras.toggleAlert(s, 'fleurs');
    s.market.fleurs.p = 1.4;
    expect(extras.ringing(s)).toEqual(['fleurs']);
    expect(extras.ringing(s)).toEqual([]);
    s.market.fleurs.p = 1;
    extras.ringing(s);
    s.market.fleurs.p = 1.35;
    expect(extras.ringing(s)).toEqual(['fleurs']);
  });

  it('trois questions par jour, toujours les mêmes tant qu\'on n\'y a pas répondu, avec une seule bonne réponse', () => {
    const s = grown(30);
    for (let day = 0; day < 40; day++) {
      s.quiz = undefined;
      s.clock = day * 3600 + 10;
      for (let n = 0; n < extras.QUIZ_COUNT; n++) {
        const q = extras.question(s)!;
        expect(extras.question(s)).toEqual(q);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options.length).toBe(3);
        expect(extras.answer(s, q.right).ok).toBe(true);
      }
      expect(extras.question(s)).toBeNull();
    }
  });

  it('un papillon ne vient que pour une fleur qu\'il aime', () => {
    const s = sim.newState(0);
    expect(extras.visitor(s, half)).toBeNull();
    for (const m of extras.MOTHS.filter((x) => !x.night)) {
      s.slots[7].plant = { sp: SPECIES.find((x) => x.family === m.likes)!.id, prog: 1, water: 1, pests: 0, q: 80, vr: 0 };
      expect(extras.visitor(s, half)?.moth.likes).toBe(m.likes);
    }
    expect(extras.meet(s, 'citron').first).toBe(true);
    expect(extras.meet(s, 'citron').first).toBe(false);
  });

  it('transmettre la serre garde les souvenirs et donne des racines', () => {
    const s = grown(40);
    s.coins = 9999;
    expect(extras.canPass(sim.newState(0))).toBe(false);
    const gain = extras.legacyGain(s), n = extras.passOn(s, 0);
    expect(gain).toBeGreaterThan(0);
    expect(n.legacy).toMatchObject({ n: 1, left: gain });
    expect(sim.collection(n).bloomed).toBe(40);
    expect(n.coins).toBe(50);
    expect(n.slots.filter((x) => x.pot).length).toBe(3);
    expect(extras.growRoot(n, 'terre')).toBe(true);
    expect(n.slots.filter((x) => x.pot).length).toBe(5);
    // Rien à regagner tant qu'on n'a rien découvert de neuf.
    expect(extras.canPass(n)).toBe(false);
  });

  it('la saison pèse sur les prévisions', () => {
    const s = sim.newState(0), now = SEASONS[sim.seasonOf(s).index];
    expect(extras.forecast(s, now.fams[0]).dir).toBe(-1);
  });
});

describe('sauvegarde', () => {
  it('se copie et se relit à l\'identique, accents compris', () => {
    const s = grown(5);
    s.order = { who: 'Élodie 🌷', family: 'fleurs', minQ: 40, coins: 10, clay: 1, left: 50 } as sim.State['order'];
    const back = sim.importSave(sim.exportSave(s).replace(/(.{60})/g, '$1\n'), 0)!;
    expect(back.order?.who).toBe('Élodie 🌷');
    expect(sim.collection(back).bloomed).toBe(5);
  });
  it('refuse poliment ce qui n\'est pas une partie', () => {
    for (const x of ['', 'bonjour', 'GRAINIER3:%%%', 'GRAINIER3:' + btoa('{"v":1'), 'GRAINIER3:' + btoa('{}'), 'GRAINIER3:' + btoa('null'), 'GRAINIER3:' + btoa('[1]')]) expect(sim.importSave(x, 0)).toBeNull();
  });
  it('écarte les espèces inconnues au lieu de casser le jeu', () => {
    const s = sim.newState(0);
    s.slots[7].plant = { sp: 'licorne', prog: 1, water: 1, pests: 0, q: 50, vr: 0 };
    s.stock.push({ sp: 'licorne', q: 50, vr: 0 });
    s.seeds.licorne = 2;
    const back = sim.parse(JSON.stringify(s), 0)!;
    expect(back.slots[7].plant).toBeNull();
    expect(back.stock.length + Object.keys(back.seeds).filter((k) => k === 'licorne').length).toBe(0);
  });
  it('reprend la copie de secours quand la partie est abîmée', () => {
    const box = new Map<string, string>();
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) } });
    const s = sim.newState(0);
    s.coins = 777;
    sim.save(s);
    const key = [...box.keys()].find((k) => !k.endsWith('-secours'))!;
    expect(box.size).toBe(2);
    box.set(key, box.get(key)!.slice(0, 200));
    expect(sim.load(0).coins).toBe(777);
    delete (globalThis as Record<string, unknown>).localStorage;
  });
  it('une lecture manquée au démarrage n\'efface jamais une vraie partie', () => {
    const box = new Map<string, string>();
    let down = false;
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => { if (down) throw new Error('indisponible'); return box.get(k) ?? null; }, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) } });
    const mine = sim.newState(0); mine.stats.opened = 40; mine.coins = 777;
    expect(sim.save(mine)).toBe(true);
    down = true;
    const blank = sim.load(1000);
    expect(blank.stats.opened).toBe(0);
    down = false;
    expect(sim.save(blank)).toBe(false);
    expect(sim.load(2000).coins).toBe(777);
    // La vraie partie relue, tout s'écrit de nouveau, même une remise à zéro voulue.
    expect(sim.save(sim.newState(0))).toBe(true);
    delete (globalThis as Record<string, unknown>).localStorage;
  });
});
