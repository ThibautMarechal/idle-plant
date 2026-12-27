/**
 * La musique du jeu, composée à la volée : une grille d'accords par lieu, un arpège de kalimba, une nappe, une basse.
 * Elle change d'humeur avec l'endroit et l'heure, et une ambiance (oiseaux, grillons, vent, gouttes) l'accompagne.
 */
import { noise, onAudio } from './sound';
import type { Bus } from './sound';

export type Place = 'serre' | 'jardin' | 'foret' | 'marais' | 'dunes' | 'nord' | 'etal' | 'cave' | 'planche' | 'atelier';
interface Mood { bpm: number; chords: number[][]; scale: number[]; root: number; busy: number; swing: number; pad: number; lead: OscillatorType; amb: 'oiseaux' | 'vent' | 'gouttes' | 'foule' | 'marais' | 'rien' }
/** Accords en demi-tons depuis la fondamentale du morceau. */
const I = [0, 4, 7, 11], II = [2, 5, 9, 12], IV = [5, 9, 12, 16], V = [7, 11, 14, 17], VI = [9, 12, 16, 19], III = [4, 7, 11, 14];
const m1 = [0, 3, 7, 10], m4 = [5, 8, 12, 15], b6 = [8, 12, 15, 19], b7 = [10, 14, 17, 20], b3 = [3, 7, 10, 14];
const MAJ = [0, 2, 4, 7, 9], MIN = [0, 3, 5, 7, 10], LYD = [0, 2, 4, 6, 7, 9, 11];
const MOODS: Record<Place, Mood> = {
  serre: { bpm: 76, chords: [I, VI, IV, V, I, III, IV, IV], scale: MAJ, root: 48, busy: 0.52, swing: 0.12, pad: 0.8, lead: 'sine', amb: 'oiseaux' },
  jardin: { bpm: 84, chords: [IV, I, V, VI, IV, I, II, V], scale: MAJ, root: 50, busy: 0.6, swing: 0.1, pad: 0.7, lead: 'sine', amb: 'oiseaux' },
  foret: { bpm: 92, chords: [I, IV, VI, V, I, II, IV, V], scale: LYD, root: 43, busy: 0.7, swing: 0.16, pad: 0.6, lead: 'triangle', amb: 'oiseaux' },
  marais: { bpm: 70, chords: [m1, b6, m4, b7, m1, b3, b6, b6], scale: MIN, root: 45, busy: 0.45, swing: 0, pad: 1.1, lead: 'sine', amb: 'marais' },
  dunes: { bpm: 80, chords: [m1, b7, m1, m4, b6, b7, m1, m1], scale: MIN, root: 50, busy: 0.6, swing: 0.2, pad: 0.6, lead: 'triangle', amb: 'vent' },
  nord: { bpm: 60, chords: [I, III, VI, IV, I, III, II, V], scale: LYD, root: 47, busy: 0.34, swing: 0, pad: 1.2, lead: 'sine', amb: 'vent' },
  etal: { bpm: 112, chords: [I, VI, II, V, I, VI, II, V], scale: MAJ, root: 48, busy: 0.85, swing: 0.24, pad: 0.35, lead: 'triangle', amb: 'foule' },
  cave: { bpm: 58, chords: [m1, m4, m1, b6], scale: MIN, root: 40, busy: 0.3, swing: 0, pad: 1.2, lead: 'sine', amb: 'gouttes' },
  planche: { bpm: 66, chords: [VI, IV, I, V], scale: MAJ, root: 48, busy: 0.36, swing: 0, pad: 1.1, lead: 'sine', amb: 'rien' },
  atelier: { bpm: 72, chords: [I, IV, I, V, VI, IV, II, V], scale: MAJ, root: 45, busy: 0.4, swing: 0.1, pad: 0.8, lead: 'sine', amb: 'rien' },
};
let bus: Bus | null = null;
let place: Place = 'serre';
let night = false;
let started = false;
let next = 0;
let step = 0;
let motif: number[] = [];

export function setPlace(p: Place): void {
  if (p === place) return;
  place = p;
  motif = [];
  // On reprend au début d'une mesure : pas de saut au milieu d'une phrase.
  step = Math.ceil(step / 8) * 8;
}
export function setNight(n: boolean): void { night = n; }
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function voice(f: number, t: number, dur: number, v: number, type: OscillatorType, attack: number, wet: number, cut = 0): void {
  const { ctx, music, wet: verb } = bus!, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out: AudioNode = g;
  if (cut) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; g.connect(lp); out = lp; }
  o.connect(g);
  out.connect(music);
  if (wet) { const w = ctx.createGain(); w.gain.value = wet * music.gain.value; out.connect(w).connect(verb); }
  o.start(t);
  o.stop(t + dur + 0.05);
}
function pluck(midi: number, t: number, v: number, type: OscillatorType): void {
  voice(hz(midi), t, 1.1, v, type, 0.006, 0.5);
  voice(hz(midi) * 2.01, t, 0.45, v * 0.25, 'sine', 0.004, 0.2);
}

/** Une croche : on place basse, nappe, arpège et mélodie selon l'humeur du lieu. */
function beat(t: number): void {
  const m = MOODS[place], bar = Math.floor(step / 8), k = step % 8, chord = m.chords[bar % m.chords.length], beatLen = 30 / m.bpm;
  const calm = night ? 0.6 : 1, busy = m.busy * calm;
  // Forme : la mélodie se tait une phrase sur trois, pour qu'on ne s'en lasse pas.
  const phrase = Math.floor(bar / 4), sings = phrase % 3 !== 2;
  if (k === 0) {
    for (const [i, n] of chord.entries()) { voice(hz(m.root + 12 + n), t, beatLen * 9.5, 0.018 * m.pad * (i ? 0.8 : 1), 'triangle', beatLen * 2, 0.5, night ? 700 : 1300); voice(hz(m.root + 12 + n) * 1.003, t, beatLen * 9.5, 0.012 * m.pad, 'sawtooth', beatLen * 2.4, 0.4, night ? 420 : 760); }
    voice(hz(m.root - 12 + chord[0]), t, beatLen * 6, 0.1, 'sine', 0.02, 0.05);
  }
  if (k === 5 && Math.random() < busy) voice(hz(m.root - 12 + chord[2]), t, beatLen * 3, 0.06, 'sine', 0.02, 0.05);
  if (Math.random() < busy + (k % 2 ? -0.18 : 0.12)) pluck(m.root + 24 + chord[(k * 3 + bar) % 4], t, 0.032 + 0.012 * Math.random(), m.lead);
  if (sings) {
    // Un motif de huit notes, gardé quatre mesures puis légèrement varié : l'oreille le reconnaît.
    if (!motif.length || (k === 0 && bar % 4 === 0)) {
      if (!motif.length) motif = Array.from({ length: 16 }, (_, i) => (Math.random() < (i % 4 === 0 ? 0.85 : 0.38) ? Math.floor(Math.random() * m.scale.length * 1.6) : -1));
      else { const i = Math.floor(Math.random() * 16); motif[i] = motif[i] < 0 ? Math.floor(Math.random() * m.scale.length) : Math.random() < 0.3 ? -1 : motif[i] + (Math.random() < 0.5 ? 1 : -1); }
    }
    const d = motif[step % 16];
    if (d >= 0 && Math.random() < 0.92 * calm + 0.05) pluck(m.root + 36 + m.scale[d % m.scale.length] + 12 * Math.floor(d / m.scale.length), t, 0.05, m.lead);
  }
  if (place === 'etal' && k % 2 === 1) shake(t, 0.025);
}
function shake(t: number, v: number): void {
  const { ctx, music } = bus!, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise(); f.type = 'highpass'; f.frequency.value = 6500;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  s.connect(f).connect(g).connect(music);
  s.start(t, Math.random()); s.stop(t + 0.06);
}

// ---------- ambiance ----------
let wind: { g: GainNode; f: BiquadFilterNode } | null = null;
function chirp(f: number, t: number, dur: number, v: number, slide: number, pan: number): void {
  const { ctx, ambient, wet } = bus!, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  if (p) { p.pan.value = pan; g.connect(p).connect(ambient); } else g.connect(ambient);
  const w = ctx.createGain(); w.gain.value = 0.4 * ambient.gain.value; g.connect(w).connect(wet);
  o.start(t); o.stop(t + dur + 0.02);
}
function nature(): void {
  const { ctx } = bus!, t = ctx.currentTime + 0.05, a = MOODS[place].amb, pan = Math.random() * 1.6 - 0.8, r = Math.random;
  if (wind) {
    const level = a === 'vent' ? 0.05 : a === 'rien' ? 0.0001 : a === 'gouttes' ? 0.012 : 0.014;
    wind.g.gain.setTargetAtTime(level * (0.6 + r() * 0.8), t, 1.5);
    wind.f.frequency.setTargetAtTime((a === 'vent' ? 480 : a === 'gouttes' ? 160 : 320) * (0.7 + r() * 0.7), t, 1.8);
  }
  if (a === 'oiseaux' && !night && r() < 0.5) { const f = 2300 + r() * 1700, n = 2 + Math.floor(r() * 4); for (let i = 0; i < n; i++) chirp(f * (1 + r() * 0.12), t + i * (0.09 + r() * 0.05), 0.07, 0.022, r() < 0.5 ? 1.35 : 0.75, pan); }
  if ((a === 'oiseaux' || a === 'vent') && night && r() < 0.75) for (let i = 0; i < 5; i++) chirp(4300, t + i * 0.06, 0.035, 0.008, 1.02, pan);
  if (a === 'marais' && r() < 0.6) { const f = 150 + r() * 90; for (let i = 0; i < 3; i++) chirp(f, t + i * 0.13, 0.1, 0.05, 0.75, pan); }
  if (a === 'gouttes' && r() < 0.7) chirp(900 + r() * 900, t, 0.09, 0.05, 1.8, pan);
  if (a === 'foule' && r() < 0.6) for (let i = 0; i < 4; i++) chirp(170 + r() * 160, t + i * 0.12, 0.11, 0.016, 0.8 + r() * 0.5, pan);
}

/** Coup d'horloge : on prépare un peu d'avance, pour que la musique tienne même si l'image saccade. */
function tick(): void {
  if (!bus || bus.ctx.state !== 'running') return;
  const now = bus.ctx.currentTime;
  if (next < now) next = now + 0.1;
  if (bus.music.gain.value < 0.005) { next = now + 0.3; return; }
  while (next < now + 0.45) {
    const m = MOODS[place], len = 30 / (m.bpm * (night ? 0.9 : 1));
    beat(next + (step % 2 ? len * m.swing : 0));
    next += len;
    step++;
  }
}
export function startMusic(): void {
  if (started) return;
  started = true;
  onAudio((b) => {
    bus = b;
    const s = b.ctx.createBufferSource(), f = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
    s.buffer = noise(); s.loop = true; f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = 0.0001;
    s.connect(f).connect(g).connect(b.ambient);
    s.start();
    wind = { g, f };
    setInterval(tick, 150);
    setInterval(() => { if (b.ctx.state === 'running') nature(); }, 2300);
  });
}
