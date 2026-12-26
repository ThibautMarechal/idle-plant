/**
 * Apprendre avec les yeux : la planche dessinée d'une plante, une question dont la réponse est dessus,
 * et, en expédition, la plante inconnue qu'il faut rendre à la bonne page du carnet.
 */
import { BOTANY } from './botany';
import { SPECIES_BY_ID } from './data';
import * as know from './knowledge';
import type { Learned, Mark } from './knowledge';
import { hit, rubbing, touchOf } from './gaze';
import type { Touch } from './gaze';
import { FAMILY_OF } from './families';
import { fillPlates, plate } from './plate';
import { flipping, turntable } from './turn';
import { SEEDS, WAKES } from './seeds';
import type { State } from './sim';
import { byHeart, HEART, memoryOf, rewrite, shown } from './recall';
import { play } from './sound';
import { pulse } from './watch';
import { $, esc, fillPics, fmt, of, pic } from './uikit';

interface Host { state: () => State; toast: (t: string) => void; buzz: (ms: number) => void; refresh: () => void }
export const big = (id: string, part: string) => `<span class="plate" data-plate="${id}:${part}"></span>`;
/** Ce que rapporte une découverte, en une ligne. */
const gain = (l: Learned) => `<div class="chips center"><span class="chip ok">+${fmt(l.coins)} 🪙</span>${l.full ? '<span class="chip ok">Page complète : +2 graines, vente +25 %</span><span class="chip ok">Ta prochaine graine donnera une variante</span>' : ''}${l.rank ? `<span class="chip ok">🎓 ${l.rank} : +${fmt(l.prize ?? 0)} 🪙 et un sachet</span>` : ''}</div>`;
const lesson = (l: Learned) => (l.notion ? `<div class="notion"><b>${esc(l.notion.title)}</b><p>${esc(l.notion.text)}</p></div>` : '');

/** Quand la plante du pot n'a pas la couleur de son espèce, la planche le dit. */
const ODD: Record<number, string> = { 3: 'Ta plante est une variante pourpre. Voici la couleur habituelle de l\'espèce.', 4: 'Ta plante est albinos : ses fleurs sont blanches. Voici la couleur habituelle de l\'espèce.', 6: 'Ta plante est une variante cristal. Voici la couleur habituelle de l\'espèce.' };
const card0 = (el: HTMLElement) => el.querySelector('.plate')?.classList.add('close');

export class Learn {
  private done: () => void = () => {};
  constructor(private host: Host) {
    const el = $('learn');
    el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-learn]');
      // Le doigt qui vient d'ouvrir la fiche ne répond pas à sa place.
      if (b && (!e.isTrusted || performance.now() - this.shownAt > 450)) this.tap(b.dataset.learn!);
    });
  }
  get active(): boolean { return $('learn').className !== ''; }
  private shownAt = 0;
  /** Une première réponse à côté : on regarde mieux, puis on répond encore. */
  private missed = false;
  private id = '';
  private mark: 'feuille' | 'fleur' = 'feuille';
  private look: know.Look | null = null;
  /** La question se répond du doigt, sur le dessin. */
  private touch: Touch | null = null;
  private counted = new Set<number>();
  /** Passer le geste en cours et aller droit à la question. */
  private skip: (() => void) | null = null;
  private wild: { ids: string[]; pick: (ok: boolean) => void; tell: 'feuille' | 'fleur'; recall?: boolean } | null = null;

  private show(html: string, cls: string): void {
    const el = $('learn');
    el.innerHTML = `<div class="ln-card">${html.replace(/ ([!?])/g, '\u00a0$1')}</div>`;
    el.className = 'on ' + cls;
    fillPlates(el);
    fillPics(el);
    this.shownAt = performance.now();
    this.missed = false;
  }
  close(): void {
    $('learn').className = '';
    $('learn').innerHTML = '';
    const f = this.done;
    this.done = () => {};
    f();
  }

  /** La loupe vient de trouver : on fait sortir la feuille au crayon, ou l'on touche la fleur. La question vient après le geste. */
  study(id: string, mark: 'feuille' | 'fleur', done: () => void, vr = 0): void {
    this.id = id; this.mark = mark; this.done = done; this.wild = null; this.skip = null; this.counted.clear();
    const s = this.host.state(), want = know.fresh(s, id, mark).map((n) => n.id), q = (this.look = (mark === 'fleur' && !want.length ? know.cousin(s, id) : null) ?? know.lookAt(id, mark, Math.random, want)), sp = SPECIES_BY_ID[id], t = (this.touch = mark === 'fleur' ? touchOf(id, q) : null);
    const opts = `<div class="ln-opts">${q.options.map((o, k) => `<button class="btn" data-learn="opt:${k}">${esc(o)}</button>`).join('')}</div>`;
    this.show(`<h2>${esc(sp.name)}</h2><i class="ln-lat">${esc(sp.latin)} · ${FAMILY_OF[id]}</i>${big(id, mark)}${mark === 'fleur' && ODD[vr] ? `<p class="ln-odd">${ODD[vr]}</p>` : ''}<p class="ln-ask">${esc(t ? t.ask : mark === 'feuille' ? (['raquette', 'cotes', 'sans'].includes(BOTANY[id].leaf[0]) ? 'Frotte le papier : que cache-t-il ?' : 'Frotte le papier : la feuille est dessous.') : q.ask)}</p>${t ? '<div class="ln-opts"><p class="ln-hint"></p></div>' : opts}${t || mark === 'feuille' ? '<button class="btn ln-skip" data-learn="skip">Montre-moi</button>' : ''}`, 'study');
    play('page');
    const el = $('learn'), host = el.querySelector<HTMLElement>('.plate')!;
    if (t) { host.classList.add('live'); host.addEventListener('pointerdown', (e) => { if (performance.now() - this.shownAt > 450) this.poke(host, e); }); return; }
    if (mark !== 'feuille') return;
    const card = el.querySelector('.ln-card')!;
    card.classList.add('rubbing');
    let asked = false;
    const ask = () => {
      if (asked) return;
      asked = true;
      this.skip = null;
      this.look = q;
      host.querySelector('.rub')?.remove(); card.querySelector('.ln-skip')?.remove();
      card.classList.remove('rubbing'); card.querySelector('.ln-ask')!.textContent = q.ask.replace(/ ([?!])/g, '\u00a0$1'); this.shownAt = performance.now();
    };
    this.skip = ask;
    const rubbed = () => {
      pulse('feuille frottée');
      play('good'); this.host.buzz(20);
      if (!q.flip) { ask(); return; }
      card.querySelector('.ln-ask')!.textContent = 'Pousse-la sur le côté pour voir son dessous.';
      flipping(host, plate(id, 'dessous'), () => { play('page'); this.host.buzz(15); ask(); });
    };
    // Quoi qu'il arrive au papier, la question finit par venir.
    try { rubbing(host, (ms) => this.host.buzz(ms), rubbed); } catch { ask(); }
  }
  /** Le doigt se pose sur la fleur. */
  private poke(host: HTMLElement, e: PointerEvent): void {
    const t = this.touch, q = this.look;
    if (!t || !q) return;
    const r = host.getBoundingClientRect(), k = hit(t, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height), hint = $('learn').querySelector('.ln-hint')!;
    if (k < 0 || this.counted.has(k)) return;
    const p = t.parts[k], tag = document.createElement('i');
    tag.style.left = p.x * 100 + '%'; tag.style.top = p.y * 100 + '%';
    if (!p.ok) {
      this.missed = true;
      play('bad'); this.host.buzz(40);
      host.querySelectorAll('i.no').forEach((n) => n.remove());
      tag.className = 'dab no'; host.append(tag);
      hint.textContent = p.why;
      return;
    }
    tag.className = 'dab'; host.append(tag);
    if (t.count) {
      this.counted.add(k);
      tag.textContent = String(this.counted.size);
      play('tap'); this.host.buzz(12);
      if (this.counted.size < t.parts.length) return;
    }
    host.classList.remove('live');
    this.success(q, t.count ? `${q.options[q.right]}.` : '', t.count ? 'Le compte y est.' : t.ask, t.why);
  }
  /** Trouvé : la leçon remplace les choix, sans que la fiche grandisse sous le doigt. */
  private success(q: know.Look, answer: string, ask: string, why: string): void {
    const s = this.host.state(), b = BOTANY[this.id], ok = !this.missed, note = this.mark === 'feuille' ? b.leafText : b.flowerText;
    this.look = null; this.touch = null;
    $('learn').querySelector('.ln-skip')?.remove();
    $('learn').querySelector('.plate')?.classList.remove('close');
    const l = know.learn(s, this.id, this.mark, q.about);
    // Trouver du premier coup double la récompense ; essayer au hasard n'y gagne rien.
    if (ok && l.fresh) { s.coins += l.coins; l.coins *= 2; }
    play('good'); this.host.buzz(25);
    const card = $('learn').querySelector('.ln-card')!, out = document.createElement('div');
    out.className = 'ln-out';
    out.innerHTML = `<p class="ln-why">${ok ? 'Bien vu, du premier coup !' : 'Oui, c\'est ça.'} ${esc(why === note ? '' : why)}</p><p class="ln-note">${esc(note)}</p>${lesson(l)}${gain(l)}<button class="btn primary wide" data-learn="close">Noté dans le carnet</button>`;
    card.querySelector('.ln-opts')!.replaceWith(out);
    card.querySelector('.ln-ask')!.innerHTML = `${esc(ask)} <b class="yes">${esc(answer)}</b>`;
    fillPics(out);
    card.classList.add('told');
    this.shownAt = performance.now();
    this.host.refresh();
  }

  private tap(act: string): void {
    pulse('leçon ' + act.split(':')[0]);
    const [k, a] = act.split(':'), s = this.host.state();
    if (k === 'close') { this.close(); return; }
    if (k === 'skip') {
      // Le geste ne passe pas : la feuille se montre, la fleur donne sa réponse.
      const q = this.look;
      if (this.skip) this.skip();
      else if (q) { this.missed = true; $('learn').querySelector('.plate')?.classList.remove('live'); this.success(q, `${q.options[q.right]}.`, q.ask, q.why); }
      return;
    }
    if (k === 'opt' && this.look) {
      const q = this.look;
      if (Number(a) === q.right) { this.success(q, `${q.options[q.right]}.`, q.ask, q.why); return; }
      // Se tromper ne coûte rien et n'apprend rien : on dit où regarder, et la loupe se rapproche.
      this.missed = true;
      play('bad'); this.host.buzz(40);
      const el = $('learn').querySelectorAll<HTMLElement>('.ln-opts .btn')[Number(a)];
      el.classList.add('wrong'); el.removeAttribute('data-learn');
      $('learn').querySelector('.ln-ask')!.innerHTML = `<b class="no">Pas tout à fait.</b> ${esc(know.where(q) || q.ask)}`;
      card0($('learn'));
      return;
    }
    if (k === 'who' && this.wild) {
      const w = this.wild, ok = a === this.id, sp = SPECIES_BY_ID[this.id], b = BOTANY[this.id], card = $('learn').querySelector('.ln-card')!;
      if (!ok && !this.missed) {
        // Une première erreur s'explique : les deux dessins côte à côte, sur l'organe qui les sépare, puis on choisit encore.
        this.missed = true;
        play('bad'); this.host.buzz(50);
        const other = BOTANY[a], part = w.tell === 'feuille' ? 'Sa feuille' : 'Sa fleur';
        card.querySelector('.ln-two')!.classList.remove('one', 'turn');
        const turn = card.querySelector('.ln-turn');
        card.querySelector('.ln-two')!.innerHTML = `<div class="mine">${turn ? '' : big(this.id, w.tell)}<b>Celle-ci</b></div><div>${big(a, w.tell)}<b>${esc(SPECIES_BY_ID[a].name)}</b></div>`;
        if (turn) card.querySelector('.mine')!.prepend(turn);
        card.querySelector('.ln-ask')!.innerHTML = `<b class="no">Ce n'est pas elle.</b> Tu as choisi ${esc(SPECIES_BY_ID[a].name)}. ${part} : <span class="ln-note">${esc(w.tell === 'feuille' ? other.leafText : other.flowerText)}</span>`;
        card.querySelector(`[data-learn="${act}"]`)!.remove();
        card.classList.add('again');
        fillPlates(card);
        this.shownAt = performance.now();
        return;
      }
      this.wild = null;
      if (w.recall) { this.recalled(ok && !this.missed, ok); return; }
      const first = ok && !this.missed, l = ok ? know.learn(s, this.id, 'milieu') : null;
      if (first && l?.fresh) { s.coins += l.coins; l.coins *= 2; }
      play(ok ? 'rare' : 'tap'); this.host.buzz(ok ? 30 : 50);
      const out = document.createElement('div');
      card.classList.remove('again');
      card.querySelector('.ln-turn')?.remove();
      card.querySelector('.ln-two')!.classList.remove('one', 'turn');
      card.querySelector('.ln-two')!.innerHTML = big(this.id, 'feuille') + big(this.id, 'fleur');
      card.querySelectorAll('.ln-two .plate')[w.tell === 'feuille' ? 0 : 1].classList.add('sign');
      card.querySelectorAll('.ln-who, .ln-pages, .ln-names').forEach((el) => el.remove());
      card.querySelector('.ln-ask')!.remove();
      card.querySelector('h2')!.textContent = sp.name;
      out.className = 'ln-out';
      out.innerHTML = `<p class="ln-why${ok ? '' : ' soft'}">${first ? 'Reconnue du premier coup !' : ok ? 'Oui, c\'est elle !' : 'C\'était elle. Tu la reconnaîtras la prochaine fois.'}</p><p class="ln-note"><b>Son signe :</b> ${esc(w.tell === 'feuille' ? b.leafText : b.flowerText)}</p><p class="ln-note"><b>Son milieu :</b> ${esc(b.wild)}</p>${l?.fresh ? gain(l) : ''}<button class="btn primary wide" data-learn="close">La cueillir</button>`;
      card.append(out);
      fillPlates(card); fillPics(out);
      card.classList.add('told');
      this.shownAt = performance.now();
      this.done = () => w.pick(ok);
    }
  }

  /** La graine vient de se réveiller : ce qu'elle avait d'étonnant, et ce qu'elle rapporte. */
  tellSeed(id: string, l: Learned, first: boolean, done: () => void): void {
    this.id = id; this.look = null; this.wild = null; this.done = done;
    const sp = SPECIES_BY_ID[id], d = SEEDS[id];
    this.show(`<h2>${esc(sp.name)}</h2>${big(id, 'graine')}<div class="ln-out"><p class="ln-why">${first ? 'Du premier coup !' : 'Elle se réveille !'}</p><p class="ln-note">${esc(d.text)}</p>${lesson(l)}<div class="chips center"><span class="chip ok">Elle partira toujours en avance</span></div>${gain(l)}<button class="btn primary big" data-learn="close">Ranger dans son tiroir</button></div>`, 'seed told');
  }
  /** Un tiroir déjà rempli : on relit la note. */
  readSeed(id: string): void {
    this.id = id; this.look = null; this.wild = null; this.done = () => {};
    const sp = SPECIES_BY_ID[id], d = SEEDS[id];
    this.show(`<h2>${esc(sp.name)}</h2><i class="ln-lat">${esc(sp.latin)}</i>${big(id, 'graine')}<div class="ln-out"><p class="ln-note">${esc(d.text)}</p><div class="chips center"><span class="chip">Réveillée par : ${esc(WAKES[d.wake].name.toLowerCase())}</span></div><button class="btn primary" data-learn="close">Refermer le tiroir</button></div>`, 'seed told');
  }

  /** Une étiquette effacée par la brume : on réécrit le nom de mémoire. Plus on la connaît, moins on en montre. */
  recall(id: string, done: () => void): void {
    this.id = id; this.look = null; this.done = () => {};
    const s = this.host.state(), what = shown(s, id), ids = know.suspects(id, Math.random, s, what === 'plante' ? undefined : what), spore = BOTANY[id].flower[0] === 'spores';
    this.wildDone = done;
    this.wild = { ids, pick: done, tell: what === 'plante' ? know.telling(id, ids) : what, recall: true };
    const ask = what === 'plante' ? 'Tu l\'as déjà étudiée. Quel nom faut-il réécrire ?' : what === 'feuille' ? (BOTANY[id].leaf[0] === 'sans' ? 'Cette fois, les racines seules. À qui sont-elles ?' : 'Cette fois, la feuille seule. À qui est-elle ?') : spore ? 'Cette fois, les spores seules. À qui sont-elles ?' : 'Cette fois, la fleur seule. À qui est-elle ?';
    this.show(`<h2>Étiquette effacée</h2><div class="ln-two one${what === 'plante' ? ' turn' : ''}">${what === 'plante' ? '<div class="ln-turn"></div>' : big(id, what)}</div><div class="ln-tag"><i></i></div><p class="ln-ask">${ask}</p><div class="ln-names">${ids.map((x) => `<button class="ln-who" data-learn="who:${x}"><b>${esc(SPECIES_BY_ID[x].name)}</b></button>`).join('')}</div>`, 'wild recall');
    const box = $('learn').querySelector<HTMLElement>('.ln-turn');
    if (box && !turntable(box, id)) { const two = box.closest('.ln-two')!; two.classList.remove('one', 'turn'); two.innerHTML = big(id, 'feuille') + big(id, 'fleur'); fillPlates($('learn')); }
    play('page');
  }
  /** Le nom s'écrit à la plume sur l'étiquette, et le carnet dit où en est la mémoire. */
  private recalled(first: boolean, ok: boolean): void {
    const id = this.id, b = BOTANY[id], r = rewrite(this.host.state(), id, first), card = $('learn').querySelector('.ln-card')!, out = document.createElement('div');
    play(r.heart ? 'level' : ok ? 'rare' : 'tap'); this.host.buzz(ok ? 30 : 50);
    card.classList.remove('again');
    card.querySelector('.ln-names')!.remove();
    card.querySelector('.ln-ask')!.remove();
    card.querySelector('h2')!.textContent = r.heart ? 'Sue par cœur !' : first ? 'Bonne mémoire !' : ok ? 'Oui, c\'est elle.' : 'C\'était elle.';
    const two = card.querySelector('.ln-two')!;
    two.classList.remove('one', 'turn');
    two.innerHTML = big(id, 'feuille') + big(id, 'fleur');
    const tag = card.querySelector('.ln-tag')!;
    tag.innerHTML = `<b>${esc(SPECIES_BY_ID[id].name)}</b>`;
    tag.classList.add('written');
    const next = r.heart || r.n >= HEART ? 'Tu la reconnais à sa seule fleur. Elle se vendra 10 % plus cher.' : !first ? 'La brume te la redemandera demain.' : r.n === 1 ? `La prochaine fois, tu ne verras que ${b.leaf[0] === 'sans' ? 'ses racines' : 'sa feuille'}.` : 'La prochaine fois, tu ne verras que sa fleur.';
    out.className = 'ln-out';
    out.innerHTML = `<div class="ln-hearts">${[1, 2, 3].map((k) => `<i class="${k <= r.n ? 'on' : ''}"></i>`).join('')}</div><p class="ln-note">${esc(b.leafText)}</p><p class="ln-note">${esc(b.flowerText)}</p><p class="ln-why">${next}</p><div class="chips center"><span class="chip ok">+${fmt(r.coins)} 🪙</span></div><button class="btn primary wide" data-learn="close">Replacer l'étiquette</button>`;
    card.append(out);
    fillPlates(card); fillPics(out);
    card.classList.add('told');
    this.shownAt = performance.now();
    const pick = this.wildDone;
    this.done = () => pick?.();
    this.host.refresh();
  }
  private wildDone: (() => void) | null = null;

  /** Une plante sauvage sans étiquette : trois pages du carnet, une seule est la sienne. */
  identify(id: string, pick: (ok: boolean) => void): void {
    this.id = id; this.look = null; this.done = () => {};
    const s = this.host.state(), ids = know.suspects(id, Math.random, s), tell = know.telling(id, ids);
    this.wild = { ids, pick, tell };
    // Trois plantes déjà étudiées : plus de dessin pour aider, on répond de mémoire. Sinon les trois pages sont ouvertes.
    const old = know.totals(s).marks >= 60, memory = ids.every((x) => know.known(s, x, tell) || (old && s.disc[x]?.seen));
    const key = !memory && know.totals(s).marks >= 40;
    const page = (x: string) => key ? `<button class="ln-who key" data-learn="who:${x}"><b>${esc(SPECIES_BY_ID[x].name)}</b><small>${esc(tell === 'feuille' ? BOTANY[x].leafText : BOTANY[x].flowerText)}</small></button>` : `<button class="ln-who${memory ? '' : ' page'}" data-learn="who:${x}">${memory ? '' : big(x, 'feuille') + big(x, 'fleur')}<b>${esc(SPECIES_BY_ID[x].name)}</b></button>`;
    this.show(`<h2>Qui est cette plante\u00a0?</h2><div class="ln-two one turn"><div class="ln-turn"></div></div><p class="ln-ask">${memory ? 'Tu as déjà étudié les trois. De mémoire ?' : key ? 'Fais-la tourner, puis trouve la description qui lui va.' : 'Fais-la tourner, puis trouve sa page.'}</p><div class="${memory || key ? 'ln-names' : 'ln-pages'}">${ids.map(page).join('')}</div>`, 'wild');
    const box = $('learn').querySelector<HTMLElement>('.ln-turn')!;
    if (!turntable(box, id)) { box.closest('.ln-two')!.classList.remove('one', 'turn'); box.closest('.ln-two')!.innerHTML = big(id, 'feuille') + big(id, 'fleur'); fillPlates($('learn')); }
    play('page');
  }
}

/** La page d'une espèce : cinq cases, remplies au fil des découvertes. */
export function pageHtml(s: State, id: string): string {
  const b = BOTANY[id], sp = SPECIES_BY_ID[id];
  const cell = (m: Mark, text: string, draw: string) => {
    const info = know.MARKS.find((x) => x.id === m)!, ok = know.known(s, id, m);
    return `<div class="obs ${ok ? 'ok' : ''}"><div class="obs-pic">${ok ? draw : pic(m === 'milieu' ? 'globe' : m === 'usage' ? 'bowl' : m === 'graine' ? 'seed' : 'search')}</div><div><b>${know.markName(id, m)}</b><p>${esc(ok ? text : info.how)}</p></div></div>`;
  };
  return `<div class="page"><div class="page-top"><i>${esc(sp.latin)}<br>${FAMILY_OF[id]}</i><b>${know.mastered(s, id) ? `Page complète · vente +25 %${s.gems?.includes(id) ? '<br>La prochaine sera une variante' : ''}` : `${know.marks(s, id)} sur ${know.MARKS.length}${know.marks(s, id) ? ` · vente +${know.marks(s, id) * 5} %` : ''}`}</b></div>${heartLine(s, id)}
    ${cell('feuille', b.leafText, big(id, 'feuille'))}${cell('fleur', b.flowerText, big(id, 'fleur'))}${cell('graine', SEEDS[id].text, big(id, 'graine'))}${cell('milieu', b.wild, `<span class="obs-ico">${pic('globe')}</span>`)}${cell('usage', b.useText, `<span class="obs-ico">${pic(USE_PIC[b.use])}</span>`)}</div>`;
}
/** Où en est la mémoire de cette plante, une fois qu'un premier rappel a eu lieu. */
function heartLine(s: State, id: string): string {
  const n = memoryOf(s, id).n;
  return n ? `<div class="ln-hearts inpage">${[1, 2, 3].map((k) => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}<span>${byHeart(s, id) ? 'Sue par cœur · vente +10 %' : `Nom retrouvé ${n} fois sur ${HEART}`}</span></div>` : '';
}
const USE_PIC: Record<string, string> = { cuisine: 'basket', tisane: 'bowl', parfum: 'flask', teinture: 'palette', soin: 'bowl', matiere: 'box', symbole: 'star', jardin: 'pot', science: 'search' };

/** Les leçons déjà apprises, chacune illustrée par une plante qui la montre. */
export function lessonsHtml(s: State): string {
  const got = know.NOTIONS.filter((n) => s.notions?.includes(n.id)), left = know.NOTIONS.length - got.length;
  const eg = (n: know.Notion) => Object.keys(s.know ?? {}).find((id) => SPECIES_BY_ID[id] && know.known(s, id, n.of) && know.notionsOf(id, n.of).includes(n));
  return `<p class="sub">${got.length ? 'Ce que tes plantes t\'ont appris, et qui vaut pour toutes les autres, même dehors.' : 'Passe la loupe sur une plante : chacune t\'apprend quelque chose qui vaut pour toutes les autres.'}</p>
    ${got.map((n) => { const id = eg(n); return `<div class="notion row2">${id ? big(id, n.of) : ''}<div><b>${esc(n.title)}</b><p>${esc(n.text)}</p></div></div>`; }).join('')}
    ${left ? (['feuille', 'fleur', 'graine'] as const).map((m) => { const all = know.NOTIONS.filter((n) => n.of === m), n = all.filter((x) => s.notions?.includes(x.id)).length; return `<div class="todo-row"><b>${m === 'feuille' ? 'Feuilles' : m === 'fleur' ? 'Fleurs' : 'Graines'}<small>${n} sur ${all.length}, ${m === 'graine' ? 'dans la cave' : 'sous la loupe'}</small></b><p>${all.map((x) => `<i class="${s.notions?.includes(x.id) ? 'on' : ''}"></i>`).join('')}</p></div>`; }).join('') : ''}`;
}
