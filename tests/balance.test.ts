import { LIVE } from '../src/focus';
import { describe, it } from 'vitest';
import { POT_SIZES, SPECIES, SPECIES_BY_ID, SLOTS_PER_ZONE } from '../src/data';
import * as journey from '../src/journey';
import * as extras from '../src/extras';
import * as sim from '../src/sim';
import * as know from '../src/knowledge';
import * as works from '../src/works';
import { CLEARINGS } from '../src/story';

// Partie simulée d'un joueur actif, pour régler le rythme : BALANCE=1 npx vitest run tests/balance
function rngOf(seed: number): sim.Rng {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

describe.skipIf(!process.env.BALANCE)('rythme de jeu', () => {
  it('joueur actif pendant deux heures', () => {
    const rng = rngOf(Number(process.env.SEED ?? 11));
    const s = sim.newState(0);
    const hours = Number(process.env.HOURS ?? 2);
    const marks = [2, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 360, 480, 600, 900, 1200];
    let idle = 0, treks = 0;
    const events: string[] = [], known = new Set<string>();
    for (let t = 5; t <= hours * 3600; t += 5) {
      sim.advance(s, t * 1000, rng);
      s.fresh = [];
      let acted = false;
      while (sim.claimQuest(s)) acted = true;
      while (sim.openFreePacket(s, rng)) acted = true;
      if (sim.collectTips(s) > 0) acted = true;
      s.slots.forEach((slot, i) => {
        const p = slot.plant;
        if (!p) return;
        if (p.pests > 0) { sim.squash(s, i); acted = true; }
        if (p.water < 0.5 && sim.water(s, i)) acted = true;
        if (p.prog >= 1) {
          const sp = SPECIES_BY_ID[p.sp];
          const goal = journey.nextClearing(s);
          const wanted = goal >= 0 && CLEARINGS[goal].want.some((w, k) => !journey.bedsOf(s, goal)[k] && w.family === sp.family && (!w.rare || sp.rarity !== 'commun') && journey.candidate(s, goal, k) < 0);
          if (wanted && sim.harvestStore(s, i)) { /* gardée pour la clairière */ }
          else if (sim.deliver(s, i)) { /* commande livrée */ }
          else if (!(sp.rarity !== 'commun' && sim.harvestShow(s, i))) sim.harvestSell(s, i);
          acted = true;
        }
      });
      // Expéditions : quatre cueillettes moyennes, et la clairière dès que ses trois plantes sont prêtes.
      const trek = sim.trekOf(s);
      if (journey.unlocked(s, 'trek') && t % 900 === 0) {
        const goal = journey.nextClearing(s), land = goal >= 0 ? Math.floor(goal / 3) : 0;
        if (goal >= 0 && !trek.open[goal]) sim.openBiome(s, goal);
        const at = trek.open[land * 3] ? land : 0;
        if (goal >= 0 && trek.open[goal]) {
          for (let k = 0; k < 3; k++) journey.replant(s, goal, k);
          if (journey.wake(s, goal)) { events.push(`clairière ${goal + 1} à ${Math.round(t / 60)} min`); }
        }
        sim.trekEnd(s, sim.planetFinds(s, rng, at).sort(() => rng() - 0.5).slice(0, 3).map((f) => f.id));
        treks++;
        acted = true;
      }
      if (journey.openMail(s)) events.push(`lettre à ${Math.round(t / 60)} min`);
      for (const f of journey.FEATURES) if (!known.has(f) && journey.unlocked(s, f)) { known.add(f); events.push(`${f} à ${(t / 60).toFixed(1)} min`); }
      // Sème chaque graine dans le pot libre qui lui convient le mieux.
      // Les espèces nouvelles d'abord, comme un joueur ; et chaque plante se regarde deux fois à la loupe.
      for (const [id, d] of Object.entries(s.disc)) if (d.bloomed) for (const m of ['feuille', 'fleur'] as const) if (!know.known(s, id, m)) { const l = know.learn(s, id, m); s.coins += l.coins; }
      for (const id of Object.keys(s.seeds).sort((a, b) => Number(!!s.disc[a]?.bloomed) - Number(!!s.disc[b]?.bloomed))) {
        let best = -1, bestFit = 0;
        s.slots.forEach((slot, i) => {
          if (!slot.pot || slot.plant || sim.potSize(slot) < sim.sizeOf(SPECIES_BY_ID[id])) return;
          const f = sim.fitOf(SPECIES_BY_ID[id], sim.zoneClimate(s, sim.zoneOfSlot(i)));
          if (f > bestFit) { bestFit = f; best = i; }
        });
        if (best >= 0 && sim.plantSeed(s, best, id, rng)) acted = true;
      }
      // Atelier : on défourne, on pose, et on façonne la taille que réclament les graines en attente.
      if (sim.collectKiln(s)) acted = true;
      if (s.oven < 3 && s.works!.done[1] && s.coins > sim.OVENS[s.oven + 1].price * 1.5 && sim.buyOven(s)) acted = true;
      const spot = s.slots.findIndex((slot, i) => !slot.pot && sim.slotOpen(s, i));
      if (spot >= 0 && s.shelf.length && sim.placePot(s, spot, 0)) acted = true;
      const want = Math.max(1, ...Object.keys(s.seeds).map((id) => sim.sizeOf(SPECIES_BY_ID[id])));
      const have = Math.max(0, ...s.slots.filter((x) => !x.plant).map(sim.potSize), ...s.shelf.map((x) => x.size), ...s.fires.map((x) => x.size));
      if (want > have) {
        if (spot < 0 && s.clay >= POT_SIZES[want - 1].clay) { const e = s.slots.findIndex((x) => x.pot && !x.plant && sim.potSize(x) < want); if (e >= 0) sim.stowPot(s, e); }
        if (s.works!.done[1] && (sim.startPot(s, want) || sim.startPot(s, want, undefined, true))) acted = true;
      }
      // Croisements : deux plantes en fleur pollinisées donnent une graine plus rare (mini-jeu supposé réussi).
      for (let i = 0; i < s.slots.length; i++) for (let j = i + 1; j < s.slots.length; j++) {
        const a = s.slots[i].plant, b = s.slots[j].plant;
        if (LIVE.cross && a && b && s.disc[a.sp]?.bestQ >= 90 && s.disc[b.sp]?.bestQ >= 90 && !sim.crossBlock(s, i, j)) { const from = sim.pollinate(s, i, j); if (from) { sim.crossSeed(s, from, rng); acted = true; } }
      }
      // Un continent à portée : on met de côté pour le voyage.
      const far = journey.nextClearing(s), saving = far >= 0 && !sim.trekOf(s).open[far] && !sim.biomeBlock(s, far);
      if (s.coins > 1200) { for (const k of ['bigClay'] as const) if (!s.upgrades[k] && sim.buyUpgrade(s, k)) acted = true; if (!saving && sim.buyPrestige(s, rng)) acted = true; }
      const seedsWaiting = Object.values(s.seeds).reduce((a, b) => a + b, 0);
      // Chantiers : les décombres un par un, puis la réparation dès qu'on peut la payer.
      const job = works.nextWork(s);
      if (job && !works.waits(s, job)) {
        for (let k = 0; k < works.JUNK && job.wall < 8; k++) if (works.clear(s, job.wall, k)) acted = true;
        if (works.repair(s, job.id)) { acted = true; events.push(`${job.id} à ${(t / 60).toFixed(1)} min`); }
      }
      const z = job ? 0 : -1;
      if (z < 0) for (let k = 0; k < 4; k++) if (sim.buyExtra(s, k)) acted = true;
      while (sim.claimContest(s)) acted = true;
      const free = s.slots.findIndex((slot, i) => !slot.pot && sim.slotOpen(s, i));
      if (free >= 0 && seedsWaiting > 0 && !(job && !works.waits(s, job)) && sim.buyPot(s, free)) acted = true;
      else if (free < 0 || s.coins > sim.potPrice(s) * 2) {
        for (const k of ['water', 'bugs', 'mist', 'fan', 'heat'] as const) if (!s.upgrades[k] && sim.buyUpgrade(s, k)) { acted = true; break; }
      }
      if (!saving && seedsWaiting === 0 && s.slots.some((x) => x.pot && !x.plant) && sim.buyPacket(s, rng)) acted = true;
      if (!acted) idle += 5;
      if (extras.canPass(s) && !known.has('pass')) { known.add('pass'); events.push(`transmission possible à ${Math.round(t / 60)} min`); }
      if (marks.includes(t / 60)) {
        const c = sim.collection(s);
        console.log(`${String(t / 60).padStart(3)} min | 🪙 ${String(Math.round(s.coins)).padStart(5)} | pots ${s.slots.filter((x) => x.pot).length} | zones ${s.zonesOpen.filter(Boolean).length} | fleuries ${c.bloomed}/${SPECIES.length} | arbustes ${SPECIES.filter((x) => x.family === 'arbustes' && s.disc[x.id]?.bloomed).length} | concours ${s.stats.contests ?? 0} | croisements ${s.stats.crossed ?? 0} | commandes ${s.stats.orders} | pots façonnés ${s.stats.crafted} | argile ${s.clay} | ⭐ ${c.stars} | variantes ${c.variants} | vitrine ${s.showcase.filter(Boolean).length} | équip. ${Object.values(s.upgrades).filter(Boolean).length} | graines en attente ${seedsWaiting} | sans rien à faire ${Math.round(idle / 60)} min`);
      }
    }
    console.log(`${treks} expéditions | ${events.join(' | ')}`);
  });
});
