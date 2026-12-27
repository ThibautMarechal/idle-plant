/**
 * Ce que le joueur sait des plantes. Chaque espèce a cinq choses à découvrir, chacune dans une activité différente :
 * la feuille et la fleur à la loupe, la graine à la cave, le milieu en expédition, l'usage au contact des clients.
 * Savoir rapporte : on vend mieux ce qu'on connaît, et l'on comprend les clients qui décrivent sans nommer.
 */
import { BOTANY, square, PEARLS, UNDER } from './botany';
import type { Botany } from './botany';
import { rarityRank, SPECIES, SPECIES_BY_ID } from './data';
import type { Species } from './data';
import { FAMILY_OF, SIGN } from './families';
import { SEEDS } from './seeds';
import type { State } from './sim';

export type Mark = 'feuille' | 'fleur' | 'graine' | 'milieu' | 'usage';
export const MARKS: { id: Mark; name: string; icon: string; how: string }[] = [
  { id: 'feuille', name: 'La feuille', icon: '🍃', how: 'Approche-toi de son pot et passe la loupe sur ses feuilles.' },
  { id: 'fleur', name: 'La fleur', icon: '🌸', how: 'Quand elle est fleurie, passe la loupe sur sa fleur.' },
  { id: 'graine', name: 'La graine', icon: '🌰', how: 'Descends à la cave et trouve ce qui la réveille.' },
  { id: 'milieu', name: 'Où elle vit', icon: '🏞️', how: 'Reconnais-la en expédition, à sa feuille et à sa fleur.' },
  { id: 'usage', name: 'À quoi elle sert', icon: '🏺', how: 'Sers-la à un client qui la décrit : il te dira ce qu\'il en fait.' },
];
const BIT: Record<Mark, number> = { feuille: 1, fleur: 2, milieu: 4, usage: 8, graine: 16 };
export const FULL = 31;

/** Le nom juste de chaque case : une fougère n'a ni fleur ni graine, et un piège reste une feuille. */
export function markName(id: string, m: Mark): string {
  const b = BOTANY[id], sp = SPECIES_BY_ID[id], shape = SEEDS[id].shape;
  if (m === 'feuille') return sp.family === 'fougeres' ? 'La fronde' : ['urne', 'machoire', 'glu', 'outre'].includes(b.leaf[0]) ? 'La feuille-piège' : ['raquette', 'cotes'].includes(b.leaf[0]) ? 'La tige' : 'La feuille';
  if (m === 'fleur') return b.flower[0] === 'spores' ? 'Les spores' : b.flower[0] === 'cone' && id !== 'figuier' ? 'Le cône' : b.flower[0] === 'chaton' ? 'Le chaton' : 'La fleur';
  if (m === 'graine') return shape === 'spore' ? 'La spore' : shape === 'bulbe' ? 'Le bulbe' : shape === 'rejet' ? 'Le rejet' : shape === 'racine' ? 'Le rhizome' : 'La graine';
  return MARKS.find((x) => x.id === m)!.name;
}

export const known = (s: State, id: string, m: Mark): boolean => !!((s.know?.[id] ?? 0) & BIT[m]);
export function marks(s: State, id: string): number { const k = s.know?.[id] ?? 0; return MARKS.filter((m) => k & BIT[m.id]).length; }
export const mastered = (s: State, id: string): boolean => (s.know?.[id] ?? 0) === FULL;
/** Une plante bien connue se vend mieux : on sait en parler. */
export function knowMult(s: State, id: string): number { return (mastered(s, id) ? 1.25 : 1 + marks(s, id) * 0.05) + ((s.memory?.[id]?.n ?? 0) >= 3 ? 0.1 : 0); }
/** Tout ce qui est noté dans le carnet, et le nombre de pages complètes. */
export function totals(s: State): { marks: number; full: number; of: number } {
  let n = 0, full = 0;
  for (const id in s.know) if (SPECIES_BY_ID[id]) { n += marks(s, id); if (mastered(s, id)) full++; }
  return { marks: n, full, of: SPECIES.length * MARKS.length };
}
export const RANKS: { at: number; name: string }[] = [
  { at: 0, name: 'Curieux des plantes' }, { at: 8, name: 'Herborisant' }, { at: 25, name: 'Apprenti botaniste' }, { at: 60, name: 'Botaniste' },
  { at: 120, name: 'Conservateur d\'herbier' }, { at: 220, name: 'Explorateur naturaliste' }, { at: 380, name: 'Professeur de botanique' }, { at: 545, name: 'Mémoire des jardins' },
];
export function rank(s: State): { name: string; next?: { at: number; name: string }; n: number } {
  const n = totals(s).marks, k = RANKS.filter((r) => n >= r.at).length - 1;
  return { name: RANKS[k].name, next: RANKS[k + 1], n };
}

export interface Learned { fresh: boolean; coins: number; full: boolean; seeds: number; rank?: string; prize?: number; notion?: Notion }
/** Note une découverte. Une page complète rend deux graines de l'espèce. */
export function learn(s: State, id: string, m: Mark, about: string[] = []): Learned {
  const before = rank(s).name, had = known(s, id, m), k = (s.know ??= {});
  if (had) return { fresh: false, coins: 0, full: false, seeds: 0 };
  k[id] = (k[id] ?? 0) | BIT[m];
  const sp = SPECIES_BY_ID[id], full = k[id] === FULL, coins = (full ? 60 : 15) * (1 + rarityRank(sp.rarity)) * (1 + Math.floor((s.level ?? 1) / 5)), after = rank(s).name;
  s.coins += coins;
  // Monter de rang : une bourse et un sachet, connus d'avance.
  const prize = after === before ? 0 : 100 * RANKS.findIndex((r) => r.name === after);
  if (prize) { s.coins += prize; s.packets++; }
  // Une page complète est la clé d'une variante : la prochaine graine semée en sera une, à coup sûr.
  if (full) { s.seeds[id] = (s.seeds[id] ?? 0) + 2; (s.gems ??= []).push(id); }
  // La leçon parle de ce qu'on vient de regarder. Celles qui ont leur propre question attendent qu'on la pose.
  const left = fresh(s, id, m), notion = left.find((n) => about.includes(n.id)) ?? left.find((n) => !ASKED.has(n.id));
  if (notion) (s.notions ??= []).push(notion.id);
  return { fresh: true, coins, full, seeds: full ? 2 : 0, rank: after === before ? undefined : after, prize, notion };
}

/** Les leçons que cette plante peut encore donner. */
export const fresh = (s: State, id: string, m: Mark): Notion[] => notionsOf(id, m).filter((n) => !s.notions?.includes(n.id));

// ---------- les mots de la botanique ----------

export interface Notion { id: string; title: string; text: string; of: Mark; on: (b: Botany, sp: Species) => boolean }
/** Ce qu'une plante apprend sur toutes les autres. On les retrouve dans l'onglet Leçons du carnet. */
/** Le bec vert de l'oiseau de paradis et les bractées du calathéa ne passent pas pour des pétales. */
const falsePetals = (b: Botany, sp: Species) => b.flower[0] === 'bractees' && sp.id !== 'strelitzia' && sp.id !== 'calathea';
export const NOTIONS: Notion[] = [
  { id: 'pelte', of: 'feuille', title: 'La feuille peltée', text: 'Presque toutes les feuilles tiennent à leur tige par le bord. Chez quelques-unes, la tige se plante au milieu, comme un manche de parapluie.', on: (b) => b.leaf[0] === 'pelte' },
  { id: 'piege', of: 'feuille', title: 'Des feuilles qui chassent', text: 'Les plantes carnivores vivent dans des sols presque sans azote. Elles le prennent aux insectes. Leurs pièges sont toujours des feuilles transformées.', on: (b) => ['urne', 'machoire', 'glu', 'outre'].includes(b.leaf[0]) },
  { id: 'tige-plate', of: 'feuille', title: 'Quand la tige fait la feuille', text: 'Chez les cactus, les feuilles sont devenues des épines, ou ont disparu. C\'est la tige, verte et gonflée, qui capte la lumière et garde l\'eau.', on: (b) => ['raquette', 'cotes'].includes(b.leaf[0]) },
  { id: 'charnue', of: 'feuille', title: 'La réserve d\'eau', text: 'Une feuille épaisse est une gourde. La plante boit quand il pleut et vit dessus pendant la sécheresse. Trop d\'arrosage la fait pourrir.', on: (b) => b.leaf[0] === 'charnue' },
  { id: 'composee', of: 'feuille', title: 'Une feuille ou plusieurs ?', text: 'Cherche le bourgeon : il est toujours à la base d\'une feuille entière. S\'il n\'y en a pas sous les petites feuilles, ce sont des folioles, et l\'ensemble ne fait qu\'une seule feuille.', on: (b) => b.leaf[0] === 'folioles' && b.leaf[2] !== 'fourchues' },
  { id: 'fronde', of: 'feuille', title: 'La fronde', text: 'La feuille d\'une fougère s\'appelle une fronde. Jeune, elle est enroulée en crosse et se déroule en poussant.', on: (_b, sp) => sp.family === 'fougeres' },
  { id: 'carree', of: 'feuille', title: 'La tige carrée', text: 'Fais rouler la tige entre tes doigts : si elle est carrée, avec des feuilles face à face et une bonne odeur, c\'est sans doute une cousine de la menthe.', on: (b) => square(b) },
  { id: 'paralleles', of: 'feuille', title: 'Les nervures parallèles', text: 'Des nervures qui courent côte à côte sans se croiser : c\'est presque toujours le signe d\'une grande famille, les monocotylédones, comme l\'herbe, le lis, l\'iris ou le palmier.', on: (b, sp) => b.leaf[2] === 'paralleles' && sp.id !== 'nepenthes' && sp.id !== 'heliamphora' },
  { id: 'duvet', of: 'feuille', title: 'Le duvet', text: 'Les poils blancs d\'une feuille renvoient le soleil et retiennent un peu d\'air humide. C\'est un manteau contre la sécheresse, le vent et le froid.', on: (b) => b.leaf[3] === 'duvet' },
  { id: 'cire', of: 'feuille', title: 'La cire', text: 'Ce voile bleuté est une fine couche de cire. Elle empêche l\'eau de s\'échapper, et les gouttes y roulent en emportant la poussière.', on: (_b, sp) => PEARLS.has(sp.id) },
  { id: 'dessous', of: 'feuille', title: 'Le dessous de la feuille', text: 'La plupart des feuilles respirent par-dessous, par des milliers de bouches minuscules. Des poils, des écailles ou de la cire à cet endroit retiennent l\'humidité.', on: (_b, sp) => !!UNDER[sp.id] },
  { id: 'aiguille', of: 'feuille', title: 'L\'aiguille', text: 'Une feuille étroite perd peu d\'eau et ne retient ni la neige ni le vent. On trouve des aiguilles là où il fait très froid ou très sec.', on: (b) => b.leaf[0] === 'aiguille' },
  { id: 'eventail', of: 'feuille', title: 'Les nervures en éventail', text: 'Plusieurs grosses nervures partent du même point, comme les doigts de la main. On dit que la feuille est palmée.', on: (b) => b.leaf[2] === 'eventail' },
  { id: 'dents', of: 'feuille', title: 'Regarder le bord', text: 'Lisse, denté, en vagues ou épineux : le bord de la feuille est l\'un des premiers signes que regarde un botaniste.', on: (b) => b.leaf[1] === 'dente' },
  { id: 'pennees', of: 'feuille', title: 'Les nervures en plume', text: 'Une grande nervure au milieu, et des petites qui en partent de chaque côté. C\'est la plus courante des dispositions chez les arbres et les fleurs.', on: (b) => b.leaf[2] === 'pennees' },
  { id: 'spores', of: 'fleur', title: 'Ni fleur, ni graine', text: 'Les fougères sont bien plus anciennes que les fleurs. Elles sèment des spores, fines comme de la poussière, le plus souvent rangées en paquets sous leurs frondes.', on: (b) => b.flower[0] === 'spores' },
  { id: 'capitule', of: 'fleur', title: 'Le capitule', text: 'Une marguerite n\'est pas une fleur mais un bouquet. Le cœur est fait de dizaines, parfois de centaines de fleurs minuscules, et chaque « pétale » est lui aussi une fleur entière.', on: (b) => b.flower[0] === 'capitule' },
  { id: 'spathe', of: 'fleur', title: 'La spathe', text: 'Le grand « pétale » est une feuille transformée, la spathe. Les vraies fleurs, minuscules, sont serrées sur la colonne du milieu. C\'est la marque des arums.', on: (b) => b.flower[0] === 'spathe' },
  { id: 'bractee', of: 'fleur', title: 'La bractée', text: 'Certaines plantes colorent les feuilles qui entourent leurs fleurs. Ces faux pétales s\'appellent des bractées, et durent bien plus longtemps que la fleur.', on: (b, sp) => falsePetals(b, sp) },
  { id: 'labelle', of: 'fleur', title: 'Le labelle', text: 'Une orchidée a trois sépales et trois pétales. L\'un d\'eux, le labelle, est différent : c\'est la piste d\'atterrissage des insectes.', on: (b) => b.flower[0] === 'orchidee' },
  { id: 'levres', of: 'fleur', title: 'La fleur à deux lèvres', text: 'Une lèvre en haut, une lèvre en bas où l\'abeille se pose. Elle repart poudrée de pollen : sur le dos avec la sauge, sous le ventre avec le basilic.', on: (b) => b.flower[0] === 'levres' },
  { id: 'cone', of: 'fleur', title: 'La graine nue', text: 'Les conifères n\'ont pas de vraies fleurs. Leurs graines ne sont pas enfermées dans un fruit : elles mûrissent à nu, entre les écailles d\'un cône.', on: (b, sp) => b.flower[0] === 'cone' && sp.id !== 'figuier' },
  { id: 'figue', of: 'fleur', title: 'La fleur cachée', text: 'La figue est un sac tapissé de fleurs à l\'intérieur. Chez les figuiers sauvages, une guêpe minuscule entre par le petit trou du bout pour les polliniser.', on: (_b, sp) => sp.id === 'figuier' },
  { id: 'vent', of: 'fleur', title: 'Fleurs du vent', text: 'Un chaton n\'a ni couleur ni parfum : il n\'a personne à séduire. Il laisse le vent porter son pollen.', on: (b) => b.flower[0] === 'chaton' },
  { id: 'ombelle', of: 'fleur', title: 'L\'ombelle', text: 'Toutes les petites tiges partent du même point, comme les baleines d\'un parapluie. La carotte, le persil et la ciguë fleurissent ainsi.', on: (b) => b.flower[2] === 'ombelle' },
  { id: 'trois', of: 'fleur', title: 'Compter par trois', text: 'Six pièces, c\'est deux fois trois. Les fleurs qui comptent par trois sont presque toujours des monocotylédones, celles aux nervures parallèles.', on: (b, sp) => b.flower[1] === 6 && !['gardenia', 'cephalotus'].includes(sp.id) },
  { id: 'epi', of: 'fleur', title: 'L\'épi et la grappe', text: 'Sur un épi, les fleurs sont collées à la tige. Sur une grappe, chacune a sa petite queue. C\'est la seule différence.', on: (b) => b.flower[2] === 'epi' || b.flower[2] === 'grappe' },
  { id: 'cinq', of: 'fleur', title: 'Par quatre ou par cinq', text: 'Quatre ou cinq pièces, ou leurs multiples : c\'est le compte habituel des plantes aux nervures en plume ou en éventail.', on: (b) => [4, 5].includes(b.flower[1]) && b.flower[0] !== 'orchidee' },
  { id: 'hiver', of: 'graine', title: 'La graine qui compte l\'hiver', text: 'Une graine qui germerait en octobre gèlerait en décembre. Beaucoup attendent donc plusieurs semaines de froid humide. Les jardiniers l\'imitent au réfrigérateur : c\'est la stratification.', on: (_b, sp) => SEEDS[sp.id].wake === 'froid' },
  { id: 'feu', of: 'graine', title: 'Les filles du feu', text: 'Dans les maquis, un incendie laisse un sol nu et plein de soleil. Certaines graines reconnaissent la fumée, et germent quand la place est libre.', on: (_b, sp) => SEEDS[sp.id].wake === 'fumee' },
  { id: 'jour', of: 'graine', title: 'Petite graine, grande lumière', text: 'Plus une graine est petite, moins elle a de réserves. Les plus fines ne germent qu\'à la lumière : c\'est la preuve que la surface est toute proche. On ne les enterre jamais.', on: (_b, sp) => SEEDS[sp.id].wake === 'lumiere' },
  { id: 'profondeur', of: 'graine', title: 'À quelle profondeur ?', text: 'La règle des jardiniers : on couvre une graine de deux à trois fois son épaisseur de terre, pas plus.', on: (_b, sp) => SEEDS[sp.id].wake === 'terre' },
  { id: 'trempage', of: 'graine', title: 'Boire d\'abord', text: 'Une graine sèche vit au ralenti. Tout commence quand elle boit : elle gonfle, sa peau craque, et la racine sort la première.', on: (_b, sp) => SEEDS[sp.id].wake === 'eau' },
  { id: 'coque', of: 'graine', title: 'La coque de pierre', text: 'Certaines graines sont si bien fermées que l\'eau n\'y entre pas. Le gel, le sable ou un estomac finissent par les user. Au jardin, un coup de lime suffit.', on: (_b, sp) => SEEDS[sp.id].wake === 'lime' },
  { id: 'pulpe', of: 'graine', title: 'Pourquoi un fruit est bon', text: 'La chair d\'un fruit empêche souvent la graine de germer trop tôt. L\'animal la mange, voyage, puis dépose la graine toute propre. Le fruit est le prix du transport.', on: (_b, sp) => SEEDS[sp.id].wake === 'eponge' },
  { id: 'allie', of: 'graine', title: 'L\'orchidée et son champignon', text: 'La graine d\'orchidée n\'emporte aucune réserve. Un champignon minuscule entre en elle et lui donne ses premiers sucres. Sans lui, elle ne pousse pas.', on: (_b, sp) => SEEDS[sp.id].wake === 'mycelium' },
  { id: 'prothalle', of: 'graine', title: 'Les deux vies d\'une fougère', text: 'Une spore ne donne pas une fougère, mais une lame verte pas plus grande qu\'un ongle. C\'est sur elle, dans une goutte d\'eau, que se fait la rencontre d\'où naît la fougère.', on: (_b, sp) => SEEDS[sp.id].wake === 'mousse' },
  { id: 'clone', of: 'graine', title: 'La même, exactement', text: 'Une graine a deux parents : elle donne une plante nouvelle. Une bouture, un rejet ou un bulbe n\'en a qu\'un : c\'est la même plante, qui recommence.', on: (_b, sp) => SEEDS[sp.id].wake === 'couteau' },
  { id: 'voyage', of: 'graine', title: 'Voyager sans pattes', text: 'Une aile, un plumet, une houppe de poils : c\'est une graine qui prend le vent. Une chair colorée, c\'est une graine qui attend un oiseau.', on: (_b, sp) => ['aile', 'helice', 'aigrette'].includes(SEEDS[sp.id].shape) },
  { id: 'fourmi', of: 'graine', title: 'Le taxi des fourmis', text: 'Certaines graines portent un petit morceau gras. Les fourmis les emportent au nid, mangent le gras et jettent la graine, qui germe dans une terre riche.', on: (_b, sp) => sp.id === 'helleborus' || sp.id === 'pensee' },
];
export const NOTION_BY_ID: Record<string, Notion> = Object.fromEntries(NOTIONS.map((n) => [n.id, n]));
export function notionsOf(id: string, m: Mark): Notion[] { const b = BOTANY[id], sp = SPECIES_BY_ID[id]; return NOTIONS.filter((n) => n.of === m && n.on(b, sp)); }

// ---------- la loupe : une question dont la réponse est sous les yeux ----------

/** `about` : les leçons qui répondent à cette question. */
export interface Look { ask: string; options: string[]; right: number; why: string; about: string[]; /** Il faut d'abord retourner la feuille. */ flip?: boolean }
/** Les leçons qui ne se donnent qu'après leur propre question. */
const ASKED = new Set(['dessous', 'pelte', 'piege', 'tige-plate', 'charnue', 'composee', 'carree', 'paralleles', 'duvet', 'cire', 'aiguille', 'eventail', 'dents', 'pennees', 'spores', 'capitule', 'spathe', 'bractee', 'labelle', 'levres', 'cone', 'vent', 'ombelle', 'trois', 'epi', 'cinq']);
/** Les feuilles dont la planche montre bien la surface. */
const SKIN = ['ovale', 'lance', 'ruban', 'rond', 'coeur'];
type Rng = () => number;
const EDGE = { entier: 'Lisse', dente: 'Denté', ondule: 'En vagues', epine: 'Épineux' };
const VEIN = { paralleles: 'Côte à côte', pennees: 'En plume', eventail: 'En éventail' };
const VEIN_WHY = { paralleles: 'Elles courent côte à côte sans se croiser.', pennees: 'Elles partent toutes d\'une grande nervure centrale.', eventail: 'Elles partent toutes du même point.' };
const PORT = { epi: 'En épi serré', grappe: 'En grappe', ombelle: 'En parapluie', boule: 'En boule' };
const NAMED: Record<string, string> = { capitule: 'Des centaines de petites fleurs', orchidee: 'Une orchidée', levres: 'Une fleur à deux lèvres', spathe: 'Un épi dans une coque', cloche: 'Une clochette', spores: 'Des paquets de spores', bractees: 'Des feuilles colorées' };
const COUNTED = ['etoile', 'trompette', 'griffe', 'tube', 'pompon'];
const NUM: Record<number, string> = { 2: 'Deux', 3: 'Trois', 4: 'Quatre', 5: 'Cinq', 6: 'Six', 8: 'Huit' };
function choose(ask: string, right: string, others: string[], why: string, rng: Rng, ...about: string[]): Look {
  const wrong = [...new Set(others)].filter((o) => o !== right).sort(() => rng() - 0.5).slice(0, 2), options = [right, ...wrong].sort(() => rng() - 0.5);
  return { ask, options, right: options.indexOf(right), why, about };
}
/** Une question sur ce que montre la loupe. On n'interroge que sur ce que le dessin permet de voir. */
export function lookAt(id: string, m: 'feuille' | 'fleur', rng: Rng = Math.random, want: string[] = []): Look {
  const b = BOTANY[id], list: Look[] = [];
  if (m === 'feuille') {
    if (id === 'zinnia') return choose('Comment tient-elle à la tige ?', 'Sans queue, collée à la tige', ['Au bout d\'une longue queue', 'Par le milieu'], 'On dit qu\'elle est sessile : elle n\'a pas de pétiole, la petite queue des feuilles.', rng);
    const [form, edge, vein] = b.leaf, flat = ['ovale', 'lance', 'rond', 'coeur', 'main', 'pelte'].includes(form);
    if (form === 'pelte') return choose('Où la tige s\'attache-t-elle ?', 'Au milieu', ['Sur le bord', 'À la pointe'], 'Au milieu : on dit que la feuille est peltée.', rng, 'pelte');
    if (['urne', 'machoire', 'glu'].includes(form)) return choose('Comment attrape-t-elle les insectes ?', { urne: 'Ils se noient', machoire: 'Elle se referme', glu: 'Elle les englue' }[form as 'urne'], ['Ils se noient', 'Elle se referme', 'Elle les englue'], b.leafText, rng, 'piege');
    if (form === 'outre') return choose('Où sont ses pièges ?', 'Sous la terre', ['Sur les feuilles', 'Dans les fleurs'], b.leafText, rng, 'piege');
    if (form === 'sans') return choose('Que vois-tu sur l\'écorce ?', 'Des racines vertes', ['Des feuilles', 'Des lianes mortes'], b.leafText, rng);
    if (form === 'raquette' || form === 'cotes') return choose('Où garde-t-elle son eau ?', 'Dans sa tige', ['Dans ses feuilles', 'Dans ses fleurs'], 'Ce corps vert et gonflé est une tige.', rng, 'tige-plate');
    if (form === 'charnue') list.push(choose('Comment sont ces feuilles ?', 'Épaisses, gorgées d\'eau', ['Fines comme du papier', 'Creuses comme un tube'], 'C\'est une réserve pour les jours secs.', rng, 'charnue'));
    if (form === 'aiguille') list.push(choose('À quoi ressemble cette feuille ?', 'À une aiguille', ['À une main', 'À un cœur'], b.leafText, rng, 'aiguille'));
    if (form === 'main') list.push(choose('À quoi ressemble cette feuille ?', 'À une main ouverte', ['À une plume', 'À un ruban'], b.leafText, rng, 'eventail'));
    if (form === 'folioles' || form === 'dentelle') list.push(choose('Cette feuille est-elle d\'une seule pièce ?', 'Non, elle est divisée', ['Oui, d\'une seule pièce'], b.leafText, rng, 'composee'));
    if (form === 'percee') list.push(choose('Que remarques-tu ?', 'Des trous et des fentes', ['Des épines', 'Des poils blancs'], b.leafText, rng));
    if (form === 'corne') list.push(choose('À quoi ressemblent ses frondes ?', 'À des bois de cerf', ['À des éventails', 'À des cœurs'], b.leafText, rng));
    if (flat) list.push(choose('Regarde le bord. Il est…', EDGE[edge], Object.values(EDGE), `Le bord est ${EDGE[edge].toLowerCase()}.`, rng, 'dents'));
    if (square(b)) list.push(choose('Regarde la tige coupée. Elle est…', 'Carrée', ['Ronde', 'Plate'], 'Quatre faces, quatre arêtes.', rng, 'carree'));
    if (SKIN.includes(form) && b.leaf[3] === 'duvet') list.push(choose('Qu\'y a-t-il sur cette feuille ?', 'Des poils', ['Des épines', 'Des gouttes de colle'], 'De petits poils, serrés comme un velours.', rng, 'duvet'));
    if (UNDER[id]) return { ...choose('De quelle couleur est son dessous ?', UNDER[id].name, ['Violet', 'Du même vert', 'Rouge vif'], UNDER[id].why, rng, 'dessous'), flip: true };
    if (PEARLS.has(id)) list.push(choose('Que fait l\'eau sur cette feuille ?', 'Elle perle en gouttes', ['Elle s\'étale', 'Elle est bue'], 'Les gouttes restent rondes et roulent.', rng, 'cire'));
    if (vein !== 'cachees' && vein !== 'fourchues' && !(form === 'main' && vein !== 'eventail') && !['folioles', 'dentelle', 'percee'].includes(form)) list.push(choose('Suis les nervures. Elles vont…', VEIN[vein], Object.values(VEIN), VEIN_WHY[vein], rng, vein));
    if (form === 'ruban' && !list.length) list.push(choose('Ces feuilles sont…', 'Étroites et longues', ['Rondes', 'En forme de cœur'], b.leafText, rng));
    if (!list.length) list.push(choose('Cette feuille est…', 'D\'une seule pièce', ['Divisée en folioles', 'Percée de trous'], b.leafText, rng));
  } else {
    const [form, n, port] = b.flower;
    if (id === 'strelitzia') return choose('D\'où sortent les pièces orange et bleues ?', 'D\'un bec vert', ['Du bout de la tige', 'Du creux d\'une feuille ronde'], 'Ce bec est une feuille pliée, dure comme du bois. Les oiseaux s\'y perchent.', rng);
    if (id === 'edelweiss') return choose('Que sont ces « pétales » blancs ?', 'Des feuilles de feutre', ['De vrais pétales', 'Des graines'], b.flowerText, rng);
    if (id === 'osmonde' || id === 'autruche') return choose('Que porte cette plume brune ?', 'Des spores', ['Des graines', 'Des fleurs fanées'], b.flowerText, rng, 'spores');
    if (id === 'calathea') return choose('Où se cachent les vraies fleurs ?', 'Entre des écailles vertes', ['Sous les feuilles', 'Dans une coque blanche'], b.flowerText, rng);
    if (id === 'buis') return choose('Où sont ses pétales ?', 'Elle n\'en a pas', ['Cachés sous les étamines', 'Tombés avant la floraison'], b.flowerText, rng);
    if (form === 'spores') return choose('Que vois-tu sous la fronde ?', 'Des paquets de spores', ['Des œufs d\'insectes', 'Des graines'], 'Chaque tache contient des milliers de spores.', rng, 'spores');
    if (form === 'cone' || form === 'chaton' || form === 'pompon' && !n) return choose('Est-ce une fleur à pétales ?', 'Non', ['Oui'], b.flowerText, rng, 'cone', 'vent');
    if (form === 'passion') return choose('Que vois-tu autour du cœur ?', 'Une couronne de fils', ['Des épines', 'Des clochettes'], b.flowerText, rng);
    if (form === 'iris') return choose('Comment sont ses six pièces ?', 'Trois debout, trois qui tombent', ['Toutes debout', 'Toutes à plat'], b.flowerText, rng, 'trois');
    if (NAMED[form]) list.push(choose('Que montre la loupe ?', NAMED[form], Object.values(NAMED), b.flowerText, rng, { orchidee: 'labelle', bractees: 'bractee' }[form as string] ?? form));
    if (n && n <= 8 && (COUNTED.includes(form) || form === 'capitule' || form === 'coupe' && n <= 5)) list.push(choose(form === 'capitule' ? 'Compte les languettes du tour.' : 'Compte les pièces colorées de la fleur.', NUM[n], ['Quatre', 'Cinq', 'Six', 'Trois', 'Huit'], n % 3 === 0 ? `${NUM[n]} : elle compte par trois.` : `${NUM[n]} pièces.`, rng, n % 3 ? 'cinq' : 'trois'));
    if (port !== 'seule' && form !== 'bractees') list.push(choose('Comment ses fleurs sont-elles rangées ?', PORT[port], port === 'epi' ? ['En parapluie', 'En boule'] : port === 'grappe' ? ['En parapluie', 'En boule'] : Object.values(PORT), b.flowerText, rng, port === 'grappe' ? 'epi' : port));
    if (!list.length) list.push(choose('Cette fleur est…', form === 'double' ? 'Pleine de pétales' : 'Seule au bout de sa tige', ['En épi serré', 'En parapluie'], b.flowerText, rng));
  }
  // On pose de préférence la question dont la leçon est encore à apprendre.
  const good = list.filter((q) => q.about.some((a) => want.includes(a))), from = good.length ? good : list;
  return from[Math.floor(rng() * from.length)];
}
/** Quand une fleur n'a plus de leçon neuve à donner, on relie : laquelle de tes plantes est sa cousine ? */
export function cousin(s: State, id: string, rng: Rng = Math.random): Look | null {
  const f = FAMILY_OF[id], seen = SPECIES.map((sp) => sp.id).filter((x) => x !== id && known(s, x, 'fleur')), kin = seen.filter((x) => FAMILY_OF[x] === f), far = seen.filter((x) => FAMILY_OF[x] !== f);
  if (!SIGN[f] || !kin.length || far.length < 2) return null;
  const nom = (x: string) => SPECIES_BY_ID[x].name;
  return choose('Laquelle de tes plantes est sa cousine ?', nom(kin[Math.floor(rng() * kin.length)]), far.map((x) => ({ x, w: unlike(id, x) - 2 * tint(SPECIES_BY_ID[id].flower, SPECIES_BY_ID[x].flower) - (SPECIES_BY_ID[x].family === SPECIES_BY_ID[id].family ? 1.5 : 0) + rng() })).sort((a, b) => a.w - b.w).slice(0, 2).map((f2) => nom(f2.x)), `Deux ${f}. Leur signe : ${SIGN[f]}.`, rng, 'cousine', f);
}
const WHERE: Record<string, string> = {
  dents: 'Longe le contour de la feuille, de la tige à la pointe.', paralleles: 'Pars de la tige et suis une ligne : croise-t-elle les autres ?', pennees: 'Pars de la grande ligne du milieu : que font les petites ?', eventail: 'Regarde l\'endroit où la tige touche la feuille : combien de lignes en partent ?',
  carree: 'Regarde la petite coupe dessinée à côté de la feuille.', duvet: 'Regarde ce qui dépasse à la surface.', cire: 'Regarde les gouttes posées dessus.', dessous: 'Regarde la feuille : tu viens de la retourner.', pelte: 'Cherche le point où la tige rejoint la feuille.', piege: 'Regarde ce que la feuille est devenue : un puits, une mâchoire ou un piège collant ?',
  composee: 'Une même tige porte-t-elle un seul morceau, ou plusieurs ?', charnue: 'Regarde son épaisseur.', epi: 'Regarde la petite tige dessinée à droite : les fleurs y touchent-elles ?', ombelle: 'Regarde d\'où partent les petites queues, à droite.', boule: 'Regarde la silhouette dessinée à droite.', 'tige-plate': 'Cherche des feuilles. En vois-tu ?',
};
/** Où regarder, après une réponse à côté. */
export const where = (q: Look): string => (q.about[0] === 'cousine' ? `Cherche le même signe : ${SIGN[q.about[1]]}.` : WHERE[q.about[0]] ?? '');
/** Le trait qui sépare une plante de ses sosies : c'est lui qu'on écrit, plutôt que deux longues descriptions. */
export function telling(id: string, ids: string[]): 'feuille' | 'fleur' {
  const apart = (k: 'leaf' | 'flower') => ids.filter((x) => x !== id && BOTANY[x][k][0] !== BOTANY[id][k][0]).length;
  return apart('leaf') > apart('flower') ? 'feuille' : 'fleur';
}

// ---------- la reconnaissance en expédition ----------

const unlike = (a: string, z: string): number => {
  const p = BOTANY[a], q = BOTANY[z];
  return (p.leaf[0] !== q.leaf[0] ? 2 : 0) + (p.leaf[1] !== q.leaf[1] ? 1 : 0) + (p.flower[0] !== q.flower[0] ? 2 : 0) + (p.flower[1] !== q.flower[1] ? 1 : 0) + (p.flower[2] !== q.flower[2] ? 1 : 0);
};
/** Deux plantes que l'œil peut séparer sans loupe : autre forme de feuille, de fleur, ou autre port. */
const apart = (a: string, z: string): boolean => { const p = BOTANY[a], q = BOTANY[z]; return p.leaf[0] !== q.leaf[0] || p.flower[0] !== q.flower[0] || p.flower[2] !== q.flower[2]; };
/** Montrée seule, une feuille ou une fleur doit suffire à trancher. */
const apartBy = (a: string, z: string, by: 'feuille' | 'fleur'): boolean => { const p = BOTANY[a], q = BOTANY[z]; return by === 'feuille' ? p.leaf[0] !== q.leaf[0] : p.flower[0] !== q.flower[0]; };
/** De 0 à 1 : deux fleurs de la même couleur se confondent de loin. */
const tint = (a: number, z: number): number => Math.max(0, 1 - Math.hypot((a >> 16) - (z >> 16), ((a >> 8) & 255) - ((z >> 8) & 255), (a & 255) - (z & 255)) / 160);
/** Trois noms possibles pour une plante sauvage : des sosies d'abord, et de préférence des plantes déjà croisées, mais toujours assez différents pour que le dessin tranche. */
export function suspects(id: string, rng: Rng = Math.random, s?: State, by?: 'feuille' | 'fleur'): string[] {
  const split = (a: string, z: string) => (by ? apartBy(a, z, by) : apart(a, z)), sp = SPECIES_BY_ID[id], sly = s && totals(s).marks >= 40 ? 1.8 : 1;
  const pool = SPECIES.filter((x) => x.id !== id && x.id !== 'semper' && unlike(id, x.id) >= 2 && split(id, x.id)).map((x) => ({ id: x.id, w: unlike(id, x.id) - sly * ((x.family === sp.family ? 3.5 : 0) + 3.5 * tint(sp.flower, x.flower) + (FAMILY_OF[x.id] === FAMILY_OF[id] ? 1.5 : 0)) - (s && marks(s, x.id) ? 1.5 : s?.disc[x.id]?.seen ? 0.7 : 0) + rng() * 1.8 })).sort((a, b) => a.w - b.w);
  const a = pool[0].id, b = pool.find((x) => x.id !== a && split(a, x.id))!.id;
  return [id, a, b].sort(() => rng() - 0.5);
}

// ---------- ce que demandent les clients ----------

export interface Wish { id: string; say: string; topic: Mark | 'soin'; fits: (sp: Species, b: Botany) => boolean; no: (sp: Species) => string; /** Deux demandes en une. */ parts?: [Wish, Wish] }
const nm = (sp: Species) => sp.name;
/** Emblèmes, officiels ou d'usage, que la fiche de la plante ne raconte pas déjà. */
const EMBLEM: Record<string, string> = {
  opuntia: 'Un figuier de Barbarie porte l\'aigle, sur le drapeau du Mexique.', tulipe: 'La tulipe est la fleur des Pays-Bas, et de la Turquie avant eux.', lotus: 'Le lotus est la fleur nationale de l\'Inde.', tournesol: 'Le tournesol est la fleur de l\'Ukraine.',
  muguet: 'Le muguet est la fleur nationale de la Finlande.', rose: 'La rose est l\'emblème de l\'Angleterre.', cattleya: 'Une cattleya est la fleur nationale de la Colombie.', erable: 'Une feuille d\'érable est sur le drapeau du Canada.', iris: 'L\'iris est l\'emblème de Bruxelles.', bougainvillee: 'Le bougainvillier est la fleur nationale de la Grenade.',
};
export const WISHES: Wish[] = [
  { id: 'chat', topic: 'soin', say: 'Mon chat croque tout. Une plante sans danger pour lui ?', fits: (sp) => sp.pets === 'ok', no: (sp) => (sp.pets === 'toxique' ? `${nm(sp)} est toxique pour les chats et les chiens.` : `Rien ne dit que ${nm(sp)} soit sans danger pour un chat.`) },
  { id: 'ombre', topic: 'soin', say: 'Mon entrée est bien sombre. Qu\'est-ce qui s\'y plairait ?', fits: (sp) => sp.light === 1, no: (sp) => `${nm(sp)} a besoin de plus de lumière.` },
  { id: 'soleil', topic: 'soin', say: 'Ma fenêtre est en plein soleil toute la journée.', fits: (sp) => sp.light === 3, no: (sp) => `${nm(sp)} brûlerait en plein soleil.` },
  { id: 'oubli', topic: 'soin', say: 'J\'oublie toujours d\'arroser…', fits: (sp) => sp.thirst === 1, no: (sp) => `${nm(sp)} ne supporterait pas la soif.` },
  { id: 'buee', topic: 'soin', say: 'C\'est pour ma salle de bains, toujours pleine de buée.', fits: (sp) => sp.hum === 3, no: (sp) => `${nm(sp)} n'aime pas l'air trop humide.` },
  { id: 'froid', topic: 'soin', say: 'Ma véranda n\'est pas chauffée. Il y fait frais.', fits: (sp) => sp.temp === 1, no: (sp) => `${nm(sp)} aurait trop froid.` },
  { id: 'nuit', topic: 'soin', say: 'Je ne suis chez moi que la nuit. Une plante qui vit à mes heures ?', fits: (sp) => !!sp.night, no: (sp) => `${nm(sp)} vit au soleil, pas à la lune.` },
  { id: 'arbre', topic: 'soin', say: 'Je voudrais un arbre ou un arbuste, un vrai, avec du bois.', fits: (sp) => sp.family === 'arbustes', no: (sp) => `${nm(sp)} ne fait pas de bois.` },
  { id: 'insectes', topic: 'feuille', say: 'Je voudrais une plante qui attrape les moucherons.', fits: (_sp, b) => ['urne', 'machoire', 'glu', 'outre'].includes(b.leaf[0]), no: (sp) => `${nm(sp)} n'attrape rien du tout.` },
  { id: 'gourde', topic: 'feuille', say: 'Je cherche une plante qui garde son eau dans ses feuilles épaisses.', fits: (_sp, b) => b.leaf[0] === 'charnue', no: (sp) => `Les feuilles de ${nm(sp)} ne sont pas des réserves d'eau.` },
  { id: 'parapluie', topic: 'feuille', say: 'Une feuille ronde, avec la tige plantée au milieu ?', fits: (_sp, b) => b.leaf[0] === 'pelte', no: (sp) => `La feuille de ${nm(sp)} n'est pas faite ainsi.` },
  { id: 'doux', topic: 'feuille', say: 'Une plante toute douce, avec du duvet sur les feuilles.', fits: (_sp, b) => b.leaf[3] === 'duvet', no: (sp) => `Les feuilles de ${nm(sp)} n'ont pas de duvet.` },
  { id: 'coeur', topic: 'feuille', say: 'C\'est pour mon amoureux : des feuilles en forme de cœur.', fits: (_sp, b) => b.leaf[0] === 'coeur' || b.leaf[0] === 'percee', no: (sp) => `La feuille de ${nm(sp)} n'est pas en cœur.` },
  { id: 'decoupee', topic: 'feuille', say: 'J\'aime les feuillages fins et découpés, comme de la dentelle.', fits: (_sp, b) => b.leaf[0] === 'dentelle' || b.leaf[0] === 'folioles', no: (sp) => `La feuille de ${nm(sp)} est d'une seule pièce.` },
  { id: 'jamais', topic: 'fleur', say: 'Une plante qui ne fait jamais de fleurs, ça existe ?', fits: (_sp, b) => ['spores', 'cone'].includes(b.flower[0]) && !/figue/.test(b.flowerText), no: (sp) => `${nm(sp)} fait des fleurs.` },
  { id: 'cent', topic: 'fleur', say: 'Une fleur qui est en fait un bouquet de cent petites fleurs !', fits: (_sp, b) => b.flower[0] === 'capitule', no: (sp) => `La fleur de ${nm(sp)} n'est pas un capitule.` },
  { id: 'clochette', topic: 'fleur', say: 'Je rêve de fleurs en clochettes.', fits: (_sp, b) => b.flower[0] === 'cloche', no: (sp) => `${nm(sp)} n'a pas de clochettes.` },
  { id: 'piste', topic: 'fleur', say: 'Une fleur avec un pétale à part, où se posent les insectes.', fits: (_sp, b) => b.flower[0] === 'orchidee', no: (sp) => `${nm(sp)} n'est pas une orchidée.` },
  { id: 'fausse', topic: 'fleur', say: 'Une plante dont les « pétales » sont en réalité des feuilles.', fits: (sp, b) => falsePetals(b, sp) || b.flower[0] === 'spathe' || /pas des pétales : des feuilles/.test(b.flowerText), no: (sp) => `${nm(sp)} ne joue pas ce tour-là.` },
  { id: 'six', topic: 'fleur', say: 'Une fleur à six pièces, comme le lis.', fits: (_sp, b) => b.flower[1] === 6, no: (sp) => `Compte bien : ${nm(sp)} n'en a pas six.` },
  { id: 'mexique', topic: 'milieu', say: 'Je rentre du Mexique et j\'ai le mal du pays.', fits: (sp, b) => /Mexique/.test(sp.origin + b.wild), no: (sp) => `${nm(sp)} ne vient pas du Mexique.` },
  { id: 'cap', topic: 'milieu', say: 'Ma sœur vit en Afrique du Sud. Une plante de là-bas ?', fits: (sp, b) => /Afrique du Sud|du Cap|Afrique australe|Cap-Oriental/.test(sp.origin + b.wild), no: (sp) => `${nm(sp)} ne vient pas d'Afrique du Sud.` },
  { id: 'japon', topic: 'milieu', say: 'Je prépare un petit jardin japonais.', fits: (sp, b) => /Japon/.test(sp.origin + b.wild), no: (sp) => `${nm(sp)} ne pousse pas au Japon.` },
  { id: 'bresil', topic: 'milieu', say: 'Je cherche une plante du Brésil.', fits: (sp, b) => /Brésil|Amazonie/.test(sp.origin + b.wild), no: (sp) => `${nm(sp)} ne vient pas du Brésil.` },
  { id: 'garrigue', topic: 'milieu', say: 'Une plante qui sente la garrigue et la Méditerranée.', fits: (sp, b) => /éditerran/.test(sp.origin + b.wild), no: (sp) => `${nm(sp)} n'est pas une plante de Méditerranée.` },
  { id: 'perchee', topic: 'milieu', say: 'Il paraît que certaines plantes vivent sur les arbres ?', fits: (_sp, b) => /Sur les (arbres|branches|troncs)|Dans les arbres|grimpe aux arbres/.test(b.wild), no: (sp) => `${nm(sp)} pousse les racines en terre.` },
  { id: 'marais', topic: 'milieu', say: 'Je veux une plante des tourbières et des marais.', fits: (_sp, b) => /ourbière|arais|Étangs|Eaux calmes/.test(b.wild), no: (sp) => `${nm(sp)} ne vit pas les pieds dans l'eau.` },
  { id: 'cuisine', topic: 'usage', say: 'J\'adore cuisiner. Une plante qui finisse dans l\'assiette ?', fits: (_sp, b) => b.use === 'cuisine', no: (sp) => `${nm(sp)} n'est pas une plante de cuisine.` },
  { id: 'tisane', topic: 'usage', say: 'Le soir, je bois toujours une infusion.', fits: (_sp, b) => b.use === 'tisane', no: (sp) => `Pas de tisane avec ${nm(sp)} !` },
  { id: 'parfum', topic: 'usage', say: 'Je compose un parfum. Qu\'avez-vous pour mon nez ?', fits: (_sp, b) => b.use === 'parfum', no: (sp) => `${nm(sp)} ne sert pas en parfumerie.` },
  { id: 'couleur', topic: 'usage', say: 'Je teins mes laines moi-même. Une plante à couleur ?', fits: (_sp, b) => b.use === 'teinture', no: (sp) => `On ne teint pas avec ${nm(sp)}.` },
  { id: 'drapeau', topic: 'usage', say: 'Une plante qui soit l\'emblème d\'un pays ou d\'une ville.', fits: (sp, b) => sp.id in EMBLEM || /fleurs? nationales?|emblème|drapeau|pièce autrichienne/.test(b.useText), no: (sp) => `Je ne connais ni pays ni ville qui ait choisi ${nm(sp)}.` },
];
/** Une fois sur deux, un client demande justement l'usage qu'il reste à découvrir d'une plante de l'étal. */
export function useWish(s: State, ids: string[], rng: Rng = Math.random, asked = new Set<string>()): Wish | null {
  if (rng() < 0.5) return null;
  const todo = WISHES.filter((w) => w.topic === 'usage' && !asked.has(w.id) && ids.some((id) => !known(s, id, 'usage') && grants(w, id)));
  return todo[Math.floor(rng() * todo.length)] ?? null;
}
/** Même le client qui veut « une fougère » la décrit au lieu de la nommer. */
export const FAMILY_SAY: Record<string, string> = {
  fougeres: 'Une plante sans fleurs, qui sème des spores.', orchidees: 'Une fleur dont un pétale sert de piste aux insectes.', succulentes: 'Une plante qui fait des réserves d\'eau dans son corps.', aromatiques: 'Une plante dont on froisse les feuilles pour les sentir.',
  fleurs: 'Une plante de jardin, qu\'on aime pour ses fleurs.', tropicales: 'Une plante des pays chauds et humides.', carnivores: 'Une plante qui mange des insectes.', arbustes: 'Une plante à tige de bois, qui vivra des années.',
};
/** Les mêmes envies en quelques mots, pour les clients qui en ont deux à la fois. */
const SHORT: Record<string, string> = {
  chat: 'sans danger pour mon chat', ombre: 'qui aime l\'ombre', soleil: 'qui tienne en plein soleil', oubli: 'qui supporte la soif', buee: 'qui aime l\'air humide', froid: 'qui aime la fraîcheur', arbre: 'avec du vrai bois',
  doux: 'au feuillage duveteux', decoupee: 'au feuillage découpé', gourde: 'aux feuilles gorgées d\'eau', cent: 'dont chaque fleur en réunit cent', clochette: 'à clochettes', six: 'à fleurs de six pièces', jamais: 'qui ne fleurit jamais',
  mexique: 'du Mexique', cap: 'd\'Afrique du Sud', japon: 'du Japon', bresil: 'du Brésil', garrigue: 'de Méditerranée', perchee: 'qui vive sur les arbres', marais: 'des marais', cuisine: 'qui se cuisine', tisane: 'bonne en infusion', parfum: 'qui serve en parfumerie', couleur: 'qui donne une teinture',
};
/** Deux envies à la fois : chacune convient à plusieurs plantes, les deux ensemble à bien moins. */
function both(a: Wish, z: Wish): Wish {
  return { id: `${a.id}+${z.id}`, say: `Je cherche une plante ${SHORT[a.id]}, et ${SHORT[z.id]}.`, topic: a.topic, parts: [a, z], fits: (sp, b) => a.fits(sp, b) && z.fits(sp, b), no: (sp) => (a.fits(sp, BOTANY[sp.id]) ? z : a).no(sp) };
}
export const WISH_BY_ID: Record<string, Wish> = Object.fromEntries(WISHES.map((w) => [w.id, w]));
export const grants = (w: Wish, id: string): boolean => w.fits(SPECIES_BY_ID[id], BOTANY[id]);
const SURE: Record<string, string> = {
  chat: 'Un chat peut la croquer sans danger.', ombre: 'Elle se plaît à l\'ombre.', soleil: 'Elle adore le plein soleil.', oubli: 'Elle supporte très bien la soif.', buee: 'Elle aime l\'air humide.', froid: 'Elle aime la fraîcheur.', nuit: 'Elle vit la nuit.', arbre: 'C\'est un arbuste, avec du vrai bois.',
  insectes: 'Ses feuilles sont des pièges à insectes.', gourde: 'Elle garde son eau dans ses feuilles épaisses.', parapluie: 'La tige s\'attache au milieu de sa feuille ronde.', doux: 'Un duvet couvre ses feuilles.', coeur: 'Ses feuilles sont en forme de cœur.', decoupee: 'Son feuillage est découpé en petites folioles.',
  jamais: 'Elle ne fleurit jamais.', cent: 'Chacune de ses fleurs en réunit des dizaines.', clochette: 'Ses fleurs pendent en clochettes.', piste: 'C\'est une orchidée : un de ses pétales sert de piste.', six: 'Sa fleur compte six pièces.',
};
/** Pourquoi cette plante répond à la demande, avec ce qui se voit ou se lit sur sa page. */
export function because(w: Wish, id: string): string {
  const b = BOTANY[id], sp = SPECIES_BY_ID[id];
  if (w.parts) return w.parts.map((p) => because(p, id)).join(' ');
  if (w.id === 'drapeau' && EMBLEM[id]) return EMBLEM[id];
  if (SURE[w.id]) return SURE[w.id];
  if (w.topic === 'fleur') return b.flowerText;
  if (w.topic === 'milieu') return /^Nulle/.test(b.wild) ? `Son origine : ${sp.origin}.` : b.wild;
  return b.useText;
}
/** Le joueur a-t-il déjà lu de quoi répondre ? Alors la bonne plante s'allume dans sa main. */
export const sure = (s: State, w: Wish, id: string): boolean => (w.parts ? w.parts.every((p) => sure(s, p, id)) : w.topic === 'soin' ? marks(s, id) >= 2 : known(s, id, w.topic));
/**
 * Une envie que l'une de ces plantes peut combler, mais pas toutes : il faut choisir.
 * `free` : les plantes qu'aucun autre client n'attend, l'envie en vise une. `asked` : les envies déjà entendues.
 * `two` : la part des clients qui posent deux conditions.
 */
export function wishFor(ids: string[], rng: Rng = Math.random, free: string[] = ids, asked = new Set<string>(), two = 0): Wish | null {
  const all = [...new Set(ids)], count = (w: Wish) => all.filter((id) => grants(w, id)).length, mine = (w: Wish) => !asked.has(w.id) && free.some((id) => grants(w, id));
  const any = <T>(l: T[]): T | null => (l.length ? l[Math.floor(rng() * l.length)] : null);
  if (two && all.length > 3 && rng() < two) {
    const a = any(WISHES.filter((w) => SHORT[w.id] && mine(w) && count(w) > 1));
    const pair = a && any(WISHES.filter((z) => z !== a && SHORT[z.id] && count(z) > 1).map((z) => both(a, z)).filter((w) => mine(w) && count(w) < Math.min(count(w.parts![0]), count(w.parts![1]))));
    if (pair) return pair;
  }
  return any(WISHES.filter((w) => { const n = count(w); return mine(w) && (n < all.length || all.length === 1) && (all.length < 4 || n <= all.length * 0.6); }));
}
