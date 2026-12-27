/** Le contenu de chaque panneau, un par fonction. `ui` donne l'état et le panneau ouvert. */
import { MUSHROOMS, SOILS, SOIL_IDS, BASKETS, LANDS, LAND_BIOMES, growsIn, DAY_LENGTH, GARDEN_EXT, TANKS, GEAR, GEAR_IDS, BIOMES, GARDEN, GARDEN_FIRST, GARDEN_INDEX, SEASONS, FAMILIES, FAMILY_IDS, GLAZES, LEVEL_WORDS, POT_SIZES, RARITIES, SLOTS_PER_ZONE, SPECIES, SPECIES_BY_ID, STAGES, ZONES } from './data';
import type { Species } from './data';
import { CUTTABLE } from './botany';
import { LIVE } from './focus';
import * as journey from './journey';
import * as sim from './sim';
import { pageHtml } from './learn';
import { almanacHtml, legacyHtml, marketHtml, quizHtml, settingsHtml, shopHtml, trekHtml } from './panels';
import type { UI } from './ui';
import { built, junkLeft, nextWork, ROOF, waits, WORKS } from './works';
import { clock, conditions, EMOJI, esc, fmt, mult, needsChips, potLabel, rarTag, stars, theSoil, tile, vname } from './uikit';

export function head(title: string): string {
  return `<div class="sh-head"><h2 class="${title.length > 17 ? 'long' : ''}">${title.replace(/^(\p{Extended_Pictographic}\uFE0F?)\s*/u, '<i>$1</i>')}</h2><button class="x" data-act="close">✕</button></div>`;
}

export function sheetHtml(ui: UI): string {
  const s = ui.s;
  switch (ui.kind) {
    case 'buypot': return buyPotHtml(ui);
    case 'soins': return plantHtml(ui);
    case 'packets': return packetsHtml(ui);
    case 'market': return marketHtml(ui);
    case 'shop': return shopHtml(ui);
    case 'almanac': return almanacHtml(ui);
    case 'fiche': return ficheHtml(ui, SPECIES_BY_ID[ui.argId]);
    case 'zone': return zoneHtml(ui);
    case 'work': return workHtml(ui);
    case 'gext': return gardenExtHtml(ui);
    case 'water': return waterHtml(ui);
    case 'soil': return soilHtml(ui);
    case 'vitrine': return vitrineHtml(ui);
    case 'atelier': return atelierHtml(ui);
    case 'trophies': return trophiesHtml(ui);
    case 'season': return seasonHtml(ui);
    case 'trek': return trekHtml(ui);
    case 'quiz': return quizHtml(ui);
    case 'reglages': return settingsHtml(ui);
    case 'legs': return legacyHtml(ui);
    default: return '';
  }
  void s;
}

export function zoneLine(ui: UI, i: number): string {
  const z = sim.zoneOfSlot(i);
  const c = sim.zoneClimate(ui.s, z);
  return `<p class="sub">${z.icon} <b>${ui.zname(ZONES.indexOf(z))}</b> : ${LEVEL_WORDS.light[c.light].toLowerCase()}, ${LEVEL_WORDS.temp[c.temp].toLowerCase()}, ${LEVEL_WORDS.hum[c.hum].toLowerCase()}.</p>`;
}

export function vitrineHtml(ui: UI): string {
  const s = ui.s;
  const tips = Math.floor(s.tips);
  const perMin = sim.showcaseRate(s) * 60;
  const cap = Math.floor(sim.showcaseRate(s) * sim.TIP_CAP_SECONDS), full = cap > 0 && tips >= cap - 1;
  const free = s.showcase.filter((h) => !h).length;
  const rows = s.showcase.map((h, k) => {
    if (!h) return '';
    const sp = SPECIES_BY_ID[h.sp];
    const rate = sp.value * sim.qualityMult(h.q) * sim.VARIANT_MULT[h.vr] * sim.TIP_RATE * 60;
    return `<div class="card"><div class="ico">${EMOJI[sp.id]}</div><div class="mid"><div class="nm">${esc(vname(sp, h.vr))}</div><div class="ds">${sim.qualityWord(h.q)} · ${rate.toFixed(1).replace('.', ',')} 🪙 par minute</div></div><button class="btn small" data-act="unshow" data-arg="${k}">Vendre ${fmt(sim.saleValue(s, h))} 🪙</button></div>`;
  }).join('');
  return head('🏛️ Vitrine') + `<div class="sh-body">
    <p class="sub">Les plantes exposées attirent des visiteurs qui laissent des pourboires, même en ton absence.</p>
    <div class="facts"><span class="chip">👥 ${fmt(s.visitors)} visiteurs</span><span class="chip">🪙 ${perMin.toFixed(1).replace('.', ',')} par minute</span><span class="chip${full ? ' ok' : ''}">${full ? 'Caisse pleine' : `Caisse de ${fmt(cap)} 🪙`}</span></div>
    <button class="btn gold wide" data-act="tips" ${tips > 0 ? '' : 'disabled'}>Ramasser les pourboires · ${fmt(tips)} 🪙</button>
    ${rows}
    ${free ? `<p class="sub center">${free} socle${free > 1 ? 's' : ''} libre${free > 1 ? 's' : ''} : touche une plante en fleur, puis «\u00a0Exposer\u00a0».</p>` : ''}</div>`;
}

/** Arrosage automatique : la cuve, la pompe, une vanne par zone. */
export function waterHtml(ui: UI): string {
  const s = ui.s;
  if (!s.upgrades.water) {
    const can = s.coins >= sim.PRICES.water;
    return head('💧 Arrosage automatique') + `<div class="sh-body">
      <p class="sub">Un goutte-à-goutte arrose chaque pot dès qu'il a soif, ${LIVE.tank ? 'en puisant dans une cuve d\'eau de pluie. La pluie de la nuit la remplit à chaque lever du jour, et tu peux pomper à la main entre-temps.' : 'de jour comme de nuit. Tu n\'auras plus à y penser.'}</p>
      <button class="btn primary wide" data-act="upgrade" data-arg="water" ${can ? '' : 'disabled'}>Installer · ${fmt(sim.PRICES.water)} 🪙</button>
      ${can ? '' : `<p class="sub center">Il te manque ${fmt(sim.PRICES.water - s.coins)} 🪙.</p>`}</div>`;
  }
  if (!LIVE.tank) return head('💧 Arrosage automatique') + '<div class="sh-body"><p class="sub">Le goutte-à-goutte est installé : il arrose tous tes pots.</p></div>';
  const left = sim.tankOf(s), cap = sim.tankCap(s), size = s.tankSize ?? 0;
  const plants = s.slots.filter((sl, i) => sl.plant && !s.dry?.[sim.zoneIndexOfSlot(i)]).length;
  // Un pot boit environ une fois toutes les WATER_DURATION secondes le jour, deux fois moins la nuit.
  const perDay = Math.round(plants * (DAY_LENGTH / sim.WATER_DURATION) * 0.8);
  const next = TANKS[size + 1];
  const zones = [...ZONES.map((_, z) => z), ...(s.zonesOpen[GARDEN_INDEX] ? [GARDEN_INDEX] : [])].filter((z) => s.zonesOpen[z]).map((z) => {
    const n = s.slots.filter((sl, i) => sl.plant && sim.zoneIndexOfSlot(i) === z).length;
    const on = !s.dry?.[z];
    return `<div class="card"><div class="ico">${(ZONES[z] ?? GARDEN).icon}</div><div class="mid"><div class="nm">${ui.zname(z)}</div><div class="ds">${n} plante${n > 1 ? 's' : ''}${on ? '' : ' · à arroser à la main'}</div></div><button class="btn small ${on ? 'primary' : ''}" data-act="valve" data-arg="${z}">${on ? 'Ouverte' : 'Fermée'}</button></div>`;
  }).join('');
  return head('💧 Arrosage automatique') + `<div class="sh-body">
    <h3>${TANKS[size].name}</h3>
    <div class="tankbar"><i style="width:${Math.round(100 * left / cap)}%"></i><span>${Math.floor(left)} / ${cap} arrosages</span></div>
    <p class="sub">${plants ? `Tes ${plants} plantes arrosées boivent environ ${perDay} arrosages par jour. ${perDay > cap ? 'La cuve ne tient pas la journée : ferme une vanne, pompe ou agrandis-la.' : 'La cuve tient la journée.'}` : 'Aucune plante à arroser pour l\'instant.'} La pluie de la nuit la remplit au lever du jour, dans ${clock(sim.untilDawn(s))}.</p>
    <button class="btn gold wide" data-act="pump" ${left >= cap ? 'disabled' : ''}>Pomper à la main</button>
    <h3>Vannes</h3>
    ${zones}
    ${next ? `<h3>Agrandir</h3><div class="card"><div class="ico">💧</div><div class="mid"><div class="nm">${next.name}</div><div class="ds">${next.cap} arrosages au lieu de ${cap}.</div></div><button class="btn ${s.coins >= next.price ? 'primary' : ''} small" data-act="buytank" ${s.coins >= next.price ? '' : 'disabled'}>${fmt(next.price)} 🪙</button></div>` : ''}</div>`;
}

/** Agrandir le jardin : la parcelle suivante, son prix, ce qu'elle apporte. */
export function gardenExtHtml(ui: UI): string {
  const s = ui.s;
  const n = s.gardenExt ?? 0;
  const e = GARDEN_EXT[Math.min(n, GARDEN_EXT.length - 1)];
  if (n >= GARDEN_EXT.length) return head('🌳 Le jardin') + '<div class="sh-body"><p class="sub">Toutes les parcelles du jardin sont aménagées.</p></div>';
  const early = ui.arg > n;
  const can = !early && s.coins >= e.price;
  return head(`🌳 ${e.name}`) + `<div class="sh-body">
    <p class="sub">${early ? `Cette parcelle viendra après « ${e.name} », de l'autre côté de l'allée.` : e.text + ' Comme le reste du jardin, son climat change à chaque saison.'}</p>
    <button class="btn primary wide" data-act="buygext" ${can ? '' : 'disabled'}>Aménager ${e.name.toLowerCase()} · ${fmt(e.price)} 🪙</button>
    ${can || early ? '' : `<p class="sub center">Il te manque ${fmt(e.price - s.coins)} 🪙.</p>`}</div>`;
}

/** Le chantier du moment : ce qu'il apporte, ce qui manque, ce qu'il coûte. */
export function workHtml(ui: UI): string {
  const s = ui.s, job = nextWork(s);
  if (!job) return head('La serre') + '<div class="sh-body"><p class="sub">Toute la serre est debout.</p></div>';
  const left = junkLeft(s, job.wall), need = waits(s, job), done = WORKS.filter((w) => built(s, w.wall)).length, step = (ok: boolean, text: string) => `<div class="kv step${ok ? ' ok' : ''}"><span>${text}</span><b>${ok ? 'Fait' : ''}</b></div>`;
  const why = left ? 'Débarrasse d\'abord les débris' : need ? `Encore ${need} espèce${need > 1 ? 's' : ''} à faire fleurir` : s.coins < job.cost ? `Il te manque ${fmt(job.cost - s.coins)} 🪙` : '';
  return head(job.name) + `<div class="sh-body">
    <p class="sub">${job.text}</p>
    ${job.wall < ROOF ? step(!left, left ? `Débris à enlever du doigt : ${left}` : 'Débarrassé') : ''}${job.from ? step(!need, `${job.from} espèce${job.from > 1 ? 's' : ''} fleurie${job.from > 1 ? 's' : ''} dans ton carnet`) : ''}
    <button class="btn primary wide" data-act="repair" data-arg="${job.id}" ${why ? 'disabled' : ''}>${why || `Réparer · ${fmt(job.cost)} 🪙`}</button>
    <p class="sub center">Serre remise debout : ${done} sur ${WORKS.length}</p></div>`;
}

export function zoneHtml(ui: UI): string {
  const s = ui.s;
  const garden = ui.arg === GARDEN_INDEX;
  const z = ZONES[ui.arg] ?? GARDEN;
  const price = sim.ZONE_PRICES[ui.arg];
  const can = s.coins >= price;
  const c = sim.zoneClimate(s, z);
  const fans = SPECIES.filter((sp) => sim.fitOf(sp, c) >= 1 && s.disc[sp.id]?.seen).map((sp) => `${EMOJI[sp.id]} ${sp.name}`);
  return head(`${z.icon} ${ui.zname(ui.arg)}`) + `<div class="sh-body">
    <p class="sub">${garden ? 'Derrière la porte, un jardin en plein air : trois emplacements de plus. Son climat change à chaque saison.' : 'Ce coin est encore encombré. Aménage-le pour gagner trois emplacements.'}</p>
    ${zoneLine(ui, garden ? GARDEN_FIRST : ui.arg * SLOTS_PER_ZONE)}
    <p class="sub">${fans.length ? 'En ce moment, parfaite pour : ' + fans.join(', ') + '.' : 'Une graine qui s\'y plaît est offerte avec.'}</p>
    <button class="btn primary wide" data-act="openzone" ${can ? '' : 'disabled'}>Aménager · ${fmt(price)} 🪙</button>
    ${can ? '' : `<p class="sub center">Il te manque ${fmt(price - s.coins)} 🪙.</p>`}</div>`;
}

export function paintTarget(ui: UI): sim.PotDesign | undefined {
  const { where, k } = ui.paintAt;
  if (where === 'shelf') return ui.s.shelf[k];
  return ui.s.slots[k]?.pot ? ui.s.slots[k].pd ?? { size: 1, glaze: 0, pat: 0 } : undefined;
}

export function buyPotHtml(ui: UI): string {
  const s = ui.s;
  const price = sim.potPrice(s);
  const can = s.coins >= price;
  const shelf = s.shelf.map((pd, k) => `<button class="card" data-act="place" data-arg="${k}"><div class="ico" data-pot="${k}">🏺</div><div class="mid"><div class="nm">${potLabel(pd)}</div><div class="ds">Façonné à l'atelier</div></div><div class="end">Poser</div></button>`).join('');
  return head('🏺 Emplacement libre') + `<div class="sh-body">${zoneLine(ui, ui.arg)}
    ${shelf ? `<h3>Tes pots façonnés</h3>${shelf}` : ''}
    <h3>Pot tout fait</h3>
    <p class="sub">Un petit pot en terre cuite, tout de suite. Les pots moyens et grands, pour les arbustes et les grandes plantes, se façonnent à l'atelier.</p>
    <button class="btn primary wide" data-act="buypot" ${can ? '' : 'disabled'}>Acheter un petit pot · ${fmt(price)} 🪙</button>
    ${can ? '' : `<p class="sub center">Il te manque ${fmt(price - s.coins)} 🪙.</p>`}
    ${journey.unlocked(s, 'atelier') ? '<button class="btn wide" data-act="nav" data-arg="atelier">🏺 Aller à l\'atelier</button>' : ''}</div>`;
}

export function atelierHtml(ui: UI): string {
  const s = ui.s;
  const oven = sim.OVENS[s.oven], up = sim.OVENS[s.oven + 1], speed = oven.speed;
  const fires = s.fires.map((f) => (f.left > 0
    ? `<div class="kv"><span>${POT_SIZES[f.size - 1].name}, ${f.out ? 'chez Odile' : 'dans ton four'}</span><b>${clock(f.left / (f.out ? 1 : speed))}</b></div><div class="kilnbar"><i style="width:${Math.round((1 - f.left / POT_SIZES[f.size - 1].fire) * 100)}%"></i></div>`
    : `<button class="btn gold wide" data-act="kiln">🏺 ${f.out ? 'Odile a rapporté un' : 'Sortir du four le'} ${POT_SIZES[f.size - 1].name.toLowerCase()}</button>`)).join('');
  const kiln = `<p class="sub">${s.oven ? `${oven.name} : ${oven.text}` : 'Tu n\'as pas de four. Odile, la potière, cuit tes pots chez elle : elle se fait payer, mais elle en prend jusqu\'à six à la fois.'}</p>${fires}
    ${up ? `<div class="card"><div class="mid"><div class="nm">${up.name}</div><div class="ds">${up.text}</div></div><button class="btn small ${s.coins >= up.price ? 'primary' : ''}" data-act="oven" ${s.coins >= up.price ? '' : 'disabled'}>${fmt(up.price)} 🪙</button></div>` : ''}`;
  const sizes = POT_SIZES.map((d, n) => {
    const ok = s.clay >= d.clay && (sim.ovenFree(s) || sim.odileFree(s) && s.coins >= sim.ODILE[n]);
    const what = n === 0 ? 'Pour la plupart des plantes.' : n === 1 ? 'Pour les grandes plantes et les petits arbustes.' : 'Pour les arbres : figuier, olivier, citronnier, érable.';
    return `<button class="card" data-act="wheel" data-arg="${n + 1}" ${ok ? '' : 'style="opacity:.6"'}><div class="ico" style="font-size:${18 + n * 7}px">🏺</div><div class="mid"><div class="nm">${d.name} · ${d.clay} 🧱</div><div class="ds">${what} Cuisson ${d.fire < 60 ? d.fire + ' s' : Math.round(d.fire / 60) + ' min'}.</div></div><div class="end">Tourner</div></button>`;
  }).join('');
  const shelf = s.shelf.map((pd, n) => `<div class="card"><div class="ico" data-pot="${n}">🏺</div><div class="mid"><div class="nm">${potLabel(pd)}</div><div class="ds">À poser dans un emplacement libre.</div></div><button class="btn small" data-act="paintshelf" data-arg="${n}">🎨 Peindre</button></div>`).join('');
  const next = sim.CLAY_EVERY - s.clayAcc;
  return head('🏺 Atelier de poterie') + `<div class="sh-body">
    <div class="kv"><span>🧱 Argile</span><b>${s.clay}${s.clay > sim.clayCap(s) ? '' : ` / ${sim.clayCap(s)}`}${s.clay < sim.clayCap(s) ? ` · +1 dans ${clock(next)}` : ' · bac plein'}</b></div>
    <h3>Cuisson</h3>${kiln}
    <h3>Tour de potier</h3>${sizes}
    <h3>Étagère (${s.shelf.length}/${sim.SHELF_CAP})</h3>${shelf || '<p class="sub">Aucun pot en attente.</p>'}
    <p class="sub">Un fond accordé à la famille de la plante la fait pousser ${Math.round((sim.HARMONY_SPEED - 1) * 100)} % plus vite.</p></div>`;
}

const THIRST = ['', '💧 boit peu', '💧 boit normalement', '💧 boit beaucoup'];
const THIRST_LONG = ['', 'Rare : laisse sécher la terre, l\'excès d\'eau l\'abîme', 'Régulier', 'Fréquent : sa terre sèche vite'];

/** Choisir la terre d'un pot : chacune a ses plantes de prédilection. */
export function soilHtml(ui: UI): string {
  const s = ui.s, slot = s.slots[ui.arg];
  if (!slot?.pot) return head('Terre') + '<div class="sh-body"></div>';
  const cur = sim.soilOf(slot), p = slot.plant, sp = p ? SPECIES_BY_ID[p.sp] : null;
  const rows = SOIL_IDS.map((k) => {
    const d = SOILS[k], here = k === cur, can = s.coins >= d.price;
    const best = sp && sp.soil === k ? ' <span class="chip ok">Idéale</span>' : '';
    const end = here ? '<span class="chip ok">Dans ce pot</span>' : `<button class="btn ${can ? 'primary' : ''} small" data-act="setsoil" data-arg="${k}" ${can ? '' : 'disabled'}>${d.price ? `${fmt(d.price)} 🪙` : 'Gratuit'}</button>`;
    return `<div class="card"><div class="ico"><i class="soilchip" style="background:#${d.color.toString(16).padStart(6, '0')}"></i></div><div class="mid"><div class="nm">${d.name}${best}</div><div class="ds">${d.text}</div></div>${end}</div>`;
  }).join('');
  return head(sp ? `🟫 Rempoter ${esc(sp.name)}` : '🟫 Terre du pot') + `<div class="sh-body">
    <p class="sub">${sp ? `${esc(sp.name)} aime surtout ${theSoil(sp.soil ?? 'universel')}. Rempoter la secoue un peu.` : 'Chaque plante a sa terre préférée : dans la bonne, elle pousse plus vite et plus belle.'}</p>
    ${rows}</div>`;
}

const EMPTY = '<h3>Et cette fleur ?</h3><div class="tiles"></div>';
/** Le détail d'un pot : ce qui va, ce qui ne va pas, et ce qu'on fait plus rarement. */
export function plantHtml(ui: UI): string {
  const s = ui.s, slot = s.slots[ui.arg], p = slot.plant, soil = sim.soilOf(slot), sp = p ? SPECIES_BY_ID[p.sp] : null;
  const acts = `<div class="tiles">${tile('soil', '🟫', p ? 'Rempoter' : 'Terre', { hot: !!sp && soil !== sp.soil && p!.prog < 1 })}${tile('paintslot', '🎨', 'Peindre')}${sp ? tile('fiche', '📖', 'Sa page', { arg: sp.id }) : tile('stow', '📦', 'Ranger')}</div>`;
  // Le pot et sa terre ne se lisent qu'à vide : avec une plante, son avis suffit.
  const pot = `<div class="kv"><span>Pot</span><b>${potLabel(slot.pd)}</b></div><div class="kv"><span>Terre</span><b>${SOILS[soil].name}</b></div>`;
  if (!p || !sp) return head('🏺 Ce pot') + `<div class="sh-body">${pot}${acts}</div>`;
  const vr = sim.stageOf(p.prog) >= 2 ? p.vr : 0, ripe = p.prog >= 1, fee = sim.CROSS_FEE[sp.rarity];
  // Ce qu'on fait plus rarement d'une fleur : la multiplier, la croiser, l'exposer.
  const more = ripe ? `<h3>Et cette fleur ?</h3><div class="tiles">${CUTTABLE.has(sp.id) ? tile('cutting', '✂️', 'Bouturer') : ''}${LIVE.cross && fee && sim.collection(s).bloomed >= 9 ? tile('cross', '🧬', 'Croiser', s.slots.some((_, j) => !sim.crossBlock(s, ui.arg, j)) ? { note: `${fee} 🪙` } : { off: true, note: 'sans partenaire' }) : ''}${journey.unlocked(s, 'vitrine') ? tile('show', '🏛️', 'Exposer', { off: !s.showcase.some((h) => !h) }) : ''}</div>` : '';
  return head(`${EMOJI[sp.id]} ${esc(vname(sp, vr))}`) + `<div class="sh-body">
    <div class="facts"><span class="chip">⭐ ${sim.qualityWord(p.q)}</span><span class="chip">${THIRST[sp.thirst ?? 2]}</span>${sim.harmony(slot) ? '<span class="chip ok">💚 pot accordé</span>' : ''}${sim.inSeason(s, sp) ? '<span class="chip ok">de saison</span>' : ''}${vr ? `<span class="chip var">✨ ${sim.VARIANT_NAMES[vr]} · ${RARITIES[sim.VARIANT_RARITY[vr]].name}</span>` : ''}</div>
    ${ripe ? '<p class="sub">Elle a fleuri. Pour la prochaine :</p>' : ''}${conditions(sp, sim.zoneClimate(s, sim.zoneOfSlot(ui.arg)), soil, ripe)}${more === EMPTY ? '' : more}${acts}</div>`;
}

export function packetsHtml(ui: UI): string {
  const s = ui.s;
  const wait = Math.max(0, Math.ceil(s.packetIn));
  const spare = sim.spareSeeds(s);
  const timer = `${Math.floor(wait / 60)} min ${String(wait % 60).padStart(2, '0')}`;
  const seeds = Object.keys(s.seeds).map((id) => {
    const sp = SPECIES_BY_ID[id];
    return `<div class="card"><button class="ico" data-act="fiche" data-arg="${id}">${EMOJI[id]}</button><div class="mid"><div class="nm">${esc(sp.name)} ×${s.seeds[id]}</div><div class="ds">${rarTag(sp)}</div></div><button class="btn small" data-act="compost" data-arg="${id}">En engrais</button></div>`;
  }).join('');
  return head('🎁 Sachets de graines') + `<div class="sh-body">
    <p class="sub">Un sachet gratuit toutes les ${Math.round(sim.PACKET_EVERY / 60)} minutes, jusqu'à ${sim.MAX_PACKETS} en attente.</p>
    <button class="btn gold wide" data-act="free" ${s.packets > 0 ? '' : 'disabled'}>${s.packets > 0 ? `Ouvrir un sachet gratuit (${s.packets})` : `Prochain sachet dans ${timer}`}</button>
    <button class="btn wide" data-act="buypacket" ${s.coins >= sim.PRICES.packet ? '' : 'disabled'}>Sachet mystère · ${sim.PRICES.packet} 🪙</button>
    <h3>Mes graines</h3><p class="sub">Une graine en trop devient une dose d'engrais 🧪 (tu en as ${s.fert}).</p>${spare > 1 ? `<button class="btn wide" data-act="compostall">Composter le surplus · +${spare} 🧪</button><p class="sub center">Tu gardes ${sim.SEED_KEEP} graines de chaque.</p>` : ''}${seeds || '<p class="sub">Aucune graine en attente. Touche un pot vide dans la serre pour semer.</p>'}</div>`;
}

export function seasonHtml(ui: UI): string {
  const s = ui.s;
  const se = sim.seasonOf(s);
  const season = SEASONS[se.index];
  const next = SEASONS[(se.index + 1) % SEASONS.length];
  const ct = sim.contestOf(s);
  const tiers = sim.CONTEST.map((c, k) => {
    const end = k < ct.claimed ? '<span class="chip ok">Remporté</span>'
      : k === ct.claimed && ct.blooms >= c.need ? `<button class="btn gold small" data-act="contest">Réclamer</button>`
        : `<span class="chip">${Math.min(ct.blooms, c.need)} / ${c.need}</span>`;
    return `<div class="card"><div class="ico">${['🥉', '🥈', '🥇'][k]}</div><div class="mid"><div class="nm">Palier ${c.label}</div><div class="ds">+${c.coins} 🪙 · +${c.clay} argile${k === 2 ? ' · 2 sachets' : ''}</div></div>${end}</div>`;
  }).join('');
  const fams = season.fams.map((f) => `${FAMILIES[f].icon} ${FAMILIES[f].name}`).join(' et ');
  return head(`${season.icon} ${season.name}`) + `<div class="sh-body">
    <p class="sub">${season.text}</p>
    <div class="kv"><span>Heure</span><b>${sim.isNight(s) ? '🌑' : '☀️'} ${Math.floor(sim.hourOf(s))} h · ${sim.isNight(s) ? 'nuit' : 'jour'} ${sim.dayOf(s) + 1}</b></div>
    <p class="sub">Une journée dure une heure. La nuit, tout ralentit sauf les plantes nocturnes.</p>
    <div class="kv"><span>Familles de saison</span><b>${fams}</b></div>
    <div class="kv"><span>Bonus</span><b>Croissance +${Math.round((sim.SEASON_SPEED - 1) * 100)} %</b></div>
    <div class="kv"><span>Saison suivante</span><b>${next.icon} ${next.name} dans ${clock(se.left)}</b></div>
    ${LIVE.contest ? `<h3>Concours de la saison</h3>
    <p class="sub">Fais fleurir les familles de saison avant qu'elle ne se termine.</p>
    <div class="big">${ct.blooms} 🌼</div>
    ${tiers}` : ''}</div>`;
}

export function trophiesHtml(ui: UI): string {
  const s = ui.s;
  const lv = sim.levelOf(s);
  const rank = (x: sim.Trophy) => (sim.trophyReady(s, x) ? 0 : s.trophies?.[x.id] ? 2 : 1);
  const rows = [...sim.TROPHIES].sort((a, b) => rank(a) - rank(b)).map((x) => {
    const [a, b] = x.at(s);
    const done = !!s.trophies?.[x.id];
    const end = done ? '<span class="chip ok">Obtenu</span>'
      : a >= b ? `<button class="btn gold small" data-act="trophy" data-arg="${x.id}">+${fmt(x.reward)} 🪙</button>`
        : `<span class="chip">${fmt(a)} / ${fmt(b)}</span>`;
    return `<div class="card" ${done ? 'style="opacity:.6"' : ''}><div class="ico">${x.icon}</div><div class="mid"><div class="nm">${esc(x.name)}</div><div class="ds">${esc(x.text)}</div>${done || a >= b ? '' : `<div class="prog" style="height:6px;margin-top:5px"><i style="width:${Math.round(100 * a / b)}%"></i></div>`}</div>${end}</div>`;
  }).join('');
  const got = sim.TROPHIES.filter((x) => s.trophies?.[x.id]).length;
  return head('🎓 Jardinier') + `<div class="sh-body">
    <div class="big">Niveau ${lv.level}</div>
    <div class="prog"><i style="width:${Math.round(100 * lv.into / lv.span)}%"></i></div>
    <p class="sub center">${fmt(lv.into)} / ${fmt(lv.span)} points avant le niveau suivant, qui offre des pièces, de l'argile et un sachet.</p>
    <h3>Trophées (${got}/${sim.TROPHIES.length})</h3>${rows}</div>`;
}

export function ficheHtml(ui: UI, sp: Species): string {
  const s = ui.s;
  const d = s.disc[sp.id];
  const bloomed = !!d?.bloomed;
  // Durée de culture, comptée en journées de jeu quand elle dépasse l'heure.
  const mins = Math.round(sp.grow / 60);
  const grow = sp.grow >= DAY_LENGTH ? `${String(Math.round(sp.grow / DAY_LENGTH * 10) / 10).replace('.', ',')} jour${sp.grow >= 2 * DAY_LENGTH ? 's' : ''}` : `${mins} min`;
  const zones = [...ZONES, ...(s.zonesOpen[GARDEN_INDEX] ? [GARDEN] : [])].filter((z) => sim.fitOf(sp, sim.zoneClimate(s, z)) >= 1).map((z) => ui.zname(ZONES.indexOf(z)));
  const wild = BIOMES.filter((b) => growsIn(sp, b)).map((b) => `${b.icon} ${b.name}${sp.home ? ` (${LANDS[Math.floor(BIOMES.indexOf(b) / LAND_BIOMES)].name.toLowerCase()})` : ''}`);
  const growing = s.slots.filter((sl) => sl.plant?.sp === sp.id).length;
  const kv = (k: string, v: string) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  return head(`${EMOJI[sp.id]} ${esc(sp.name)}`) + `<div class="sh-body">
    <div>${rarTag(sp)} <span class="st">${stars(sim.starsOf(d))}</span>${sp.night ? ' <span class="chip">🌑 Nocturne</span>' : ''}</div>
    ${pageHtml(s, sp.id)}
    ${bloomed ? `<div class="fact">${esc(sp.fact)}</div>` : ''}
    ${!bloomed && !sp.home && !(s.seeds[sp.id] > 0) && !growing && s.hints?.f_shop ? `<button class="btn ${s.coins >= sim.seedPrice(sp) ? 'gold' : ''}" data-act="seedorder" data-arg="${sp.id}">Faire venir une graine · ${fmt(sim.seedPrice(sp))} 🪙</button>` : ''}
    <h3>Ce qu'elle aime</h3>${needsChips(sp)}
    <details class="fold" ontoggle="this.open&&this.closest('.sh-body').scrollBy({top:this.getBoundingClientRect().top-this.closest('.sh-body').getBoundingClientRect().top-64,behavior:'smooth'})"><summary>La cultiver et la trouver</summary>
    <p class="sub">${zones.length ? `Idéal : ${zones.join(', ')}.` : 'Aucun coin parfait pour l\'instant : choisis le moins mauvais ou équipe la serre.'}</p>
    ${kv('Terre', SOILS[sp.soil ?? 'universel'].name)}
    ${kv('Arrosage', THIRST_LONG[sp.thirst ?? 2])}
    ${sim.sizeOf(sp) > 1 ? kv('Pot nécessaire', POT_SIZES[sim.sizeOf(sp) - 1].name + ' ou plus grand') : ''}
    ${kv('Du semis à la fleur', `${grow} dans un coin idéal`)}
    ${kv('Taille adulte', esc(sp.height))}
    ${sp.pets ? kv('Chats et chiens', sp.pets === 'ok' ? 'Sans danger' : 'Toxique si mâchouillée') : ''}
    ${bloomed ? `<div class="fact">${esc(sp.tip)}</div>` : ''}
    <h3>Où la trouver</h3>
    ${kv('Dehors', wild.join(', ') || 'Introuvable à l\'état sauvage')}
    ${kv('En sachet', sp.rarity === 'legendaire' ? 'Rarissime' : `Sachet ${FAMILIES[sp.family].name.toLowerCase()} ou mystère`)}
    ${kv('Tu en as', `${s.seeds[sp.id] ?? 0} graine${(s.seeds[sp.id] ?? 0) > 1 ? 's' : ''} · ${growing} en pot`)}
    ${bloomed ? `<h3>Ses variantes · ${d!.vars.filter(Boolean).length} / ${sim.VARIANTS.length}</h3><div class="varrow">${sim.VARIANT_NAMES.map((nm, k) => `<span class="chip${d?.vars[k] ? ' ok' : ' dim'}" style="border-color:${RARITIES[sim.VARIANT_RARITY[k]].color}">${d?.vars[k] ? nm : '?'}</span>`).join('')}</div>` : ''}</details></div>`;
}
