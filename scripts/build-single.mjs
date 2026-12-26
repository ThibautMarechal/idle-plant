// Assemble dist/ en une seule page HTML autonome (pratique pour partager une version de test).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const assets = readdirSync('dist/assets');
const js = readFileSync('dist/assets/' + assets.find((f) => f.endsWith('.js')), 'utf8').replace(/<\/script/gi, '<\\/script');
const css = readFileSync('dist/assets/' + assets.find((f) => f.endsWith('.css')), 'utf8')
  // Les polices voyagent dans la page : la version en un seul fichier ne charge rien.
  .replace(/url\((?:\.\/|\/assets\/)?([\w.-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync('dist/assets/' + f).toString('base64')})`);
const body = readFileSync('index.html', 'utf8').match(/<div id="app">[\s\S]*?<\/div>\s*(?=<script)/)[0];
const out = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Le Grainier</title>
<meta name="claude:search" content="Le Grainier, jeu de plantes à jouer au doigt sur téléphone. On sème et on soigne 109 espèces dans une verrière en 3D dessinée comme une bande dessinée, on vend au marché, on tourne ses pots, et on part en expédition replanter des clairières endormies par la brume. Jeu idle, collection, jardinage.">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>html,body{height:100%}${css}:root{--safe-b:0px;--safe-t:0px}</style>
</head>
<body>
${body}
<script type="module">${js}</script>
</body>
</html>
`;
writeFileSync('dist/le-grainier.html', out);
console.log('dist/le-grainier.html', Math.round(out.length / 1024) + ' Ko');
