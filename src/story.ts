/**
 * L'histoire du jeu : la brume a endormi la planète, et le carnet de Mélisse, la grainière d'avant, raconte comment la réveiller.
 * Ici, uniquement le texte, les plans de chaque case et ce que demande chaque clairière. Les règles sont dans `journey.ts`,
 * le dessin des planches dans `comic.ts`.
 */
import type { Family } from './data';

export type Who = 'jardinier' | 'melisse' | 'ama' | 'basile' | 'odile';
export const PEOPLE: Record<Who, { name: string; role: string }> = {
  jardinier: { name: 'Toi', role: 'Grainier de la verrière' },
  melisse: { name: 'Mélisse', role: 'La grainière d\'avant' },
  ama: { name: 'Ama', role: 'Aérostière' },
  basile: { name: 'Basile', role: 'Gardien de phare' },
  odile: { name: 'Odile', role: 'Potière des dunes' },
};

/** Décors des cases : chaque nom est monté par `comic.ts`. */
export type Stage = 'planete' | 'serre' | 'foret' | 'marais' | 'dunes' | 'jungle' | 'mangrove' | 'volcan' | 'taiga' | 'toundra' | 'cimes';
export interface Actor { who: Who; x: number; z: number; turn?: number; pose?: 'marche' | 'porte' | 'salue' | 'assis'; lamp?: boolean }
export interface Panel {
  /** Largeur dans la planche : 2 occupe toute la ligne. */
  w: 1 | 2;
  set: Stage;
  cast?: Actor[];
  /** Plantes posées au sol : espèce, x, z, taille. */
  plants?: [string, number, number, number][];
  extra?: ('ballon' | 'phare' | 'four' | 'cabane' | 'the' | 'barque' | 'pas' | 'fete')[];
  /** Épaisseur de la brume, 0 à 1. */
  fog?: number;
  night?: boolean;
  /** Cadrage : distance, hauteur, angle (degrés), hauteur visée. */
  cam?: [number, number, number, number];
  cap?: string;
  say?: [Who, string];
  /** Texte manuscrit du carnet. */
  note?: string;
}
export interface Page { id: string; title: string; panels: Panel[] }

export const PROLOGUE: Page = {
  id: 'prologue', title: 'La brume',
  panels: [
    { w: 2, set: 'planete', night: true, fog: 0.5, cap: 'Sur une toute petite planète, il y avait une serre. On y voyait de la lumière toutes les nuits.' },
    { w: 1, set: 'foret', night: true, fog: 0.9, cam: [6, 1.6, 10, 1.1], cap: 'Un soir, la brume est montée. Là où elle passait, tout s\'endormait.' },
    { w: 1, set: 'foret', night: true, fog: 0.6, cast: [{ who: 'melisse', x: 0.2, z: 0, turn: 160, pose: 'marche', lamp: true }], cam: [3.9, 1.3, -8, 0.8], cap: 'Mélisse, la grainière, est partie voir jusqu\'où elle allait.' },
    { w: 2, set: 'serre', cast: [{ who: 'jardinier', x: -0.75, z: 0, turn: 25 }], cam: [3.3, 1.7, 0, 1.0], note: '« Si tu lis ceci, la verrière est à toi. Commence par ce qui pousse tout seul. »  Mélisse' },
  ],
};

/** Une planche par région, dans l'ordre de BIOMES : on la trouve en ravivant la clairière. */
export const PAGES: Page[] = [
  { id: 'foret', title: 'La clairière', panels: [
    { w: 2, set: 'foret', fog: 0.25, cast: [{ who: 'jardinier', x: -0.5, z: 0.1, turn: 40, pose: 'salue' }], plants: [['pensee', 0.7, 0.3, 1.2], ['basilic', 1.3, -0.3, 1.1], ['souci', -1.5, 0.4, 1.2], ['cosmos', 0.4, -0.8, 1.3]], cap: 'La brume recule d\'un pas. Dessous, la terre était encore tiède.' },
    { w: 1, set: 'foret', cast: [{ who: 'melisse', x: 0, z: 0, turn: 30, pose: 'porte' }], plants: [['menthe', 0.95, 0.35, 1]], cam: [3.2, 1.2, 12, 0.75], note: 'Page 1. La brume n\'est pas méchante. Elle s\'installe là où plus personne ne plante.' },
    { w: 1, set: 'marais', night: true, fog: 0.5, extra: ['phare'], cam: [8, 2, 0, 1.6], note: 'Derrière les sapins, j\'ai vu une lumière tourner. J\'irai demain.' },
  ] },
  { id: 'marais', title: 'Le gardien du phare', panels: [
    { w: 2, set: 'marais', fog: 0.25, extra: ['phare'], cast: [{ who: 'basile', x: -0.9, z: 0, turn: 35 }, { who: 'jardinier', x: 0.9, z: 0.2, turn: -50 }], say: ['basile', 'Il y a de la lumière dans ta serre ? Alors j\'ai rallumé la mienne.'] },
    { w: 1, set: 'marais', night: true, extra: ['barque'], cast: [{ who: 'melisse', x: -0.55, z: 0.1, turn: 50, lamp: true }, { who: 'basile', x: 0.6, z: 0, turn: -40 }], cam: [4.2, 1.4, 0, 0.9], note: 'Page 2. Basile dit que la brume aime le silence. Alors nous avons chanté, très mal.' },
    { w: 1, set: 'dunes', cast: [{ who: 'melisse', x: 0.1, z: 0, turn: 170, pose: 'marche' }], cam: [5, 1.8, 6, 0.9], note: 'Au bout de l\'eau, le sable. J\'ai rempli ma gourde et j\'ai continué.' },
  ] },
  { id: 'dunes', title: 'Le pot sans fond', panels: [
    { w: 2, set: 'dunes', extra: ['four'], cast: [{ who: 'odile', x: -0.6, z: 0.1, turn: 30, pose: 'salue' }, { who: 'jardinier', x: 1.0, z: 0.2, turn: -45 }], say: ['odile', 'Toi aussi, tu perces tes pots par le fond ? On va s\'entendre.'] },
    { w: 1, set: 'dunes', extra: ['four'], cast: [{ who: 'melisse', x: 0.6, z: 0.2, turn: -30, pose: 'porte' }], plants: [['echeveria', -0.6, 0.6, 1.3]], cam: [3.6, 1.3, -10, 0.8], note: 'Page 3. Odile m\'a tourné un pot sans fond, pour les plantes qui veulent voyager.' },
    { w: 1, set: 'dunes', extra: ['ballon'], cast: [{ who: 'ama', x: -0.5, z: 0.4, turn: 20 }], cam: [7.5, 1.7, 8, 2.1], say: ['ama', 'Mon ballon passe l\'océan. Trouve-moi 25 espèces à livrer, et on part.'] },
  ] },
  { id: 'jungle', title: 'Trop de vert', panels: [
    { w: 2, set: 'jungle', extra: ['ballon'], cast: [{ who: 'ama', x: -0.9, z: 0.5, turn: 30, pose: 'salue' }, { who: 'jardinier', x: 0.7, z: 0.6, turn: -30 }], cam: [6.4, 1.8, 0, 1.5], say: ['ama', 'En bas, c\'est tellement vert que la brume s\'y perd !'] },
    { w: 1, set: 'jungle', plants: [['monstera', -0.8, 0.4, 1.8], ['alocasia', 0.9, 0.1, 2], ['boston', 0.1, 0.9, 1.5]], cast: [{ who: 'melisse', x: 0.1, z: -0.4, turn: 0 }], cam: [4, 1.3, 0, 0.8], note: 'Page 4. Ici, les plantes poussent les unes sur les autres. Personne ne les a jamais rangées. C\'est très bien ainsi.' },
    { w: 1, set: 'jungle', night: true, fog: 0.2, plants: [['alocasia', -0.2, 0.2, 3.2]], cast: [{ who: 'melisse', x: 0.35, z: 0.65, turn: -30, pose: 'assis', lamp: true }], cam: [4, 1.2, 0, 0.7], note: 'J\'ai dormi sous une feuille. Il a plu. Je ne l\'ai su qu\'au matin.' },
  ] },
  { id: 'mangrove', title: 'Dans la brume', panels: [
    { w: 2, set: 'mangrove', fog: 1, cast: [{ who: 'melisse', x: 0, z: 0, turn: 20, lamp: true }], cam: [4.4, 1.4, 0, 0.9], note: 'Page 5. Aujourd\'hui je suis entrée dedans, exprès. Elle est fraîche. Elle sent la mousse.' },
    { w: 1, set: 'mangrove', fog: 0.8, plants: [['lotus', -0.4, 0.2, 1.6], ['jacinthe', 0.7, 0.4, 1.4]], cam: [3, 1.3, 0, 0.4], note: 'Partout, des graines endormies. La brume ne vole pas les plantes. Elle les garde.' },
    { w: 1, set: 'mangrove', fog: 0.3, cast: [{ who: 'jardinier', x: 0, z: 0, turn: 10 }], cam: [2.7, 1.3, 0, 0.95], say: ['jardinier', 'Elle les garde… pour qui ?'] },
  ] },
  { id: 'volcan', title: 'Sur le noir', panels: [
    { w: 2, set: 'volcan', cast: [{ who: 'melisse', x: 0.6, z: 0.3, turn: 190, pose: 'marche' }], extra: ['pas'], cam: [6, 1.8, 0, 1.4], note: 'Page 6. Trois jours de marche sur du noir. Et puis une fleur.' },
    { w: 1, set: 'volcan', plants: [['protea', 0.6, 0.4, 1.7]], cast: [{ who: 'melisse', x: -0.4, z: 0.2, turn: 45, pose: 'assis' }], cam: [3.3, 1.1, 0, 0.6], note: 'Mes genoux n\'aiment plus les volcans. Je continue, plus lentement.' },
    { w: 1, set: 'serre', cast: [{ who: 'basile', x: -0.8, z: 0, turn: 20 }, { who: 'odile', x: 0.05, z: 0.1, turn: 0 }, { who: 'ama', x: 0.85, z: 0, turn: -20 }], cam: [3.7, 1.8, 0, 1.15], say: ['odile', 'Elle est partie au nord. Elle n\'a pas dit adieu, elle a dit à bientôt.'] },
  ] },
  { id: 'taiga', title: 'Des pas dans la neige', panels: [
    { w: 2, set: 'taiga', fog: 0.3, extra: ['pas'], cast: [{ who: 'melisse', x: 0.2, z: -1.4, turn: 180, pose: 'marche' }], cam: [6, 2, 0, 0.9], note: 'Page 7. Le nord est silencieux. La brume aussi. Nous nous entendons bien.' },
    { w: 1, set: 'taiga', plants: [['myrtille', 0.8, 0.3, 1.4], ['autruche', -0.9, 0.2, 1.5]], cast: [{ who: 'melisse', x: 0, z: 0, turn: 20, pose: 'porte' }], cam: [3.6, 1.3, 0, 0.75], note: 'Je sème en marchant. Quelqu\'un finira bien par suivre.' },
    { w: 1, set: 'taiga', extra: ['pas'], cast: [{ who: 'jardinier', x: 0.2, z: 0.3, turn: -20 }], cam: [3.2, 1.6, 0, 0.75], say: ['jardinier', 'Les pas sont tout frais.'] },
  ] },
  { id: 'toundra', title: 'Une fenêtre allumée', panels: [
    { w: 1, set: 'toundra', fog: 0.5, plants: [['linaigrette', -0.7, 0.4, 1.6], ['pavot', 0.6, 0.5, 1.5], ['linaigrette', 0.1, -0.3, 1.4]], cam: [3.3, 1.2, 0, 0.5], note: 'Page 8. Si tu as trouvé les sept autres, c\'est que tu plantes mieux que moi.' },
    { w: 1, set: 'cimes', night: true, fog: 0.3, extra: ['cabane', 'the'], cam: [5.4, 1.5, 0, 1.0], note: 'Il ne me reste qu\'une montagne et un bonsaï. Viens. J\'ai fait du thé.' },
    { w: 2, set: 'cimes', night: true, extra: ['cabane', 'pas'], cast: [{ who: 'jardinier', x: 1.2, z: 1.6, turn: 200, pose: 'marche', lamp: true }], cam: [8, 2.4, 6, 1.3], cap: 'Tout en haut, une fenêtre était allumée.' },
  ] },
  { id: 'cimes', title: 'La deuxième tasse', panels: [
    { w: 2, set: 'cimes', extra: ['cabane', 'the'], cast: [{ who: 'melisse', x: -0.8, z: 0.9, turn: 40, pose: 'salue' }, { who: 'jardinier', x: 1.0, z: 1.1, turn: -60 }], cam: [5.6, 1.5, 0, 0.95], say: ['melisse', 'Te voilà ! J\'ai failli ranger la deuxième tasse.'] },
    { w: 1, set: 'cimes', extra: ['the'], cast: [{ who: 'melisse', x: 0, z: 0, turn: 10 }], cam: [2.7, 1.4, 6, 1.0], say: ['melisse', 'La brume garde les graines que personne ne plante. C\'est son travail.'] },
    { w: 1, set: 'cimes', cast: [{ who: 'melisse', x: -0.55, z: 0, turn: 60, pose: 'porte' }, { who: 'jardinier', x: 0.62, z: 0, turn: -60 }], plants: [['bonsai', -0.02, 0.5, 1.1]], cam: [3.6, 1.3, 0, 0.8], say: ['melisse', 'Ce bonsaï a cent ans et neuf jardiniers. Tu es le dixième.'] },
    { w: 2, set: 'planete', extra: ['fete'], cap: 'Et la petite planète se remit à pousser. La brume repassera. Toi aussi.' },
  ] },
];
export const ALL_PAGES: Page[] = [PROLOGUE, ...PAGES];

/** Ce que demande une clairière endormie : trois emplacements, chacun avec sa famille (et `rare` : pas une espèce commune). */
export interface Clearing { x: number; z: number; name: string; want: { family: Family; rare?: boolean }[]; seed: string; coins: number }
const at = (ring: number): [number, number] => ([[13, -14], [-20, -42], [57, -51]] as [number, number][])[ring];
const spot = (ring: number, name: string, want: [Family, Family, Family], rare: number, seed: string, coins: number): Clearing =>
  ({ x: at(ring)[0], z: at(ring)[1], name, want: want.map((family, k) => ({ family, rare: k >= 3 - rare })), seed, coins });
/** Dans l'ordre de BIOMES. La récompense est fixe et annoncée : une graine de la région et des pièces. */
export const CLEARINGS: Clearing[] = [
  spot(0, 'La clairière', ['aromatiques', 'fleurs', 'fleurs'], 0, 'dionee', 120),
  spot(1, 'L\'île du phare', ['fleurs', 'fougeres', 'tropicales'], 0, 'opuntia', 300),
  spot(2, 'Le jardin d\'Odile', ['succulentes', 'aromatiques', 'succulentes'], 1, 'strelitzia', 700),
  spot(0, 'La canopée', ['tropicales', 'fougeres', 'orchidees'], 1, 'vanille', 1500),
  spot(1, 'Les racines', ['fleurs', 'tropicales', 'carnivores'], 1, 'nepenthes', 2500),
  spot(2, 'La coulée noire', ['succulentes', 'arbustes', 'fleurs'], 1, 'protea', 4000),
  spot(0, 'Le bois muet', ['fougeres', 'arbustes', 'arbustes'], 2, 'bouleau', 6000),
  spot(1, 'La tourbière', ['aromatiques', 'fleurs', 'carnivores'], 2, 'pavot', 8000),
  spot(2, 'Le jardin de Mélisse', ['succulentes', 'orchidees', 'arbustes'], 2, 'bonsai', 12000),
];

/** Les habitués de l'étal : à chaque palier de commandes livrées, un mot et un cadeau fixe. */
export interface Letter { at: number; text: string; gift: { coins?: number; clay?: number; fert?: number; seed?: string } }
export type Regular = 'ama' | 'basile' | 'odile';
export const REGULARS: Record<Regular, { family: Family[]; ask: string; letters: Letter[] }> = {
  ama: { family: ['fleurs', 'tropicales', 'orchidees'], ask: 'Il me faut une plante qui supporte l\'altitude.', letters: [
    { at: 1, text: 'Ta plante a passé la nuit à mille mètres. Elle a mieux dormi que moi.', gift: { seed: 'capucine' } },
    { at: 3, text: 'Vu du ciel, ta serre est le seul point qui brille. Ça aide pour atterrir. Merci.', gift: { coins: 200, fert: 1 } },
    { at: 6, text: 'Mélisse montait avec moi, le dimanche. Elle parlait aux nuages. Je croyais qu\'elle plaisantait.', gift: { seed: 'strelitzia' } },
    { at: 10, text: 'J\'ai peint ta fleur sur la toile du ballon. Tu ne peux pas la rater, elle fait douze mètres.', gift: { coins: 1500, seed: 'passiflore' } },
  ] },
  basile: { family: ['fougeres', 'carnivores', 'succulentes'], ask: 'Une plante pour le phare. Pas trop bavarde.', letters: [
    { at: 1, text: 'Je l\'ai mise près de la lampe. Les mouettes sont jalouses.', gift: { seed: 'polypode' } },
    { at: 3, text: 'Quarante ans que je garde ce phare. Avant toi, je gardais surtout le silence.', gift: { coins: 200, clay: 4 } },
    { at: 6, text: 'Une nuit, j\'ai vu une lanterne au nord. Petite, têtue. Je ne connais qu\'une personne qui marche comme ça.', gift: { seed: 'sarracenia' } },
    { at: 10, text: 'J\'ai changé le rythme du phare. Deux longs, un court. Ça veut dire « la grainière est là ».', gift: { coins: 1500, seed: 'utriculaire' } },
  ] },
  odile: { family: ['aromatiques', 'arbustes', 'succulentes'], ask: 'J\'ai un pot tout neuf et rien à mettre dedans.', letters: [
    { at: 1, text: 'Le pot est ravi. Moi aussi. Je t\'envoie un peu de ma terre, elle est patiente.', gift: { clay: 5 } },
    { at: 3, text: 'Si un pot se fend au four, ne le jette pas. Il en savait trop, voilà tout.', gift: { coins: 200, clay: 5 } },
    { at: 6, text: 'Mélisse perçait ses pots avec un clou de charpente. J\'ai gardé le clou. Il est à toi quand tu veux.', gift: { seed: 'erable' } },
    { at: 10, text: 'J\'ai signé mon dernier pot de nos deux noms. Il est moche. C\'est mon préféré.', gift: { coins: 1500, seed: 'azalee' } },
  ] },
};
export const REGULAR_IDS: Regular[] = ['ama', 'basile', 'odile'];
