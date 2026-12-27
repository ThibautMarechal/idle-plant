import { SPECIES } from './data';
import './style.css';
import { Scene3D } from './scene';
import * as extras from './extras';
import * as journey from './journey';
import { ALL_PAGES } from './story';
import * as sim from './sim';
import { backText, giftText } from './returns';
import { UI } from './ui';
import { installIcons } from './icons';
import { setNight, setPlace, startMusic } from './music';
import { fresh, listen, note, pulse } from './watch';
import { cut, loadPrefs, prefs, savePrefs } from './prefs';
import { measure, qualityLevel } from './quality';

/**
 * Un incident ne doit jamais laisser un écran muet. Au premier, on prévient et on propose de relancer : la partie est enregistrée.
 * Le détail technique reste replié, à recopier si besoin.
 */
let reported = false;
const report = (what: unknown) => {
  console.error(what);
  if (reported) return;
  reported = true;
  const el = document.createElement('div');
  el.className = 'crash';
  const detail = what instanceof Error ? `${what.message}\n${what.stack ?? ''}` : String(what);
  el.innerHTML = '<div><b>Aïe, un pot est tombé.</b><p>Le jeu a rencontré un problème. Ta partie est enregistrée.</p><button class="btn primary">Relancer</button><button class="linkb">Continuer quand même</button><details><summary>Détail technique</summary><pre></pre></details></div>';
  el.querySelector('pre')!.textContent = detail.slice(0, 1500);
  el.querySelector<HTMLElement>('.btn')!.onclick = () => location.reload();
  el.querySelector<HTMLElement>('.linkb')!.onclick = () => { el.remove(); setTimeout(() => { reported = false; }, 30000); };
  document.body.append(el);
};
window.addEventListener('error', (e) => { if (e.message !== 'ResizeObserver loop completed with undelivered notifications.') report(e.error ?? e.message); });
window.addEventListener('unhandledrejection', (e) => report(e.reason));

const night = document.getElementById('night')!;
let shown = -1;

const params = new URLSearchParams(location.search);
const speed = Math.max(1, Number(params.get('vitesse')) || 1);
const t0 = Date.now();
/** Horloge du jeu. `?vitesse=20` accélère le temps pour tester l'équilibrage. */
const clock = () => t0 + (Date.now() - t0) * speed;

loadPrefs();
const said = fresh();
if (said && !cut) setTimeout(() => ui.toast(`Le jeu s'est figé la dernière fois (étape : ${said.stage}).`), 3000);
listen((f) => { if (!cut) setTimeout(() => ui.toast(`Le jeu s'est figé la dernière fois (étape : ${f.stage}).`), 3000); });
if (cut) setTimeout(() => ui.toast(cut === 'son' ? 'Le son figeait le jeu sur ce téléphone : il est coupé.' : 'La vibration figeait le jeu sur ce téléphone : elle est coupée.'), 3000);
let state = sim.load(clock());
const growing = state.slots.map((sl) => !!sl.plant && sl.plant.prog < 1);
/** Le vrai temps écoulé, même quand la pousse s'arrête au bout d'une journée. */
const gone = (clock() - state.lastTick) / 1000;
const away = Math.max(sim.advance(state, clock()), gone);

const canvas = document.getElementById('gl') as HTMLCanvasElement;
const scene = new Scene3D(canvas);
/** Remplace la partie en cours par une autre, et repart du bon pied. */
const swap = (s: sim.State) => {
  state = s;
  sim.save(state);
  ui.setState(state);
  ui.begin();
};
const ui = new UI(state, scene,
  () => { sim.wipe(); swap(sim.newState(clock())); },
  () => { swap(extras.passOn(state, clock())); ui.celebrateLegacy(); },
  (s) => swap(s));

// Un téléphone peut reprendre la carte graphique à tout moment : on recharge plutôt que de rester sur un écran vide.
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); sim.save(state); setTimeout(() => location.reload(), 400); });

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
type Gift = ReturnType<typeof sim.claimDaily>;
function daily(): Gift {
  // Le cadeau attend que l'histoire soit lancée : pas de message par-dessus la première planche.
  if (!state.stats.opened) return null;
  const now = new Date();
  return sim.claimDaily(state, ymd(now), ymd(new Date(now.getTime() - 86400000)));
}
/** Le cadeau du jour tient dans la page du retour ; sans elle, un message l'annonce. */
const say = (gift: Gift) => { if (gift) setTimeout(() => ui.toast(`🎁 ${giftText(gift)}`), 2600); };
const gift = daily(), back = sim.trekBack(state);
document.addEventListener('visibilitychange', () => { if (document.hidden) sim.save(state); else say(daily()); });
window.addEventListener('pagehide', () => sim.save(state));

if (away > 90 && state.stats.planted) {
  const open = state.slots.flatMap((sl, i) => (growing[i] && sl.plant && sl.plant.prog >= 1 ? [i] : []));
  // Les fleurs ouvertes sans nous sont toutes montrées d'un coup : le bilan est leur fête.
  const born = state.fresh.filter((k) => k.endsWith(':n')).map((k) => k.split(':')[0]);
  state.fresh = [];
  setTimeout(() => ui.welcome(open, away, born, gift, back), 700);
} else {
  say(gift);
  if (back) setTimeout(() => ui.toast(backText(back)), 900);
}

let last = performance.now();
let uiAcc = 0;
let lookAcc = 0;
let saveAcc = 0;
/**
 * Sur certains téléphones, l'appli qui héberge le jeu cesse d'afficher quand plus aucune image ne bouge : le jeu tourne, mais l'écran
 * reste sur la dernière image. Pendant une leçon ou une planche, la serre continue donc de vivre derrière, et ce point clignote.
 */
const breath = document.createElement('i');
breath.id = 'souffle';
document.getElementById('app')!.append(breath);
let beat = 0, drawn = performance.now(), stalled = false;
function frame(nowMs: number): void {
  requestAnimationFrame(frame);
  drawn = performance.now();
  stalled = false;
  step(nowMs);
}
// Si l'affichage s'arrête quand même, une minuterie fait avancer le jeu et le réveille.
setInterval(() => {
  if (document.hidden || performance.now() - drawn < 1200) return;
  if (!stalled) { stalled = true; note({ at: Date.now(), stage: 'affichage' }); }
  step(performance.now());
}, 400);
function step(nowMs: number): void {
  breath.style.opacity = ++beat % 2 ? '0.02' : '0.01';
  const raw = (nowMs - last) / 1000, dt = Math.min(0.1, raw);
  last = nowMs;
  const passed = sim.advance(state, clock());
  extras.stepNursery(state, passed);
  journey.stepFog(state);
  pulse(ui.away ? 'repos' : 'monde');
  // Quand une autre scène occupe l'écran, la serre se repose : le téléphone chauffe deux fois moins.
  if (!ui.away) {
    scene.sync(state);
    const light = sim.daylight(state);
    scene.setDaylight(light);
    if (light !== shown) { shown = light; night.style.opacity = String(1 - light); }
    pulse('image');
    scene.render(nowMs / 1000, dt);
    pulse('interface');
    ui.layout();
    ui.tick(dt);
  } else if (ui.still && beat % 2) scene.render(nowMs / 1000, dt * 2);
  if (measure(raw)) { prefs.auto = qualityLevel(); savePrefs(); }
  uiAcc += dt;
  if (uiAcc > 0.25) {
    uiAcc = 0;
    ui.refresh();
    setPlace(ui.place);
    setNight(sim.isNight(state));
  }
  // Mémoire du téléphone lente à répondre au démarrage : dès que la vraie partie reparaît, on y retourne.
  if ((lookAcc += dt) > 0.25) { lookAcc = 0; if (sim.surfaced(state)) location.reload(); }
  saveAcc += dt;
  if (saveAcc > 4) { saveAcc = 0; if (!sim.save(state)) location.reload(); }
}
requestAnimationFrame(frame);
startMusic();

// Accès console pour le débogage et les tests.
(window as unknown as Record<string, unknown>).grainier = { get state() { return state; }, sim, scene, ui, journey, extras, pages: ALL_PAGES, ids: SPECIES.map((sp) => sp.id) };

// Les icônes arrivent après le démarrage : elles ne doivent jamais pouvoir l'empêcher.
installIcons((sc, cam, rt, out) => scene.snap(sc, cam, rt, out));
if (!params.has('sans-histoire')) ui.begin();

// Hors ligne : seulement sur le site servi pour de vrai, jamais dans l'aperçu en un seul fichier.
if (import.meta.env.PROD && 'serviceWorker' in navigator && document.querySelector('link[rel=manifest]') && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* le jeu marche très bien sans */ });
}
