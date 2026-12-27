# Le Grainier

Un jeu pour apprendre les plantes en s'amusant. Le document de design complet est dans [docs/design.md](docs/design.md).

On se tient au milieu d'une verrière octogonale, en 3D, dessinée façon bande dessinée. On ouvre un sachet, on sème, on observe à la loupe, puis on part reconnaître les mêmes plantes dehors et on les trouve pour les clients qui les décrivent. Chaque geste se fait au doigt. Dehors, une brume a endormi la planète : on la fait reculer en replantant neuf clairières, et chacune rend une page du carnet de Mélisse. Tout tourne dans le navigateur, sans serveur ni publicité, hors ligne, avec une sauvegarde locale.

## Lancer le jeu

```bash
npm install
npm run dev      # serveur de développement, accessible depuis le téléphone sur le réseau local
npm test         # règles du jeu
npm run build    # version de production dans dist/
npm run e2e      # parcours complets dans un vrai navigateur, sur dist/ (npx playwright install chromium la première fois)
npm run single   # le jeu en un seul fichier : dist/le-grainier.html
```

- `?vitesse=20` accélère le temps, `?sans-histoire=1` saute la planche d'ouverture.
- `BALANCE=1 HOURS=8 npx vitest run tests/balance --disable-console-intercept` simule un joueur actif et affiche son rythme.
- Chaque demande de fusion lance les tests, la construction et les parcours (`.github/workflows/verifier.yml`).

## Organisation

Les règles ne dépendent pas de l'écran ; tout le reste les affiche ou les pilote.

- Priorité : `focus.ts` liste ce qui est endormi pour garder le jeu simple (cours du marché, concours, niveaux et trophées, cuve, taille, champignons, question du jour). Les données restent dans la partie ; remettre `true` suffit à réveiller un système.
- Règles : `data.ts` (catalogue), `sim.ts` (croissance, marché, achats, cave, sauvegarde), `story.ts` (textes et planches), `journey.ts` (clairières, habitués, découverte progressive), `extras.ts` (pépiniériste, alertes, question du jour, papillons, transmission de la serre).
- Savoir : `botany.ts` (feuille, fleur, milieu et usage des 109 espèces, sources dans `docs/botanique.md`), `seeds.ts` (la graine de chaque espèce et ce qui la réveille), `knowledge.ts` (découvertes, leçons, questions, demandes des clients), `plate.ts` (planches dessinées d'après les traits), `learn.ts` (loupe, plante inconnue, page de l'espèce). Une nouvelle espèce doit avoir sa fiche, un test le vérifie.
- Image : `styles.ts` (encre, trame, matériaux), `sculpt.ts`, `plants3d.ts`, `flowers.ts`, `props.ts`, `people.ts`, `themes.ts`, `pavilion.ts`, `ruin.ts` (la serre à l'abandon), `scene.ts` (la verrière), `stage.ts` (le moteur 3D partagé par les autres scènes), `quality.ts` (détail ajusté au téléphone).
- Écrans : `ui.ts` (gestes de la serre), `care.ts` (vue rapprochée d'un pot : semer, arroser, cueillir), `dew.ts` (rosée), `guide.ts` (la main qui montre), `objects.ts` et `icons.ts` (objets sculptés et photographiés, qui servent d'icônes), `backdrop.ts` (décors des jeux de geste), `sheets.ts` et `panels.ts` (panneaux), `trekui.ts`, `planet.ts` et `pick.ts` (expédition), `comic.ts` (planches), `stall.ts`, `studio.ts`, `cellar.ts`, `caveui.ts` et `wake.ts` (la cave, le meuble à graines et son établi), `cutting.ts`, `pollen.ts`, `visitor.ts` (papillons).
- Son : `sound.ts` (effets) et `music.ts` (musique composée à la volée), sans fichier audio.

## Polices

`src/fonts/` contient Lilita One, Nunito et Patrick Hand, sous licence OFL (textes joints).

## Sauvegarde

La partie est écrite toutes les quatre secondes dans `localStorage`, avec une copie de secours toutes les cinq minutes, reprise si la première est illisible. Les réglages permettent de copier la partie et de la coller sur un autre appareil. `sim.parse` remet à niveau toutes les anciennes versions : la compléter à chaque nouveau champ obligatoire.

## Mettre en ligne

`dist/` est un site statique, à servir en HTTPS à la racine d'un domaine. Le jeu s'installe alors sur l'écran d'accueil et marche hors ligne (`public/sw.js`). Changer `CACHE` dans ce fichier vide les anciennes copies.
