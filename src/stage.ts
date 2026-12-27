/**
 * Un seul moteur 3D pour toutes les scènes à part (expédition, étal, cave, atelier). Chaque contexte WebGL pèse lourd
 * sur un téléphone, et certains en refusent plus de deux : on prête donc le même, d'une scène à l'autre.
 */
import * as THREE from 'three';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { quality } from './quality';
import { artStyle, setPrint } from './styles';

let shared: { canvas: HTMLCanvasElement; renderer: THREE.WebGLRenderer; outline: OutlineEffect } | null = null;
let holder: HTMLCanvasElement | null = null;

/** Le trait encré du jeu, posé sur un moteur. */
export function inkOutline(r: THREE.WebGLRenderer): OutlineEffect {
  return new OutlineEffect(r, { defaultThickness: artStyle().outline, defaultColor: [0.1, 0.06, 0.13], defaultAlpha: 1 });
}
/** Réglages communs à tous les moteurs du jeu. */
export function setup(r: THREE.WebGLRenderer): void {
  const q = quality();
  const dpr = Math.min(window.devicePixelRatio || 1, q.dpr);
  r.setPixelRatio(dpr);
  r.shadowMap.enabled = q.shadows;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  setPrint(q.dots ? 0.16 : 0, Math.max(4, 3.6 * dpr));
}

/**
 * Prête le moteur à la scène qui dessine dans `host`. Ce canevas reste vide : il reçoit les gestes, et l'image
 * est peinte juste derrière lui, dans le canevas partagé.
 */
export function borrow(host: HTMLCanvasElement): { renderer: THREE.WebGLRenderer; outline: OutlineEffect } {
  if (!shared) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.className = 'stage';
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    shared = { canvas, renderer, outline: inkOutline(renderer) };
  }
  setup(shared.renderer);
  if (holder !== host || shared.canvas.nextSibling !== host) {
    host.parentElement?.insertBefore(shared.canvas, host);
    holder = host;
  }
  shared.renderer.setClearColor(0x000000, 0);
  return shared;
}

/** Cale l'image sur le canevas qui l'emprunte. À appeler à l'ouverture et à chaque changement de taille. */
export function fit(host: HTMLCanvasElement): { w: number; h: number } {
  const w = host.clientWidth || 300, h = host.clientHeight || 300;
  if (shared && holder === host) {
    shared.renderer.setSize(w, h, false);
    Object.assign(shared.canvas.style, { left: `${host.offsetLeft}px`, top: `${host.offsetTop}px`, width: `${w}px`, height: `${h}px` });
  }
  return { w, h };
}
/** Le moteur partagé, s'il existe : pour rendre une vignette sans en créer un autre. */
export const stageRenderer = (): THREE.WebGLRenderer | null => shared?.renderer ?? null;
