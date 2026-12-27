/**
 * La veille : quand le jeu se fige sur un appareil, personne ne peut lire la console. Le jeu note donc lui-même où il en était.
 * Les gestes fragiles (son, vibration) laissent une marque avant et l'effacent après : une marque retrouvée au démarrage
 * désigne ce qui a bloqué, et on s'en passe désormais. Pour le reste, un fil à part écoute le pouls du jeu.
 */
const MARK = 'grainier-fragile', LOG = 'grainier-veille';
export type Fragile = 'son' | 'vibration';
export interface Freeze { at: number; stage: string }

/** Lance un geste fragile après l'affichage en cours : s'il bloque, l'écran est au moins à jour. */
export function fragile(what: Fragile, run: () => void): void {
  setTimeout(() => {
    try { localStorage.setItem(MARK, what); } catch { /* stockage indisponible */ }
    try { run(); } catch { /* geste refusé par l'appareil */ }
    try { localStorage.removeItem(MARK); } catch { /* stockage indisponible */ }
  }, 0);
}
/** Le geste qui a figé la partie précédente, s'il y en a un. */
export function culprit(): Fragile | null {
  try {
    const was = localStorage.getItem(MARK) as Fragile | null;
    localStorage.removeItem(MARK);
    if (was) note({ at: Date.now(), stage: was });
    return was === 'son' || was === 'vibration' ? was : null;
  } catch { return null; }
}
/** Les cinq derniers blocages, pour les réglages. */
export function freezes(): Freeze[] {
  try { const l = JSON.parse(localStorage.getItem(LOG) ?? '[]'); return Array.isArray(l) ? l : []; } catch { return []; }
}
/** Le dernier blocage noté qu'on n'a pas encore dit au joueur. */
export function fresh(): Freeze | null {
  try {
    const f = freezes()[0];
    if (!f || f.at <= Number(localStorage.getItem(LOG + '-dit') ?? 0)) return null;
    localStorage.setItem(LOG + '-dit', String(f.at));
    return f;
  } catch { return null; }
}
export function note(f: Freeze): void {
  try { localStorage.setItem(LOG, JSON.stringify([f, ...freezes()].slice(0, 5))); } catch { /* stockage indisponible */ }
}

/** Ce fil n'a pas accès au stockage simple : il range ses constats dans une petite base, relue au démarrage suivant. */
const EAR = `let last=0,stage='',told=true;
const db=f=>{const r=indexedDB.open('grainier-veille',1);r.onupgradeneeded=()=>r.result.createObjectStore('f',{autoIncrement:true});r.onsuccess=()=>f(r.result)};
onmessage=e=>{if(e.data===0){db(d=>{const t=d.transaction('f','readwrite'),s=t.objectStore('f'),q=s.getAll();q.onsuccess=()=>{postMessage(q.result);s.clear()}});return}
stage=e.data;last=Date.now();told=stage==='caché'};
setInterval(()=>{const n=Date.now();if(told||n-last<5000||n-last>60000)return;told=true;const v={at:last,stage};db(d=>{d.transaction('f','readwrite').objectStore('f').add(v)})},1000);`;
let ear: Worker | null = null;
/** Dit où en est le jeu. Sans effet si l'appareil refuse le fil à part. */
export const pulse = (stage: string): void => { ear?.postMessage(stage); };
export function listen(told: (f: Freeze) => void): void {
  try {
    ear = new Worker(URL.createObjectURL(new Blob([EAR], { type: 'text/javascript' })));
    ear.onerror = () => { ear = null; };
    ear.onmessage = (e: MessageEvent<Freeze[]>) => { for (const f of e.data) note(f); fresh(); if (e.data.length) told(e.data[e.data.length - 1]); };
    ear.postMessage(0);
    document.addEventListener('visibilitychange', () => pulse(document.hidden ? 'caché' : 'retour'));
    window.addEventListener('pagehide', () => pulse('caché'));
  } catch { ear = null; }
}
