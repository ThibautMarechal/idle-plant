/**
 * Ce qui s'est passé pendant l'absence : à chaque retour une petite chose différente, tirée de la vie des plantes.
 * Les cadeaux sont fixes et gratuits. Aucune image ici.
 */
import { BOTANY } from './botany';
import { SPECIES, SPECIES_BY_ID, ZONES } from './data';
import { known, suspects } from './knowledge';
import { SEEDS } from './seeds';
import * as sim from './sim';
import type { State } from './sim';

/** `riddle` : un morceau de plante à reconnaître de mémoire. Les autres se lisent, le cadeau est déjà rangé. */
export interface Visit { kind: 'vent' | 'abeille' | 'riddle' | 'mot'; /** Titre du feuillet. */ title?: string; text: string; id?: string; part?: 'feuille' | 'fleur'; ids?: string[] }
type Rng = () => number;
const any = <T>(list: T[], rng: Rng): T | undefined => list[Math.floor(rng() * list.length)];

const LEAF = ['Un enfant du village a glissé une feuille sous la porte. Il voudrait savoir de quelle plante elle vient.', 'Basile a trouvé une feuille collée à la vitre du phare. Il parie que tu sauras la nommer.', 'Une feuille est tombée du carnet de Mélisse. L\'encre du nom s\'est effacée.'];
const BLOOM = ['Une fleur séchée dépasse d\'une enveloppe sans nom. Laquelle de tes plantes est-ce ?', 'Odile veut peindre cette fleur sur un vase. Encore faut-il écrire le bon nom dessous.', 'Ama a dessiné une fleur vue du ballon. Tu la connais, elle en est sûre.'];
const SPORE = ['Une fronde séchée dépasse d\'une enveloppe, le dessous tourné vers toi. De quelle fougère vient-elle ?', 'Odile a pressé une fronde dans l\'argile. Ses spores ont laissé leur marque.', 'Basile a secoué une fronde sur du papier. À qui sont ces spores ?'];
/** Les feuillets perdus de Mélisse : un par nuit, dans l'ordre, jusqu'à celui où elle s'en va. Tout ce qu'ils disent des plantes est vrai. */
export const NOTES = [
  'La brume a pris la forêt cette nuit, sans un bruit. Ce matin, les graines que j\'y avais semées dormaient encore. Aucune n\'était morte.',
  'Semé de la lavande au bord de la brume : rien. Puis j\'ai fait un feu de branches à côté. Elle a levé. La fumée réveille ce que la brume endort.',
  'Jeune, le tournesol suit le soleil. Une fois ouvert, il ne regarde plus que l\'est. Moi, je ne regarde plus que le nord : il y a une lampe, là-haut.',
  'Une feuille de l\'arbre de jade est tombée dans la poussière. Elle a fait des racines toute seule. On peut donc repartir de très peu.',
  'L\'hellébore a fleuri dans la neige. Les fourmis emporteront ses graines, une par une. Les plus petites jambes vont parfois le plus loin.',
  'Ama a vu une cabane au-dessus des nuages. Rien n\'y pousse, dit-elle, sauf la joubarbe, sur les pierres nues. Si elle y arrive, pourquoi pas moi ?',
  'Mon sac est prêt : un couteau, douze sachets, du thé. La loupe, je la laisse sur la table. Quelqu\'un en aura besoin.',
  'L\'agave attend des années, fleurit une seule fois, puis laisse la place à ses rejets. J\'aimerais partir comme elle : en laissant quelque chose qui pousse.',
  'J\'ai fermé la serre sans tourner la clé. La porte coince un peu. Il faut pousser avec l\'épaule, et ne pas se décourager.',
  'Dernier feuillet. Si tu lis ceci, c\'est que tu reviens chaque matin. C\'est tout le métier. Maintenant, cherche ma lampe.',
];
function note(s: State): Visit | null {
  const n = s.notes ?? 0;
  if (n >= NOTES.length) return null;
  s.notes = n + 1;
  return { kind: 'mot', title: `Feuillet de Mélisse, ${n + 1} sur ${NOTES.length}`, text: NOTES[n] };
}
/** Une plante du carnet, dont on ne montre que la feuille ou la fleur, et deux autres noms. */
function riddle(s: State, part: 'feuille' | 'fleur', rng: Rng): Visit | null {
  const all = SPECIES.filter((sp) => known(s, sp.id, part)).map((sp) => sp.id), id = any(all.length > 1 ? all.filter((x) => x !== s.asked) : all, rng);
  if (!id) return null;
  s.asked = id;
  const spore = part === 'fleur' && BOTANY[id].flower[0] === 'spores';
  return { kind: 'riddle', id, part, ids: suspects(id, rng, s), text: (spore ? SPORE : part === 'feuille' ? LEAF : BLOOM)[(s.returns ?? 0) % 3] };
}
/** Le vent, un merle ou une poussière de spores : la graine arrive comme elle voyage dans la nature. */
function drift(s: State, rng: Rng): Visit | null {
  const id = any(SPECIES.filter((sp) => !sp.home && sp.rarity === 'commun' && !s.disc[sp.id]?.bloomed && !(s.seeds[sp.id] > 0) && sim.sizeOf(sp) === 1 && ZONES.some((z, k) => s.zonesOpen[k] && sim.fitOf(sp, sim.zoneClimate(s, z)) >= 1)).map((sp) => sp.id), rng);
  if (!id) return null;
  const sp = SPECIES_BY_ID[id], shape = SEEDS[id].shape;
  s.seeds[id] = (s.seeds[id] ?? 0) + 1;
  sim.discOf(s, id).seen = true;
  const how = ['aile', 'helice', 'aigrette', 'poudre'].includes(shape) ? 'Le vent est entré par la lucarne. Il a laissé une graine légère' : shape === 'spore' ? 'Une fine poussière brune s\'est posée sur la table : des spores' : shape === 'arille' ? 'Un merle a mangé un fruit sur le toit. Il en a rendu la graine' : ['bouture', 'rejet', 'racine', 'bulbe'].includes(shape) ? 'Odile a posé un petit éclat de plante devant la porte' : 'Une mésange a oublié une graine sur le rebord';
  return { kind: 'vent', id, text: `${how} : ${sp.name}. Elle se plaira dans ta serre.` };
}
/** Une fleur ouverte a reçu une visite. Chacun ses visiteurs : ni les fougères, ni les conifères, ni les fleurs du vent n'en ont. */
function bee(s: State, rng: Rng): Visit | null {
  const open = s.slots.flatMap((sl) => (sl.plant && sl.plant.prog >= 1 ? [sl.plant.sp] : [])).filter((id) => ['levres', 'capitule', 'etoile', 'griffe', 'trompette', 'coupe', 'cloche'].includes(BOTANY[id].flower[0]));
  const id = any(open, rng);
  if (!id) return null;
  s.seeds[id] = (s.seeds[id] ?? 0) + 2;
  return { kind: 'abeille', id, text: `Des insectes sont passés par la lucarne et ont visité cette fleur. Leur pollen a donné deux graines : ${SPECIES_BY_ID[id].name}.` };
}

/** À appeler une fois au retour, `away` en secondes. Rend l'événement du jour, cadeau déjà donné, ou null. */
export function visit(s: State, away: number, rng: Rng = Math.random): Visit | null {
  if (away < 3600 || sim.collection(s).bloomed < 3) return null;
  // Une vraie nuit apporte d'abord un feuillet ; une nuit sur trois, la vie des plantes reprend la main.
  if (away >= 8 * 3600 && ((s.notes ?? 0) === 0 || (s.returns ?? 0) % 3 !== 2)) { const w = note(s); if (w) { s.returns = (s.returns ?? 0) + 1; return w; } }
  const n = (s.returns = (s.returns ?? 0) + 1), turn = [() => drift(s, rng), () => riddle(s, 'feuille', rng), () => bee(s, rng), () => riddle(s, 'fleur', rng)];
  for (let k = 0; k < turn.length; k++) { const v = turn[(n - 1 + k) % turn.length](); if (v) return v; }
  return null;
}
/** Une vraie nuit d'absence rapporte plus qu'une pause : un sachet de plus, au-delà du plafond. */
export function night(s: State, away: number): boolean {
  if (away < 8 * 3600) return false;
  s.packets++;
  return true;
}
/** Ce que paie une plante reconnue de mémoire. */
export const RIDDLE_COINS = 60;
