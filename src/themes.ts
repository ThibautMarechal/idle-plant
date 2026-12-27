import * as THREE from 'three';
import { at, buildPavilion, P } from './pavilion';
import type { V3 } from './pavilion';
export type { V3 };

/**
 * Un décor : où sont les douze emplacements, la vitrine, les équipements, et tout ce qui les entoure.
 * L'ordre des zones est celui de ZONES : ombre, bassin, porte, plein sud.
 */
export interface Theme {
  id: string;
  name: string;
  desc: string;
  /** Nom de la vue d'ensemble et des quatre coins, dans l'ordre de ZONES. */
  all: string;
  zones: [string, string, string, string];
  /** Fond de l'écran (CSS), derrière la scène 3D. */
  bg: string;
  yaw: number;
  pitch: number;
  /** Douze emplacements au sol puis quatre suspensions (une par zone). */
  slots: V3[];
  shows: V3[];
  /** Points extrêmes du décor, pour cadrer la vue d'ensemble. */
  bounds: V3[];
  pot: [number, number];
  showPot: [number, number];
  hemi: [number, number, number];
  sun: [number, number, V3];
  /** Source de la brume du bassin et direction de sa dérive. */
  mist: V3;
  mistDir: V3;
  /** Où poser brumisateur, lampe, radiateur et ventilateur. */
  gear: { mist: V3; lamp: V3; heat: V3; fan: V3 };
  /** Vue à la première personne : hauteur des yeux et inclinaison de départ. */
  fp: {
    eye: number; pitch: number;
    /** Endroits où l'on peut se tenir : le centre de la serre, puis le jardin. */
    spots: V3[];
    /** Objets du décor qui ouvrent un menu quand on les touche. `r` : demi-taille de la zone tactile. */
    hot: { act: string; label: string; at: V3; spot: number; r: number }[];
  };
  build(add: (...o: THREE.Object3D[]) => void): void;
}

/** Un point repéré depuis le milieu du jardin, là où l'on se tient une fois la porte passée. */
const fromGarden = (deg: number, lx: number, y: number, dist: number): V3 => {
  const o = at(135, 0, 0, P.out), p = at(deg, lx, y, dist);
  return [o[0] + p[0], p[1], o[2] + p[2]];
};

const pavillon: Theme = {
  id: 'pavillon',
  all: 'Serre',
  zones: ['Sous le store', 'Près du bassin', 'Près de la porte', 'Table plein sud'],
  name: 'Le pavillon',
  desc: 'Debout au milieu de la serre : on tourne sur soi pour passer d\'un coin à l\'autre.',
  bg: 'linear-gradient(180deg, #8fd0e8 0%, #c4e8ee 45%, #eaf5e4 70%, #bfe0b0 100%)',
  yaw: 0,
  pitch: 0,
  fp: {
    eye: 1.5, pitch: 0.06,
    spots: [[0, 0, 0], at(135, 0, 0, P.out)],
    hot: [
      { act: 'atelier', label: '🏺 Atelier', at: at(45, -0.5, 1.5, 4.4), spot: 0, r: 0.8 },
      { act: 'almanac', label: '', at: at(45, 0.85, 1.3, 4.15), spot: 0, r: 0.45 },
      // Le même carnet, sur la première table, tant que l'atelier n'est pas réparé.
      { act: 'almanac', label: '', at: at(270, 0.575, 0.95, 4.05), spot: 0, r: 0.24 },
      { act: 'shop', label: '🛒 Boutique', at: at(225, -0.7, 0.95, 4.4), spot: 0, r: 0.8 },
      { act: 'market', label: '💐 Étal', at: at(225, 1.05, 1.5, 4.5), spot: 0, r: 0.7 },
      { act: 'packets', label: '🎁 Sachets', at: at(135, 1.5, 1.35, 4.7), spot: 0, r: 0.5 },
      { act: 'trek', label: '🥾 Partir', at: at(135, -1.3, 1.15, 4.6), spot: 0, r: 0.6 },
      { act: 'water', label: '💧 Arrosage', at: at(90, 0, 2.64, 4.75), spot: 0, r: 0.5 },
      { act: 'cave', label: 'Cave', at: at(315, 0, 0.1, 3.0), spot: 0, r: 0.6 },
      { act: 'door', label: '🚪', at: at(135, 0, 1.7, 5.0), spot: -1, r: 0.9 },
      { act: 'gext1', label: '🔒 Potager', at: fromGarden(45, 0, 1.1, P.pots), spot: 1, r: 0.9 },
      { act: 'gext2', label: '🔒 Rocaille', at: fromGarden(225, 0, 1.1, P.pots), spot: 1, r: 0.9 },
    ],
  },
  slots: [...P.zoneDeg.flatMap((d) => [-1.15, 0, 1.15].map((lx): V3 => at(d, lx, P.bench, P.pots - (lx ? 0.12 : 0)))),
    ...P.zoneDeg.map((d): V3 => at(d, 0, 3.35, 4.2)),
    ...[-1.15, 0, 1.15].map((lx): V3 => at(135, lx, 0.7, P.out + P.pots - (lx ? 0.12 : 0))),
    // Parcelles du jardin : à gauche puis à droite de là où l'on se tient.
    ...[45, 225].flatMap((d) => [-1.15, 0, 1.15].map((lx): V3 => fromGarden(d, lx, 0.7, P.pots - (lx ? 0.12 : 0)))),
      // Gradins, quand la verrière est agrandie : trois pots au sol devant l'établi, dont les pots montent alors d'une marche (`P.step`).
    ...P.zoneDeg.flatMap((d) => [-1.0, 0, 1.0].map((lx): V3 => at(d, lx, P.tier, P.tierAt)))],
  shows: [-1.14, -0.38, 0.38, 1.14].map((lx): V3 => at(P.showDeg, lx, 1.05, 4.45)),
  bounds: [[-5.5, 0, -5.5], [5.5, 4, 5.5]],
  pot: [0xc9714a, 0xd9825a],
  showPot: [0xf4efe4, 0xffffff],
  hemi: [0xe4e4ff, 0xd0b6d8, 1.95],
  sun: [0xfff0d0, 2.15, [1.5, 12, 5]],
  mist: at(90, 1.5, 1.0, 4.2),
  mistDir: [0.1, 0.9, -2.4],
  gear: { mist: at(90, -1.7, 2.7, 4.8), lamp: at(180, 0.575, 2.5, 4.7), heat: at(180, -0.58, 0.78, 4.78), fan: at(270, 0.58, P.bench, 4.7) },
  build: buildPavilion,
};

/**
 * Agrandit un décor à la première personne sans toucher aux pots : la pièce, ses meubles et la hauteur des yeux
 * grandissent ensemble, si bien que les pots paraissent plus petits et les établis plus dégagés.
 */
function grow(t: Theme, k: number): void {
  const up = (p: V3): V3 => [p[0] * k, p[1] * k, p[2] * k];
  t.slots = t.slots.map(up);
  t.shows = t.shows.map(up);
  t.mist = up(t.mist);
  t.gear = { mist: up(t.gear.mist), lamp: up(t.gear.lamp), heat: up(t.gear.heat), fan: up(t.gear.fan) };
  t.bounds = [up(t.bounds[0]), up(t.bounds[1])];
  t.fp.eye *= k;
  t.fp.spots = t.fp.spots.map(up);
  t.fp.hot = t.fp.hot.map((h) => ({ ...h, at: up(h.at), r: h.r * k }));
  const build = t.build.bind(t);
  t.build = (add) => {
    const room = new THREE.Group();
    room.scale.setScalar(k);
    build((...o) => { room.add(...o); });
    add(room);
  };
}
grow(pavillon, 1.62);

/** Le seul décor du jeu : la verrière octogonale, vue de l'intérieur. */
export const THEME = pavillon;
