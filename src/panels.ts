/** Panneaux de la version 3 : carnet, marché, expédition, boutique, réglages, transmission. */
import { freezes } from './watch';
import { BASKETS, BIOMES, FAMILIES, FAMILY_IDS, GEAR, growsIn, GEAR_IDS, LAND_BIOMES, LANDS, RARITIES, SEASONS, SPECIES, SPECIES_BY_ID, ZONES } from './data';
import type { Family, Species } from './data';
import * as extras from './extras';
import { LIVE } from './focus';
import * as journey from './journey';
import { known, marks, MARKS, rank, totals } from './knowledge';
import { big, lessonsHtml } from './learn';
import { prefs } from './prefs';
import { qualityLevel } from './quality';
import { head } from './sheets';
import * as sim from './sim';
import { CLEARINGS, PAGES, PEOPLE, PROLOGUE, REGULARS, REGULAR_IDS } from './story';
import type { UI } from './ui';
import { clock, EMOJI, esc, fmt, hex, level, mult, stars, tile, trend, vname } from './uikit';

export const VERSION = '3.18.1';

/** Onglets d'un panneau : le choix est gardé par l'interface. */
function tabs(ui: UI, key: string, list: [string, string, boolean?][]): { bar: string; on: string } {
  const on = list.some(([id]) => id === ui.tabs[key]) ? ui.tabs[key] : list[0][0];
  return { on, bar: `<div class="tabs">${list.map(([id, label, dot]) => `<button class="tab ${id === on ? 'on' : ''}" data-act="tab" data-arg="${key}:${id}">${label}${dot ? '<i class="care"></i>' : ''}</button>`).join('')}</div>` };
}
const card = (ico: string, nm: string, ds: string, end = '', cls = '') => `<div class="card ${cls}"><div class="ico">${ico}</div><div class="mid"><div class="nm">${nm}</div><div class="ds">${ds}</div></div>${end}</div>`;
const buy = (s: sim.State, price: number, act: string, arg: string, ok = true) => `<button class="btn ${ok && s.coins >= price ? 'primary' : ''} small" data-act="${act}" data-arg="${arg}" ${ok && s.coins >= price ? '' : 'disabled'}>${fmt(price)} 🪙</button>`;

// ---------- carnet ----------

export function almanacHtml(ui: UI): string {
  const s = ui.s, quiz = LIVE.quiz && !!extras.question(s);
  // Trois pages : ce qu'on sait des plantes, ce qu'elles ont appris, et l'histoire (avec les amis, une fois qu'on les sert).
  const t = tabs(ui, 'carnet', [['herbier', 'Herbier'], ['lecons', 'Leçons'], ['histoire', 'Histoire', !!journey.mail(s)]]);
  const body = t.on === 'lecons' ? lessonsHtml(s) + (Object.keys(s.moths ?? {}).length ? `<h3>Papillons</h3>${mothsHtml(s)}` : '')
    : t.on === 'histoire' ? storyHtml(s) + (journey.unlocked(s, 'orders') ? `<h3>Les habitués</h3>${friendsHtml(ui)}` : '') : herbHtml(ui, quiz);
  return head('📖 Carnet') + `<div class="sh-body">${t.bar}${body}</div>`;
}

function herbHtml(ui: UI, quiz: boolean): string {
  const s = ui.s, rk = rank(s), col = sim.collection(s), known = (f: Family) => SPECIES.filter((sp) => sp.family === f && s.disc[sp.id]?.seen).length,
    // Le carnet s'ouvre sur la famille qu'on connaît le mieux, pas sur une page vide.
    fam = (ui.tabs.famille || [...FAMILY_IDS].sort((a, b) => known(b) - known(a))[0]) as Family;
  const list = SPECIES.filter((sp) => sp.family === fam);
  const count = (f: Family) => { const l = SPECIES.filter((sp) => sp.family === f); return [l.filter((sp) => s.disc[sp.id]?.bloomed).length, l.length]; };
  const cell = (sp: Species) => {
    const d = s.disc[sp.id];
    // Une plante jamais vue peut se commander, une fois la boutique ouverte. Celles des pays lointains se cherchent sur place.
    if (!d?.seen && !d?.bloomed && !sp.home && s.hints?.f_shop) return `<button class="sp locked" data-act="fiche" data-arg="${sp.id}"><span class="e">❔</span>${esc(sp.name)}<span class="chip">${fmt(sim.seedPrice(sp))} 🪙</span></button>`;
    if (!d?.seen && !d?.bloomed) return `<div class="sp locked"><span class="e">❔</span>${sp.home ? BIOMES.find((b) => b.id === sp.home)!.name : 'À découvrir'}</div>`;
    return `<button class="sp" data-act="fiche" data-arg="${sp.id}" style="--rar:${RARITIES[sp.rarity].color}"><span class="e">${EMOJI[sp.id]}</span>${esc(sp.name)}${d.bloomed ? `<span class="st">${stars(sim.starsOf(d))}</span><span class="pips">${MARKS.map((_, k) => `<i class="${k < marks(s, sp.id) ? 'on' : ''}"></i>`).join('')}</span>` : '<span class="chip">à faire fleurir</span>'}</button>`;
  };
  return `<div class="album"><b>${col.bloomed}<small> / ${SPECIES.length} plantes</small></b><span><b class="rk">${rk.name}</b>${rk.n}${rk.next ? ` / ${rk.next.at}` : ''} découvertes<br>${totals(s).full} page${totals(s).full > 1 ? 's' : ''} complète${totals(s).full > 1 ? 's' : ''}</span>${quiz ? '<button class="btn gold small" data-act="nav" data-arg="quiz">Question du jour</button>' : ''}</div>
    <div class="fams">${FAMILY_IDS.map((f) => { const [a, b] = count(f); return `<button class="fam ${f === fam ? 'on' : ''}" data-act="tab" data-arg="famille:${f}"><span>${FAMILIES[f].icon}</span><small>${a}/${b}</small></button>`; }).join('')}</div>
    <h3>${FAMILIES[fam].name}</h3><div class="grid">${list.map(cell).join('')}</div>
    <div class="tiles">${LIVE.levels ? tile('nav', '🎓', 'Trophées', { arg: 'trophies' }) : ''}${tile('nav', '⚙️', 'Réglages', { arg: 'reglages' })}</div>`;
}

function storyHtml(s: sim.State): string {
  const next = journey.nextClearing(s);
  const pages = [PROLOGUE, ...PAGES].map((p, k) => {
    const read = k === 0 || s.journey?.read[p.id];
    return `<button class="pg ${read ? '' : 'locked'}" ${read ? `data-act="page" data-arg="${k}"` : 'disabled'}><b>${k ? `Page ${k}` : 'Prologue'}</b><span>${read ? esc(p.title) : '???'}</span></button>`;
  }).join('');
  const goal = next < 0
    ? card('🌫️', 'La brume de saison', journey.journeyOf(s).fog && !journey.journeyOf(s).fog!.done ? `Elle s'est posée sur ${CLEARINGS[journey.journeyOf(s).fog!.b].name.toLowerCase()}. Va la raviver.` : 'Tout est réveillé. Elle reviendra à la prochaine saison.')
    : clearingCard(s, next);
  return `<p class="sub">Le carnet de Mélisse. Chaque clairière ravivée en rend une page.</p>${goal}<div class="pgs">${pages}</div>`;
}

/** Ce qu'attend une clairière : trois buttes, ce qui y pousse déjà et ce que la réserve peut fournir. */
export function clearingCard(s: sim.State, b: number): string {
  const c = CLEARINGS[b], beds = journey.bedsOf(s, b), open = sim.trekOf(s).open[b], used: number[] = [];
  const slots = c.want.map((w, k) => {
    const h = beds[k];
    if (h) return `<div class="bed ok"><span>${EMOJI[h.sp]}</span><small>planté</small></div>`;
    // Deux buttes de la même famille réclament deux plantes : on ne compte pas la même deux fois.
    const i = s.stock.findIndex((x, n) => !used.includes(n) && SPECIES_BY_ID[x.sp].family === w.family && (!w.rare || SPECIES_BY_ID[x.sp].rarity !== 'commun'));
    if (i >= 0) used.push(i);
    return `<div class="bed ${i >= 0 ? 'have' : ''}"><span>${i >= 0 ? EMOJI[s.stock[i].sp] : FAMILIES[w.family].icon}</span><small>${i >= 0 ? 'en réserve' : `${FAMILIES[w.family].name}${w.rare ? ' (rare)' : ''}`}</small></div>`;
  }).join('');
  return `<div class="glade"><div class="nm">🌫️ ${esc(c.name)} <small>${BIOMES[b].name}</small></div>${open
    ? `<div class="beds">${slots}</div><div class="ds">Range ces plantes fleuries en réserve, puis va les replanter sur place. En échange : ${fmt(c.coins)} 🪙 et une graine ${EMOJI[c.seed]} ${esc(SPECIES_BY_ID[c.seed].name)}.</div>`
    : `<div class="ds">${esc(sim.biomeBlock(s, b))}.</div>`}</div>`;
}

function mothsHtml(s: sim.State): string {
  const got = extras.MOTHS.filter((m) => s.moths?.[m.id]).length;
  return `<p class="sub">Un papillon vient quand une fleur qu'il aime est ouverte. Pose le doigt près de lui et ne bouge plus : il viendra dessus. ${got} sur ${extras.MOTHS.length}.</p>
    ${extras.MOTHS.map((m) => { const n = s.moths?.[m.id] ?? 0; return `<div class="card ${n ? '' : 'dim'}"><div class="ico moth">${mothSvg(m, !n)}</div><div class="mid"><div class="nm">${n ? esc(m.name) : 'Inconnu'} ${m.night ? '🌑' : ''}</div><div class="ds">${n ? esc(m.text) : `Attiré par les ${FAMILIES[m.likes].name.toLowerCase()}${m.night ? ', la nuit' : ''}.`}</div></div>${n ? `<span class="chip ok">×${n}</span>` : ''}</div>`; }).join('')}`;
}
export function mothSvg(m: extras.Moth, dark = false): string {
  const [a, b, c] = dark ? [0xc9c2d2, 0xa49cb0, 0xb8b0c4] : m.wing;
  const wing = (k: number) => `<g transform="${k < 0 ? 'translate(48 0) scale(-1 1)' : ''}"><path d="M24 22C26 8 38 3 44 7c4 6-2 16-20 17z" fill="${hex(a)}"/><path d="M36 6c4-1 7 0 8 2 2 5-2 10-8 13 3-5 3-10 0-15z" fill="${hex(b)}" stroke="none"/><path d="M24 25c12 0 17 5 15 12-4 6-12 3-15-8z" fill="${hex(a)}"/><circle cx="35" cy="13" r="2.6" fill="${hex(c)}" stroke-width="1"/><circle cx="33" cy="33" r="2.2" fill="${hex(c)}" stroke-width="1"/></g>`;
  return `<svg viewBox="0 0 48 44" fill="none" stroke="#2b2118" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><g class="wl">${wing(-1)}</g><g class="wr">${wing(1)}</g><path d="M24 15v18" stroke-width="4"/><path d="M24 15c-1-5-4-7-6-8M24 15c1-5 4-7 6-8" stroke-width="1.4"/></svg>`;
}

function friendsHtml(ui: UI): string {
  const s = ui.s, j = journey.journeyOf(s), m = journey.mail(s);
  return `<p class="sub">Trois habitués passent des commandes. À force de les servir, ils se confient.</p>${m ? `<button class="btn gold wide" data-act="mail">✉️ Une lettre de ${PEOPLE[m.from].name}</button>` : ''}
    ${REGULAR_IDS.map((r) => {
      const n = j.friends[r] ?? 0, L = REGULARS[r].letters, next = L.find((l) => l.at > n), read = L.slice(0, j.letters[r] ?? 0);
      return `<div class="friend"><img src="${ui.face(r)}" alt=""><div class="mid"><div class="nm">${PEOPLE[r].name} <small>${PEOPLE[r].role}</small></div><div class="hearts">${L.map((l) => (n >= l.at ? '💛' : '🤍')).join('')}</div><div class="ds">${next ? `${n}/${next.at} commandes avant la prochaine lettre. Aime : ${REGULARS[r].family.map((f) => FAMILIES[f].icon).join(' ')}` : 'Vous vous êtes tout dit. Presque.'}</div>${read.length ? `<div class="ds quote">« ${esc(read[read.length - 1].text)} »</div>` : ''}</div></div>`;
    }).join('')}`;
}

export function quizHtml(ui: UI): string {
  const s = ui.s, q = extras.quizOf(s), a = ui.quizShown ?? extras.question(s), done = ui.quizDone;
  if (!a) return head('📖 Question du jour') + `<div class="sh-body"><div class="big">${q.good} / ${extras.QUIZ_COUNT}</div><p class="sub center">${q.good === extras.QUIZ_COUNT ? 'Sans faute ! Mélisse serait fière.' : 'Relis les fiches de tes plantes : tout y est.'} De nouvelles questions au lever du jour.</p><button class="btn primary wide" data-act="nav" data-arg="almanac">Retour au carnet</button></div>`;
  return head(`📖 Question ${Math.min(extras.QUIZ_COUNT, q.ask + (done === null ? 1 : 0))} sur ${extras.QUIZ_COUNT}`) + `<div class="sh-body"><div class="quizpic">${EMOJI[a.mark]}</div><p class="quizq">${esc(a.text)}</p>
    ${a.options.map((o, k) => `<button class="btn wide ${done === null ? '' : k === a.right ? 'primary' : k === done ? 'wrong' : 'dim'}" ${done === null ? `data-act="quiz" data-arg="${k}"` : 'disabled'}>${esc(o)}</button>`).join('')}
    ${done === null ? '' : `<div class="fact">${esc(a.why)}</div><button class="btn gold wide" data-act="quiznext">Continuer</button>`}</div>`;
}

// ---------- marché ----------

const TICK_MS = sim.MARKET_TICK * 1000;
function chart(s: sim.State, f: Family): string {
  const h = s.market[f].hist, w = 330, H = 132, lo = Math.min(0.7, ...h) - 0.05, hi = Math.max(1.35, ...h) + 0.05, x0 = 30;
  const X = (i: number) => x0 + (i / Math.max(1, h.length - 1)) * (w - x0 - 8), Y = (p: number) => H - 14 - ((p - lo) / (hi - lo)) * (H - 26);
  const pts = h.map((p, i) => `${X(i).toFixed(1)},${Y(p).toFixed(1)}`), last = h[h.length - 1];
  const grid = [0.75, 1, 1.25, 1.5, 1.75].filter((p) => p > lo && p < hi).map((p) => `<line x1="${x0}" x2="${w - 8}" y1="${Y(p)}" y2="${Y(p)}" stroke="${p === 1 ? '#8a8398' : '#e4dcc8'}" stroke-dasharray="${p === 1 ? '4 3' : ''}"/><text x="2" y="${Y(p) + 4}" font-size="10" font-weight="700" fill="#6b6478">×${String(p).replace('.', ',')}</text>`).join('');
  // Chaque nouvelle est épinglée là où elle a fait bouger la courbe.
  const pins = s.news.filter((n) => n.family === f).map((n) => {
    const i = h.length - 1 - (s.lastTick - n.t) / TICK_MS;
    if (i < 0) return '';
    const k = Math.min(h.length - 1, Math.floor(i));
    return `<g><line x1="${X(i)}" x2="${X(i)}" y1="12" y2="${H - 14}" stroke="${n.dir > 0 ? '#15803f' : '#d8402f'}" stroke-dasharray="2 3"/><path d="${n.dir > 0 ? `M${X(i) - 6} 14h12l-6-10z` : `M${X(i) - 6} 4h12l-6 10z`}" fill="${n.dir > 0 ? '#2fc46f' : '#ff5a4d'}" stroke="#1f1a2b" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${X(i)}" cy="${Y(h[k])}" r="2.5" fill="#1f1a2b"/></g>`;
  }).join('');
  const c = FAMILIES[f].color;
  return `<svg class="chart" viewBox="0 0 ${w} ${H}">${grid}<polygon points="${X(0)},${H - 14} ${pts.join(' ')} ${X(h.length - 1)},${H - 14}" fill="${c}" opacity=".16"/><polyline points="${pts.join(' ')}" fill="none" stroke="#1f1a2b" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${pts.join(' ')}" fill="none" stroke="${c}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>${pins}<circle cx="${X(h.length - 1)}" cy="${Y(last)}" r="4.5" fill="${c}" stroke="#1f1a2b" stroke-width="2"/></svg>`;
}

export function marketHtml(ui: UI): string {
  const s = ui.s, best = [...FAMILY_IDS].sort((a, b) => s.market[b].p - s.market[a].p)[0];
  const t = tabs(ui, 'marche', [['vendre', `Réserve ${s.stock.length}/${s.stockCap}`], ...(LIVE.market ? [['cours', 'Cours et nouvelles'] as [string, string]] : [])]);
  if (t.on === 'vendre') {
    const keep = ui.sellAll ? [] : journey.aside(s), stock = s.stock.map((h, k) => {
      const sp = SPECIES_BY_ID[h.sp], p = s.market[sp.family].p, tr = trend(s.market[sp.family].hist);
      return card(EMOJI[sp.id], esc(vname(sp, h.vr)), `${sim.qualityWord(h.q)}${keep.includes(k) ? ' · <b>gardée pour la clairière</b>' : ''}${LIVE.market ? ` · <b class="${level(p)}">${mult(p)} ${tr.arrow}</b>` : ''}`, `<button class="btn ${p >= 1 && !keep.includes(k) ? 'primary' : ''} small" data-act="sellstock" data-arg="${k}">${fmt(sim.saleValue(s, h))} 🪙</button>`);
    }).join('');
    const free = s.stock.length - keep.length, need = 2;
    return head(LIVE.market ? '📈 Marché' : '💐 L\'étal') + `<div class="sh-body">${LIVE.market ? t.bar : ''}
      <button class="btn gold big" data-act="stall-go" ${free >= need ? '' : 'disabled'}>💐 Ouvrir l'étal</button>
      <p class="sub center">${s.stock.length && s.stock.length <= keep.length ? 'Ces plantes sont mises de côté pour chasser la brume, dehors. Fais-en fleurir d\'autres pour l\'étal.</p><button class="btn small center" data-act="sellall">Les vendre quand même</button><p>' : free < need ? 'Un client veut du choix : il faut au moins deux plantes sur l\'étal.' : 'Des clients te décrivent ce qu\'ils cherchent. Trouve vite la bonne plante : elle se vend moitié plus cher.'}</p>
      <h3>Ta réserve · ${s.stock.length} sur ${s.stockCap}</h3>${stock || '<p class="sub">La réserve est vide. Glisse une plante en fleur sur « Réserve » pour la garder.</p>'}</div>`;
  }
  const f = (FAMILY_IDS.includes(ui.tabs.cours as Family) ? ui.tabs.cours : best) as Family, m = s.market[f], tr = trend(m.hist), fc = extras.forecast(s, f), on = !!s.alerts?.[f];
  const news = s.news.filter((n) => n.family === f).slice(0, 2).map((n) => `<div class="news"><b class="${n.dir > 0 ? 'up' : 'down'}">${n.dir > 0 ? '▲' : '▼'}</b> ${esc(n.text)}</div>`).join('');
  const n = s.nursery, at = extras.nurserySlot(s);
  return head('📈 Marché') + `<div class="sh-body">${t.bar}
    <div class="fams">${FAMILY_IDS.map((x) => `<button class="fam ${x === f ? 'on' : ''}" data-act="tab" data-arg="cours:${x}"><span>${FAMILIES[x].icon}</span><small class="${level(s.market[x].p)}">${mult(s.market[x].p).replace('×', '')}</small></button>`).join('')}</div>
    <div class="quote-head"><b>${FAMILIES[f].name}</b><span class="${level(m.p)}">${mult(m.p)} ${tr.arrow}</span><button class="btn small ${on ? 'gold' : ''}" data-act="alert" data-arg="${f}">🔔 ${on ? 'Suivi' : 'Me prévenir'}</button></div>
    ${chart(s, f)}${news || '<p class="sub">Aucune nouvelle récente pour cette famille.</p>'}
    <div class="fact"><b>${SEASONS[sim.seasonOf(s).index].icon} Prévision.</b> ${fc.text}</div>
    ${n ? `<h3>Arrivage du pépiniériste · ${clock(n.left)}</h3>${card(EMOJI[n.sp], `Jeune ${esc(SPECIES_BY_ID[n.sp].name.toLowerCase())}`, `Déjà à mi-croissance, au cours du jour (${mult(s.market[SPECIES_BY_ID[n.sp].family].p)}). ${at < 0 ? '<b>Il te faut un pot vide.</b>' : ''}`, buy(s, n.price, 'nursery', '', at >= 0))}` : ''}</div>`;
}

// ---------- expédition ----------

export function trekHtml(ui: UI): string {
  const s = ui.s, tr = sim.trekOf(s), land = sim.landOf(s);
  const t = tabs(ui, 'trek', [['partir', 'Partir'], ['sac', 'Mon sac']]), pack = tr.done >= 3;
  if (pack && t.on === 'sac') return head('🥾 Expédition') + `<div class="sh-body">${t.bar}${bagHtml(s)}</div>`;
  const go = `<button class="btn gold big" data-act="trek-go">${sim.trekNight(s) ? '🏮 Partir de nuit' : sim.isNight(s) ? '🌍 Partir à l\'aube' : '🌍 Partir'}</button>`;
  const lands = LANDS.map((l, k) => {
    const open = sim.landOpen(s, k);
    return `<button class="land ${k === land ? 'on' : ''} ${open ? '' : 'locked'}" ${open ? `data-act="trek-land" data-arg="${k}"` : 'disabled'}><span>${open ? l.icon : '🔒'}</span><b>${l.name}</b></button>`;
  }).join('');
  const nextLand = LANDS.findIndex((_, k) => k > 0 && !sim.landOpen(s, k)), nb = nextLand * LAND_BIOMES;
  const travel = nextLand > 0 && (nextLand === 1 || sim.landOpen(s, nextLand - 1)) ? (() => {
    const why = sim.biomeBlock(s, nb);
    return `<div class="friend"><img src="${ui.face('ama')}" alt=""><div class="mid"><div class="nm">${LANDS[nextLand].name} <small>en ballon, avec Ama</small></div><div class="ds">${why ? esc(why) + '.' : LANDS[nextLand].text}</div></div>${buy(s, BIOMES[nb].price, 'trek-biome', String(nb), !why)}</div>`;
  })() : '';
  const regions = [0, 1, 2].map((r) => {
    const b = land * LAND_BIOMES + r, B = BIOMES[b], own = SPECIES.filter((sp) => sp.home === B.id);
    const state = !tr.open[b] ? '🌫️' : journey.awake(s, b) ? '✅' : '💤';
    return `<div class="reg ${tr.open[b] ? '' : 'locked'}"><span>${B.icon}</span><b>${B.name.replace(/^L[ae] |^L'|^Les /, '').replace(/^./, (c) => c.toUpperCase())}</b><small>${tr.open[b] ? (own.length ? `${own.filter((sp) => s.disc[sp.id]?.seen).length}/${own.length} espèces` : B.fams.map((f) => FAMILIES[f].icon).join('')) : 'sous la brume'}</small><i>${state === '💤' ? '🌫️' : state === '✅' ? '✅' : '🔒'}</i></div>`;
  }).join('');
  const sleep = journey.asleep(s, land);
  return head('🥾 Expédition') + `<div class="sh-body">${pack ? t.bar : ''}${go}
    <p class="sub center">Approche une plante inconnue et compare-la à ton carnet : reconnue, elle entre dans tes notes. Rentre avant la nuit, sinon tu perds la moitié du panier.</p>
    ${!tr.done ? `${card(BIOMES[0].icon, BIOMES[0].name, BIOMES[0].text)}<h3>Tu pourrais y croiser</h3><p class="sub">Dehors, les plantes n'ont pas d'étiquette : c'est la feuille et la fleur qui les nomment.</p><div class="meetrow">${SPECIES.filter((sp) => growsIn(sp, BIOMES[0]) && !sp.home && sp.rarity === 'commun' && !known(s, sp.id, 'milieu')).slice(0, 6).filter((_, k) => k % 2 === 0).map((sp) => `<div>${big(sp.id, 'feuille')}<b>${esc(sp.name)}</b></div>`).join('')}</div></div>` : `${sleep >= 0 ? clearingCard(s, sleep) : ''}
    <h3>Où aller</h3><div class="lands">${lands}</div><div class="regs">${regions}</div>${travel}</div>`}`;
}

function bagHtml(s: sim.State): string {
  const tr = sim.trekOf(s), next = BASKETS[tr.basket + 1];
  const count = GEAR_IDS.reduce((a, k) => a + sim.gearLv(s, k), 0), max = GEAR_IDS.reduce((a, k) => a + GEAR[k].price.length, 0);
  const word = count >= max ? 'Légende des sentiers' : count >= 20 ? 'Grand explorateur' : count >= 12 ? 'Aventurier aguerri' : count >= 4 ? 'Randonneur' : 'Promeneur du dimanche';
  const gear = GEAR_IDS.map((k) => {
    const g = GEAR[k], lv = sim.gearLv(s, k), price = sim.gearNext(s, k);
    const pips = `<span class="pips">${g.price.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>`;
    return card(g.icon, `${g.names[Math.max(0, lv - 1)]} ${pips}`, g.say(g.v[price ? lv + 1 : lv]), price ? buy(s, price, 'trek-gear', String(GEAR_IDS.indexOf(k))) : '<span class="chip ok">Maximum</span>');
  }).join('');
  return `<div class="hero-card"><div id="heropic"></div><div class="mid"><div class="nm">${word}</div><div class="ds">${count}/${max} améliorations. Tout ce que tu achètes se voit sur toi.</div></div></div>
    ${card('🧺', `Panier de ${sim.basketCap(s)} plantes`, next ? `Le suivant en porte ${next.cap}.` : 'Le plus grand qui soit.', next ? buy(s, next.price, 'trek-basket', '') : '<span class="chip ok">Maximum</span>')}${gear}`;
}

// ---------- boutique ----------

export function shopHtml(ui: UI): string {
  const s = ui.s, t = tabs(ui, 'boutique', [['graines', 'Graines'], ['materiel', 'Matériel'], ['place', 'Agrandir']]);
  const item = (ico: string, nm: string, ds: string, price: number, act: string, arg: string, owned = false, ok = true) => card(ico, nm, ds, owned ? '<span class="chip ok">Installé</span>' : buy(s, price, act, arg, ok));
  const climate = (ico: string, nm: string, ds: string, k: sim.ClimateGear) => (!s.upgrades[k] ? item(ico, nm, ds, sim.PRICES[k], 'upgrade', k)
    : card(ico, nm, ds, `<button class="btn small ${s.off[k] ? '' : 'primary'}" data-act="gear" data-arg="${k}">${s.off[k] ? 'Éteint' : 'Allumé'}</button>`));
  let body = '';
  if (t.on === 'graines') body = `${item('🎁', 'Sachet mystère', 'Trois graines de toutes familles.', sim.PRICES.packet, 'buypacket', '')}${item('💎', 'Sachet prestige', 'Trois graines, toutes rares ou mieux.', sim.PRICES.prestige, 'prestige', '')}
    <h3>Sachet d'un même groupe · ${sim.PRICES.familyPacket} 🪙</h3><div class="tiles four">${FAMILY_IDS.map((f) => tile('buypacket', EMOJI[SPECIES.find((sp) => sp.family === f)!.id], FAMILIES[f].name, { arg: f, off: s.coins < sim.PRICES.familyPacket })).join('')}</div>`;
  else if (t.on === 'materiel') body = `${item('🚿', 'Arrosage automatique', 'Plus jamais un pot à arroser.', sim.PRICES.water, 'upgrade', 'water', s.upgrades.water)}
    ${item('🐞', 'Coccinelles', 'Elles chassent les chenilles à ta place.', sim.PRICES.bugs, 'upgrade', 'bugs', s.upgrades.bugs)}
    ${climate('🌫️', 'Brumisateur', 'Air humide à l\'ombre, pour les fougères.', 'mist')}${climate('💡', 'Lampe horticole', 'Plein soleil près de la porte, pour les tulipes.', 'lamp')}
    ${climate('♨️', 'Radiateur', 'De la douceur près de la porte.', 'heat')}${climate('🌀', 'Ventilateur', 'Plein sud moins chaud, pour la lavande et le thym.', 'fan')}
    ${item('🔥', 'Four à double foyer', 'Les pots cuisent deux fois plus vite.', sim.PRICES.fastKiln, 'upgrade', 'fastKiln', !!s.upgrades.fastKiln)}${item('🧱', 'Grand bac d\'argile', 'Deux fois plus d\'argile en réserve.', sim.PRICES.bigClay, 'upgrade', 'bigClay', !!s.upgrades.bigClay)}`;
  else body = `${s.stockCap < sim.STOCK_MAX ? item('📦', 'Réserve agrandie', `Deux places de plus (${s.stockCap} aujourd'hui).`, sim.PRICES.stock, 'upgrade', 'stock') : ''}
    <h3>Gradins · trois pots de plus au pied de l'établi</h3>${ZONES.map((z, r) => item(z.icon, ui.zname(r), s.zonesOpen[r] ? z.desc : 'Aménage d\'abord cette zone.', sim.tierPrice(s) ?? 0, 'tier', String(r), !!s.tiers?.[r], s.zonesOpen[r])).join('')}`;
  return head('🛒 Boutique') + `<div class="sh-body">${t.bar}${body}</div>`;
}

// ---------- transmission ----------

export function legacyHtml(ui: UI): string {
  const s = ui.s, l = s.legacy, gain = extras.legacyGain(s), col = sim.collection(s).bloomed, ok = extras.canPass(s);
  const roots = extras.ROOT_IDS.map((k) => {
    const r = extras.ROOTS[k], n = l?.roots[k] ?? 0;
    return card(r.icon, `${r.name} <span class="pips">${Array.from({ length: r.max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`, r.say(Math.min(r.max, n + (n < r.max ? 1 : 0))), n >= r.max ? '<span class="chip ok">Maximum</span>' : `<button class="btn small ${l?.left ? 'primary' : ''}" data-act="root" data-arg="${k}" ${l?.left ? '' : 'disabled'}>1 🌱</button>`);
  }).join('');
  return head('🌱 Transmettre la serre') + `<div class="sh-body"><p class="sub">Comme Mélisse, tu peux confier ta serre et recommencer ailleurs. Tu gardes ton carnet, tes amis, tes trophées et ton équipement de marche. Tu laisses les pièces, les pots et le matériel. En échange, tu gagnes des racines, pour toujours.</p>
    <div class="big">${ok ? `+${gain} 🌱` : `${col} / ${extras.LEGACY_NEED}`}</div><p class="sub center">${ok ? 'racines à gagner aujourd\'hui' : col < extras.LEGACY_NEED ? 'espèces fleuries avant de pouvoir transmettre' : 'Découvre encore quelques étoiles pour gagner une racine.'}</p>
    <button class="btn ${ok ? 'gold' : ''} wide" data-act="pass" ${ok ? '' : 'disabled'}>${ui.passAsked ? 'Touche encore pour confirmer' : 'Transmettre la serre'}</button>
    <h3>Tes racines ${l ? `· ${l.left} à placer` : ''}</h3>${roots}</div>`;
}

// ---------- réglages ----------

export function settingsHtml(ui: UI): string {
  const s = ui.s;
  const range = (k: 'sfx' | 'music', nm: string, ico: string) => `<label class="set"><span>${ico} ${nm}</span><input type="range" min="0" max="100" value="${Math.round(prefs[k] * 100)}" data-pref="${k}"></label>`;
  const onoff = (k: 'haptics' | 'calm', nm: string, ds: string) => `<button class="set" data-act="pref" data-arg="${k}"><span>${nm}<small>${ds}</small></span><i class="switch ${prefs[k] ? 'on' : ''}"></i></button>`;
  return head('⚙️ Réglages') + `<div class="sh-body">
    ${range('sfx', 'Sons', '🔊')}${range('music', 'Musique', '🎵')}
    ${onoff('haptics', 'Vibrations', 'Le téléphone vibre sous le doigt')}${onoff('calm', 'Mouvements réduits', 'Moins de rebonds et de balancements')}
    <div class="set col"><span>Image<small>${prefs.quality === 'auto' ? `Ajustée à ton téléphone (${['légère', 'normale', 'belle'][qualityLevel()]})` : 'Choisie par toi'}</small></span><div class="tabs">${(['auto', 'belle', 'legere'] as const).map((q) => `<button class="tab ${prefs.quality === q ? 'on' : ''}" data-act="quality" data-arg="${q}">${{ auto: 'Auto', belle: 'Belle', legere: 'Légère' }[q]}</button>`).join('')}</div></div>
    <h3>Ta partie</h3>
    <p class="sub">Elle est enregistrée sur cet appareil, avec une copie de secours. Pour la garder ou la changer de téléphone, copie-la.</p>
    <div class="row"><button class="btn small" data-act="save-copy">Copier ma partie</button><button class="btn small" data-act="save-paste">Coller une partie</button></div>
    ${ui.importing ? `<textarea id="savebox" placeholder="Colle ici le texte de ta partie"></textarea><button class="btn primary wide" data-act="save-load">Reprendre cette partie</button>` : ''}
    ${sim.collection(s).bloomed >= 20 || s.legacy ? '<button class="btn wide" data-act="nav" data-arg="legs">🌱 Transmettre la serre</button>' : ''}
    <button class="set" data-act="testmode"><span>Mode test<small>Pièces, argile et engrais illimités, pour essayer</small></span><i class="switch ${s.test ? 'on' : ''}"></i></button>
    <button class="linkb" data-act="reset">${ui.resetAsked ? 'Touche encore une fois pour tout effacer' : 'Recommencer la partie'}</button>
    ${freezes().length ? `<p class="sub center">Blocages notés : ${freezes().map((f) => `${esc(f.stage)} (${new Date(f.at).toLocaleString('fr', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })})`).join(', ')}</p>` : ''}
    <p class="sub center">Le Grainier ${VERSION}<br>Images, sons et musique créés pour le jeu. Moteur 3D : three.js. Polices Lilita One, Nunito et Patrick Hand (licence OFL).</p></div>`;
}
