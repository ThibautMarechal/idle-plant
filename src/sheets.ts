/** Le contenu de chaque panneau, un par fonction. `ui` donne l'état et le panneau ouvert. */
import { MUSHROOMS, CAVE_PRICE, SOILS, SOIL_IDS, BASKETS, LANDS, LAND_BIOMES, DAY_LENGTH, GARDEN_EXT, TANKS, GEAR, GEAR_IDS, BIOMES, GARDEN, GARDEN_FIRST, GARDEN_INDEX, SEASONS, FAMILIES, FAMILY_IDS, GLAZES, LEVEL_WORDS, POT_SIZES, RARITIES, SLOTS_PER_ZONE, SPECIES, SPECIES_BY_ID, STAGES, ZONES } from './data';
import type { Species } from './data';
import * as sim from './sim';


import { almanacHtml, legacyHtml, marketHtml, quizHtml, settingsHtml, shopHtml, trekHtml } from './panels';
import type { UI } from './ui';
import { EMOJI, fmt, mult, stars, vname, clock, potLabel, tile, esc, rarTag, needsChips, conditions, sparkline, level, trend } from './uikit';

export function head(title: string): string {
  return `<div class="sh-head"><h2>${title}</h2><button class="x" data-act="close">✕</button></div>`;
}

export function sheetHtml(ui: UI): string {
  const s = ui.s;
  switch (ui.kind) {
    case 'buypot': return buyPotHtml(ui);
    case 'seed': return seedHtml(ui);
    case 'plant': return plantHtml(ui);
    case 'harvest': return harvestHtml(ui);
    case 'packets': return packetsHtml(ui);
    case 'market': return marketHtml(ui);
    case 'shop': return shopHtml(ui);
    case 'almanac': return almanacHtml(ui);
    case 'fiche': return ficheHtml(ui, SPECIES_BY_ID[ui.argId]);
    case 'zone': return zoneHtml(ui);
    case 'gext': return gardenExtHtml(ui);
    case 'water': return waterHtml(ui);
    case 'soil': return soilHtml(ui);
    case 'cave': return caveHtml(ui);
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
  const free = s.showcase.filter((h) => !h).length;
  const rows = s.showcase.map((h, k) => {
    if (!h) return '';
    const sp = SPECIES_BY_ID[h.sp];
    const rate = sp.value * sim.qualityMult(h.q) * sim.VARIANT_MULT[h.vr] * sim.TIP_RATE * 60;
    return `<div class="card"><div class="ico">${EMOJI[sp.id]}</div><div class="mid"><div class="nm">${esc(vname(sp, h.vr))}</div><div class="ds">${sim.qualityWord(h.q)} · ${rate.toFixed(1).replace('.', ',')} 🪙 par minute</div></div><button class="btn small" data-act="unshow" data-arg="${k}">Vendre ${fmt(sim.saleValue(s, h))} 🪙</button></div>`;
  }).join('');
  return head('🏛️ Vitrine') + `<div class="sh-body">
    <p class="sub">Les plantes exposées attirent des visiteurs qui laissent des pourboires, même en ton absence.</p>
    <div class="facts"><span class="chip">👥 ${fmt(s.visitors)} visiteurs</span><span class="chip">🪙 ${perMin.toFixed(1).replace('.', ',')} par minute</span></div>
    <button class="btn gold wide" data-act="tips" ${tips > 0 ? '' : 'disabled'}>Ramasser les pourboires · ${fmt(tips)} 🪙</button>
    ${rows}
    ${free ? `<p class="sub center">${free} socle${free > 1 ? 's' : ''} libre${free > 1 ? 's' : ''} : touche une plante en fleur, puis « Exposer ».</p>` : ''}</div>`;
}

/** Arrosage automatique : la cuve, la pompe, une vanne par zone. */
export function waterHtml(ui: UI): string {
  const s = ui.s;
  if (!s.upgrades.water) {
    const can = s.coins >= sim.PRICES.water;
    return head('💧 Arrosage automatique') + `<div class="sh-body">
      <p class="sub">Un goutte-à-goutte arrose chaque pot dès qu'il a soif, en puisant dans une cuve d'eau de pluie. La pluie de la nuit la remplit à chaque lever du jour, et tu peux pomper à la main entre-temps.</p>
      <button class="btn primary wide" data-act="upgrade" data-arg="water" ${can ? '' : 'disabled'}>Installer · ${fmt(sim.PRICES.water)} 🪙</button>
      ${can ? '' : `<p class="sub center">Il te manque ${fmt(sim.PRICES.water - s.coins)} 🪙.</p>`}</div>`;
  }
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
    <p class="sub">${fans.length ? 'Parfaite pour : ' + fans.join(', ') + '.' : 'Aucune de tes espèces connues n\'y serait parfaitement à l\'aise pour l\'instant.'}</p>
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
  const shelf = s.shelf.map((pd, k) => `<button class="card" data-act="place" data-arg="${k}"><div class="ico">🏺</div><div class="mid"><div class="nm">${potLabel(pd)}</div><div class="ds">Façonné à l'atelier</div></div><div class="end">Poser</div></button>`).join('');
  return head('Emplacement libre') + `<div class="sh-body">${zoneLine(ui, ui.arg)}
    ${shelf ? `<h3>Tes pots façonnés</h3>${shelf}` : ''}
    <h3>Pot tout fait</h3>
    <p class="sub">Un petit pot en terre cuite, tout de suite. Les pots moyens et grands, pour les arbustes et les grandes plantes, se façonnent à l'atelier.</p>
    <button class="btn primary wide" data-act="buypot" ${can ? '' : 'disabled'}>Acheter un petit pot · ${fmt(price)} 🪙</button>
    ${can ? '' : `<p class="sub center">Il te manque ${fmt(price - s.coins)} 🪙.</p>`}
    <button class="btn wide" data-act="nav" data-arg="atelier">🏺 Aller à l'atelier</button></div>`;
}

export function atelierHtml(ui: UI): string {
  const s = ui.s;
  const k = s.kiln;
  const kiln = !k ? '<p class="sub">Le four est vide. Choisis une taille et passe au tour.</p>'
    : k.left > 0
      ? `<div class="kv"><span>${POT_SIZES[k.size - 1].name} en cuisson</span><b>${clock(k.left)}</b></div><div class="kilnbar"><i style="width:${Math.round((1 - k.left / POT_SIZES[k.size - 1].fire) * 100)}%"></i></div>`
      : `<button class="btn gold wide" data-act="kiln">🔥 Défourner le ${POT_SIZES[k.size - 1].name.toLowerCase()}</button>`;
  const sizes = POT_SIZES.map((d, n) => {
    const ok = !k && s.clay >= d.clay;
    const what = n === 0 ? 'Pour la plupart des plantes.' : n === 1 ? 'Pour les grandes plantes et les petits arbustes.' : 'Pour les arbres : figuier, olivier, citronnier, érable.';
    return `<button class="card" data-act="wheel" data-arg="${n + 1}" ${ok ? '' : 'style="opacity:.6"'}><div class="ico" style="font-size:${18 + n * 7}px">🏺</div><div class="mid"><div class="nm">${d.name} · ${d.clay} 🧱</div><div class="ds">${what} Cuisson ${d.fire < 60 ? d.fire + ' s' : Math.round(d.fire / 60) + ' min'}.</div></div><div class="end">Tourner</div></button>`;
  }).join('');
  const shelf = s.shelf.map((pd, n) => `<div class="card"><div class="ico">🏺</div><div class="mid"><div class="nm">${potLabel(pd)}</div><div class="ds">Touche un emplacement libre de la serre pour le poser.</div></div><button class="btn small" data-act="paintshelf" data-arg="${n}">🎨 Peindre</button></div>`).join('');
  const next = sim.CLAY_EVERY - s.clayAcc;
  return head('🏺 Atelier de poterie') + `<div class="sh-body">
    <div class="kv"><span>🧱 Argile</span><b>${s.clay} / ${sim.clayCap(s)}${s.clay < sim.clayCap(s) ? ` · +1 dans ${clock(next)}` : ' · bac plein'}</b></div>
    <h3>Four</h3>${kiln}
    <h3>Tour de potier</h3>${sizes}
    <h3>Étagère (${s.shelf.length}/${sim.SHELF_CAP})</h3>${shelf || '<p class="sub">Aucun pot en attente.</p>'}
    <p class="sub">Un fond accordé à la famille de la plante la fait pousser ${Math.round((sim.HARMONY_SPEED - 1) * 100)} % plus vite.</p></div>`;
}

export function seedHtml(ui: UI): string {
  const s = ui.s;
  const c = sim.zoneClimate(s, sim.zoneOfSlot(ui.arg));
  const ids = Object.keys(s.seeds).sort((a, b) => sim.fitOf(SPECIES_BY_ID[b], c) - sim.fitOf(SPECIES_BY_ID[a], c));
  const size = sim.potSize(s.slots[ui.arg]);
  const potSoil = sim.soilOf(s.slots[ui.arg]);
  // Filtres : ce qui se plaît ici, ce qui aime cette terre, les raretés, puis chaque famille présente.
  const tests: Record<string, (sp: Species) => boolean> = {
    all: () => true,
    fit: (sp) => sim.fitOf(sp, c) >= 0.8 && sim.sizeOf(sp) <= size,
    soil: (sp) => (sp.soil ?? 'universel') === potSoil,
    rare: (sp) => sp.rarity !== 'commun',
  };
  const fams = FAMILY_IDS.filter((f) => ids.some((id) => SPECIES_BY_ID[id].family === f));
  for (const f of fams) tests[f] = (sp) => sp.family === f;
  const names: Record<string, string> = { all: 'Toutes', fit: 'Bien ici', soil: 'Pour cette terre', rare: 'Rares et plus' };
  for (const f of fams) names[f] = `${FAMILIES[f].icon} ${FAMILIES[f].name}`;
  const cur = tests[ui.seedFilter] ? ui.seedFilter : 'all';
  const count = (k: string) => ids.filter((id) => tests[k](SPECIES_BY_ID[id])).length;
  const keys = Object.keys(tests).filter((k) => k === 'all' || k === cur || count(k) > 0);
  const filters = ids.length > 4 ? `<div class="seedfilters">${keys.map((k) => `<button class="fchip${k === cur ? ' on' : ''}" data-act="seedfilter" data-arg="${k}">${names[k]} <small>${count(k)}</small></button>`).join('')}</div>` : '';
  const shown = ids.filter((id) => tests[cur](SPECIES_BY_ID[id]));
  const list = (shown.length ? shown : []).map((id) => {
    const sp = SPECIES_BY_ID[id];
    const small = sim.sizeOf(sp) > size;
    return `<button class="card" data-act="plant" data-arg="${id}" ${small ? 'disabled style="opacity:.55"' : ''}><div class="ico">${EMOJI[id]}</div><div class="mid"><div class="nm">${esc(sp.name)} ${rarTag(sp)}</div>${sim.inSeason(s, sp) ? `<div class="ds">${SEASONS[sim.seasonOf(s).index].icon} De saison : pousse plus vite</div>` : ''}${small ? `<div class="ds">🏺 Il lui faut un ${POT_SIZES[sim.sizeOf(sp) - 1].name.toLowerCase()} : façonne-le à l'atelier.</div>` : needsChips(sp, c) + (sp.soil === potSoil ? '' : `<div class="ds">🟫 Préfère la ${SOILS[sp.soil ?? 'universel'].name.toLowerCase()}</div>`)}</div><div class="end">×${s.seeds[id]}</div></button>`;
  }).join('');
  const empty = `<p class="sub">Tu n'as plus de graines.</p>${s.packets > 0
    ? '<button class="btn gold wide" data-act="free">🎁 Ouvrir un sachet gratuit</button>'
    : `<button class="btn primary wide" data-act="buypacket" ${s.coins >= sim.PRICES.packet ? '' : 'disabled'}>Sachet mystère · ${sim.PRICES.packet} 🪙</button>`}`;
  return head('Que semer ici ?') + `<div class="sh-body">${zoneLine(ui, ui.arg)}${ids.length ? filters + (shown.length ? list : '<p class="sub">Aucune graine de ce genre en réserve.</p>') : empty}<div class="kv"><span>Ce pot</span><b>${potLabel(s.slots[ui.arg].pd)}</b></div><div class="kv"><span>Sa terre</span><b>${SOILS[potSoil].name}</b></div><div class="tiles">${tile('soil', '🟫', 'Terre')}${tile('paintslot', '🎨', 'Peindre')}${tile('admire', '🔍', 'Admirer')}${tile('stow', '📥', 'Ranger')}</div></div>`;
}

/** La cave à champignons, avant de l'acheter. */
export function caveHtml(ui: UI): string {
  const s = ui.s, can = s.coins >= CAVE_PRICE;
  const list = MUSHROOMS.map((m) => `<div class="card"><div class="ico">🍄</div><div class="mid"><div class="nm">${esc(m.name)} <i class="lat">${m.latin}</i></div><div class="ds">${esc(m.text)}</div></div></div>`).join('');
  return head('🍄 La cave à champignons') + `<div class="sh-body">
    <p class="sub">Sous la trappe, une vieille cave voûtée. Les champignons y poussent dans le noir, surtout la nuit : c'est là qu'on s'occupe quand la serre dort. Garde le doigt sur un bac pour le brumiser, balaie-le pour cueillir. Chaque bac donne trois volées, plus chères cueillies de nuit.</p>
    <button class="btn gold wide" data-act="cave-buy" ${can ? '' : 'disabled'}>Ouvrir la cave · ${fmt(CAVE_PRICE)} 🪙</button>
    <h3>Ce qui pourra y pousser</h3>${list}</div>`;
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
    <p class="sub">${sp ? `${esc(sp.name)} pousse le mieux dans la ${SOILS[sp.soil ?? 'universel'].name.toLowerCase()}. Rempoter la secoue un peu.` : 'Chaque plante a sa terre préférée : dans la bonne, elle pousse plus vite et plus belle.'}</p>
    ${rows}</div>`;
}

export function plantHtml(ui: UI): string {
  const s = ui.s;
  const p = s.slots[ui.arg].plant;
  if (!p) return head('Pot vide') + '<div class="sh-body"></div>';
  const sp = SPECIES_BY_ID[p.sp];
  const c = sim.zoneClimate(s, sim.zoneOfSlot(ui.arg));
  const slot0 = s.slots[ui.arg], soil = sim.soilOf(slot0);
  const fit = sim.fitOf(sp, c) * sim.soilFit(sp, soil);
  const left = ((1 - p.prog) * sp.grow) / (fit * (p.water > 0 ? 1 : 0.25) * (p.pests > 0 ? 0.5 : 1));
  const eta = left < 60 ? `${Math.ceil(left)} s` : `${Math.ceil(left / 60)} min`;
  const vr = sim.stageOf(p.prog) >= 2 ? p.vr : 0;
  const slot = s.slots[ui.arg];
  return head(`${EMOJI[sp.id]} ${esc(vname(sp, vr))}`) + `<div class="sh-body">
    <div class="kv"><span>${STAGES[sim.stageOf(p.prog)]}</span><b>${p.prog >= 1 ? 'Prête' : 'encore ' + eta}</b></div>
    <div class="prog"><i style="width:${Math.round(p.prog * 100)}%"></i></div>
    <div class="facts"><span class="chip">⭐ ${sim.qualityWord(p.q)}</span><span class="chip ${p.water > 0 ? '' : 'ko'}">💧 ${sim.dripOn(s, ui.arg) ? 'auto' : p.water > 0 ? Math.round(p.water * 100) + ' %' : 'à sec'}</span>${p.pests > 0 ? '<span class="chip ko">🐛 chenilles</span>' : ''}${sim.harmony(slot) ? '<span class="chip ok">💚 pot accordé</span>' : ''}${sim.inSeason(s, sp) ? '<span class="chip ok">de saison</span>' : ''}<span class="chip">${THIRST[sp.thirst ?? 2]}</span>${p.vr ? `<span class="chip var" style="border-color:${RARITIES[sim.VARIANT_RARITY[p.vr]].color};color:${RARITIES[sim.VARIANT_RARITY[p.vr]].color}">✨ ${sim.VARIANT_NAMES[p.vr]} · ${RARITIES[sim.VARIANT_RARITY[p.vr]].name}</span>` : ''}</div>
    ${conditions(sp, c, soil)}
    <div class="tiles">${sim.dripOn(s, ui.arg) ? '' : tile('water', '💧', 'Arroser', { off: p.water > 0.95, hot: p.water < 0.5 })}${tile('fert', '🧪', 'Engrais', { off: !(s.fert > 0 && p.prog < 1), note: '×' + s.fert })}${p.cut === 1 && p.prog < 1 ? tile('prune', '✂️', 'Tailler', { hot: true }) : ''}${p.prog < 1 ? tile('soil', '🟫', 'Rempoter', { hot: soil !== sp.soil }) : ''}${tile('paintslot', '🎨', 'Peindre')}${tile('admire', '🔍', 'Admirer')}${tile('fiche', '📖', 'Fiche', { arg: sp.id })}</div></div>`;
}

export function marketHint(p: number): string {
  if (p >= 1.2) return '<span class="up">Cours haut : c\'est le moment de vendre.</span>';
  if (p <= 0.85) return '<span class="down">Cours bas : mieux vaut attendre en réserve.</span>';
  return 'Cours proche de la normale.';
}

export function harvestHtml(ui: UI): string {
  const s = ui.s;
  const p = s.slots[ui.arg].plant;
  if (!p) return head('Récolte') + '<div class="sh-body"></div>';
  const sp = SPECIES_BY_ID[p.sp];
  const m = s.market[sp.family];
  const full = s.stock.length >= s.stockCap;
  const d = s.disc[sp.id];
  const n = sim.starsOf(d);
  const freeShow = s.showcase.some((h) => !h);
  return head(`${EMOJI[sp.id]} ${esc(vname(sp, p.vr))} en fleur`) + `<div class="sh-body">
    <div class="big">${stars(n)}</div>
    <p class="sub center">Spécimen ${sim.qualityWord(p.q).toLowerCase()}.${n >= 3 ? '' : ' Un emplacement parfait et de bons soins donnent plus d\'étoiles.'}</p>
    ${s.order && sim.orderFits(s, p) ? `<button class="btn gold wide" data-act="deliver">📦 Livrer à ${esc(s.order.who)} · ${fmt(sim.saleValue(s, p) + s.order.coins)} 🪙 +${s.order.clay} 🧱</button>` : ''}
    <div class="row"><button class="btn primary" data-act="sell">Vendre · ${fmt(sim.saleValue(s, p))} 🪙</button><button class="btn gold" data-act="show" ${freeShow ? '' : 'disabled'}>🏛️ ${freeShow ? 'Exposer' : 'Vitrine pleine'}</button></div>
    <p class="sub center">Cours ${FAMILIES[sp.family].name.toLowerCase()} <b class="${level(m.p)}">${mult(m.p)}</b>. ${marketHint(m.p)}</p>
    <div class="tiles">${tile('store', '📦', 'Réserve', { off: full, note: `${s.stock.length}/${s.stockCap}` })}${tile('cutting', '✂️', 'Bouturer', { note: 'à la main' })}${sim.CROSS_FEE[sp.rarity] ? tile('cross', '🧬', 'Croiser', { note: `${sim.CROSS_FEE[sp.rarity]} 🪙` }) : ''}${tile('admire', '🔍', 'Admirer')}${tile('fiche', '📖', 'Fiche', { arg: sp.id })}</div></div>`;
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
    <p class="sub">Une journée dure une heure. La nuit, tout ralentit sauf les plantes nocturnes. À l'aube, on repart en expédition.</p>
    <div class="kv"><span>Familles de saison</span><b>${fams}</b></div>
    <div class="kv"><span>Bonus</span><b>Croissance +${Math.round((sim.SEASON_SPEED - 1) * 100)} %</b></div>
    <div class="kv"><span>Saison suivante</span><b>${next.icon} ${next.name} dans ${clock(se.left)}</b></div>
    <h3>Concours de la saison</h3>
    <p class="sub">Fais fleurir les familles de saison avant qu'elle ne se termine.</p>
    <div class="big">${ct.blooms} 🌼</div>
    ${tiers}</div>`;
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
  const wild = (sp.home ? BIOMES.filter((b) => b.id === sp.home) : BIOMES.slice(0, LAND_BIOMES).filter((b) => b.fams.includes(sp.family))).map((b) => `${b.icon} ${b.name}${sp.home ? ` (${LANDS[Math.floor(BIOMES.indexOf(b) / LAND_BIOMES)].name.toLowerCase()})` : ''}`);
  const season = SEASONS.filter((x) => x.fams.includes(sp.family)).map((x) => `${x.icon} ${x.name}`);
  const growing = s.slots.filter((sl) => sl.plant?.sp === sp.id).length;
  const kv = (k: string, v: string) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  return head(`${EMOJI[sp.id]} ${esc(sp.name)}`) + `<div class="sh-body">
    <p class="sub"><i>${esc(sp.latin)}</i> · ${FAMILIES[sp.family].name} · ${esc(sp.origin)}</p>
    <div>${rarTag(sp)} <span class="st">${stars(sim.starsOf(d))}</span>${sp.night ? ' <span class="chip">🌑 Nocturne</span>' : ''}</div>
    <h3>Ce qu'elle aime</h3>${needsChips(sp)}
    <p class="sub">Idéal : ${zones.join(', ') || 'aucun coin parfait pour l\'instant, cherche le moins mauvais ou équipe la serre'}.</p>
    ${kv('Saison favorite', season.join(' et ') || 'Aucune')}
    ${kv('Rythme', sp.night ? 'Pousse surtout la nuit' : 'Pousse surtout le jour')}
    ${kv('Terre', SOILS[sp.soil ?? 'universel'].name)}
    ${kv('Arrosage', THIRST_LONG[sp.thirst ?? 2])}
    ${kv('Pot nécessaire', POT_SIZES[sim.sizeOf(sp) - 1].name + (sim.sizeOf(sp) > 1 ? ' ou plus grand' : ''))}
    ${kv('Émail préféré', GLAZES[FAMILIES[sp.family].glaze].name)}
    <h3>Où la trouver</h3>
    ${kv('En expédition', wild.join(', ') || 'Introuvable à l\'état sauvage')}
    ${kv('En sachet', sp.rarity === 'legendaire' ? 'Rarissime' : `Sachet ${FAMILIES[sp.family].name.toLowerCase()} ou mystère`)}
    ${kv('Par croisement', sp.rarity === 'commun' ? 'Non' : 'Deux plantes de sa famille, un cran moins rares')}
    <h3>Culture</h3>
    ${kv('Du semis à la fleur', `${grow} dans un coin idéal`)}
    ${kv('Valeur de base', `${fmt(sp.value)} 🪙`)}
    ${kv('Cours du jour', `${mult(s.market[sp.family].p)}, soit ${fmt(sp.value * s.market[sp.family].p)} 🪙`)}
    ${kv('Variantes rares', `jusqu'à ${fmt(sp.value * sim.VARIANT_MULT[6])} 🪙 en cristal`)}
    <h3>Dans ta collection</h3>
    ${kv('Variantes obtenues', `${d?.vars.filter(Boolean).length ?? 0} / ${sim.VARIANTS.length}`)}
    <div class="varrow">${sim.VARIANT_NAMES.map((nm, k) => `<span class="chip${d?.vars[k] ? ' ok' : ' dim'}" style="border-color:${RARITIES[sim.VARIANT_RARITY[k]].color}">${d?.vars[k] ? nm : '?'}</span>`).join('')}</div>
    ${kv('Meilleure qualité', bloomed ? `${Math.round(d!.bestQ)} % · ${sim.qualityWord(d!.bestQ)}` : 'Pas encore fleurie')}
    ${kv('Graines en réserve', String(s.seeds[sp.id] ?? 0))}
    ${kv('En culture', String(growing))}
    ${kv('Spécimens vendus', fmt(d?.sold ?? 0))}
    <h3>Dans la nature</h3>
    ${kv('Taille adulte', esc(sp.height))}
    ${sp.pets ? kv('Chats et chiens', sp.pets === 'ok' ? 'Sans danger' : 'Toxique si mâchouillée') : ''}
    <div class="fact ${bloomed ? '' : 'lock'}">${bloomed ? esc(sp.fact) : '🔒 Fais-la fleurir une première fois pour découvrir son anecdote.'}</div>
    <h3>Chez toi</h3>
    <div class="fact ${bloomed ? '' : 'lock'}">${bloomed ? esc(sp.tip) : '🔒 Un vrai conseil de culture t\'attend à la première floraison.'}</div></div>`;
}
