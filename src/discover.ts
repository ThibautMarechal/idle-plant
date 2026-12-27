/** Les coins de la serre, dans l'ordre où on les découvre. `deg` : où tourner la vue pour les montrer. Sans texte, l'objectif suffit. */
import type { Feature } from './journey';

export const DISCOVER: { id: Feature; title: string; icon: string; text: string; deg?: number }[] = [
  { id: 'almanac', title: 'Le carnet', icon: '📖', text: 'Il t\'attendait sur la table. Chaque plante y a sa page : observe-la à la loupe pour la remplir.', deg: 45 },
  { id: 'trek', title: 'La porte du dehors', icon: '🥾', text: 'Des plantes sans étiquette poussent dehors. Reconnais-les avec ton carnet, et elles sont à toi.', deg: 135 },
  { id: 'market', title: 'L\'étal', icon: '💐', text: 'Des clients te décrivent la plante qu\'ils cherchent. À toi de deviner laquelle.', deg: 225 },
  { id: 'atelier', title: 'L\'atelier', icon: '🏺', text: 'De l\'argile s\'accumule toute seule. Tourne tes propres pots, puis peins-les.', deg: 45 },
  { id: 'shop', title: 'La boutique', icon: '🛒', text: 'Des graines, du matériel, et de quoi agrandir la serre.', deg: 225 },
  { id: 'zones', title: 'De la place', icon: '🔒', text: 'Deux coins de la serre sont encore encombrés. Aménage-les : chacun a son climat.', deg: 0 },
  { id: 'orders', title: 'Les commandes', icon: '📦', text: 'Des habitués te demandent des plantes. Sers-les bien : ils ont des choses à raconter.' },
  { id: 'season', title: 'Les saisons', icon: '📅', text: 'Elles changent toutes les vingt minutes, et chacune favorise deux familles.' },
  { id: 'vitrine', title: 'La vitrine', icon: '🏛️', text: 'Expose tes plus belles plantes : les visiteurs laissent des pièces, même en ton absence.', deg: 315 },
  { id: 'jardin', title: 'Le jardin', icon: '🌳', text: 'Derrière la porte, trois emplacements en plein air. Leur climat suit les saisons.', deg: 135 },
  { id: 'water', title: 'L\'arrosage', icon: '💧', text: 'Trop de pots à arroser ? Un goutte-à-goutte s\'en charge.', deg: 90 },
  { id: 'cave', title: 'La trappe', icon: '🌰', text: 'Sous la serre, un vieux meuble de cent dix tiroirs. Chacun attend sa graine, à réveiller comme dans la nature.', deg: 315 },
];
