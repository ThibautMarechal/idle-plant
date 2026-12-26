/** L'expédition vue par le joueur : bandeau, étiquettes, jeu de cueillette, clairières et retour à la serre. */
import { BIOMES, FAMILIES, LAND_BIOMES, rarityRank, SPECIES_BY_ID } from './data';
import type { Comic } from './comic';
import * as journey from './journey';
import { known } from './knowledge';
import type { Learn } from './learn';
import { Pick, pickText } from './pick';
import { Planet } from './planet';
import type { Scene3D } from './scene';
import * as sim from './sim';
import type { State } from './sim';
import { play } from './sound';
import { photo } from './icons';
import { buildPlant } from './plants3d';
import { CLEARINGS, PAGES } from './story';
import { $, EMOJI, esc, fmt, rarTag, setText } from './uikit';

interface Host {
  state: () => State;
  toast: (text: string) => void;
  buzz: (ms: number) => void;
  refresh: () => void;
  packet: (got: { id: string; isNew: boolean }[], title: string) => void;
  comic: () => Comic;
  learn: () => Learn;
}
const needle = (c: string) => `<svg viewBox="0 0 12 28" width="11" height="26"><path d="M6 1L10 14H2z" fill="${c}" stroke="#3b2a20" stroke-width="1.2" stroke-linejoin="round"/><path d="M2 14h8L6 27z" fill="#fdfaf2" stroke="#3b2a20" stroke-width="1.2" stroke-linejoin="round"/><circle cx="6" cy="14" r="1.6" fill="#3b2a20"/></svg>`;

export class TrekUI {
  readonly trek: Planet;
  private pick: Pick;
  private label = '';
  /** Tout ce que la clairière demande est dans la réserve : la flèche y mène d'abord. */
  private ready = false;
  /** Une clairière s'est réveillée pendant cette sortie. */
  private woke = false;

  constructor(readonly scene: Scene3D, private on: Host) {
    $('trek').innerHTML = `<canvas id="trgl"></canvas><div id="tr-night"></div><div class="tr-top"><div class="tr-time"><i id="tr-bar"></i></div><div class="tr-row"><span class="pill" id="tr-basket"></span><span class="pill" id="tr-rare">🧭<b id="tr-rarr">${needle('#f2b51f')}</b><span id="tr-rd"></span></span><span class="pill" id="tr-camp"><b id="tr-arrow">${needle('#e2342c')}</b><span id="tr-dist"></span></span></div><div class="tr-row"><span class="pill" id="tr-seek">🔍<b id="tr-karr">${needle('#5aa83a')}</b><span id="tr-kd"></span></span><span class="pill" id="tr-story">🌫️<b id="tr-sarr">${needle('#8a6fd0')}</b><span id="tr-sd"></span></span></div></div><div id="tr-way"><svg viewBox="0 0 40 34" width="40" height="34"><path d="M20 3L37 30L20 23L3 30Z" stroke="#3b2a20" stroke-width="3.5" stroke-linejoin="round"/></svg></div><div id="tr-stick"><i></i></div><div id="tr-label"></div><div id="tr-dig"><i></i></div><p id="tr-hint"></p><div id="pick"><div class="pk-card"><b id="pk-title"></b><canvas id="pkc"></canvas><p id="pk-hint"></p></div></div>`;
    this.trek = new Planet($('trgl') as HTMLCanvasElement);
    this.trek.onChange = () => this.hud();
    this.pick = new Pick($('pkc') as HTMLCanvasElement);
    // Chaque famille se cueille d'un geste différent, plus exigeant quand la plante est rare.
    this.trek.onPick = (id) => {
      // Une plante dont on ignore d'où elle vient n'a pas d'étiquette : il faut d'abord la reconnaître.
      if (!known(this.on.state(), id, 'milieu')) this.on.learn().identify(id, () => gather(id)); else gather(id);
    };
    // Elle est à toi quoi qu'il arrive : la reconnaître la note au carnet, et l'adresse n'ajoute qu'une graine.
    const gather = (id: string) => {
      const sp = SPECIES_BY_ID[id], how = pickText(id);
      this.keep(id);
      $('pick').className = 'on';
      $('pk-title').innerHTML = `${esc(sp.name)}<small>${how.title}</small>`;
      $('pk-hint').textContent = how.hint;
      play('tap');
      this.pick.start(id, EMOJI[id], rarityRank(sp.rarity), (score) => { $('pick').className = ''; this.trek.resolve(Math.max(1, score)); this.keep(); }, this.trek.ease, photo(buildPlant(sp, 4, 1), 420, Math.PI));
    };
    this.trek.onEvent = (kind, id) => {
      if (kind === 'clay' || kind === 'coins') this.keep();
      if (kind === 'wall') { this.on.toast(id === 'lock' ? (sim.trekOf(this.on.state()).done ? 'La brume est trop épaisse. Replante la clairière de cette région pour qu\'elle recule.' : 'Trop de brume par ici pour l\'instant. Fais demi-tour : la plante à reconnaître est plus près.') : 'La mer de nuages : c\'est le bout du monde connu.'); return; }
      if (kind === 'dig') { play('dig'); this.on.buzz(8); return; }
      if (kind === 'region') { const b = BIOMES[this.trek.land * LAND_BIOMES + Number(id)]; this.on.toast(`${b.icon} ${b.name}`); return; }
      if (kind === 'clay' || kind === 'coins') { play('coin'); this.on.buzz(12); this.on.toast(kind === 'clay' ? `Un filon d'argile : +${id} 🧱` : `Une bourse oubliée : +${id} 🪙`); return; }
      const name = id ? `${EMOJI[id]} ${SPECIES_BY_ID[id].name}` : '';
      if (kind === 'perfect') { play('rare'); this.on.buzz(30); this.on.toast(`Cueillette parfaite ! ${name} et une graine en plus.`); }
      else if (kind === 'pick') { play('plant'); this.on.buzz(15); this.on.toast(`${name} dans le panier.`); }
      else if (kind === 'miss') { play('tap'); this.on.buzz(60); this.on.toast(`Raté : ${name} est abîmée.`); }
      else if (kind === 'goto') { play('tap'); this.on.buzz(8); }
      else if (kind === 'reveal') { play('craft'); this.on.buzz(20); }
      else if (kind === 'slow') this.on.toast(`${BIOMES[this.trek.land * LAND_BIOMES + this.trek.biome].slow} Tu avances au ralenti.`);
      else if (kind === 'dusk') { play('tap'); this.on.toast('Le soleil se couche : rentre à la serre avant la nuit !'); }
    };
    $('tr-label').addEventListener('click', () => this.trek.touchNear());
    $('tr-camp').addEventListener('click', () => { if (this.trek.canEnter || this.trek.atStop) this.trek.lift(); else this.head('camp'); });
    $('tr-seek').addEventListener('click', () => this.head('seek'));
    $('tr-story').addEventListener('click', () => this.head('story'));
    this.trek.onEnd = () => this.home();
    this.trek.onBed = (ring, k) => this.plant(ring, k);
    this.trek.onWake = (ring) => this.wake(ring);
  }

  /** Le panier est noté au fur et à mesure : fermer le jeu dehors ne le perd pas. */
  private keep(more?: string): void {
    const s = this.on.state(), t = this.trek;
    s.out = { ids: more ? [...t.basket, more] : [...t.basket], bonus: [...t.bonus], loot: { ...t.loot } };
    sim.save(s);
  }

  /** Le but choisi du doigt parmi les étiquettes du haut ; le retoucher rend le choix au jeu. */
  private aim: '' | 'seek' | 'story' | 'camp' = '';
  private head(k: 'seek' | 'story' | 'camp'): void { this.aim = this.aim === k ? '' : k; play('tap'); this.hud(); }

  /** On passe la porte : la planète se construit avec ce qui pousse aujourd'hui et l'état de ses clairières. */
  go(): void {
    const s = this.on.state(), land = sim.landOf(s);
    $('trek').className = 'on';
    this.woke = false;
    this.aim = '';
    const want = journey.promised(s);
    this.ready = want.keep.length > 0 && !want.miss.length;
    (s.hints ??= {}).f_trek = true;
    const glades = [0, 1, 2].map((ring) => {
      const b = land * LAND_BIOMES + ring, c = CLEARINGS[b];
      return { ring, x: c.x, z: c.z, beds: journey.bedsOf(s, b).map((h) => h?.sp ?? null), asleep: !journey.awake(s, b) };
    });
    const fresh = (id: string) => !known(s, id, 'milieu');
    this.trek.unknown = (id) => !known(this.on.state(), id, 'milieu');
    // Ce qu'on ne connaît pas encore pousse le plus près de la porte.
    const finds = sim.planetFinds(s, Math.random).sort((a, b) => a.ring - b.ring || a.tier - b.tier || Number(fresh(b.id)) - Number(fresh(a.id)));
    this.trek.open(finds, { ...sim.trekSetup(s), reach: sim.trekReach(s), land, glades });
    // La toute première sortie prend son temps : le soleil n'avance qu'après une première plante.
    this.trek.calm = sim.trekOf(s).done === 0;
    // La suite est loin : on repart de la dernière clairière réveillée, plutôt que de refaire tout le chemin.
    const next = glades.find((g) => g.asleep && g.ring < sim.trekReach(s)), from = next ? glades.filter((g) => !g.asleep && g.ring < next.ring).pop() : undefined;
    if (next && from) { this.trek.land0(from.ring, next); this.on.toast(`Ama te dépose en ballon : ${CLEARINGS[land * LAND_BIOMES + from.ring].name.toLowerCase()}.`); }
    this.hud();
  }

  private plant(ring: number, k: number): string | null {
    const s = this.on.state(), b = this.trek.land * LAND_BIOMES + ring, h = journey.replant(s, b, k);
    if (!h) { const f = FAMILIES[CLEARINGS[b].want[k].family]; this.on.toast(`${f.icon} Rien dans ta réserve pour cette butte.`); play('tap'); return null; }
    play('plant');
    this.on.buzz(25);
    const left = journey.bedsOf(s, b).filter((x) => !x).length;
    this.on.toast(left ? `${EMOJI[h.sp]} ${SPECIES_BY_ID[h.sp].name} prend racine. Encore ${left} butte${left > 1 ? 's' : ''}.` : 'La brume frémit…');
    if (!left) setTimeout(() => play('wake'), 700);
    sim.save(s);
    return h.sp;
  }

  /** La brume s'est levée : récompense fixe, page du carnet, et la région suivante s'ouvre sous nos yeux. */
  private wake(ring: number): void {
    const s = this.on.state(), b = this.trek.land * LAND_BIOMES + ring, w = journey.wake(s, b);
    if (!w) return;
    const gift = `+${fmt(w.coins)} 🪙 et une graine : ${EMOJI[w.seed]} ${SPECIES_BY_ID[w.seed].name}`;
    sim.save(s);
    if (!w.page) { this.on.toast(`La brume de saison se lève. ${gift}`); play('level'); return; }
    this.trek.picking = true;
    // La brume levée, le jour s'attarde : on a le temps de rentrer.
    this.woke = true;
    this.trek.left = Math.max(this.trek.left, 55);
    this.on.comic().open(PAGES[b], `Carnet, page ${b + 1}`, () => {
      s.journey!.read[PAGES[b].id] = true;
      this.trek.picking = false;
      play('level');
      if (w.opened >= 0) {
        const at = w.opened % LAND_BIOMES;
        this.trek.extend(sim.planetFinds(s, Math.random, this.trek.land).filter((f) => f.ring === at));
        this.on.toast(`${gift}. Au loin, la brume recule : ${BIOMES[w.opened].name.toLowerCase()} !`);
      } else this.on.toast(gift);
      sim.save(s);
    });
  }

  hud(): void {
    const t = this.trek;
    if (!t.active) return;
    const px = (el: HTMLElement, x: number, y: number) => { el.style.left = x + 'px'; el.style.top = y + 'px'; };
    ($('tr-bar') as HTMLElement).style.width = t.day * 100 + '%';
    $('tr-bar').classList.toggle('late', t.left < 35);
    const tn = $('tr-night') as HTMLElement;
    // Le ciel suit l'heure : clair au départ, étoilé à la nuit.
    $('trek').style.setProperty('--night', t.night.toFixed(2));
    tn.style.opacity = String(t.night * (t.lantern ? 0.8 : 0.55));
    // La lanterne perce la nuit : un cercle de lumière autour du personnage.
    const hs = t.heroScreen;
    const mask = t.lantern && t.night > 0.05 ? `radial-gradient(circle at ${Math.round(hs.x)}px ${Math.round(hs.y)}px, transparent ${55 + t.lantern * 14}px, #000 ${110 + t.lantern * 26}px)` : '';
    if (tn.dataset.mask !== mask) { tn.dataset.mask = mask; tn.style.maskImage = mask; tn.style.webkitMaskImage = mask; }
    const count: Record<string, number> = {};
    for (const id of t.bonus) count[id] = (count[id] ?? 0) + 1;
    // Un petit panier se montre en entier ; un grand se résume aux trois dernières trouvailles et au compte.
    const room = t.compass >= 5 ? 2 : t.compass ? 3 : 5;
    const shown = t.basket.map((id) => EMOJI[id] + (count[id]-- > 0 ? '✨' : '')).slice(-room).join('');
    const b = t.cap > room ? `🧺 ${shown} ${t.basket.length}/${t.cap}` : `🧺 ${shown}${'·'.repeat(Math.max(0, t.cap - t.basket.length))}${t.loot.clay ? ` 🧱${t.loot.clay}` : ''}${t.loot.coins ? ` 🪙${t.loot.coins}` : ''}`;
    if ($('tr-basket').textContent !== b) $('tr-basket').textContent = b;
    const dist = !t.atCamp && t.atStop ? '🎈 Rentrer en ballon' : t.canEnter ? '🏡 Rentrer' : t.atCamp ? '🏡 Ta serre' : `🏡 ${Math.round(t.campDist)} m`;
    if ($('tr-dist').textContent !== dist) $('tr-dist').textContent = dist;
    // Boussole : la plante rare la plus proche.
    const rare = t.compass ? t.rare : null;
    ($('tr-rare') as HTMLElement).style.display = rare ? '' : 'none';
    if (rare) {
      ($('tr-rarr') as HTMLElement).style.transform = `rotate(${rare.angle}rad)`;
      const rd = `${rare.id ? EMOJI[rare.id] + ' ' : ''}${Math.round(rare.dist)} m`;
      if ($('tr-rd').textContent !== rd) $('tr-rd').textContent = rd;
    }
    // L'aiguille lilas montre la clairière endormie.
    const story = t.story;
    // À la première sortie, une seule chose à suivre : la plante à reconnaître. La brume vient ensuite.
    const seek = t.seek;
    ($('tr-seek') as HTMLElement).style.display = seek && seek.dist > 2.5 ? '' : 'none';
    if (seek) { ($('tr-karr') as HTMLElement).style.transform = `rotate(${seek.angle}rad)`; setText('tr-kd', `Inconnue, ${Math.round(seek.dist)} m`); }
    ($('tr-story') as HTMLElement).style.display = story && story.dist > 5 && !(t.calm && !t.basket.length) ? '' : 'none';
    if (story) { ($('tr-sarr') as HTMLElement).style.transform = `rotate(${story.angle}rad)`; setText('tr-sd', `Brume, ${Math.round(story.dist)} m`); }
    // Une seule grande flèche tourne autour du personnage : la plante à reconnaître, sinon la brume, ou la serre quand le panier est plein.
    const ready = !!story && this.ready;
    const can = { seek: !!seek && seek.dist > 2.5, story: !!story && story.dist > 5, camp: !t.atCamp && !t.atStop };
    if (this.aim && !can[this.aim]) this.aim = '';
    const to = (k: 'seek' | 'story' | 'camp') => ({ k, angle: k === 'seek' ? seek!.angle : k === 'story' ? story!.angle : t.campAngle, c: k === 'seek' ? '#5cc03a' : k === 'story' ? '#9a7fe0' : '#e2342c' });
    // Un seul but à la fois : celui qu'on a touché en haut de l'écran, sinon le plus utile.
    const goal = this.aim ? to(this.aim) : t.full || t.left < 35 ? (t.atCamp || t.atStop ? null : to('camp')) : ready && story!.dist > 5 ? to('story') : ready ? null : seek && seek.dist > 2.5 ? to('seek') : seek ? null : story && story.dist > 5 ? to('story') : null, way = $('tr-way');
    for (const k of ['seek', 'story', 'camp'] as const) $(`tr-${k}`).classList.toggle('goal', goal?.k === k);
    way.className = goal && !t.picking ? 'on' : '';
    if (goal) { px(way, hs.x + Math.sin(goal.angle) * 78, hs.y - Math.cos(goal.angle) * 62); way.style.transform = `translate(-50%, -50%) rotate(${goal.angle}rad)`; way.style.color = goal.c; }
    const arrow = $('tr-arrow');
    arrow.style.transform = `rotate(${t.campAngle}rad)`;
    arrow.style.display = t.atCamp || t.atStop ? 'none' : '';
    $('tr-camp').classList.toggle('go', t.canEnter || (!t.atCamp && t.atStop));
    const stick = $('tr-stick');
    stick.className = t.stick ? 'on' : '';
    if (t.stick) {
      px(stick, t.stick.x, t.stick.y);
      (stick.firstElementChild as HTMLElement).style.transform = `translate(${t.stick.dx}px, ${t.stick.dy}px)`;
    }
    const lab = $('tr-label'), at = t.bedRect(), r = at ?? t.nearRect();
    let html = '', hint = !t.atCamp ? '' : t.day > 0.93 && !t.basket.length ? 'Pose le pouce n\'importe où et pousse dans la direction où aller. Plus tu t\'éloignes de la serre, plus les plantes sont rares.' : t.canEnter ? 'Touche « Rentrer », en haut, quand tu as fini.' : '';
    if (at && t.bed) {
      // Une butte à portée : la famille attendue, et la plante de la réserve qui irait.
      const b = t.land * LAND_BIOMES + t.bed.ring, want = CLEARINGS[b].want[t.bed.k], f = FAMILIES[want.family], i = journey.candidate(this.on.state(), b, t.bed.k);
      html = `<b>${f.icon} ${f.name}${want.rare ? ' rare' : ''}</b>${i >= 0 ? `<i>${EMOJI[this.on.state().stock[i].sp]} en réserve</i>` : ''}`;
      hint = i >= 0 ? 'Garde le doigt appuyé sur la butte pour planter.' : `Il te manque une plante de cette famille${want.rare ? ', rare au moins' : ''}. Fais-la fleurir, range-la en réserve et reviens.`;
      px(lab, Math.max(100, Math.min($('trek').clientWidth - 100, at.x)), at.y);
    } else if (r && t.near >= 0) {
      const sp = SPECIES_BY_ID[t.nearId];
      html = t.nearHidden ? '<b>Un fourré…</b>' : known(this.on.state(), sp.id, 'milieu') ? `<b>${EMOJI[sp.id]} ${esc(sp.name)}</b>${rarTag(sp)}` : `<b>🔍 ${this.on.state().disc[sp.id]?.bloomed ? 'Tu l\'as déjà vue…' : 'Plante inconnue'}</b>${rarTag(sp)}`;
      hint = t.picking ? '' : t.nearHidden ? 'Frotte le fourré du doigt pour écarter ses branches.' : t.full ? 'Ton panier est plein : rentre à la serre.' : known(this.on.state(), sp.id, 'milieu') ? 'Touche la plante pour la cueillir.' : 'Touche la plante pour l\'examiner.';
      const half = Math.max(90, lab.offsetWidth / 2 + 8);
      px(lab, Math.max(half, Math.min($('trek').clientWidth - half, r.x)), r.y);
    } else if (t.full) hint = 'Ton panier est plein : rentre à la serre.';
    if (t.lost) hint = t.basket.length ? 'La nuit t\'a surpris loin de la serre : tu perds la moitié du panier.' : 'La nuit tombe : tu rentres à la serre.';
    if (html !== this.label) { this.label = html; lab.innerHTML = html; lab.className = html ? `on${at ? '' : ' under'}` : ''; }
    const dig = $('tr-dig');
    dig.className = t.digging && at ? 'on' : '';
    if (at) { px(dig, at.x, at.y + 44); dig.style.setProperty('--p', `${t.digging * 100}%`); }
    const hintEl = $('tr-hint');
    if (hintEl.textContent !== hint) { hintEl.textContent = hint; hintEl.className = hint ? 'on' : ''; }
  }

  /** Retour à la serre : le panier devient des graines, fêtées comme un sachet. */
  private home(): void {
    if (!this.trek.active) return;
    const lost = this.trek.lost;
    const loot = { ...this.trek.loot };
    delete this.on.state().out;
    const got = sim.trekEnd(this.on.state(), this.trek.basket, this.trek.bonus, loot);
    const extra = [loot.clay ? `+${loot.clay} argile` : '', loot.coins ? `+${fmt(loot.coins)} 🪙` : ''].filter(Boolean).join(' et ');
    this.pick.stop();
    $('pick').className = '';
    this.trek.close();
    $('trek').className = '';
    this.label = '';
    if (got.length) {
      this.on.packet(got, lost ? 'Ce qu\'il te reste' : 'Ta cueillette');
      if (extra) this.on.toast(`Ramassé en chemin : ${extra}.`);
    } else this.on.toast(this.woke ? `Une clairière de plus est réveillée.${extra ? ` Et tu rapportes ${extra}.` : ''}` : extra ? `Tu rapportes ${extra}.` : 'Tu rentres le panier vide. La prochaine sortie sera la bonne !');
    this.on.refresh();
  }
}
