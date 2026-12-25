/**
 * Apprendre avec les yeux : la planche dessinée d'une plante, une question dont la réponse est dessus,
 * et, en expédition, la plante inconnue qu'il faut rendre à la bonne page du carnet.
 */
import { BOTANY } from './botany';
import { SPECIES_BY_ID } from './data';
import * as know from './knowledge';
import type { Learned, Mark } from './knowledge';
import { fillPlates } from './plate';
import { SEEDS, WAKES } from './seeds';
import type { State } from './sim';
import { play } from './sound';
import { $, esc, fillPics, fmt, pic } from './uikit';

interface Host { state: () => State; toast: (t: string) => void; buzz: (ms: number) => void; refresh: () => void }
const big = (id: string, part: string) => `<span class="plate" data-plate="${id}:${part}"></span>`;
/** Ce que rapporte une découverte, en une ligne. */
const gain = (l: Learned) => `<div class="chips center"><span class="chip ok">+${fmt(l.coins)} 🪙</span>${l.full ? '<span class="chip ok">Page complète : +2 graines, vente +25 %</span>' : ''}${l.rank ? `<span class="chip ok">🎓 ${l.rank} : +${fmt(l.prize ?? 0)} 🪙 et un sachet</span>` : ''}</div>`;
const lesson = (l: Learned) => (l.notion ? `<div class="notion"><b>${esc(l.notion.title)}</b><p>${esc(l.notion.text)}</p></div>` : '');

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
  private wild: { ids: string[]; pick: (ok: boolean) => void } | null = null;

  private show(html: string, cls: string): void {
    const el = $('learn');
    el.innerHTML = `<div class="ln-card">${html}</div>`;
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

  /** La loupe vient de trouver : la planche se dessine et pose sa question. */
  study(id: string, mark: 'feuille' | 'fleur', done: () => void): void {
    this.id = id; this.mark = mark; this.done = done; this.wild = null;
    const q = (this.look = know.lookAt(id, mark, Math.random, know.fresh(this.host.state(), id, mark).map((n) => n.id))), sp = SPECIES_BY_ID[id];
    this.show(`<h2>${esc(sp.name)}</h2><i class="ln-lat">${esc(sp.latin)}</i>${big(id, mark)}<p class="ln-ask">${esc(q.ask)}</p><div class="ln-opts">${q.options.map((o, k) => `<button class="btn" data-learn="opt:${k}">${esc(o)}</button>`).join('')}</div>`, 'study');
    play('page');
  }

  private tap(act: string): void {
    const [k, a] = act.split(':'), s = this.host.state();
    if (k === 'close') { this.close(); return; }
    if (k === 'opt' && this.look) {
      const right = Number(a) === this.look.right, q = this.look, b = BOTANY[this.id], ok = right && !this.missed;
      if (!right) {
        // Se tromper ne coûte rien et n'apprend rien : la bonne réponse est sur le dessin, on la cherche.
        this.missed = true;
        play('bad'); this.host.buzz(40);
        const el = $('learn').querySelectorAll<HTMLElement>('.ln-opts .btn')[Number(a)], ask = $('learn').querySelector('.ln-ask')!;
        el.classList.add('wrong'); el.removeAttribute('data-learn');
        ask.innerHTML = `<b class="no">Pas tout à fait.</b> ${esc(q.ask)}`;
        // On rapproche la loupe : la réponse est sur le dessin.
        card0($('learn'));
        return;
      }
      this.look = null;
      $('learn').querySelector('.plate')?.classList.remove('close');
      const l = know.learn(s, this.id, this.mark, q.about);
      if (ok) { l.coins += 10; s.coins += 10; }
      play('good'); this.host.buzz(25);
      $('learn').querySelectorAll<HTMLElement>('.ln-opts .btn').forEach((el, i) => { el.classList.remove('wrong'); el.classList.add(i === q.right ? 'primary' : 'dim'); el.removeAttribute('data-learn'); });
      const card = $('learn').querySelector('.ln-card')!, out = document.createElement('div');
      out.className = 'ln-out';
      out.innerHTML = `<p class="ln-why">${ok ? 'Bien vu !' : 'Oui, c\'est ça.'} ${esc(q.why === (this.mark === 'feuille' ? b.leafText : b.flowerText) ? '' : q.why)}</p><p class="ln-note">${esc(this.mark === 'feuille' ? b.leafText : b.flowerText)}</p>${lesson(l)}${gain(l)}<button class="btn primary wide" data-learn="close">Noté dans le carnet</button>`;
      // La réponse prend la place des choix : la fiche ne grandit pas sous le doigt.
      card.querySelector('.ln-opts')!.replaceWith(out);
      card.querySelector('.ln-ask')!.innerHTML = `${esc(q.ask)} <b class="yes">${esc(q.options[q.right])}.</b>`;
      fillPlates(out);
      card.classList.add('told');
      this.shownAt = performance.now();
      this.host.refresh();
      return;
    }
    if (k === 'who' && this.wild) {
      const w = this.wild, ok = a === this.id, sp = SPECIES_BY_ID[this.id], b = BOTANY[this.id], card = $('learn').querySelector('.ln-card')!;
      this.wild = null;
      const l = ok ? know.learn(s, this.id, 'milieu') : null;
      play(ok ? 'rare' : 'tap'); this.host.buzz(ok ? 30 : 50);
      const other = SPECIES_BY_ID[a], out = document.createElement('div');
      card.querySelectorAll<HTMLElement>('.ln-who').forEach((el) => { el.classList.toggle('yes', el.dataset.learn === 'who:' + this.id); el.classList.toggle('no', el.dataset.learn === 'who:' + a && !ok); el.removeAttribute('data-learn'); });
      out.className = 'ln-out';
      out.innerHTML = `<p class="ln-why${ok ? '' : ' no'}">${ok ? `Oui, ${esc(sp.name)} !` : `Ce n'est pas elle. C'était : ${esc(sp.name)}.`}</p>${ok ? `<p class="ln-note">${esc(b.wild)}</p>${l!.fresh ? gain(l!) : ''}` : `<div class="ln-duel"><div>${big(other.id, 'feuille')}${big(other.id, 'fleur')}<b>${esc(other.name)}</b></div><p>${esc(BOTANY[other.id].leafText)}</p></div>`}<button class="btn primary wide" data-learn="close">La cueillir</button>`;
      card.append(out);
      fillPlates(out);
      card.classList.add('told');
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

  /** Une plante sauvage sans étiquette : trois pages du carnet, une seule est la sienne. */
  identify(id: string, pick: (ok: boolean) => void): void {
    this.id = id; this.look = null; this.done = () => {};
    const ids = know.suspects(id), tell = know.telling(id, ids), s = this.host.state(), noted = ids.some((x) => know.known(s, x, tell));
    this.wild = { ids, pick };
    this.show(`<h2>Qui est cette plante ?</h2><div class="ln-two">${big(id, 'feuille')}${big(id, 'fleur')}</div><p class="ln-ask">${noted ? 'Compare avec tes notes. ' : ''}Regarde bien ${tell === 'feuille' ? 'la feuille' : 'la fleur'}\u00a0: laquelle est-ce ?</p>${ids.map((x) => `<button class="ln-who" data-learn="who:${x}"><b>${esc(SPECIES_BY_ID[x].name)}</b><span>${esc(tell === 'feuille' ? BOTANY[x].leafText : BOTANY[x].flowerText)}</span></button>`).join('')}`, 'wild');
    play('page');
  }
}

/** La page d'une espèce : cinq cases, remplies au fil des découvertes. */
export function pageHtml(s: State, id: string): string {
  const b = BOTANY[id], sp = SPECIES_BY_ID[id];
  const cell = (m: Mark, text: string, draw: string) => {
    const info = know.MARKS.find((x) => x.id === m)!, ok = know.known(s, id, m);
    return `<div class="obs ${ok ? 'ok' : ''}"><div class="obs-pic">${ok ? draw : pic(m === 'milieu' ? 'globe' : m === 'usage' ? 'bowl' : m === 'graine' ? 'seed' : 'search')}</div><div><b>${info.name}</b><p>${esc(ok ? text : info.how)}</p></div></div>`;
  };
  return `<div class="page"><div class="page-top"><i>${esc(sp.latin)}</i><b>${know.mastered(s, id) ? 'Page complète · vente +25 %' : `${know.marks(s, id)} sur ${know.MARKS.length}${know.marks(s, id) ? ` · vente +${know.marks(s, id) * 5} %` : ''}`}</b></div>
    ${cell('feuille', b.leafText, big(id, 'feuille'))}${cell('fleur', b.flowerText, big(id, 'fleur'))}${cell('graine', SEEDS[id].text, big(id, 'graine'))}${cell('milieu', b.wild, `<span class="obs-ico">${pic('globe')}</span>`)}${cell('usage', b.useText, `<span class="obs-ico">${pic(USE_PIC[b.use])}</span>`)}</div>`;
}
const USE_PIC: Record<string, string> = { cuisine: 'basket', tisane: 'bowl', parfum: 'flask', teinture: 'palette', soin: 'bowl', matiere: 'box', symbole: 'star', jardin: 'pot', science: 'search' };

/** Les leçons déjà apprises, chacune illustrée par une plante qui la montre. */
export function lessonsHtml(s: State): string {
  const got = know.NOTIONS.filter((n) => s.notions?.includes(n.id)), left = know.NOTIONS.length - got.length;
  const eg = (n: know.Notion) => Object.keys(s.know ?? {}).find((id) => SPECIES_BY_ID[id] && know.known(s, id, n.of) && know.notionsOf(id, n.of).includes(n));
  return `<p class="sub">${got.length ? 'Ce que tes plantes t\'ont appris, et qui vaut pour toutes les autres, même dehors.' : 'Passe la loupe sur une plante : chacune t\'apprend quelque chose qui vaut pour toutes les autres.'}</p>
    ${got.map((n) => { const id = eg(n); return `<div class="notion row2">${id ? big(id, n.of) : ''}<div><b>${esc(n.title)}</b><p>${esc(n.text)}</p></div></div>`; }).join('')}
    ${left ? `<p class="sub center">Encore ${left} leçon${left > 1 ? 's' : ''} à trouver.</p>` : ''}`;
}
