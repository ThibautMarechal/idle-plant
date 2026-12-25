/**
 * Le jeu se recentre sur la connaissance des plantes. Ce qui n'apprend rien est endormi, pas supprimé :
 * les parties gardent leurs données, et réveiller un système tient à un mot ici.
 */
export const LIVE = {
  /** Cours par famille, nouvelles, alertes et pépiniériste. Endormi : chaque plante a son prix, toujours le même. */
  market: false,
  /** Concours de saison. */
  contest: false,
  /** Niveaux de jardinier et trophées. Endormis : c'est le rang du carnet qui dit où l'on en est. */
  levels: false,
  /** Cuve, vannes et pompe. Endormies : l'arrosage automatique arrose, un point c'est tout. */
  tank: false,
  /** Taille à mi-croissance. */
  prune: false,
  /** Bacs de champignons de la cave. */
  mushrooms: false,
  /** Croiser deux espèces d'une même famille : la nature ne le permet presque jamais, le jeu ne l'enseigne plus. */
  cross: false,
  /** Question du jour. */
  quiz: false,
};
