/** Les coins de la serre, dans l'ordre où on les découvre. `deg` : où tourner la vue pour les montrer. Sans texte, l'objectif suffit. */
import type { Feature } from './journey';

export const DISCOVER: { id: Feature; title: string; icon: string; text: string; deg?: number }[] = [
  { id: 'market', title: 'Le marché', icon: '📈', text: 'Vends tes fleurs quand leur cours monte, ou range-les en réserve en attendant mieux.', deg: 225 },
  { id: 'trek', title: 'La porte du dehors', icon: '🥾', text: 'Pars à pied cueillir des plantes sauvages. Et cherche la clairière que la brume a endormie.', deg: 135 },
  { id: 'almanac', title: 'Le carnet', icon: '📖', text: 'Chaque espèce fleurie y gagne sa page. Le carnet de Mélisse est glissé dedans.', deg: 45 },
  { id: 'atelier', title: 'L\'atelier', icon: '🏺', text: 'De l\'argile s\'accumule toute seule. Tourne tes propres pots, puis peins-les.', deg: 45 },
  { id: 'shop', title: 'La boutique', icon: '🛒', text: 'Des graines, du matériel, et de quoi agrandir la serre.', deg: 225 },
  { id: 'zones', title: 'De la place', icon: '🔒', text: 'Deux coins de la serre sont encore encombrés. Aménage-les : chacun a son climat.', deg: 0 },
  { id: 'orders', title: 'Les commandes', icon: '📦', text: 'Des habitués te demandent des plantes. Sers-les bien : ils ont des choses à raconter.' },
  { id: 'season', title: 'Les saisons', icon: '📅', text: 'Elles changent toutes les vingt minutes. Chacune favorise deux familles et lance un concours.' },
  { id: 'vitrine', title: 'La vitrine', icon: '🏛️', text: 'Expose tes plus belles plantes : les visiteurs laissent des pièces, même en ton absence.', deg: 315 },
  { id: 'jardin', title: 'Le jardin', icon: '🌳', text: 'Derrière la porte, trois emplacements en plein air. Leur climat suit les saisons.', deg: 135 },
  { id: 'water', title: 'L\'arrosage', icon: '💧', text: 'Trop de pots à arroser ? Une cuve et un goutte-à-goutte s\'en chargent.', deg: 90 },
  { id: 'cave', title: 'La trappe', icon: '🌰', text: 'Sous la serre, une vieille cave et un meuble de cent dix tiroirs. Chacun attend sa graine. Un bac de terreau servira aux champignons.', deg: 315 },
];
