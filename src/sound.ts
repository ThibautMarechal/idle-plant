/**
 * Tous les sons sont synthétisés : aucun fichier audio. Un petit mélangeur (sons, musique, ambiance) passe par
 * une réverbération commune. Rien ne démarre avant le premier geste du joueur, et tout se tait quand l'appli est cachée.
 */
import { fragile } from './watch';

export type Kind = 'tap' | 'coin' | 'water' | 'bloom' | 'card' | 'rare' | 'craft' | 'level' | 'plant' | 'dig' | 'wake' | 'page' | 'snip' | 'bug' | 'good' | 'bad' | 'door' | 'catch';

export interface Bus { ctx: AudioContext; music: GainNode; ambient: GainNode; wet: GainNode }
let ctx: AudioContext | null = null;
let master: GainNode, sfx: GainNode, music: GainNode, ambient: GainNode, wet: GainNode;
let noiseBuf: AudioBuffer;
let muted = false;
const vol = { sfx: 0.8, music: 0.6 };
const ready: ((b: Bus) => void)[] = [];

const apply = () => {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(muted ? 0 : 1.8, t, 0.05);
  sfx.gain.setTargetAtTime(vol.sfx, t, 0.05);
  music.gain.setTargetAtTime(vol.music, t, 0.2);
  ambient.gain.setTargetAtTime(vol.sfx * 0.7, t, 0.2);
};
export function setMuted(m: boolean): void { muted = m; apply(); }
export function setVolumes(s: number, m: number): void { vol.sfx = s; vol.music = m; apply(); }
/** Appelé une fois, quand le moteur audio existe. */
export function onAudio(fn: (b: Bus) => void): void {
  if (ctx) fn({ ctx, music, ambient, wet }); else ready.push(fn);
}
export const noise = (): AudioBuffer => noiseBuf;

/** À appeler sur un geste du joueur : les navigateurs n'autorisent le son qu'après une interaction. */
export function unlock(): void {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      const gain = (to: AudioNode, g = 1) => { const n = ctx!.createGain(); n.gain.value = g; n.connect(to); return n; };
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12; limiter.ratio.value = 6;
      limiter.connect(ctx.destination);
      master = gain(limiter, muted ? 0 : 1.8);
      sfx = gain(master, vol.sfx); music = gain(master, vol.music); ambient = gain(master, vol.sfx * 0.7);
      // Une seconde et demie de queue : l'air d'une verrière.
      const len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
      const verb = ctx.createConvolver();
      verb.buffer = ir;
      verb.connect(gain(master, 0.5));
      wet = gain(verb);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      for (const fn of ready.splice(0)) fn({ ctx, music, ambient, wet });
    }
    if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
  } catch { /* pas de son sur cet appareil */ }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
});

interface Tone { type?: OscillatorType; slide?: number; attack?: number; wet?: number }
function note(freq: number, at: number, dur: number, v: number, o: Tone = {}): void {
  const c = ctx!, t = c.currentTime + at, osc = c.createOscillator(), g = c.createGain(), a = o.attack ?? 0.008;
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * o.slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(sfx);
  if (o.wet) { const w = c.createGain(); w.gain.value = o.wet * vol.sfx; g.connect(w).connect(wet); }
  osc.start(t);
  osc.stop(t + dur + 0.03);
}
/** Souffle filtré : eau, terre, papier, feuilles. */
function hiss(at: number, dur: number, v: number, from: number, to: number, q = 1, type: BiquadFilterType = 'bandpass'): void {
  const c = ctx!, t = c.currentTime + at, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.02, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(sfx);
  src.start(t, Math.random());
  src.stop(t + dur + 0.02);
}
/** Lame de kalimba : le timbre du jeu. */
function kalimba(freq: number, at: number, v = 0.12, dur = 0.7): void {
  note(freq, at, dur, v, { wet: 0.5 });
  note(freq * 2.01, at, dur * 0.5, v * 0.28);
  note(freq * 5.4, at, 0.06, v * 0.18);
}
const vary = (x: number, k = 0.06) => x * (1 + (Math.random() - 0.5) * k);

const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
/** Une note de plus en plus haute à chaque geste enchaîné. */
export function chime(n: number): void {
  if (muted || !ctx || ctx.state !== 'running' || vol.sfx <= 0) return;
  const f = SCALE[Math.min(SCALE.length - 1, Math.max(0, n))];
  kalimba(f, 0, 0.1, 0.6);
  note(f * 2, 0.05, 0.3, 0.03, { wet: 0.6 });
}
export function play(kind: Kind): void {
  if (muted || !ctx || ctx.state !== 'running' || vol.sfx <= 0) return;
  fragile('son', () => ring(kind));
}
function ring(kind: Kind): void {
  try {
    switch (kind) {
      case 'tap': note(vary(620), 0, 0.06, 0.07, { type: 'triangle', slide: 0.8 }); break;
      case 'plant': hiss(0, 0.16, 0.12, 700, 260, 0.8); kalimba(vary(392), 0.05, 0.1, 0.4); kalimba(587, 0.13, 0.08, 0.5); break;
      case 'dig': hiss(0, 0.11, 0.16, vary(900, 0.3), 260, 0.9); note(vary(110), 0, 0.08, 0.1, { slide: 0.6 }); break;
      case 'water': for (let i = 0; i < 5; i++) note(vary(900 + i * 130, 0.25), i * 0.045, 0.1, 0.05, { slide: 1.7 }); hiss(0, 0.32, 0.05, 2600, 1200, 0.7); break;
      case 'coin': note(1318, 0, 0.09, 0.06, { type: 'triangle' }); note(1976, 0.06, 0.4, 0.07, { type: 'triangle', wet: 0.3 }); note(3952, 0.06, 0.2, 0.015); break;
      case 'card': hiss(0, 0.09, 0.12, 2400, 5200, 0.8); kalimba(vary(523, 0.02), 0.03, 0.08, 0.35); break;
      case 'page': hiss(0, 0.26, 0.06, 1400, 5600, 0.6); break;
      case 'snip': hiss(0, 0.035, 0.2, 5200, 3800, 2); note(2300, 0, 0.03, 0.05, { type: 'square' }); hiss(0.07, 0.04, 0.16, 4200, 3000, 2); break;
      case 'bug': note(240, 0, 0.1, 0.09, { type: 'sawtooth', slide: 0.4 }); hiss(0.02, 0.06, 0.1, 900, 500, 1.4); break;
      case 'door': note(180, 0, 0.3, 0.03, { type: 'sawtooth', slide: 1.5 }); hiss(0.05, 0.3, 0.05, 600, 1600, 0.6); note(1568, 0.22, 0.6, 0.03, { wet: 0.8 }); break;
      case 'good': [784, 988].forEach((f, k) => kalimba(f, k * 0.07, 0.1, 0.4)); break;
      case 'bad': note(220, 0, 0.18, 0.09, { type: 'triangle', slide: 0.7 }); note(165, 0.12, 0.26, 0.08, { type: 'triangle', slide: 0.7 }); break;
      case 'catch': hiss(0, 0.12, 0.1, 1200, 4200, 0.8); [880, 1175, 1568].forEach((f, k) => kalimba(f, 0.05 + k * 0.05, 0.08, 0.4)); break;
      case 'craft': note(vary(150), 0, 0.2, 0.16, { slide: 0.6 }); hiss(0, 0.05, 0.14, 1800, 700, 1.2); kalimba(330, 0.1, 0.08); break;
      case 'bloom': [523, 659, 784, 988, 1175].forEach((f, k) => kalimba(f, k * 0.075, 0.09, 0.9)); hiss(0, 0.7, 0.03, 3000, 7000, 0.5); break;
      case 'rare': [587, 740, 880, 1109, 1480].forEach((f, k) => kalimba(f, k * 0.065, 0.1, 1)); [2960, 3520, 4435].forEach((f, k) => note(f, 0.35 + k * 0.09, 0.5, 0.018, { wet: 0.8 })); break;
      case 'level': [392, 523, 659, 784].forEach((f, k) => kalimba(f, k * 0.11, 0.12, 0.8)); [523, 659, 784, 1047].forEach((f) => note(f, 0.46, 1.1, 0.045, { type: 'triangle', attack: 0.03, wet: 0.5 })); break;
      case 'wake': for (let i = 0; i < 14; i++) kalimba([392, 440, 523, 587, 659, 784, 880][i % 7] * (i > 6 ? 2 : 1), i * 0.13, 0.05 + i * 0.004, 1.2); hiss(0, 2.6, 0.07, 400, 3200, 0.4); note(98, 0, 3, 0.1, { attack: 0.8 }); note(196, 0.4, 2.8, 0.06, { attack: 1, type: 'triangle', wet: 0.5 }); break;
    }
  } catch { /* on ignore */ }
}
