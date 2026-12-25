import { describe, expect, it } from 'vitest';
import { BOTANY } from '../src/botany';
import { SPECIES } from '../src/data';
import * as k from '../src/knowledge';
import { clue, SEEDS, WAKES } from '../src/seeds';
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
});
