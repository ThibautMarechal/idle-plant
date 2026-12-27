/** Petites briques d'interface partagées : formats, pastilles, tuiles. */
import { GLAZES, LEVEL_WORDS, PATTERNS, POT_SIZES, RARITIES, SOILS } from './data';
import type { SoilId, Species } from './data';


import * as sim from './sim';
import { objectPic, SPECIES_MARK } from './icons';


/** Le signe d'une espèce dans un texte : un caractère privé, remplacé à l'affichage par son portrait. */
export const EMOJI: Record<string, string> = SPECIES_MARK;

export type SheetKind = 'work' | 'quiz' | 'reglages' | 'legs' | 'trek' | 'season' | 'trophies' | 'atelier' | 'paint' | 'vitrine' | 'none' | 'seed' | 'buypot' | 'plant' | 'soins' | 'harvest' | 'packets' | 'market' | 'shop' | 'almanac' | 'fiche' | 'zone' | 'gext' | 'water' | 'soil' | 'cave';

export const $ = (id: string) => document.getElementById(id)!;
/** Change le texte d'un élément seulement s'il diffère : évite de redessiner la page à chaque image. */
export function setText(id: string, txt: string): void {
  const el = $(id);
  if (el.textContent !== txt) el.textContent = txt;
}
/** Pose la photo de chaque objet demandé par `data-pic`. */
export function fillPics(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-pic]:empty').forEach((el) => el.append(objectPic(el.dataset.pic!)));
}
export const pic = (key: string, cls = '') => `<span class="pic ${cls}" data-pic="${key}"></span>`;
const SOIL_ART: Record<SoilId, string> = { universel: 'le ', sableux: 'la ', humus: 'le ', ecorce: 'l\'', acide: 'la ', franche: 'la ' };
/** « la terre de bruyère », « l'écorce de pin » : le nom de la terre avec son article. */
export const theSoil = (k: SoilId) => SOIL_ART[k] + SOILS[k].name.toLowerCase();
export const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR');
export const mult = (p: number) => '×' + p.toFixed(2).replace('.', ',');
export const stars = (n: number) => '⭐'.repeat(n) + '☆'.repeat(3 - n);
export const vname = (sp: Species, vr: number) => sp.name + (vr ? ', variante ' + sim.VARIANTS[vr] : '');
export const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
export const clock = (sec: number) => { const w = Math.max(0, Math.ceil(sec)); return `${Math.floor(w / 60)}:${String(w % 60).padStart(2, '0')}`; };
/** Un délai qui se lit d'un coup d'œil : « 10 h », ou des minutes quand c'est proche. */
/** Une durée, toujours écrite de la même façon : « 45 s », « 12 min », « 1 h 35 ». */
export const span = (sec: number): string => { const m = Math.ceil(sec / 60); return sec < 60 ? `${Math.max(1, Math.ceil(sec))}\u00a0s` : m < 60 ? `${m}\u00a0min` : `${Math.floor(m / 60)}\u00a0h${m % 60 ? `\u00a0${String(m % 60).padStart(2, '0')}` : ''}`; };
export const delay = (sec: number): string => (sec > 5400 ? `${Math.round(sec / 3600)} h` : `${Math.max(1, Math.ceil(sec / 60))} min`);
/** « de zinnia », « d'oiseau de paradis ». */
export const of = (name: string): string => (/^[aeiouyhàâéèêëîïôûœ]/i.test(name) ? `d'${name}` : `de ${name}`);
/** Pastille de couleur et nom d'un pot. */
export function potLabel(pd: sim.PotDesign | undefined): string {
  const g = GLAZES[pd?.glaze ?? 0];
  const size = POT_SIZES[(pd?.size ?? 1) - 1];
  return `<span class="potdot" style="background:${hex(g.color)};border-color:${hex(g.rim)}"></span>${size.name} · ${g.name.toLowerCase()}${pd?.paint ? ', peint à la main' : pd?.pat ? ' à ' + PATTERNS[pd.pat].toLowerCase() : ''}${pd?.prof ? ', tourné main' : ''}`;
}
/** Tuile d'action : une icône, un mot. Toutes les actions secondaires d'un panneau ont la même forme. */
export const tile = (act: string, ico: string, label: string, opt: { arg?: string; off?: boolean; hot?: boolean; note?: string } = {}) =>
  `<button class="tile${opt.hot ? ' hot' : ''}" data-act="${act}"${opt.arg ? ` data-arg="${opt.arg}"` : ''}${opt.off ? ' disabled' : ''}><span>${ico}</span>${label}${opt.note ? `<small>${opt.note}</small>` : ''}</button>`;
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function rarTag(sp: Species): string {
  const r = RARITIES[sp.rarity];
  return `<span class="rar" style="background:${r.color}">${r.name}</span>`;
}

export function needsChips(sp: Species, c?: { light: number; temp: number; hum: number }): string {
  const one = (icon: string, k: 'light' | 'temp' | 'hum') => {
    const cls = c ? (c[k] === sp[k] ? 'ok' : 'ko') : '';
    return `<span class="chip ${cls}">${icon} ${LEVEL_WORDS[k][sp[k]]}</span>`;
  };
  return `<div class="chips">${one('☀️', 'light')}${one('🌡️', 'temp')}${one('💧', 'hum')}</div>`;
}

/** Diagnostic en langage de jardinier : dit toujours pourquoi ça va bien ou mal. */
export function conditions(sp: Species, c: { light: number; temp: number; hum: number }, soil?: SoilId, worst = false): string {
  const line = (k: 'light' | 'temp' | 'hum', label: string, hi: string, lo: string) => {
    const d = c[k] - sp[k];
    if (d === 0) return `<div>✅ ${label} : ${LEVEL_WORDS[k][c[k]].toLowerCase()}, parfait</div>`;
    return `<div>⚠️ ${d > 0 ? hi : lo}</div>`;
  };
  const soilLine = soil === undefined ? '' : soil === sp.soil ? `<div>✅ Terre : ${SOILS[soil].name.toLowerCase()}, parfait</div>` : `<div>⚠️ ${soil === 'universel' ? `Le terreau universel lui va, sans plus : elle préfère ${theSoil(sp.soil ?? 'universel')}.` : `Mauvaise terre : elle veut ${theSoil(sp.soil ?? 'universel')}.`}</div>`;
  if (c.light === sp.light && c.temp === sp.temp && c.hum === sp.hum) {
    if (soil === undefined) return '<div class="cond ok">✅ Cet emplacement lui convient parfaitement.</div>';
    if (soil === sp.soil) return '<div class="cond ok">✅ Cet emplacement et cette terre lui conviennent parfaitement.</div>';
    return `<div class="cond"><div>✅ L'emplacement lui convient parfaitement.</div>${soilLine}</div>`;
  }
  if (worst) {
    // Pour une plante déjà fleurie, un seul conseil : celui qui changerait le plus la prochaine.
    const k = (['light', 'temp', 'hum'] as const).reduce((a, x) => (Math.abs(c[x] - sp[x]) > Math.abs(c[a] - sp[a]) ? x : a), 'light');
    return `<div class="cond"><div>⚠️ ${{ light: c.light > sp.light ? 'Moins de soleil : ici, ses feuilles frisent.' : 'Plus de lumière : ici, elle s\'étire.', temp: c.temp > sp.temp ? 'Un coin plus frais.' : 'Un coin plus chaud.', hum: c.hum > sp.hum ? 'Un air plus sec.' : 'Un air plus humide.' }[k]}</div></div>`;
  }
  return `<div class="cond">${
    line('light', 'Lumière', 'Trop de soleil : ses feuilles frisent et jaunissent.', 'Pas assez de lumière : elle s\'étiole.')
  }${line('temp', 'Température', 'Trop chaud ici : elle flétrit.', 'Trop frais ici : elle pousse au ralenti.')
  }${line('hum', 'Humidité', 'Air trop humide : gare à la moisissure.', 'Air trop sec : le bout des feuilles brunit.')}${soilLine}</div>`;
}

export function sparkline(hist: number[], color: string): string {
  const w = 86, h = 30;
  const lo = Math.min(0.8, ...hist) - 0.05, hi = Math.max(1.2, ...hist) + 0.05;
  const yOf = (p: number) => h - 3 - ((p - lo) / (hi - lo)) * (h - 6);
  const pts = hist.map((p, i) => `${((i / Math.max(1, hist.length - 1)) * w).toFixed(1)},${yOf(p).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}"><line x1="0" x2="${w}" y1="${yOf(1)}" y2="${yOf(1)}" stroke="#d9cdb0" stroke-dasharray="3 3"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/** Couleur selon le niveau du cours : vert quand il est bon pour vendre, rouge quand il est bas. */
export function level(p: number): string {
  return p >= 1.1 ? 'up' : p <= 0.9 ? 'down' : '';
}

export function trend(hist: number[]): { cls: string; arrow: string } {
  const a = hist[hist.length - 1], b = hist[Math.max(0, hist.length - 4)];
  if (a - b > 0.03) return { cls: 'up', arrow: '▲' };
  if (b - a > 0.03) return { cls: 'down', arrow: '▼' };
  return { cls: '', arrow: '•' };
}

