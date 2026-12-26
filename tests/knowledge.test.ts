import * as recall from '../src/recall';
import { describe, expect, it } from 'vitest';
import { BOTANY, PEARLS, UNDER } from '../src/botany';
import { SPECIES, ZONES } from '../src/data';
import * as k from '../src/knowledge';
import { hit, touchOf } from '../src/gaze';
import { clue, SEEDS, WAKES } from '../src/seeds';
import { FAMILY_OF, SIGN } from '../src/families';
import { night, NOTES, visit } from '../src/returns';
import * as sim from '../src/sim';

const seq = (n: number) => () => { n = (n * 48271 + 11) % 2147483647; return (n % 100003) / 100003; };

describe('savoir', () => {
  it('chaque espèce a sa fiche, et des phrases qui tiennent dans une planche', () => {
    for (const sp of SPECIES) {
      const b = BOTANY[sp.id];
      expect(b, sp.id).toBeTruthy();
      for (const t of [b.leafText, b.flowerText, b.wild, b.useText]) { expect(t.length, `${sp.id} : ${t}`).toBeGreaterThan(10); expect(t.length, `${sp.id} : ${t}`).toBeLessThan(165); expect(t.endsWith('.'), t).toBe(true); }
    }
    expect(Object.keys(BOTANY).length).toBe(SPECIES.length);
  });
  it('chaque espèce a sa graine, et chaque outil réveille au moins trois espèces', () => {
    const used: Record<string, number> = {};
    for (const sp of SPECIES) {
      const d = SEEDS[sp.id];
      expect(d, sp.id).toBeTruthy();
      expect(d.text.length, sp.id).toBeGreaterThan(20); expect(d.text.length, `${sp.id} : ${d.text}`).toBeLessThan(165); expect(/[.»]$/.test(d.text), d.text).toBe(true);
      expect(clue(sp.id).length).toBeGreaterThan(20);
      used[d.wake] = (used[d.wake] ?? 0) + 1;
    }
    expect(Object.keys(SEEDS).length).toBe(SPECIES.length);
    for (const w of Object.keys(WAKES)) expect(used[w], w).toBeGreaterThan(2);
  });
  it('une graine que l\'on sait réveiller part en avance', () => {
    const s = sim.newState(0), i = s.slots.findIndex((x) => x.pot);
    s.seeds = { basilic: 2 };
    k.learn(s, 'basilic', 'graine');
    expect(sim.plantSeed(s, i, 'basilic')).toBe(true);
    expect(s.slots[i].plant!.prog).toBe(sim.AWAKE);
  });
  it('la loupe pose toujours une question à réponse unique', () => {
    const rng = seq(5);
    for (const sp of SPECIES) for (const m of ['feuille', 'fleur'] as const) for (let i = 0; i < 6; i++) {
      const q = k.lookAt(sp.id, m, rng);
      expect(q.options.length, `${sp.id} ${q.ask}`).toBeGreaterThan(1);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options[q.right], `${sp.id} ${q.ask}`).toBeTruthy();
    }
  });
  it('en expédition, les trois suspects se distinguent', () => {
    const rng = seq(9);
    for (const sp of SPECIES) { const l = k.suspects(sp.id, rng); expect(new Set(l).size).toBe(3); expect(l).toContain(sp.id); }
  });
  it('chaque envie de client a au moins deux réponses, et toute plante répond à une envie', () => {
    for (const w of k.WISHES) expect(SPECIES.filter((sp) => k.grants(w, sp.id)).length, w.id).toBeGreaterThan(1);
    for (const sp of SPECIES) expect(k.WISHES.some((w) => k.grants(w, sp.id)), sp.id).toBe(true);
  });
  it('chaque notion s\'apprend quelque part', () => {
    for (const n of k.NOTIONS) expect(SPECIES.some((sp) => k.notionsOf(sp.id, n.of).includes(n)), n.id).toBe(true);
  });
  it('noter une découverte paie une fois, et une page complète rend des graines', () => {
    const s = sim.newState(0), c = s.coins;
    const q = k.lookAt('basilic', 'feuille', Math.random, k.fresh(s, 'basilic', 'feuille').map((n) => n.id));
    const a = k.learn(s, 'basilic', 'feuille', q.about);
    expect(a.fresh && a.coins > 0 && !!a.notion).toBe(true);
    expect(s.coins).toBe(c + a.coins);
    expect(k.learn(s, 'basilic', 'feuille').fresh).toBe(false);
    const seeds = s.seeds.basilic ?? 0, before = sim.saleValue(s, { sp: 'basilic', q: 80, vr: 0 });
    k.learn(s, 'basilic', 'fleur'); k.learn(s, 'basilic', 'milieu');
    expect(k.learn(s, 'basilic', 'usage').full).toBe(false);
    expect(k.learn(s, 'basilic', 'graine').full).toBe(true);
    expect(s.seeds.basilic).toBe(seeds + 2);
    expect(sim.saleValue(s, { sp: 'basilic', q: 80, vr: 0 })).toBeGreaterThan(before);
  });
  it('la leçon répond toujours à la question posée, et chaque leçon peut être donnée', () => {
    const given = new Set<string>();
    for (const sp of SPECIES) for (const m of ['feuille', 'fleur'] as const) {
      for (const n of k.notionsOf(sp.id, m)) {
        const q = k.lookAt(sp.id, m, () => 0.3, [n.id]), s = sim.newState(0);
        const got = k.learn(s, sp.id, m, q.about).notion;
        if (got) given.add(got.id);
        // Une leçon qui a sa question ne tombe jamais à côté d'une autre.
        if (got && !q.about.includes(got.id)) expect(['fronde', 'figue']).toContain(got.id);
      }
    }
    expect(k.NOTIONS.filter((n) => (n.of === 'feuille' || n.of === 'fleur') && !given.has(n.id)).map((n) => n.id)).toEqual([]);
  });
  it('sur la fleur, chaque endroit touché répond pour lui-même, et la bonne réponse reste atteignable', () => {
    let seen = 0;
    for (const sp of SPECIES) for (let n = 1; n < 6; n++) {
      const t = touchOf(sp.id, k.lookAt(sp.id, 'fleur', seq(n * 131)));
      if (!t) continue;
      seen++;
      expect(t.parts.some((p) => p.ok), sp.id).toBe(true);
      t.parts.forEach((p) => {
        expect(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1, sp.id).toBe(true);
        const got = t.parts[hit(t, p.x, p.y)];
        expect(got.ok, `${sp.id} ${p.x} ${p.y}`).toBe(p.ok);
        if (!p.ok) expect(p.why.length).toBeGreaterThan(10);
      });
      if (t.count) expect(t.parts.length).toBe(BOTANY[sp.id].flower[1]);
    }
    expect(seen).toBeGreaterThan(200);
  });
  it('les suspects sont d\'abord des plantes déjà étudiées', () => {
    const s = sim.newState(0);
    for (const id of ['sauge', 'lavande', 'basilic', 'romarin']) (s.know ??= {})[id] = 3;
    let met = 0;
    for (let n = 1; n < 30; n++) met += k.suspects('menthe', seq(n * 77), s).filter((x) => s.know![x]).length;
    expect(met).toBeGreaterThan(29);
  });
  it('les premiers sachets donnent toujours une plante nouvelle qui se plaît sur une table ouverte', () => {
    for (let n = 1; n < 40; n++) {
      const s = sim.newState(0), rng = seq(n * 97);
      s.packets = 4;
      sim.openFreePacket(s, rng);
      for (let j = 0; j < 3; j++) {
        const got = sim.openFreePacket(s, rng)!;
        expect(got.some(({ id }) => ZONES.some((z, i) => s.zonesOpen[i] && sim.fitOf(SPECIES.find((x) => x.id === id)!, sim.zoneClimate(s, z)) >= 1))).toBe(true);
      }
    }
  });
  it('chaque retour apporte autre chose, et une nuit entière un sachet de plus', () => {
    const s = sim.newState(0), rng = seq(5);
    expect(visit(s, 7200, rng)).toBeNull();
    for (const id of ['sauge', 'lavande', 'basilic', 'zinnia']) { sim.discOf(s, id).bloomed = true; (s.know ??= {})[id] = 3; }
    s.slots[9].plant = { sp: 'sauge', prog: 1, water: 1, pests: 0, q: 80, vr: 0 };
    expect(visit(s, 600, rng)).toBeNull();
    const got = [0, 1, 2, 3].map(() => visit(s, 7200, rng)!);
    expect(got.map((v) => v.kind)).toEqual(['vent', 'abeille', 'vent', 'abeille']);
    expect(s.seeds.sauge).toBe(4);
    // Après deux jours, Ama laisse une graine jamais vue, et une seule.
    const a = visit(s, 48 * 3600, rng)!;
    expect(a.kind).toBe('ama');
    expect(s.seeds[a.id!]).toBe(1);
    const n = s.packets;
    expect(night(s, 3600) || s.packets !== n).toBe(false);
    expect(night(s, 9 * 3600) && s.packets === n + 1).toBe(true);
  });
  it('une plante dit ce qui lui a manqué, et rien quand elle a tout eu', () => {
    const s = sim.newState(0);
    s.slots[9].plant = { sp: 'zinnia', prog: 1, water: 1, pests: 0, q: 95, vr: 0 };
    expect(sim.whyNot(s, 9)).toBe('');
    Object.assign(s.slots[9].plant, { q: 60, dry: 0.9 });
    expect(sim.whyNot(s, 9)).toMatch(/eau/);
  });
  it('la brume efface une étiquette, et la mémoire avance à chaque nom retrouvé', () => {
    const s = sim.newState(0), rng = seq(3), day = 86400000;
    expect(recall.erase(s, 2, rng)).toBe(0);
    s.know = { sauge: 3, lavande: 3, basilic: 3, zinnia: 1 };
    expect(recall.erase(s, 9, rng)).toBe(3);
    expect(s.blank).not.toContain('zinnia');
    const id = s.blank![0];
    // Du premier coup : on en montre moins la fois suivante, et l'on attend plus longtemps.
    for (const [n, what] of [[0, 'plante'], [1, 'feuille'], [2, 'fleur']] as const) {
      expect(recall.shown(s, id)).toBe(what);
      expect(recall.rewrite(s, id, true)).toMatchObject({ n: n + 1, heart: n === 2 });
      expect(recall.due(s)).not.toContain(id);
      s.lastTick += 15 * day;
      expect(recall.due(s)).toContain(id);
    }
    expect(recall.byHeart(s, id)).toBe(true);
    expect(k.knowMult(s, id)).toBeCloseTo(1.2);
    // Une erreur ne fait rien perdre : on la redemande dès le lendemain.
    recall.rewrite(s, id, false);
    expect(recall.byHeart(s, id)).toBe(true);
    s.lastTick += 1.1 * day;
    expect(recall.due(s)).toContain(id);
  });
  it('une feuille ou une fleur montrée seule suffit à trancher', () => {
    const rng = seq(11);
    for (const id of Object.keys(BOTANY)) for (const by of ['feuille', 'fleur'] as const) {
      const ids = k.suspects(id, rng, undefined, by), form = (x: string) => BOTANY[x][by === 'feuille' ? 'leaf' : 'flower'][0];
      expect(new Set(ids.map(form)).size, `${id} ${by}`).toBe(3);
    }
  });
  it('partir ne punit pas : la soif ralentit sans enlaidir, et une plante grasse vit sur ses réserves', () => {
    const grow = (sp: string, away: boolean) => {
      const s = sim.newState(0);
      sim.discOf(s, 'thym').bloomed = true;
      s.slots[9].plant = { sp, prog: 0.1, water: 0, pests: 0, q: 80, vr: 0 };
      if (away) sim.advance(s, 3600000, seq(2)); else for (let t = 1; t <= 180; t++) sim.advance(s, t * 20000, seq(2));
      return s.slots[9].plant!;
    };
    expect(grow('basilic', true).q).toBeGreaterThan(grow('basilic', false).q);
    expect(grow('basilic', true).dry ?? 0).toBe(0);
    expect(grow('lithops', false).dry ?? 0).toBe(0);
  });
  it('dehors, les trois pages proposées se distinguent à l\'œil nu', () => {
    const rng = seq(9);
    for (const id of Object.keys(BOTANY)) {
      const ids = k.suspects(id, rng);
      expect(new Set(ids).size, id).toBe(3);
      expect(ids, id).toContain(id);
      const look = (x: string) => [BOTANY[x].leaf[0], BOTANY[x].flower[0], BOTANY[x].flower[2]].join();
      expect(new Set(ids.map(look)).size, id).toBe(3);
    }
  });
  it('une feuille à deux visages se retourne, et l\'eau ne perle que sur les vraies feuilles cireuses', () => {
    for (const id of Object.keys(UNDER)) { const q = k.lookAt(id, 'feuille', seq(2)); expect(q.flip, id).toBe(true); expect(q.options[q.right]).toBe(UNDER[id].name); }
    for (const id of Object.keys(BOTANY)) for (let i = 0; i < 6; i++) if (/l'eau/.test(k.lookAt(id, 'feuille', seq(i + 1)).ask)) expect(PEARLS.has(id), id).toBe(true);
  });
  it('une plante mûre garde sa mine, une plante assoiffée la perd', () => {
    const p = { sp: 'olivier', prog: 1, water: 0, pests: 0, q: 90, vr: 0 };
    expect(sim.lookOf(p, 0.3)).toBe(1);
    expect(sim.lookOf({ ...p, prog: 0.5 }, 1)).toBeLessThan(0.8);
  });
  it('chaque espèce a sa famille, et une fleur sans leçon neuve fait chercher sa cousine', () => {
    for (const sp of SPECIES) expect(FAMILY_OF[sp.id], sp.id).toBeTruthy();
    const s = sim.newState(0);
    s.know = { gerbera: 1, cosmos: 3 };
    expect(k.cousin(s, 'gerbera', seq(1))).toBeNull();
    s.know = { ...s.know, sauge: 3, rose: 3 };
    const q = k.cousin(s, 'gerbera', seq(1))!;
    expect(q.options[q.right]).toBe('Cosmos');
    expect(touchOf('gerbera', q)).toBeNull();
    const count: Record<string, number> = {};
    for (const f of Object.values(FAMILY_OF)) count[f] = (count[f] ?? 0) + 1;
    for (const [f, n] of Object.entries(count)) if (n > 1) expect(SIGN[f], f).toBeTruthy();
  });
  it('les feuillets de Mélisse arrivent une nuit après l\'autre, dans l\'ordre', () => {
    const s = sim.newState(0), rng = seq(4);
    for (const id of ['sauge', 'lavande', 'basilic']) { sim.discOf(s, id).bloomed = true; (s.know ??= {})[id] = 3; }
    const got = Array.from({ length: 20 }, () => visit(s, 9 * 3600, rng)).filter((v) => v?.kind === 'mot').map((v) => v!.text);
    expect(got).toEqual(NOTES);
  });
  it('une zone neuve offre une graine qui s\'y plaît', () => {
    const s = sim.newState(0), id = sim.zoneGift(s, 1, seq(3))!;
    expect(s.seeds[id]).toBeGreaterThan(0);
    expect(sim.fitOf(SPECIES.find((sp) => sp.id === id)!, sim.zoneClimate(s, ZONES[1]))).toBeGreaterThanOrEqual(1);
  });
  it('à l\'étal, chaque demande vise une plante libre, ne se répète pas, et sa réponse parle bien d\'elle', () => {
    const rng = seq(11), ids = SPECIES.map((sp) => sp.id);
    let twice = 0;
    for (let n = 0; n < 300; n++) {
      const left = [...ids].sort(() => rng() - 0.5).slice(0, 1 + Math.floor(rng() * 8)), free = left.slice(0, 1 + Math.floor(rng() * 2)), asked = new Set(['chat', 'soleil', 'cent']);
      const w = k.wishFor(left, rng, free, asked, 0.5);
      if (!w) continue;
      const id = free.find((x) => k.grants(w, x))!;
      expect(id, w.id).toBeTruthy();
      expect(asked.has(w.id)).toBe(false);
      if (!w.parts) continue;
      twice++;
      expect(w.say).not.toContain('undefined');
      expect(k.because(w, id)).toBe(w.parts.map((p) => k.because(p, id)).join(' '));
      for (const x of left) if (!k.grants(w, x)) expect(w.no(SPECIES.find((sp) => sp.id === x)!)).toBeTruthy();
    }
    expect(twice).toBeGreaterThan(10);
  });
});

describe('ce qui ne se perd pas', () => {
  it('une page complète donne une variante au semis suivant, une seule fois', () => {
    const s = sim.newState(0);
    for (const m of ['feuille', 'fleur', 'graine', 'milieu', 'usage'] as const) k.learn(s, 'menthe', m);
    expect(s.gems).toContain('menthe');
    const at = s.slots.findIndex((sl) => sl.pot && !sl.plant);
    sim.plantSeed(s, at, 'menthe', () => 0.99);
    expect(s.slots[at].plant!.vr).toBeGreaterThan(0);
    s.slots[at].plant = null;
    sim.plantSeed(s, at, 'menthe', () => 0.99);
    expect(s.slots[at].plant!.vr).toBe(0);
  });
  it('le panier d\'une sortie interrompue rentre une fois, et une seule', () => {
    const s = sim.newState(0), coins = s.coins;
    s.out = { ids: ['capucine'], bonus: [], loot: { clay: 1, coins: 15 } };
    expect(sim.trekBack(s)?.got.map((g) => g.id)).toEqual(['capucine']);
    expect(s.coins).toBe(coins + 15);
    expect(s.seeds.capucine).toBeGreaterThan(0);
    expect(sim.trekBack(s)).toBeNull();
  });
  it('une graine commandée coûte son prix, sans hasard, et une seule à la fois', () => {
    const s = sim.newState(0), price = sim.seedPrice(SPECIES.find((sp) => sp.id === 'myosotis')!);
    s.coins = price - 1;
    expect(sim.orderSeed(s, 'myosotis')).toBe(false);
    s.coins = price * 2;
    expect(sim.orderSeed(s, 'myosotis')).toBe(true);
    expect([s.coins, s.seeds.myosotis]).toEqual([price, 1]);
    expect(sim.orderSeed(s, 'myosotis')).toBe(false);
  });
});
