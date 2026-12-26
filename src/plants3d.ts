/**
 * Les plantes, sculptées à partir d'une fiche par espèce (`LOOKS`) : un port (rosette, tiges, frondes, arbre…),
 * un feuillage et une fleur. Tout grandit en continu et se fond dans un seul modèle.
 */
import * as THREE from 'three';
import type { Species } from './data';
import { drawFlower } from './flowers';
import type { FlowerKind } from './flowers';
import { grad, mix, Sculpt, shade } from './sculpt';
import type { LeafSpec, Paint } from './sculpt';
import { mat, soft } from './styles';
export { mat };

const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

interface Bloom {
  kind: FlowerKind;
  size: number;
  /** Couleur du cœur. */
  heart?: number;
  /** Nombre maximal de fleurs. */
  n?: number;
  /** Hampe florale partant du cœur de la plante, au lieu de fleurir au bout des tiges. */
  scape?: { n: number; h: number; lean?: number; curve?: number; r?: number; color?: number; /** fleurs le long de la hampe */ along?: number };
  /** Penche la fleur vers celui qui regarde (radians). */
  face?: number;
}
type Blade = 'heart' | 'monstera' | 'round' | 'arrow' | 'palm' | 'maple' | 'long' | 'lily' | /** ronde, tenue par le milieu */ 'shield';

type Look = { fl?: Bloom; stem?: number; /** Taille d'ensemble. */ k?: number } & (
  | { form: 'rosette'; n: number; len: number; w: number; shape?: LeafSpec['shape']; tip?: number; thick?: number; bend?: number; open?: number; stalk?: number; clones?: number; bands?: number; upright?: number; fold?: number }
  | { form: 'stems'; n: number; h: number; spread: number; nodes: number; len: number; w: number; shape?: LeafSpec['shape']; whorl?: number; curve?: number; tip?: number; crown?: boolean; wave?: number; wood?: boolean; blade?: Blade; r?: number; droop?: number; /** feuillage de plusieurs couleurs */ motley?: number[]; /** feuille divisée : nombre de folioles */ split?: number; /** aiguillons sur les tiges */ thorns?: boolean }
  | { form: 'fern'; n: number; len: number; pin: number; curve?: number; gap?: number; trunk?: number; plumes?: number; upright?: number; fan?: boolean }
  | { form: 'antler'; n: number; len: number }
  | { form: 'strap'; /** Épiphyte montée sur une branche. */ log?: boolean; n: number; len: number; w: number; bend: number; lean: number; edge?: number; babies?: boolean; dew?: number; fan?: boolean; wave?: number; rib?: number }
  | { form: 'blades'; n: number; h: number; size: number; blade: Blade; /** Largeur d'une feuille ronde, en part de sa longueur. */ broad?: number; rib?: number; paint?: 'stripes' | 'veins' | 'splash'; lean?: number; float?: boolean; cup?: number; stiff?: boolean }
  | { form: 'tree'; h: number; crown: number; clumps: number; flat?: number; lean?: number; bark?: number; leaves: Blade | 'small' | 'lance' | 'thick' | 'coin' | 'silver' | 'none'; leafSize?: number; r?: number; twist?: number; fat?: number; solid?: boolean }
  | { form: 'conifer'; h: number }
  | { form: 'shrub'; clumps: number; r: number; h: number; leaf: number; round?: boolean }
  | { form: 'vine'; h: number; leaf: number; blade?: Blade; thick?: boolean }
  | { form: 'stones' } | { form: 'barrel' } | { form: 'pads' } | { form: 'flatstem' }
  | { form: 'traps' }
  | { form: 'pitchers'; kind: 'open' | 'hang' | 'horn' | 'squat' }
  | { form: 'bladder' }
);

/** Une fiche par espèce : c'est elle qui la rend reconnaissable au premier coup d'œil. */
const LOOKS: Record<string, Look> = {
  // Succulentes
  echeveria: { k: 1.35, form: 'rosette', n: 26, len: 0.3, w: 0.17, shape: 'spoon', tip: 0xf29a9a, thick: 0.42, fl: { kind: 'bell', size: 0.085, heart: 0xf6c343, scape: { n: 2, h: 0.95, lean: 0.3, curve: 0.75, along: 5, color: 0xd98c7a } } },
  aloe: { form: 'rosette', n: 16, len: 0.62, w: 0.13, shape: 'spike', thick: 0.5, bend: -0.35, open: 0.85, upright: 0.12, fl: { kind: 'candle', size: 0.26, heart: 0xf08a3a, scape: { n: 1, h: 0.62, color: 0x8a8f5a } } },
  lithops: { k: 1.25, form: 'stones', fl: { kind: 'star', size: 0.15, heart: 0xf6b93a } },
  haworthia: { form: 'rosette', n: 20, len: 0.42, w: 0.1, shape: 'spike', thick: 0.55, bend: -0.5, open: 1.0, bands: 9, clones: 1, fl: { kind: 'bell', size: 0.065, scape: { n: 1, h: 0.85, lean: 0.15, curve: 0.7, along: 7, color: 0x9a8f6a } } },
  echinocactus: { form: 'barrel', fl: { kind: 'star', size: 0.12, heart: 0xf6a82a, n: 7 } },
  opuntia: { k: 0.8, form: 'pads', fl: { kind: 'poppy', size: 0.12, heart: 0xfff2a8, n: 6 } },
  epiphyllum: { form: 'flatstem', fl: { kind: 'queen', size: 0.34, n: 2, heart: 0xf2e6a0, face: 0.9 } },
  aeonium: { form: 'rosette', n: 30, len: 0.27, w: 0.12, shape: 'spoon', tip: 0x4a1f3a, thick: 0.3, stalk: 0.42, clones: 2, fl: { kind: 'cluster', size: 0.22, scape: { n: 1, h: 0.62 } } },
  agave: { form: 'rosette', n: 22, len: 0.66, w: 0.17, shape: 'ovate', tip: 0x6a4a3a, thick: 0.4, bend: -0.25, open: 1.15, upright: 0.1, fold: 0.5, fl: { kind: 'candle', size: 0.36, heart: 0xf6e8a0, scape: { n: 1, h: 0.75, r: 0.03, color: 0x8a9a7a } } },
  sabre: { k: 0.88, form: 'rosette', n: 40, len: 0.7, w: 0.06, shape: 'spike', thick: 0.4, bend: -0.2, open: 1.35, upright: 0.05, fl: { kind: 'cluster', size: 0.26, heart: 0xf6d04a, scape: { n: 1, h: 0.85, r: 0.035, color: 0x9a5a6a } } },
  joubarbe: { k: 1.15, form: 'rosette', n: 34, len: 0.19, w: 0.09, shape: 'ovate', tip: 0x9a3f4f, thick: 0.4, clones: 4, fl: { kind: 'star', size: 0.12, heart: 0xf6e0a0, scape: { n: 3, h: 0.36, lean: 0.3, color: 0xc98a7a } } },
  crassula: { form: 'tree', h: 0.42, crown: 0.3, clumps: 7, bark: 0xb09a7a, leaves: 'coin', leafSize: 0.12, fat: 1.5, fl: { kind: 'star', size: 0.075, heart: 0xf6b0c0, n: 9 } },
  sedum: { form: 'stems', n: 15, h: 0.72, spread: 1.0, nodes: 11, len: 0.085, w: 0.05, shape: 'spoon', whorl: 4, curve: 2.0, tip: 0xc6e8d0, fl: { kind: 'cluster', size: 0.075, heart: 0xf6c0cc, n: 7 } },
  adenium: { form: 'tree', h: 0.5, crown: 0.26, clumps: 5, bark: 0xb8a68a, leaves: 'lance', leafSize: 0.2, fat: 3.2, twist: 0.5, solid: false, fl: { kind: 'five', size: 0.15, heart: 0xfff0e0, n: 9 } },
  // Aromatiques
  basilic: { form: 'stems', n: 8, h: 0.4, spread: 0.62, nodes: 4, len: 0.21, w: 0.165, shape: 'ovate', fl: { kind: 'spike', size: 0.14, n: 5 } },
  menthe: { form: 'stems', n: 7, h: 0.66, spread: 0.36, nodes: 7, len: 0.16, w: 0.072, shape: 'ovate', wave: 0.16, tip: 0x7fd08a, fl: { kind: 'spike', size: 0.15, n: 6 } },
  lavande: { form: 'stems', n: 14, h: 0.36, spread: 0.6, nodes: 5, len: 0.17, w: 0.03, shape: 'strap', whorl: 3, fl: { kind: 'spike', size: 0.19, scape: { n: 14, h: 0.68, lean: 0.38, color: 0x7f9a7a } } },
  thym: { k: 1.15, form: 'stems', n: 12, h: 0.26, spread: 0.95, nodes: 5, len: 0.08, w: 0.055, whorl: 3, wood: true, curve: -0.5, fl: { kind: 'lips', size: 0.075, n: 10, heart: 0xffffff } },
  romarin: { form: 'stems', n: 8, h: 0.62, spread: 0.45, nodes: 11, len: 0.13, w: 0.024, shape: 'strap', whorl: 4, wood: true, tip: 0x9fc0a0, fl: { kind: 'five', size: 0.05, n: 12, heart: 0xffffff } },
  ciboulette: { form: 'strap', n: 34, len: 0.58, w: 0.028, bend: 0.35, lean: 0.38, fl: { kind: 'pompon', size: 0.1, scape: { n: 8, h: 0.68, lean: 0.35 } } },
  labrador: { form: 'stems', n: 8, h: 0.44, spread: 0.55, nodes: 5, len: 0.17, w: 0.055, shape: 'strap', whorl: 3, droop: 0.5, wood: true, tip: 0xb5804a, fl: { kind: 'cluster', size: 0.14, heart: 0xf6e08a, n: 6 } },
  sauge: { form: 'stems', n: 7, h: 0.4, spread: 0.6, nodes: 4, len: 0.23, w: 0.085, shape: 'oval', wave: 0.12, tip: 0xcfdccb, fl: { kind: 'spike', size: 0.2, n: 6 } },
  persil: { form: 'fern', n: 16, len: 0.5, pin: 0.17, curve: 0.5, gap: 3, upright: 0.15, fl: { kind: 'umbel', size: 0.13, scape: { n: 4, h: 0.66, lean: 0.3 } } },
  verveine: { form: 'stems', n: 7, h: 0.72, spread: 0.4, nodes: 6, len: 0.22, w: 0.05, shape: 'lance', whorl: 3, droop: 0.3, wood: true, fl: { kind: 'spike', size: 0.13, n: 6 } },
  safran: { k: 1.2, form: 'strap', n: 20, len: 0.42, w: 0.025, bend: 0.7, lean: 0.5, rib: 0xe0eccf, fl: { kind: 'crocus', size: 0.19, heart: 0xf0481a, scape: { n: 4, h: 0.22, lean: 0.35, color: 0xe6dcf0 } } },
  // Fougères
  boston: { form: 'fern', n: 18, len: 0.72, pin: 0.12, curve: 2.0, gap: 11 },
  capillaire: { form: 'fern', n: 13, len: 0.58, pin: 0.15, curve: 1.3, gap: 6, stem: 0x3a2a26, plumes: 3, fan: true },
  platycerium: { form: 'antler', n: 7, len: 0.72 },
  asplenium: { form: 'strap', n: 15, len: 0.68, w: 0.17, bend: 0.75, lean: 0.75, wave: 0.18, rib: 0x4a3a2a },
  cyathea: { form: 'fern', n: 13, len: 0.6, pin: 0.17, curve: 1.6, gap: 9, trunk: 0.5 },
  autruche: { form: 'fern', n: 14, len: 0.85, pin: 0.15, curve: 0.75, gap: 12, upright: 0.12 },
  polypode: { k: 1.3, form: 'fern', n: 11, len: 0.52, pin: 0.15, curve: 1.1, gap: 7, upright: 0.4 },
  osmonde: { form: 'fern', n: 12, len: 0.86, pin: 0.19, curve: 0.8, gap: 8, upright: 0.15, plumes: 3 },
  // Orchidées
  phalaenopsis: { form: 'strap', n: 5, len: 0.36, w: 0.19, bend: 1.1, lean: 1.0, rib: 0x2f6f45, fl: { kind: 'orchid', size: 0.15, heart: 0xd6408f, scape: { n: 1, h: 1.0, lean: 0.12, curve: 1.5, along: 6 } } },
  paphiopedilum: { form: 'strap', n: 7, len: 0.42, w: 0.11, bend: 1.0, lean: 0.85, rib: 0x9ac07a, fl: { kind: 'slipper', size: 0.2, heart: 0x8a3f4f, scape: { n: 1, h: 0.62, lean: 0.05 }, face: 1.1 } },
  fantome: { form: 'strap', log: true, n: 14, len: 0.42, w: 0.04, bend: 0.5, lean: 1.2, fl: { kind: 'ghost', size: 0.24, heart: 0xdff5e0, scape: { n: 1, h: 0.8, lean: 0.1, curve: 0.8, along: 2 } } },
  cattleya: { form: 'strap', n: 6, len: 0.5, w: 0.12, bend: 0.35, lean: 0.45, rib: 0x3a7040, fl: { kind: 'orchid', size: 0.23, heart: 0x9a1f8a, scape: { n: 2, h: 0.62, lean: 0.25 }, face: 1.0 } },
  dendrobium: { form: 'stems', n: 5, h: 0.72, spread: 0.45, nodes: 6, len: 0.2, w: 0.075, shape: 'lance', whorl: 1, r: 0.024, curve: 0.5, fl: { kind: 'orchid', size: 0.11, heart: 0x9a3fa0, n: 9, face: 0.8 } },
  vanille: { k: 0.9, form: 'vine', h: 0.95, leaf: 0.21, thick: true, fl: { kind: 'orchid', size: 0.13, heart: 0xf2d04a, n: 4, face: 0.9 } },
  oncidium: { form: 'strap', n: 7, len: 0.48, w: 0.07, bend: 0.8, lean: 0.55, fl: { kind: 'dance', size: 0.1, heart: 0xa8502a, scape: { n: 2, h: 0.98, lean: 0.12, curve: 1.3, along: 9 } } },
  dracula: { form: 'strap', n: 12, len: 0.5, w: 0.075, bend: 0.5, lean: 0.45, rib: 0x2f5f35, fl: { kind: 'monkey', size: 0.19, heart: 0xf6d8b8, scape: { n: 3, h: 0.5, lean: 0.75, curve: 0.3 }, face: 0.7 } },
  // Fleurs
  pensee: { k: 1.35, form: 'stems', n: 7, h: 0.24, spread: 0.8, nodes: 3, len: 0.13, w: 0.08, shape: 'ovate', wave: 0.15, fl: { kind: 'pansy', size: 0.12, heart: 0xf6d04a, scape: { n: 5, h: 0.42, lean: 0.95, curve: -0.2 }, face: 1.1 } },
  pelargonium: { form: 'stems', n: 7, h: 0.36, spread: 0.6, nodes: 3, len: 0.13, w: 0.12, blade: 'round', whorl: 1, fl: { kind: 'cluster', size: 0.17, heart: 0xffd0c0, n: 5 } },
  strelitzia: { form: 'blades', n: 7, h: 0.55, size: 0.24, blade: 'long', lean: 0.16, stiff: true, rib: 0xa8c8a0, fl: { kind: 'bird', size: 0.22, scape: { n: 2, h: 0.86, lean: 0.12 } } },
  tournesol: { k: 0.88, form: 'stems', n: 1, h: 0.98, spread: 0.0, nodes: 5, len: 0.3, w: 0.22, shape: 'ovate', whorl: 1, r: 0.034, droop: 0.5, fl: { kind: 'sun', size: 0.27, heart: 0x7a4a26, n: 1, face: 1.05 } },
  tulipe: { form: 'strap', n: 6, len: 0.52, w: 0.12, bend: 0.4, lean: 0.35, fl: { kind: 'cup', size: 0.16, heart: 0xd0283a, scape: { n: 3, h: 0.62, lean: 0.2 } } },
  semper: { form: 'strap', n: 6, len: 0.52, w: 0.12, bend: 0.4, lean: 0.35, wave: 0.1, fl: { kind: 'flame', size: 0.19, heart: 0xc8203a, scape: { n: 1, h: 0.72, lean: 0.05 } } },
  hibiscus: { form: 'stems', n: 7, h: 0.6, spread: 0.5, nodes: 5, len: 0.19, w: 0.14, shape: 'ovate', whorl: 2, wood: true, wave: 0.1, fl: { kind: 'trumpet', size: 0.2, heart: 0x8a1238, n: 4, face: 0.9 } },
  dahlia: { form: 'stems', n: 5, h: 0.56, spread: 0.4, nodes: 4, len: 0.21, w: 0.12, shape: 'ovate', split: 3, fl: { kind: 'dahlia', size: 0.19, heart: 0xf6c23a, n: 4, face: 1.15 } },
  muguet: { k: 1.15, form: 'strap', n: 6, len: 0.52, w: 0.17, bend: 0.45, lean: 0.3, rib: 0x3a8a48, fl: { kind: 'bell', size: 0.082, scape: { n: 3, h: 0.72, lean: 0.3, curve: 1.25, along: 7, color: 0x6fae5a } } },
  rose: { form: 'stems', n: 5, h: 0.7, spread: 0.5, nodes: 3, len: 0.36, w: 0.2, shape: 'ovate', whorl: 1, thorns: true, wood: true, split: 5, fl: { kind: 'wildrose', size: 0.2, heart: 0xf6d04a, n: 5, face: 0.6 } },
  pivoine: { form: 'stems', n: 5, h: 0.54, spread: 0.6, nodes: 3, len: 0.36, w: 0.1, shape: 'lance', whorl: 2, split: 9, fl: { kind: 'double', size: 0.23, heart: 0xf6d04a, n: 4, face: 0.6 } },
  lotus: { form: 'blades', n: 6, h: 0.42, size: 0.25, blade: 'lily', rib: 0xb8e0b0, lean: 0.4, cup: -0.25, fl: { kind: 'lotus', size: 0.25, scape: { n: 1, h: 0.75, lean: 0.05 } } },
  protea: { form: 'stems', n: 4, h: 0.52, spread: 0.42, nodes: 6, len: 0.2, w: 0.08, shape: 'spoon', whorl: 3, wood: true, r: 0.022, fl: { kind: 'protea', size: 0.25, n: 3, face: 0.5 } },
  linaigrette: { form: 'strap', n: 26, len: 0.44, w: 0.022, bend: 0.4, lean: 0.4, fl: { kind: 'cotton', size: 0.12, scape: { n: 8, h: 0.72, lean: 0.34, curve: 0.3 } } },
  pavot: { form: 'fern', n: 12, len: 0.3, pin: 0.09, curve: 0.9, gap: 4, upright: 0.7, fl: { kind: 'poppy', size: 0.17, heart: 0x9fc06a, scape: { n: 4, h: 0.62, lean: 0.35, curve: -0.2 }, face: 0.5 } },
  saxifrage: { k: 1.35, form: 'rosette', n: 22, len: 0.12, w: 0.06, shape: 'ovate', thick: 0.4, clones: 6, fl: { kind: 'five', size: 0.075, heart: 0xf6e06a, scape: { n: 9, h: 0.2, lean: 0.75 } } },
  gentiane: { k: 1.4, form: 'rosette', n: 16, len: 0.24, w: 0.09, shape: 'lance', open: 1.2, fl: { kind: 'gentian', size: 0.17, heart: 0x16246e, scape: { n: 4, h: 0.2, lean: 0.3 } } },
  edelweiss: { k: 1.15, form: 'strap', n: 14, len: 0.34, w: 0.05, bend: 0.5, lean: 0.6, fl: { kind: 'edel', size: 0.16, heart: 0xf0d870, scape: { n: 5, h: 0.42, lean: 0.4 }, face: 0.6 } },
  meconopsis: { form: 'strap', n: 12, len: 0.38, w: 0.08, bend: 0.8, lean: 0.7, fl: { kind: 'poppy', size: 0.2, heart: 0xf6d86a, scape: { n: 3, h: 0.8, lean: 0.22, curve: 0.3 }, face: 0.8 } },
  cosmos: { form: 'stems', n: 7, h: 0.55, spread: 0.4, nodes: 6, len: 0.16, w: 0.011, shape: 'strap', whorl: 7, fl: { kind: 'cosmos', size: 0.15, heart: 0xf6c23a, scape: { n: 5, h: 0.92, lean: 0.62, curve: -0.1, r: 0.008 }, face: 0.9 } },
  souci: { k: 1.15, form: 'stems', n: 6, h: 0.38, spread: 0.5, nodes: 4, len: 0.21, w: 0.08, shape: 'spoon', fl: { kind: 'sun', size: 0.15, heart: 0xb85a1a, n: 5, face: 0.6 } },
  capucine: { k: 1.15, form: 'blades', n: 20, h: 0.44, size: 0.088, blade: 'shield', rib: 0xe4f6c0, lean: 0.75, fl: { kind: 'nasturtium', size: 0.14, heart: 0xf6c23a, scape: { n: 5, h: 0.4, lean: 0.6 }, face: 0.8 } },
  zinnia: { form: 'stems', n: 5, h: 0.56, spread: 0.35, nodes: 4, len: 0.19, w: 0.1, shape: 'ovate', fl: { kind: 'zinnia', size: 0.17, heart: 0xf6c23a, n: 5, face: 1.0 } },
  myosotis: { k: 1.15, form: 'stems', n: 11, h: 0.3, spread: 0.65, nodes: 3, len: 0.15, w: 0.055, shape: 'lance', fl: { kind: 'crosse', size: 0.17, heart: 0xf6d84a, n: 9 } },
  iris: { form: 'strap', n: 9, len: 0.72, w: 0.075, bend: 0.25, lean: 0.3, fan: true, fl: { kind: 'iris', size: 0.19, heart: 0xf6c84a, scape: { n: 2, h: 0.76, lean: 0.12 } } },
  clematite: { k: 0.88, form: 'vine', h: 1.0, leaf: 0.13, fl: { kind: 'cross', size: 0.17, heart: 0xf2e6c0, n: 6, face: 0.9 } },
  gerbera: { form: 'strap', n: 12, len: 0.4, w: 0.13, bend: 0.9, lean: 0.85, wave: 0.25, fl: { kind: 'daisy', size: 0.18, heart: 0xf6d86a, scape: { n: 4, h: 0.62, lean: 0.28 }, face: 0.8 } },
  freesia: { form: 'strap', n: 11, len: 0.55, w: 0.045, bend: 0.3, lean: 0.35, fan: true, fl: { kind: 'trumpets', size: 0.26, heart: 0xd8f0a0, scape: { n: 3, h: 0.6, lean: 0.3, curve: 0.7 } } },
  helleborus: { k: 1.15, form: 'blades', n: 9, h: 0.24, size: 0.17, blade: 'palm', lean: 0.7, fl: { kind: 'wide', size: 0.16, heart: 0xf0e08a, scape: { n: 4, h: 0.42, lean: 0.4 }, face: 0.75 } },
  passiflore: { k: 0.88, form: 'vine', h: 1.0, leaf: 0.12, blade: 'palm', fl: { kind: 'passion', size: 0.19, n: 4, face: 1.1 } },
  jade: { k: 0.88, form: 'vine', h: 1.0, leaf: 0.17, fl: { kind: 'jade', size: 0.2, n: 3 } },
  // Tropicales
  monstera: { form: 'blades', n: 8, h: 0.62, size: 0.3, blade: 'monstera', rib: 0x7fc89a, lean: 0.5, fl: { kind: 'spathe', size: 0.17, heart: 0xe8dca0, scape: { n: 1, h: 0.6, lean: 0.25 } } },
  calathea: { form: 'blades', n: 10, h: 0.42, size: 0.2, blade: 'long', broad: 1.75, paint: 'stripes', rib: 0xd8f0c8, lean: 0.45, stem: 0x8a4a6a, fl: { kind: 'crocus', size: 0.12, heart: 0xf6d04a, scape: { n: 2, h: 0.35, lean: 0.2 } } },
  pilea: { k: 1.15, form: 'blades', n: 20, h: 0.4, size: 0.115, blade: 'round', rib: 0xe0f6d0, lean: 0.85, stem: 0xa8c87a, fl: { kind: 'cluster', size: 0.07, scape: { n: 3, h: 0.5, lean: 0.4 } } },
  chlorophytum: { form: 'strap', n: 30, len: 0.68, w: 0.042, bend: 1.7, lean: 0.55, rib: 0xf8f8d8, babies: true, fl: { kind: 'star', size: 0.06, heart: 0xf6d04a, scape: { n: 4, h: 0.62, lean: 0.8, curve: 1.2 } } },
  anthurium: { form: 'blades', n: 8, h: 0.38, size: 0.21, blade: 'heart', rib: 0x7fc08a, lean: 0.55, fl: { kind: 'spathe', size: 0.17, heart: 0xf6d86a, scape: { n: 3, h: 0.64, lean: 0.3 } } },
  alocasia: { form: 'blades', n: 6, h: 0.62, size: 0.32, blade: 'arrow', paint: 'veins', rib: 0xe8f6d8, lean: 0.35, fl: { kind: 'spathe', size: 0.16, heart: 0xf6e8a0, scape: { n: 1, h: 0.45, lean: 0.2 } } },
  titan: { form: 'blades', n: 3, h: 0.5, size: 0.24, blade: 'palm', lean: 0.7, fl: { kind: 'hood', size: 0.46, scape: { n: 1, h: 0.12, r: 0.06 } } },
  jacinthe: { form: 'blades', n: 11, h: 0.24, size: 0.16, blade: 'round', lean: 0.6, float: true, fl: { kind: 'cluster', size: 0.24, heart: 0xf6d04a, scape: { n: 1, h: 0.48 } } },
  croton: { form: 'stems', n: 5, h: 0.62, spread: 0.32, nodes: 7, len: 0.28, w: 0.095, shape: 'lance', whorl: 3, wood: true, motley: [0x3f8a3a, 0x5a9a3a, 0xd8a03a, 0xc03a2e], droop: 0.2, fl: { kind: 'spike', size: 0.14, n: 3 } },
  maranta: { form: 'blades', n: 11, h: 0.3, size: 0.19, blade: 'long', paint: 'veins', rib: 0xf0506a, lean: 0.75, fl: { kind: 'five', size: 0.055, heart: 0xb08ae0, scape: { n: 3, h: 0.4, lean: 0.3 } } },
  heliconia: { form: 'blades', n: 6, h: 0.45, size: 0.29, blade: 'long', lean: 0.32, rib: 0x8fc87a, fl: { kind: 'claw', size: 0.24, scape: { n: 2, h: 0.58, lean: 0.2 } } },
  // Carnivores
  dionee: { form: 'traps', fl: { kind: 'five', size: 0.075, heart: 0xe0f0a0, scape: { n: 1, h: 0.62, along: 2, curve: 0.3 } } },
  drosera: { form: 'strap', n: 16, len: 0.44, w: 0.05, bend: 0.5, lean: 0.75, dew: 0xe0405a, fl: { kind: 'five', size: 0.07, heart: 0xf6e07a, scape: { n: 2, h: 0.6, lean: 0.2, curve: 1.0, along: 3 } } },
  sarracenia: { k: 1.1, form: 'pitchers', kind: 'open', fl: { kind: 'wide', size: 0.13, heart: 0xe8d88a, scape: { n: 2, h: 0.68, lean: 0.12, color: 0x8a5a4a } } },
  nepenthes: { form: 'pitchers', kind: 'hang' },
  heliamphora: { form: 'pitchers', kind: 'horn', fl: { kind: 'bell', size: 0.1, scape: { n: 1, h: 0.8, curve: 0.9, along: 4, color: 0xc05a4a } } },
  cephalotus: { form: 'pitchers', kind: 'squat', fl: { kind: 'cluster', size: 0.06, scape: { n: 1, h: 0.6 } } },
  utriculaire: { k: 1.2, form: 'bladder', fl: { kind: 'pansy', size: 0.075, heart: 0xf6d04a, scape: { n: 10, h: 0.36, lean: 0.4 }, face: 1.0 } },
  // Arbustes et arbres
  figuier: { k: 1.1, form: 'tree', h: 0.62, crown: 0.34, clumps: 7, bark: 0x9a8a78, leaves: 'palm', leafSize: 0.17, solid: false, fl: { kind: 'berry', size: 0.13, n: 9 } },
  olivier: { form: 'tree', h: 0.56, crown: 0.4, clumps: 8, bark: 0x8a7f70, leaves: 'silver', leafSize: 0.115, fat: 1.7, twist: 0.7, fl: { kind: 'berry', size: 0.075, n: 14 } },
  citronnier: { form: 'tree', h: 0.6, crown: 0.38, clumps: 8, leaves: 'small', leafSize: 0.12, fl: { kind: 'berry', size: 0.15, n: 9 } },
  erable: { form: 'tree', h: 0.62, crown: 0.5, clumps: 9, flat: 0.45, bark: 0x5a4038, leaves: 'maple', leafSize: 0.14, twist: 0.4, fl: { kind: 'berry', size: 0.05, n: 8 } },
  bonsai: { form: 'tree', h: 0.46, crown: 0.42, clumps: 6, flat: 0.42, lean: 0.7, bark: 0x8a5a3c, leaves: 'small', leafSize: 0.06, fat: 1.9, twist: 1.3, fl: { kind: 'dot', size: 0.06, n: 14 } },
  bouleau: { form: 'tree', h: 0.7, crown: 0.34, clumps: 8, bark: 0xf4f0e6, leaves: 'small', leafSize: 0.085, fl: { kind: 'dot', size: 0.05, n: 12 } },
  sapin: { form: 'conifer', h: 1.05 },
  hortensia: { form: 'shrub', clumps: 7, r: 0.28, h: 0.36, leaf: 0.17, fl: { kind: 'cluster', size: 0.24, heart: 0xf4f0ff, n: 6 } },
  camelia: { form: 'shrub', clumps: 8, r: 0.27, h: 0.5, leaf: 0.13, fl: { kind: 'double', size: 0.16, heart: 0xf6d04a, n: 7 } },
  myrtille: { form: 'shrub', clumps: 8, r: 0.28, h: 0.34, leaf: 0.09, fl: { kind: 'berry', size: 0.1, n: 18 } },
  rhodo: { form: 'shrub', clumps: 7, r: 0.27, h: 0.4, leaf: 0.14, fl: { kind: 'cluster', size: 0.19, heart: 0xffd8e0, n: 7 } },
  buis: { form: 'shrub', clumps: 1, r: 0.4, h: 0.42, leaf: 0.05, round: true, fl: { kind: 'dot', size: 0.05, n: 16 } },
  fuchsia: { form: 'stems', n: 9, h: 0.52, spread: 0.75, nodes: 5, len: 0.14, w: 0.08, shape: 'ovate', wood: true, curve: 0.9, fl: { kind: 'fuchsia', size: 0.17, heart: 0x6a3ac0, n: 9 } },
  lilas: { k: 0.92, form: 'tree', h: 0.6, crown: 0.34, clumps: 7, leaves: 'heart', leafSize: 0.11, fl: { kind: 'thyrse', size: 0.25, n: 8 } },
  magnolia: { form: 'tree', h: 0.6, crown: 0.42, clumps: 9, bark: 0x8a7a6e, leaves: 'none', leafSize: 0.11, solid: false, twist: 0.4, fl: { kind: 'star', size: 0.17, heart: 0xd8d07a, n: 12 } },
  gardenia: { form: 'shrub', clumps: 6, r: 0.26, h: 0.36, leaf: 0.15, fl: { kind: 'double', size: 0.15, heart: 0xf6f0c0, n: 6 } },
  bougainvillee: { k: 0.88, form: 'vine', h: 1.0, leaf: 0.1, fl: { kind: 'bract', size: 0.12, heart: 0xfdf6d8, n: 22 } },
  azalee: { form: 'shrub', clumps: 7, r: 0.26, h: 0.32, leaf: 0.09, fl: { kind: 'trumpet', size: 0.12, heart: 0xb82a5a, n: 13 } },
  franklinia: { form: 'tree', h: 0.62, crown: 0.36, clumps: 7, leaves: 'lance', leafSize: 0.16, fl: { kind: 'poppy', size: 0.15, heart: 0xf6c23a, n: 8 } },
};
/** Port par défaut d'une silhouette, pour une espèce qui n'aurait pas encore sa fiche. */
const SPARE: Look = { form: 'stems', n: 6, h: 0.45, spread: 0.5, nodes: 4, len: 0.18, w: 0.1, shape: 'ovate', fl: { kind: 'five', size: 0.14, heart: 0xf6d04a } };

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Contour d'un limbe : rayon selon l'angle, 0 vers la pointe. */
const OUTLINE: Record<Blade, { r: (a: number) => number; n: number }> = {
  heart: { n: 20, r: (a) => { const c = Math.cos(a); return 0.72 + 0.32 * Math.max(0, c) ** 5 + 0.08 * Math.sin(a) ** 2 - 0.4 * Math.max(0, -c) ** 10; } },
  monstera: { n: 44, r: (a) => { const c = Math.cos(a), x = Math.abs(Math.atan2(Math.sin(a), c)); const cut = x > 0.35 && x < 2.5 ? Math.max(0, Math.cos(x * 9.5)) ** 3 : 0; return (0.78 + 0.24 * Math.max(0, c) ** 5 + 0.1 * Math.sin(a) ** 2 - 0.42 * Math.max(0, -c) ** 10) * (1 - 0.46 * cut); } },
  round: { n: 14, r: () => 0.82 },
  lily: { n: 18, r: (a) => 0.88 + 0.03 * Math.sin(a * 6) },
  shield: { n: 24, r: (a) => 0.94 + 0.05 * Math.cos(a * 8) },
  arrow: { n: 26, r: (a) => { const c = Math.cos(a), x = Math.abs(Math.atan2(Math.sin(a), c)); return 0.44 + 0.6 * Math.max(0, c) ** 3 + 0.46 * Math.exp(-(((x - 2.6) / 0.34) ** 2)) - 0.3 * Math.max(0, -c) ** 16; } },
  palm: { n: 40, r: (a) => { const x = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(x) > 2.6 ? 0.22 : 0.3 + 0.66 * Math.max(0, Math.cos(x * 2.9)) ** 1.4 * (1 - Math.abs(x) * 0.12); } },
  maple: { n: 42, r: (a) => { const x = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(x) > 2.75 ? 0.2 : 0.22 + 0.76 * Math.abs(Math.cos(x * 3.5 / 2 * 1.35)) ** 3 * (1 - Math.abs(x) * 0.13); } },
  long: { n: 18, r: (a) => 1 / Math.sqrt(Math.cos(a) ** 2 + (Math.sin(a) / 0.46) ** 2) },
};

interface Tip { p: THREE.Vector3; ry: number; tilt: number }

/** Tout ce qu'il faut pour faire pousser une plante. */
class Grower {
  readonly s = new Sculpt();
  readonly tips: Tip[] = [];
  readonly lo: number;
  readonly hi: number;
  readonly stem: number;
  constructor(readonly sp: Species, readonly look: Look, readonly f: number, readonly q: number, readonly leaf: number, private seed: number, health: number) {
    this.lo = shade(leaf, -0.24);
    this.hi = shade(leaf, 0.14);
    this.stem = look.stem !== undefined ? look.stem : mix(leaf, 0x8fb05a, 0.45);
    this.sag = (1 - health) * 0.7;
  }
  /** Une plante mal en point pique du nez. */
  readonly sag: number;
  /** Tirage stable : le même élément garde sa pose pendant toute la croissance. */
  r(i: number, k = 0): number {
    let t = Math.imul((this.seed + i * 374761393 + k * 668265263) | 0, 1274126177);
    t = Math.imul(t ^ (t >>> 15), 2246822519);
    t = Math.imul(t ^ (t >>> 13), 3266489917);
    return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
  }
  /** Croissance du i-ème élément sur n : les premiers sortent d'abord. */
  g(i: number, n: number): number {
    const a = n <= 1 ? 0 : (i / n) * 0.6;
    const x = clamp((this.f - a) / 0.4);
    return x * (2 - x);
  }
  paint(i = 0, tip?: number, rib?: number): Paint {
    const v = (this.r(i, 91) - 0.5) * 0.14;
    if (tip === undefined) return grad(shade(this.lo, v), shade(this.hi, v), rib);
    // La couleur du bout reste au bout : une rosette bleutée bordée de rose ne devient pas beige.
    const body = grad(shade(this.lo, v), shade(this.hi, v), rib), end = grad(shade(this.hi, v), tip, rib);
    return (t, side) => (t < 0.62 ? body(t / 0.62, side) : end((t - 0.62) / 0.38, side));
  }
  /** Une tige courbe : part de `p`, cap `ry`, inclinaison `th` qui varie de `curve` sur la longueur. */
  arc(p: THREE.Vector3, ry: number, th: number, curve: number, len: number, r0: number, r1: number, color: Paint, n = 4, sides = 5): { at: (t: number) => Tip } {
    const pts = [p.clone()], q = p.clone();
    for (let i = 0; i < n; i++) {
      const a = th + (curve + this.sag) * ((i + 0.5) / n);
      q.x += (Math.sin(a) * Math.sin(ry) * len) / n; q.y += (Math.cos(a) * len) / n; q.z += (Math.sin(a) * Math.cos(ry) * len) / n;
      pts.push(q.clone());
    }
    if (r0 > 0) this.s.tube(pts, r0, r1, color, sides);
    return { at: (t) => { const x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)); return { p: pts[i].clone().lerp(pts[i + 1], x - i), ry, tilt: th + (curve + this.sag) * t }; } };
  }
  blade(kind: Blade, size: number, paint: Paint, cup = 0.12, coarse = false): void {
    const o = OUTLINE[kind], base = o.r(Math.PI) * size;
    this.s.place(0, base * 0.96, 0, 0, 0, 0, 1, () => this.s.blade(size, o.r, paint, coarse ? Math.ceil(o.n / 2) : o.n, cup));
  }
}

const ORIGIN = new THREE.Vector3(0, -0.02, 0);

function rosette(G: Grower, L: Look & { form: 'rosette' }): void {
  const { s, f } = G, clones = Math.round((L.clones ?? 0) * clamp((f - 0.3) / 0.6));
  for (let c = 0; c <= clones; c++) {
    const a = c * 2.4 + G.r(c, 5), k = c === 0 ? (L.clones ? 0.86 : 1) : 0.5 + 0.22 * G.r(c, 6), R = c === 0 ? 0 : L.stalk ? 0.12 : Math.min(0.24, L.len * 1.15) * (0.8 + 0.2 * G.r(c, 7));
    const h = (L.stalk ?? 0) * f * (c === 0 ? 1 : 0.62), px = Math.cos(a) * R * f, pz = Math.sin(a) * R * f;
    if (h) s.tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(px * 0.7, h * 0.5, pz * 0.7), new THREE.Vector3(px, h, pz)], 0.032 * f + 0.008, 0.022 * f + 0.006, 0x9a8468, 6);
    s.place(px, h, pz, a, 0, 0, k * (0.4 + 0.6 * f), () => {
      const n = Math.round(lerp(L.n * 0.45, L.n, f));
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, len = L.len * (0.42 + 0.58 * Math.sqrt(u));
        const paint: Paint = L.bands ? ((t: number) => new THREE.Color(Math.sin(t * L.bands! * TAU) > 0.35 ? 0xdff0e0 : G.leaf)) : G.paint(i, L.tip === undefined ? undefined : mix(G.hi, L.tip, 0.55));
        s.place(0, 0.06 * (1 - u), 0, i * 2.39996, (L.upright ?? 0.18) + u * (L.open ?? 1.25), 0, 1, () => s.leaf({ len, w: L.w * (0.6 + 0.4 * u), shape: L.shape, thick: L.thick, bend: (L.bend ?? -0.35) + G.sag * 0.6, fold: L.fold ?? 0.3, paint, seg: L.bands ? 14 : 5 }));
      }
    });
    if (c < 3) G.tips.push({ p: new THREE.Vector3(px, h + 0.05, pz), ry: a, tilt: 0.2 });
  }
}

function stems(G: Grower, L: Look & { form: 'stems' }): void {
  const { s, f } = G, col = L.wood ? grad(0x8a6a4a, G.stem) : G.stem;
  for (let i = 0; i < L.n; i++) {
    const g = G.g(i, L.n);
    if (g <= 0.05) continue;
    const ry = i * 2.39996 + G.r(i) * 0.5, u = L.n === 1 ? 0 : Math.sqrt((i + 0.4) / L.n), th = u * L.spread + (L.n === 1 ? 0.03 : 0), h = L.h * g * (1.05 - 0.3 * u + 0.12 * G.r(i, 1)), r = L.r ?? 0.013;
    const st = G.arc(new THREE.Vector3(Math.sin(ry) * u * 0.06, -0.02, Math.cos(ry) * u * 0.06), ry, th, L.curve ?? -0.15, h, r * (0.6 + 0.5 * g), r * 0.6, col, 4, L.n > 9 ? 4 : 5);
    const w = L.whorl ?? 2, nodes = Math.max(2, Math.round(L.nodes * (0.4 + 0.6 * g)));
    for (let k = 0; k < nodes; k++) {
      const t = (k + 0.7) / nodes, at = st.at(t), size = (0.55 + 0.75 * Math.sin(Math.PI * (0.16 + t * 0.68))) * (0.5 + 0.5 * g) * (0.85 + 0.3 * G.r(i * 31 + k, 2));
      for (let j = 0; j < w; j++) {
        const a = ry + (j / w) * TAU + k * (w === 1 ? 2.4 : w === 2 ? 1.57 : 0.55) + 0.3;
        const tilt = lerp(1.35, 0.65, t) + (L.droop ?? 0) + G.sag * 0.5;
        // Du vert en bas, à l'ombre ; du rouge et de l'or en haut, au soleil.
        const hue = L.motley && ((q: number) => L.motley![Math.min(3, Math.floor(q * 4))]), paint = hue ? grad(hue(G.r(i * 31 + k * 7 + j, 5) * (0.35 + 0.65 * t)), hue(G.r(i * 17 + k * 5 + j, 6) * (0.4 + 0.6 * t))) : G.paint(i * 31 + k, L.tip === undefined ? undefined : mix(G.hi, L.tip, 0.7), undefined);
        s.place(at.p.x, at.p.y, at.p.z, a, tilt, 0, 1, () => {
          if (L.split) {
            const len = L.len * size, lob = (k2: number) => s.leaf({ len: len * 0.72 * k2, w: L.w * size * 0.8 * k2, shape: L.shape, bend: 0.35 + G.sag, paint, seg: 3 });
            s.tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, len * 0.5, 0)], 0.007, 0.006, G.stem, 3);
            s.place(0, len * 0.5, 0, 0, 0.1, 0, 1, () => lob(1));
            // Trois ou cinq folioles en plume ; à neuf, chaque branche en porte trois, comme chez la pivoine.
            for (const e of [-1, 1]) {
              if (L.split < 9) { s.place(0, len * 0.42, 0, 0, 0, e * 1.15, 1, () => lob(L.split === 3 ? 0.78 : 0.72)); if (L.split > 3) s.place(0, len * 0.16, 0, 0, 0, e * 1.25, 1, () => lob(0.6)); } else {
                s.place(0, len * 0.5, 0, 0, 0, e * 0.55, 1, () => lob(0.8));
                s.place(0, len * 0.3, 0, 0, 0, e * 1.1, 1, () => { s.tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, len * 0.22, 0)], 0.006, 0.005, G.stem, 3); for (const b of [-0.55, 0, 0.55]) s.place(0, len * 0.2, 0, 0, 0, b, 1, () => lob(0.66)); });
              }
            }
          } else if (L.blade) { s.tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, L.len * size * 0.7, 0)], 0.007, 0.007, G.stem, 3); s.place(0, L.len * size * 0.7, 0, 0, 0.35, 0, 1, () => G.blade(L.blade!, L.len * size * 0.8, G.paint(i * 31 + k), 0.2)); } else s.leaf({ len: L.len * size, w: L.w * size, shape: L.shape, bend: 0.45 + G.sag, wave: L.wave, paint, seg: L.w < 0.05 ? 3 : 4, thick: L.w < 0.05 ? 0.5 : 0.16 });
        });
      }
      if (t > 0.45 && L.n < 8) G.tips.push({ p: at.p, ry: ry + k * 2.1, tilt: 0.8 });
    }
    if (L.thorns) for (let k = 0; k < 7; k++) { const p = st.at(0.12 + k * 0.11).p; s.place(p.x, p.y, p.z, ry + k * 2.4, 1.2, 0, 1, () => s.leaf({ len: 0.05 * g, w: 0.024, shape: 'spike', thick: 0.8, paint: 0xc8674a, seg: 2 })); }
    const top = st.at(1);
    // Bouquet terminal : de jeunes feuilles dressées, plus claires.
    if (L.w >= 0.05 && (G.q < 0.6 || !G.look.fl || G.look.fl.scape)) for (let j = 0; j < (L.crown ? 6 : 3); j++) s.place(top.p.x, top.p.y, top.p.z, ry + j * (L.crown ? 1.05 : 2.1), 0.55, 0, 1, () => s.leaf({ len: L.len * 0.55 * g, w: L.w * 0.55 * g, shape: L.shape, bend: 0.2, paint: grad(G.hi, shade(L.tip ?? G.hi, 0.12)), seg: 3 }));
    G.tips.unshift({ p: top.p, ry, tilt: Math.min(0.6, th + 0.1) });
  }
  // Les bouts de tige fleurissent d'abord, de la première à la dernière.
  G.tips.sort((a, b) => b.p.y - a.p.y);
}

function fern(G: Grower, L: Look & { form: 'fern' }): void {
  const { s, f } = G, h = (L.trunk ?? 0) * f;
  if (h) {
    s.tube([new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0.02, h * 0.5, 0), new THREE.Vector3(0, h, 0)], 0.07 * f + 0.02, 0.05 * f + 0.02, grad(0x5a4030, 0x7a5a40), 8);
    for (let k = 0; k < 14; k++) s.place(0, (h * (k + 0.5)) / 14, 0, k * 2.4, 0.5, 0, 1, () => s.leaf({ len: 0.09, w: 0.05, paint: 0x8a6a4a, shape: 'spike', seg: 2 }));
  }
  const gap = L.gap ?? 8;
  for (let i = 0; i < L.n; i++) {
    const g = G.g(i, L.n);
    if (g < 0.06) continue;
    const ry = i * 2.39996, u = (i + 0.5) / L.n, th = (L.upright ?? 0.3) + u * 0.55, len = L.len * g * (0.8 + 0.3 * G.r(i));
    // Une jeune fronde est encore enroulée en crosse.
    const curl = g < 0.75 ? (0.75 - g) * 5 : 0;
    const st = G.arc(new THREE.Vector3(Math.sin(ry) * 0.03, h - 0.01, Math.cos(ry) * 0.03), ry, th, (L.curve ?? 1.4) * (0.7 + 0.5 * G.r(i, 1)) + curl, len, 0.012, 0.004, G.look.stem ?? G.lo, 7, 3);
    const plumes = L.plumes ?? 1;
    for (let k = 1; k <= gap; k++) {
      const t = lerp(gap < 6 ? 0.45 : 0.16, 0.97, k / gap), at = st.at(t), wide = L.pin * g * Math.sin(Math.PI * Math.pow(lerp(0.12, 0.96, k / gap), 0.8)) ** 0.8;
      if (wide < 0.006) continue;
      for (const e of [-1, 1]) {
        s.place(at.p.x, at.p.y, at.p.z, ry, at.tilt, 0, 1, () => {
          s.place(0, 0, 0, 0, 0, e * -1.15, 1, () => {
            if (plumes > 1) {
              for (let j = 0; j < plumes; j++) s.place(0, (wide * (j + 0.6)) / plumes, 0, 0, 0.1, e * (j % 2 ? 0.5 : -0.35), 1, () => s.leaf({ len: wide * (L.fan ? 0.42 : 0.62), w: wide * (L.fan ? 0.5 : gap < 7 ? 0.55 : 0.3), shape: gap < 7 ? 'spoon' : 'oval', paint: G.paint(i * 40 + k), seg: 3 }));
            } else if (gap < 6) for (const z of [-0.7, 0, 0.7]) s.place(0, 0, 0, 0, 0, z, 1, () => s.leaf({ len: wide, w: wide * 0.55, shape: 'spoon', wave: 0.35, paint: G.paint(i * 40 + k), seg: 4 }));
            else s.leaf({ len: wide, w: Math.min(wide * 0.5, (len / gap) * 0.86), shape: 'oval', bend: 0.25, paint: G.paint(i * 40 + k), seg: 3 });
          });
        });
      }
    }
  }
}

function antler(G: Grower, L: Look & { form: 'antler' }): void {
  const { s, f } = G;
  // Un bouclier brun à la base, des ramures argentées qui se divisent.
  for (let i = 0; i < 3; i++) s.place(0, 0, 0, i * 2.1, 1.0, 0, 1, () => G.blade('round', 0.17 * f + 0.03, grad(0x9a7a4a, 0xb8a06a), -0.3));
  const fork = (p: THREE.Vector3, ry: number, tilt: number, side: number, len: number, w: number, depth: number, id: number) => {
    s.place(p.x, p.y, p.z, ry, tilt, side, 1, () => {
      s.leaf({ len: len * 1.15, w, shape: 'strap', bend: 0.35, paint: G.paint(id, undefined), seg: 4, thick: 0.2 });
      if (depth > 0) for (const e of [-1, 1]) fork(new THREE.Vector3(0, len * 0.94, len * 0.17), 0, 0.32, e * (0.42 + 0.12 * G.r(id, 3)), len * 0.74, w * 0.72, depth - 1, id * 2 + (e > 0 ? 1 : 2));
    });
  };
  for (let i = 0; i < L.n; i++) {
    const g = G.g(i, L.n);
    if (g > 0.08) fork(ORIGIN, i * 2.4, 0.35 + 0.6 * (i / L.n), 0, L.len * 0.42 * g, 0.12 * g + 0.02, g > 0.5 ? 2 : 1, i + 3);
  }
}

function strap(G: Grower, L: Look & { form: 'strap' }): void {
  const { s } = G;
  if (L.log) {
    // Elle ne vit pas en terre : une branche moussue, et ses racines plaquées en étoile sur l'écorce.
    s.tube([new THREE.Vector3(0.02, -0.04, 0), new THREE.Vector3(-0.02, 0.3, 0), new THREE.Vector3(0.03, 0.72, 0)], 0.1, 0.075, (t) => new THREE.Color(Math.sin(t * 50) > 0.55 ? 0x5d4332 : 0x8a6a4e), 8);
    s.ball(0.03, 0.72, 0, 0.075, 0.02, 0.075, 0xd8b98a, 5);
    for (let i = 0; i < L.n; i++) {
      const g = G.g(i, L.n), a = Math.PI + (G.r(i) - 0.5) * 2.6, up = i % 2 ? 1 : -1;
      if (g > 0.05) s.place(Math.sin(a) * 0.09, 0.36, Math.cos(a) * 0.09, a, up > 0 ? 0.05 : Math.PI - 0.05, ((i % 7) / 6 - 0.5) * 1.5, 1, () => s.leaf({ len: L.len * g * (0.6 + 0.4 * G.r(i, 1)), w: L.w * 0.8, shape: 'spike', bend: -0.15, wave: 0.1, thick: 0.6, seg: 5, paint: grad(0xa8c0a0, 0xdfe8d4) }));
    }
    return;
  }
  for (let i = 0; i < L.n; i++) {
    const g = G.g(i, L.n);
    if (g < 0.05) continue;
    const u = Math.sqrt((i + 0.5) / L.n), fan = L.fan ? (i / (L.n - 1) - 0.5) * 2 : 0;
    const ry = L.fan ? (fan < 0 ? -1.45 : 1.45) + G.r(i) * 0.4 : i * 2.39996 + G.r(i) * 0.4, tilt = L.fan ? Math.abs(fan) * L.lean : L.lean * (0.25 + 0.85 * u), len = L.len * g * (0.8 + 0.3 * G.r(i, 1));
    const thin = L.w < 0.03;
    s.place(Math.sin(ry) * 0.05 * u, -0.01, Math.cos(ry) * 0.05 * u, ry, tilt, 0, 1, () => {
      s.leaf({ len, w: L.w * (0.55 + 0.45 * g), shape: L.w > 0.1 ? 'lance' : L.w > 0.06 ? 'oval' : 'spike', bend: L.bend * (0.7 + 0.5 * G.r(i, 2)) + G.sag, wave: L.wave, fold: 0.3, thick: thin ? 0.8 : 0.16, seg: thin ? 4 : 7, paint: G.paint(i, undefined, L.rib) });
      if (L.dew) for (let k = 0; k < 7; k++) {
        // Gouttes de colle au bout de poils rouges.
        const t = 0.35 + k * 0.1, a = (L.bend * 0.95 + G.sag) * t, y = (Math.cos(a / 2) * len) * t, z = Math.sin(a / 2) * len * t;
        for (const e of [-1, 1]) s.ball(e * 0.034, y, z - 0.03, 0.013, 0.013, 0.013, L.dew, 3);
      }
    });
  }
  if (L.babies && G.f > 0.75) for (let i = 0; i < 3; i++) {
    const k = clamp((G.f - 0.75) / 0.25), st = G.arc(ORIGIN, i * 2.1 + 0.4, 0.7, 2.0, 0.85 * k, 0.007, 0.005, 0xd8d08a, 6, 3), e = st.at(1);
    for (let j = 0; j < 7; j++) s.place(e.p.x, e.p.y, e.p.z, j * 0.9, 0.9, 0, 1, () => s.leaf({ len: 0.13 * k, w: 0.022, shape: 'spike', bend: 0.9, paint: G.paint(j, undefined, L.rib), seg: 4 }));
  }
}

function blades(G: Grower, L: Look & { form: 'blades' }): void {
  const { s, f } = G;
  if (L.float) s.ball(0, 0.0, 0, 0.27 * f, 0.03, 0.27 * f, 0x6fc7e0, 5);
  for (let i = 0; i < L.n; i++) {
    const g = G.g(i, L.n);
    if (g < 0.06) continue;
    const u = Math.sqrt((i + 0.6) / L.n), ry = i * 2.39996 + G.r(i) * 0.3 + 0.5, h = L.h * g * (1.15 - 0.55 * u + 0.12 * G.r(i, 1)), size = L.size * (0.4 + 0.6 * g) * (0.85 + 0.25 * G.r(i, 2));
    const st = G.arc(ORIGIN, ry, 0.08 + (L.lean ?? 0.5) * u, 0.35, h, L.float ? 0.03 : L.size * 0.05 + 0.004, 0.007, G.stem, 4, 5), e = st.at(1);
    const lily = L.blade === 'lily' || L.blade === 'shield', round = L.blade === 'round';
    const tilt = lily ? 0.2 + 0.7 * u : L.blade === 'long' ? 0.35 + 0.75 * u : round ? 0.55 + 0.45 * u : 0.8 + 0.6 * u;
    s.place(e.p.x, e.p.y, e.p.z, ry, tilt + G.sag, (G.r(i, 4) - 0.5) * 0.5, 1, () => {
      if (L.blade === 'long') {
        const rib = L.rib ?? shade(G.hi, 0.3), dark = G.lo, light = G.hi;
        const cr = new THREE.Color(rib), cd = new THREE.Color(dark), cl = new THREE.Color(light);
        const paint: Paint = L.paint === 'stripes' ? (t, side) => (side < 0.1 ? cr : Math.sin(t * (L.broad ? 53 : 30)) > 0.1 ? cr.clone().lerp(cl, 0.35) : cd)
          : L.paint === 'veins' ? (t) => (Math.sin(t * 22) < -0.5 ? cd : cl) : G.paint(i, undefined, rib);
        s.leaf({ len: size * 2, w: size * (L.broad ?? 0.92), shape: 'oval', bend: (L.stiff ? 0.25 : 0.8) + G.sag, fold: 0.22, thick: 0.07, paint, seg: L.broad ? 18 : L.paint ? 14 : 7, wave: 0.05 });
        // Une seule nervure rouge, fine, posée sur le vert.
        if (L.paint === 'veins') s.place(0, 0, -0.014, 0, 0, 0, 1, () => s.leaf({ len: size * 1.92, w: size * 0.1, shape: 'strap', bend: 0.8 + G.sag, thick: 0.2, paint: rib, seg: 10 }));
      } else {
        const rib = L.rib === undefined ? null : new THREE.Color(L.rib), base = new THREE.Color(shade(G.lo, (G.r(i, 91) - 0.5) * 0.16)), tip = new THREE.Color(G.hi), c = new THREE.Color();
        const paint: Paint = (t, side) => { c.copy(base).lerp(tip, t); if (rib && (t === 0 || (side < 0.1 && t < 0.9))) c.lerp(rib, L.paint === 'veins' ? 0.9 : 0.5); return c; };
        // Une feuille de nénuphar tient sur sa tige par le milieu.
        if (lily) s.blade(size, OUTLINE[L.blade].r, paint, OUTLINE[L.blade].n, L.cup ?? (L.blade === 'shield' ? 0.1 : -0.12));
        else if (round) s.blade(size, OUTLINE.round.r, paint, 16, L.cup ?? 0.08);
        else G.blade(L.blade, size, paint, L.cup ?? 0.14);
      }
    });
  }
}

/** Feuilles piquées à la surface d'une touffe. */
function leafy(G: Grower, c: THREE.Vector3, r: THREE.Vector3, n: number, kind: string, size: number, id: number): void {
  const { s } = G;
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 1.75, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + G.r(id, 8) * 6, d = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
    const p = c.clone().add(d.clone().multiply(r).multiplyScalar(0.92)), ry = Math.atan2(d.x, d.z), tilt = Math.acos(clamp(d.y, -1, 1)) * 0.8 + 0.85 + G.sag, k = size * (0.8 + 0.45 * G.r(id * 50 + i, 9));
    s.place(p.x, p.y, p.z, ry, tilt, (G.r(id * 50 + i, 10) - 0.5) * 0.7, 1, () => {
      if (kind === 'lance') s.leaf({ len: k * 1.25, w: k * 0.36, shape: 'lance', bend: 0.3, paint: G.paint(id * 50 + i), seg: 3 });
      else if (kind === 'silver') s.leaf({ len: k * 1.15, w: k * 0.3, shape: 'lance', bend: 0.1, paint: i % 3 ? G.paint(id * 50 + i) : 0xd3dbd0, seg: 3 });
      else if (kind === 'coin') s.leaf({ len: k * 0.86, w: k * 0.8, shape: 'spoon', bend: -0.15, thick: 0.6, paint: (u, v) => new THREE.Color(mix(shade(G.hi, 0.12), 0xd8604a, u > 0.8 && v > 0.5 ? 0.4 : 0)), seg: 5 });
      else if (kind === 'small') s.leaf({ len: k, w: k * 0.62, shape: 'oval', bend: 0.3, paint: G.paint(id * 50 + i), seg: 3 });
      else if (kind === 'thick') s.leaf({ len: k, w: k * 0.75, shape: 'spoon', bend: -0.3, thick: 0.45, paint: G.paint(id * 50 + i, mix(G.hi, 0xd86a5a, 0.35)), seg: 4 });
      else G.blade(kind as Blade, k * 0.8, G.paint(id * 50 + i), 0.12, true);
    });
  }
}
function clump(G: Grower, c: THREE.Vector3, r: THREE.Vector3, id: number): void {
  const a = G.r(id, 11) * 6, b = G.r(id, 12) * 6;
  G.s.ball(c.x, c.y, c.z, r.x, r.y, r.z, grad(shade(G.lo, -0.18), G.leaf), 7, (d) => 1 + 0.09 * Math.sin(d.x * 7 + a) * Math.cos(d.z * 6 + b) + 0.06 * Math.sin(d.y * 9 + a));
}

function tree(G: Grower, L: Look & { form: 'tree' }): void {
  const { s, f } = G, bark = L.bark ?? 0x8a6242, fat = (L.fat ?? 1) * (0.03 + 0.03 * f), h = L.h * (0.35 + 0.65 * f), lean = L.lean ?? 0.08, tw = L.twist ?? 0.2;
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 7; k++) { const t = k / 7; pts.push(new THREE.Vector3(Math.sin(t * 3.4 * (0.6 + tw)) * tw * 0.13 + Math.sin(lean) * h * t * t, h * t * Math.cos(lean * 0.6) - 0.02, Math.sin(t * 4 + 1) * tw * 0.05)); }
  const marks = L.bark === 0xf4f0e6;
  if ((L.fat ?? 1) > 2.5) s.ball(pts[0].x, 0.07 * f, 0, fat * 0.95, 0.15 * f + 0.02, fat * 0.95, grad(shade(bark, -0.15), bark), 7);
  s.tube(pts, fat * ((L.fat ?? 1) > 2.5 ? 0.62 : 1), fat * 0.5, marks ? (t) => new THREE.Color(Math.sin(t * 60) > 0.72 ? 0x4a4440 : bark) : grad(shade(bark, -0.2), shade(bark, 0.08)), 7);
  // Racines apparentes.
  for (let k = 0; k < 4; k++) s.place(0, 0.01, 0, k * 1.6 + 0.4, 1.25, 0, 1, () => s.leaf({ len: fat * 2.1, w: fat * 0.9, shape: 'spike', thick: 0.7, bend: 0.5, paint: shade(bark, -0.12), seg: 3 }));
  const top = pts[7], n = L.clumps, flat = L.flat ?? 0.85;
  for (let i = 0; i < n; i++) {
    const g = G.g(i, n);
    if (g < 0.1) continue;
    const a = i * 2.39996 + 0.6, q = i === 0 ? 0 : L.crown * (0.45 + 0.4 * Math.sqrt(i / n)) * f;
    const layer = L.flat ? ((i % 3) - 1) * 0.17 : 0.16 - 0.26 * (i / n);
    const c = new THREE.Vector3(top.x + Math.cos(a) * q, top.y + (i === 0 ? L.crown * 0.42 : layer * (L.crown / 0.36) + 0.03) * f, top.z + Math.sin(a) * q * 0.9);
    const from = pts[L.flat && i ? 4 + (i % 3) : 7];
    s.tube([from.clone(), from.clone().lerp(c, 0.5).add(new THREE.Vector3(0, -0.025, 0)), c], fat * 0.42, 0.008, shade(bark, -0.05), 5);
    const R = L.crown * (0.42 + 0.12 * G.r(i, 1)) * (0.45 + 0.55 * g), r = new THREE.Vector3(R, R * flat, R);
    const solid = L.solid !== false;
    if (solid) clump(G, c, r, i);
    if (L.leaves !== 'none') leafy(G, c, solid ? r : r.clone().multiplyScalar(0.55), solid ? (OUTLINE[L.leaves as Blade] ? 13 : L.leaves === 'silver' ? 34 : L.leaves === 'coin' ? 24 : 18) : 10, L.leaves, (L.leafSize ?? 0.1) * (solid ? 1.25 : 1) * (0.5 + 0.5 * g), i);
    for (let k = 0; k < 3; k++) {
      const b = a + (k - 1) * 1.25 + (i === 0 ? 1.2 : 0), hang = G.look.fl?.kind === 'berry';
      G.tips.push({ p: new THREE.Vector3(c.x + Math.cos(b) * R * 0.86, c.y + (hang ? -R * flat * 0.25 : R * flat * (0.62 - k * 0.1)), c.z + Math.sin(b) * R * 0.86), ry: Math.atan2(Math.cos(b), Math.sin(b)), tilt: 0.7 });
    }
  }
  // Ce qui est tourné vers le jardinier fleurit d'abord.
  G.tips.sort((a, b) => b.p.z + b.p.y * 0.3 - a.p.z - a.p.y * 0.3);
}

function conifer(G: Grower, L: Look & { form: 'conifer' }): void {
  const { s, f } = G, h = L.h * (0.3 + 0.7 * f);
  s.tube([new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0, h, 0)], 0.045 * f + 0.012, 0.008, 0x7a5a44, 6);
  const rows = 7;
  for (let k = 0; k < rows; k++) {
    const t = k / rows, y = h * (0.16 + 0.8 * t), R = 0.4 * (1 - t * 0.88) * (0.35 + 0.65 * f), n = 11 - k;
    for (let i = 0; i < n; i++) s.place(0, y, 0, (i / n) * TAU + k * 0.4, 1.25 - t * 0.55, 0, 1, () => {
      s.leaf({ len: R, w: R * 0.46 + 0.02, shape: 'ovate', bend: 0.45 - 0.7 * t, thick: 0.45, fold: -0.2, paint: G.paint(k * 13 + i, shade(G.hi, 0.18)), seg: 4 });
    });
    // Cônes violets dressés sur les branches hautes.
    if (G.q > 0 && k > 1 && k < 6) for (let i = 0; i < 3; i++) { const a = i * 2.1 + k * 0.9; const c = G.q; s.ball(Math.sin(a) * R * 0.62, y + 0.05 * c + R * 0.08, Math.cos(a) * R * 0.62, 0.024 * c + 0.006, 0.055 * c + 0.01, 0.024 * c + 0.006, grad(shade(G.sp.flower, -0.2), shade(G.sp.flower, 0.15)), 5); }
  }
  s.place(0, h - 0.02, 0, 0, 0, 0, 1, () => s.leaf({ len: 0.16 * f + 0.03, w: 0.05, shape: 'spike', thick: 0.8, paint: shade(G.hi, 0.12), seg: 3 }));
}

function shrub(G: Grower, L: Look & { form: 'shrub' }): void {
  const { s, f } = G, n = L.clumps;
  s.tube([new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0, L.h * f * 0.8, 0)], 0.04, 0.02, 0x7a5c42, 6);
  for (let i = 0; i < n; i++) {
    const g = G.g(i, n);
    if (g < 0.1) continue;
    const a = i * 2.39996 + 0.3, q = n === 1 ? 0 : i === 0 ? 0 : L.r * (0.55 + 0.35 * G.r(i)) * f, R = (n === 1 ? L.r : L.r * 0.72) * (0.4 + 0.6 * g);
    const c = new THREE.Vector3(Math.sin(a) * q, (i === 0 ? L.h * 1.05 : L.h * (0.62 + 0.3 * G.r(i, 1))) * (0.4 + 0.6 * f), Math.cos(a) * q), r = new THREE.Vector3(R, R * 0.9, R);
    clump(G, c, r, i);
    leafy(G, c, r, n === 1 ? (L.leaf < 0.06 ? 260 : 90) : 18, 'small', L.leaf * (L.leaf < 0.06 ? 1.7 : 1.2) * (0.5 + 0.5 * g), i);
    const m = n === 1 ? 18 : 4;
    for (let k = 0; k < m; k++) {
      const b = (n === 1 ? k * 2.4 : a + (k - 1.5) * 0.95), y = n === 1 ? 0.8 - (k / m) * 1.2 : 0.62 - 0.25 * (k % 2), w = Math.sqrt(1 - y * y);
      G.tips.push({ p: new THREE.Vector3(c.x + Math.sin(b) * w * R, c.y + y * R, c.z + Math.cos(b) * w * R), ry: b, tilt: Math.acos(y) * 0.8 });
    }
  }
  G.tips.sort((a, b) => b.p.z + b.p.y * 0.5 - a.p.z - a.p.y * 0.5);
  // On écarte les fleurs trop voisines, pour qu'elles se répartissent sur tout le buisson.
  const keep: Tip[] = [], rest: Tip[] = [], gap = (G.look.fl?.size ?? 0.1) * 1.35;
  for (const t of G.tips) (keep.every((o) => o.p.distanceTo(t.p) > gap) ? keep : rest).push(t);
  G.tips.length = 0;
  G.tips.push(...keep);
}

function vine(G: Grower, L: Look & { form: 'vine' }): void {
  const { s, f } = G, H = L.h * (0.45 + 0.55 * f);
  // Un petit treillis de bois, et la liane qui l'enlace.
  for (const x of [-0.16, 0.16]) s.tube([new THREE.Vector3(x * 0.55, -0.03, -0.02), new THREE.Vector3(x * 1.25, H, -0.02)], 0.014, 0.012, 0xc79a62, 4);
  for (let k = 1; k <= 4; k++) { const y = (H * (k - 0.4)) / 4, w = 0.1 + 0.13 * (y / L.h); s.tube([new THREE.Vector3(-w - 0.03, y, -0.02), new THREE.Vector3(w + 0.03, y, -0.02)], 0.011, 0.011, 0xb98a55, 4); }
  for (const e of [0, Math.PI]) {
    const pts: THREE.Vector3[] = [], h = L.h * f;
    for (let k = 0; k <= 16; k++) { const t = k / 16, w = 0.08 + 0.15 * t; pts.push(new THREE.Vector3(Math.sin(t * 9 + e) * w, t * h, Math.cos(t * 9 + e) * 0.06 + 0.02)); }
    s.tube(pts, L.thick ? 0.02 : 0.012, 0.007, L.thick ? G.leaf : grad(0x7a6a4a, G.stem), 5);
    for (let k = 1; k <= 16; k++) {
      const g = clamp((f * 17 - k) / 4 + 0.2);
      if (g <= 0.1) continue;
      const p = pts[k], side = Math.sign(p.x || 1), ry = side * (0.5 + 1.1 * G.r(k, e ? 1 : 2)), z = L.leaf * g * (0.8 + 0.4 * G.r(k, 3));
      s.place(p.x, p.y, p.z, ry, 1.15, 0, 1, () => {
        if (L.blade) G.blade(L.blade, z * 0.85, G.paint(k));
        else s.leaf({ len: z, w: z * 0.55, shape: 'ovate', bend: 0.7 + G.sag, thick: L.thick ? 0.3 : 0.14, paint: G.paint(k), seg: 4 });
      });
      if (k > 3) G.tips.push({ p: p.clone().add(new THREE.Vector3(side * 0.05, 0.01, 0.09)), ry: side * 0.7 * G.r(k, 4), tilt: 0.9 });
    }
  }
  // Fleurs réparties du haut vers le bas, en alternant les côtés.
  const t = G.tips.sort((a, b) => b.p.y - a.p.y).slice(), n = G.look.fl?.n ?? 5, out: Tip[] = [];
  const step = Math.max(1, t.length / n);
  for (let k = 0; k < t.length && out.length < n; k += step) out.push(t[Math.floor(k)]);
  G.tips.length = 0;
  G.tips.push(...out);
}

function special(G: Grower, L: Look): void {
  const { s, f } = G;
  if (L.form === 'stones') {
    const spots = [[0, 0, 1], [0.19, 0.08, 0.8], [-0.16, 0.12, 0.85], [0.06, -0.19, 0.7], [-0.14, -0.13, 0.6]];
    spots.forEach(([x, z, k], i) => {
      const g = G.g(i, 5) * k;
      if (g < 0.1) return;
      const hue = [0xb7a98c, 0xa8a078, 0xc0a088, 0x98a088, 0xb89a90][i];
      for (const e of [-1, 1]) s.place(x * (0.5 + 0.5 * f), 0, z * (0.5 + 0.5 * f), i * 1.3, 0, e * -0.12, g, () => s.ball(e * 0.062, 0.05, 0, 0.066, 0.105, 0.1, (t) => new THREE.Color(t > 0.82 ? mix(hue, 0x6a5a4a, 0.55) : t > 0.6 ? shade(hue, 0.25) : mix(hue, G.leaf, 0.4)), 9));
      if (i < 3) G.tips.push({ p: new THREE.Vector3(x, 0.13 * g, z), ry: 0, tilt: 0.25 });
    });
  } else if (L.form === 'barrel') {
    const r = 0.13 + 0.2 * f, ribs = 13;
    s.ball(0, r * 0.82, 0, r, r * 0.95, r, grad(G.lo, G.hi), 12, (d) => 1 + 0.07 * Math.cos(Math.atan2(d.z, d.x) * ribs) * Math.sqrt(Math.max(0, 1 - d.y * d.y)));
    for (let i = 0; i < ribs; i++) for (let k = 0; k < 6; k++) {
      const a = (i / ribs) * TAU, th = 0.35 + k * 0.32, d = new THREE.Vector3(Math.cos(a) * Math.sin(th), Math.cos(th), Math.sin(a) * Math.sin(th));
      if (d.z < -0.45) continue;
      s.along(new THREE.Vector3(d.x * r * 1.04, r * 0.82 + d.y * r * 0.98, d.z * r * 1.04), d, i, () => { for (let j = 0; j < 3; j++) s.place(0, 0, 0, j * 2.1, 0.75, 0, 1, () => s.leaf({ len: 0.07 * (0.5 + 0.5 * f), w: 0.013, shape: 'spike', thick: 1, bend: 0.4, paint: 0xf6d870, seg: 2 })); });
    }
    s.ball(0, r * 1.7, 0, r * 0.4, r * 0.1, r * 0.4, 0xf2e2a0, 5);
    for (let i = 0; i < 8; i++) G.tips.push({ p: new THREE.Vector3(Math.sin(i * 0.8) * r * 0.42, r * 1.72, Math.cos(i * 0.8) * r * 0.42), ry: i * 0.8, tilt: 0.5 });
  } else if (L.form === 'pads') {
    const pad = (p: THREE.Vector3, ry: number, rz: number, k: number, depth: number, id: number) => {
      const g = clamp((f - depth * 0.24) / 0.3) * k;
      if (g < 0.12) return;
      s.place(p.x, p.y, p.z, ry, 0, rz, 1, () => {
        s.ball(0, 0.18 * g, 0, 0.145 * g, 0.2 * g, 0.045 * g, grad(G.lo, G.hi), 8);
        for (let i = 0; i < 9; i++) { const x = ((i % 3) - 1) * 0.075 * g, y = (0.08 + Math.floor(i / 3) * 0.1) * g; s.place(x, y, 0.04 * g, 0, 1.3, 0, 1, () => s.leaf({ len: 0.05 * g, w: 0.012, shape: 'spike', thick: 1, paint: 0xfdf2c0, seg: 2 })); }
        if (depth < 3) for (const e of depth === 0 ? [-1, 1] : id % 2 ? [-1, 1] : [1]) pad(new THREE.Vector3(e * 0.075 * g, 0.33 * g, 0), (G.r(id, e + 2) - 0.5) * 1.3, -e * (0.4 + 0.3 * G.r(id, e + 5)), k * 0.84, depth + 1, id * 2 + (e > 0 ? 1 : 0));
      });
    };
    pad(ORIGIN, 0.15, 0.05, 1.25, 0, 1);
    // Fleurs et fruits au sommet des raquettes hautes.
    for (const [x, y] of [[-0.3, 0.86], [-0.12, 0.98], [0.1, 0.93], [0.27, 0.84], [0.36, 0.68], [-0.38, 0.66]]) G.tips.push({ p: new THREE.Vector3(x, y * (0.4 + 0.6 * f), 0.03), ry: 0, tilt: 0.3 });
  } else if (L.form === 'flatstem') {
    for (let i = 0; i < 9; i++) {
      const g = G.g(i, 9);
      if (g < 0.08) continue;
      const ry = i * 2.4, len = (0.75 + 0.2 * G.r(i)) * g;
      s.place(0, 0, 0, ry, 0.25 + 0.5 * (i / 9), 0, 1, () => s.leaf({ len, w: 0.11, shape: 'strap', bend: 1.5 + G.r(i, 1), wave: 0.5, thick: 0.22, paint: G.paint(i, undefined, shade(G.hi, 0.25)), seg: 10 }));
    }
    G.tips.push({ p: new THREE.Vector3(0.16, 0.6 * f, 0.18), ry: 0.4, tilt: 0.9 }, { p: new THREE.Vector3(-0.22, 0.42 * f, 0.24), ry: -0.5, tilt: 1.0 });
  } else if (L.form === 'traps') {
    for (let i = 0; i < 11; i++) {
      const g = G.g(i, 11);
      if (g < 0.1) continue;
      const u = Math.sqrt((i + 0.5) / 11), ry = i * 2.4, len = (0.24 + 0.12 * G.r(i)) * g;
      s.place(0, 0, 0, ry, 0.25 + 0.8 * u, 0, 1, () => {
        s.leaf({ len, w: 0.075 * g, shape: 'spoon', bend: 0.25, paint: G.paint(i), seg: 4 });
        // Deux mâchoires rouges bordées de cils.
        s.place(0, len * 0.98, len * 0.1, Math.PI / 2, 0, 0, g, () => {
          for (const e of [-1, 1]) s.place(0, 0, 0, 0, 0, 0, 1, () => s.place(0, 0, 0, e > 0 ? 0 : Math.PI, 0.55, 0, 1, () => {
            s.place(0, 0.075, 0, 0, 0, 0, 1, () => s.blade(0.095, (a) => 0.72 + 0.2 * Math.abs(Math.sin(a)), (t, side) => new THREE.Color(side > 0.9 && t < 0.4 ? G.leaf : t > 0.9 ? G.hi : 0xe0405a), 12, -0.35, 0.08));
            for (let k = 0; k < 6; k++) { const a = -1.15 + k * 0.46; s.place(Math.sin(a) * 0.08, 0.075 + Math.cos(a) * 0.075, -0.03, 0, -0.5, -a, 1, () => s.leaf({ len: 0.07, w: 0.012, shape: 'spike', thick: 1, bend: -0.5, paint: G.hi, seg: 2 })); }
          }));
        });
      });
    }
  } else if (L.form === 'pitchers') {
    const red = G.sp.flower, veins: Paint = (t) => new THREE.Color(mix(G.leaf, red, clamp(t * 1.3 - 0.35)));
    const n = L.kind === 'squat' ? 11 : L.kind === 'hang' ? 7 : 8;
    for (let i = 0; i < n; i++) {
      const g = G.g(i, n);
      if (g < 0.1) continue;
      const u = Math.sqrt((i + 0.5) / n), ry = i * 2.4 + 0.5;
      if (L.kind === 'hang') {
        // Népenthès : une longue feuille, une vrille, et l'urne qui pend au bout.
        const len = 0.42 * g, lean = 0.3 + 0.75 * u;
        s.place(0, 0.22 * f * (1 - u), 0, ry, lean, 0, 1, () => s.leaf({ len, w: 0.12 * g, shape: 'lance', bend: 0.7, paint: G.paint(i, undefined, shade(G.hi, 0.3)), seg: 6 }));
        const a = lean + 0.35, tx = Math.sin(a) * len, ty = 0.22 * f * (1 - u) + Math.cos(a) * len;
        const at = (r: number, y: number) => new THREE.Vector3(Math.sin(ry) * r, y, Math.cos(ry) * r);
        s.tube([at(tx, ty), at(tx + 0.09 * g, ty - 0.02), at(tx + 0.1 * g, ty - 0.12 * g)], 0.007, 0.006, G.stem, 4);
        if (g > 0.35) s.place(at(tx + 0.1 * g, 0).x, ty - 0.33 * g, at(tx + 0.1 * g, 0).z, ry, 0, 0, g, () => {
          s.lathe([[0, 0], [0.055, 0.02], [0.078, 0.09], [0.055, 0.17], [0.06, 0.21], [0.078, 0.225], [0.05, 0.215], [0, 0.17]], (t) => new THREE.Color(t > 0.65 && t < 0.9 ? shade(red, -0.3) : mix(G.leaf, red, clamp(t * 1.4))), 9);
          s.place(0, 0.22, -0.05, 0, 0.75, 0, 1, () => s.leaf({ len: 0.13, w: 0.11, shape: 'spoon', bend: 0.4, paint: grad(red, G.hi), seg: 4 }));
        });
      } else {
        const horn = L.kind === 'horn', squat = L.kind === 'squat', h = (squat ? 0.2 : horn ? 0.46 : 0.5) * g * (1.1 - 0.35 * u + 0.15 * G.r(i)), R = (squat ? 0.085 : 0.075) * (0.5 + 0.5 * g);
        s.place(Math.sin(ry) * (squat ? 0.24 : 0.1) * u, 0, Math.cos(ry) * (squat ? 0.24 : 0.1) * u, ry, squat ? 0.15 : 0.12 + 0.35 * u, 0, 1, () => {
          const prof: [number, number][] = squat ? [[0, 0], [R * 0.8, 0.02], [R * 1.05, h * 0.45], [R * 0.75, h * 0.9], [R * 0.95, h], [R * 0.6, h * 0.95], [0, h * 0.5]]
            : horn ? [[0, 0], [R * 0.35, 0.02], [R * 0.6, h * 0.5], [R * 0.55, h * 0.7], [R * 1.25, h], [R * 1.1, h * 0.98], [0, h * 0.6]]
              : [[0, 0], [R * 0.3, 0.02], [R * 0.75, h * 0.6], [R, h * 0.92], [R * 1.18, h], [R * 0.8, h * 0.95], [0, h * 0.7]];
          s.lathe(prof, veins, 10);
          if (squat) for (let k = 0; k < 9; k++) s.place(Math.sin(k * 0.7) * R * 0.92, h, Math.cos(k * 0.7) * R * 0.92, k * 0.7, 2.4, 0, 1, () => s.leaf({ len: 0.035, w: 0.02, paint: shade(red, -0.15), shape: 'spike', seg: 2, thick: 0.8 }));
          s.place(0, h * 0.97, -R * 0.85, 0, squat ? 0.9 : horn ? 0.25 : 0.35, 0, 1, () => s.leaf({ len: horn ? 0.1 * g : (squat ? 0.17 : 0.2) * g, w: horn ? 0.05 * g : (squat ? 0.16 : 0.2) * g, shape: 'spoon', bend: horn ? 0.9 : 0.5, wave: 0.12, paint: grad(red, mix(red, G.hi, 0.4), shade(red, -0.25)), seg: 5, fold: -0.2 }));
        });
      }
    }
  } else if (L.form === 'bladder') {
    for (let i = 0; i < 46; i++) {
      const g = G.g(i, 46);
      if (g < 0.1) continue;
      const a = i * 2.4, r = 0.3 * Math.sqrt(i / 46) * (0.5 + 0.5 * f);
      s.place(Math.sin(a) * r, 0, Math.cos(a) * r, a, 0.35 + 0.4 * G.r(i), 0, 1, () => s.leaf({ len: 0.13 * g, w: 0.075 * g, shape: 'spoon', paint: G.paint(i), seg: 3 }));
    }
  }
}

function bloomAll(G: Grower): void {
  const fl = G.look.fl, { s, q } = G;
  if (!fl || q <= 0) return;
  const color = G.sp.flower, heart = fl.heart ?? shade(color, 0.4);
  const draw = (p: THREE.Vector3, ry: number, tilt: number, size: number, i: number) => {
    // Fleur tournée vers le jardinier : on mélange son cap avec celui du regard.
    const face = fl.face;
    const d = new THREE.Vector3(Math.sin(tilt) * Math.sin(ry), Math.cos(tilt), Math.sin(tilt) * Math.cos(ry));
    if (face) d.multiplyScalar(0.55).add(new THREE.Vector3(0, Math.cos(face), Math.sin(face)));
    const e = Math.atan2(d.x, d.z), t = Math.atan2(Math.hypot(d.x, d.z), d.y), hang = fl.kind === 'berry' || fl.kind === 'bells' || fl.kind === 'bell' || fl.kind === 'jade' || fl.kind === 'fuchsia';
    // L'oiseau de paradis se montre de profil : son bec part sur le côté.
    if (fl.kind === 'bird') { s.place(p.x, p.y, p.z, i % 2 ? -1.25 : 1.25, 0.08, 0, 1, () => drawFlower(s, 'bird', size, color, heart, q, 0)); return; }
    s.place(p.x, p.y, p.z, hang ? ry : e, hang ? 0 : t, 0, 1, () => {
      // La fleur garde toujours son bas en bas, quel que soit son cap.
      s.place(0, 0, 0, hang ? 0 : t > 0.35 ? 0 : G.r(i, 21) * 6, 0, 0, 1, () => drawFlower(s, fl.kind, size * (0.88 + 0.24 * G.r(i, 20)), color, heart, q, G.r(i, 22)));
    });
  };
  if (fl.scape) {
    const c = fl.scape, col = c.color ?? G.stem;
    for (let i = 0; i < c.n; i++) {
      const ry = c.n === 1 ? 0.5 : i * 2.39996 + 0.3, u = c.n === 1 ? 1 : Math.sqrt((i + 0.5) / c.n);
      const from = G.look.form === 'rosette' && G.look.clones && G.tips.length ? G.tips[i % G.tips.length].p : G.look.form === 'rosette' && G.look.stalk ? G.tips[0].p : ORIGIN;
      const h = c.h * (q < 1 ? 0.45 + 0.35 * q : 1) * (1.02 - 0.16 * G.r(i, 30)) - (from.y > 0.1 ? from.y * 0.6 : 0);
      const st = G.arc(from, ry, (c.lean ?? 0.06) * u, c.curve ?? 0.15, h, c.r ?? 0.012, (c.r ?? 0.012) * 0.7, col, 7, 5);
      if (c.along) for (let k = 0; k < c.along; k++) {
        const t = 1 - (k / c.along) * 0.62, a = st.at(t), side = k % 2 ? 1 : -1;
        // Les clochettes pendent d'un seul côté de la hampe, attachées à elle.
        if (fl.kind === 'bell') { draw(a.p, ry + side * 0.45, 0, fl.size * (1 - 0.35 * (1 - k / c.along)), i * 20 + k); continue; }
        draw(a.p.clone().add(new THREE.Vector3(Math.cos(ry) * side * fl.size * 0.5, 0, -Math.sin(ry) * side * fl.size * 0.5 + fl.size * 0.3)), side * 0.5, 1.25, fl.size * (k === 0 ? 0.7 : 1), i * 20 + k);
      } else { const a = st.at(1); draw(a.p, ry, a.tilt, fl.size, i); }
    }
    return;
  }
  const n = Math.min(fl.n ?? 6, G.tips.length);
  for (let i = 0; i < n; i++) { const t = G.tips[i]; draw(t.p, t.ry, t.tilt, fl.size, i); }
}

/** Couleur des feuilles et des fleurs de chaque variante : pourpre, albinos et cristal changent aussi la fleur. */
const VAR_LEAF: [number, number][] = [[0, 0], [0xf4f2cf, 0.5], [0xf2b92e, 0.85], [0x6a2a5a, 0.55], [0xe8f0e0, 0.6], [0, 0], [0x9fe0ff, 0.7]];
const VAR_FLOWER: Record<number, number> = { 3: 0x8a2ab0, 4: 0xffffff, 6: 0xd8f6ff };

/**
 * Construit le modèle d'une plante. `stage` va de 0 (graine) à 4 (floraison) et peut être fractionnaire :
 * la plante grandit alors en continu. `health` de 0 à 1.
 */
export function buildPlant(sp: Species, stage: number, health: number, variant = 0): THREE.Group {
  if (VAR_FLOWER[variant]) sp = { ...sp, flower: VAR_FLOWER[variant] };
  const g = new THREE.Group();
  const vl = VAR_LEAF[variant];
  const leaf = mix(vl && vl[1] ? mix(sp.leaf, vl[0], vl[1]) : sp.leaf, 0xc9a94e, (1 - health) * 0.7);
  if (stage < 1) {
    // Une graine qui lève : une crosse pâle, puis deux cotylédons.
    const s = new Sculpt(), h = 0.04 + 0.12 * stage, green = mix(0xa8d46a, leaf, 0.3);
    s.tube([new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0.01, h * 0.6, 0), new THREE.Vector3(0, h, 0.01)], 0.014, 0.011, 0xcfe6a0, 5);
    if (stage < 0.35) s.ball(0, h, 0.012, 0.03, 0.036, 0.03, grad(0x8a6242, 0xb98a5a), 5);
    else for (const e of [-1, 1]) s.place(0, h, 0.01, e * 1.57, 1.25 - 0.4 * stage, 0, 1, () => s.leaf({ len: 0.05 + 0.07 * stage, w: 0.04 + 0.045 * stage, shape: 'spoon', bend: 0.4, paint: grad(green, shade(green, 0.25)), seg: 4 }));
    g.add(s.mesh());
  } else {
    const L = LOOKS[sp.id] ?? SPARE, f = Math.min(1, 0.22 + 0.27 * (Math.min(4, stage) - 1)), q = stage >= 4 ? 1 : stage >= 3 ? 0.05 + 0.9 * (stage - 3) : 0;
    const G = new Grower(sp, L, f, q, leaf, hash(sp.id), health);
    switch (L.form) {
      case 'rosette': rosette(G, L); break;
      case 'stems': stems(G, L); break;
      case 'fern': fern(G, L); break;
      case 'antler': antler(G, L); break;
      case 'strap': strap(G, L); break;
      case 'blades': blades(G, L); break;
      case 'tree': tree(G, L); break;
      case 'conifer': conifer(G, L); break;
      case 'shrub': shrub(G, L); break;
      case 'vine': vine(G, L); break;
      default: special(G, L);
    }
    bloomAll(G);
    g.add(G.s.mesh());
  }
  g.scale.setScalar((variant === 5 && stage >= 2 ? 1.62 : 1.25) * (stage >= 1 ? (LOOKS[sp.id]?.k ?? 1) * lerp(0.42, 1, clamp((stage - 1) / 1.6)) : 1));
  return g;
}

const DOT = new THREE.IcosahedronGeometry(1, 1);

/** `pat` : 0 uni, 1 bandes, 2 pois (dans la couleur du rebord). */
export function buildPot(color = 0xc9714a, rimColor = 0xd9825a, pat = 0): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.42, 20), soft(color));
  body.position.y = 0.21;
  body.castShadow = true;
  body.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.09, 20), soft(rimColor));
  rim.position.y = 0.43;
  rim.castShadow = true;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 18), mat(0x4a3526));
  soil.position.y = 0.47;
  soil.receiveShadow = true;
  soil.userData.soil = true;
  g.add(body, rim, soil);
  if (pat === 1) {
    for (const [y, r] of [[0.14, 0.305], [0.27, 0.338]]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.012, r - 0.005, 0.05, 20), soft(rimColor));
      band.position.y = y;
      g.add(band);
    }
  } else if (pat === 2) {
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const y = k % 2 ? 0.15 : 0.29;
      const r = 0.26 + (y / 0.42) * 0.1 + 0.005;
      const dot = new THREE.Mesh(DOT, soft(rimColor));
      dot.scale.set(0.035, 0.035, 0.035);
      dot.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      g.add(dot);
    }
  }
  return g;
}
export const POT_TOP = 0.485;
