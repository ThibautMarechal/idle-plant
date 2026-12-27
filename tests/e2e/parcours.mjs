// Parcours complet dans un vrai navigateur, sur la version de production : npm run build && npm run e2e
// Chaque scénario part d'une page neuve ; la moindre erreur de la console le fait échouer.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4179, URL_ = `http://localhost:${PORT}/`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
for (let i = 0; i < 50; i++) { try { await fetch(URL_); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }

async function open(url = URL_) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const ready = async () => { await page.waitForFunction(() => window.grainier, null, { timeout: 30000 }); };
  await page.goto(url);
  await ready();
  return { context, page, errors, ready };
}
/** Referme la planche en touchant l'écran, comme un joueur. */
async function readComic(page) {
  await page.waitForFunction(() => grainier.ui.comic.active);
  for (let i = 0; i < 40 && await page.evaluate(() => grainier.ui.comic.active); i++) { await page.touchscreen.tap(195, 700); await page.waitForTimeout(250); }
  assert.equal(await page.evaluate(() => grainier.ui.comic.active), false, 'la planche se referme');
}
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 20000 });

const scenarios = {
  async 'première partie : planche, sachet, semis, floraison, vente'({ page }) {
    await readComic(page);
    await page.evaluate(() => grainier.ui.act('free', ''));
    await until(page, () => grainier.state.stats.opened === 1);
    const box = await page.evaluate(() => { const b = document.querySelector('#pk').getBoundingClientRect(); return [b.x + b.width / 2, b.y + 60]; });
    await page.touchscreen.tap(...box);
    await until(page, () => document.querySelector('#modal.ready'));
    // La graine touchée est celle qui s'ouvre, pas la première.
    const last = await page.evaluate(() => { const b = [...document.querySelectorAll('.seeds > .sd')].pop().getBoundingClientRect(); return [b.x + b.width / 2, b.y + 35]; });
    await page.touchscreen.tap(...last);
    await until(page, () => document.querySelector('.sd.open'));
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.seeds > .sd')].map((x) => x.classList.contains('open'))), [false, false, true]);
    await page.evaluate(() => { document.querySelector('#modal').className = ''; grainier.ui.close(); });
    await page.evaluate(() => { const g = grainier, i = g.state.slots.findIndex((x) => x.pot); g.sim.plantSeed(g.state, i, Object.keys(g.state.seeds)[0]); g.state.slots[i].plant.prog = 0.999; });
    await until(page, () => grainier.sim.collection(grainier.state).bloomed === 1);
    const coins = await page.evaluate(() => { const g = grainier, c = g.state.coins; g.sim.harvestSell(g.state, g.state.slots.findIndex((x) => x.plant)); return g.state.coins - c; });
    assert.ok(coins > 0, 'la vente rapporte');
  },
  async 'au plus près du pot : semer, arroser et vendre du bout du doigt'({ page, context }) {
    await readComic(page);
    const cdp = await context.newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const middle = (sel) => page.evaluate((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, sel);
    /** Prend un objet du plateau et le porte jusqu'au point donné, sans lâcher. */
    const carry = async (from, to) => {
      await touch('touchStart', ...from);
      for (let k = 1; k <= 10; k++) { await touch('touchMove', from[0] + (to[0] - from[0]) * k / 10, from[1] + (to[1] - from[1]) * k / 10); await page.waitForTimeout(25); }
    };
    await page.evaluate(() => { const g = grainier; g.sim.discOf(g.state, 'menthe').seen = true; g.state.seeds = { menthe: 1 }; g.ui.open('seed', 10); });
    await until(page, () => document.querySelector('#care .seedcard'));
    await page.waitForTimeout(900);
    await carry(await middle('#care .seedcard'), [195, 400]);
    await touch('touchEnd');
    await until(page, () => grainier.state.slots[10].plant?.sp === 'menthe');
    await page.evaluate(() => { const g = grainier; Object.assign(g.state.slots[10].plant, { water: 0.2, prog: 0.3 }); g.ui.open('plant', 10); });
    await until(page, () => document.querySelector('#care [data-tool=can]'));
    await page.waitForTimeout(900);
    await carry(await middle('#care [data-tool=can]'), [210, 330]);
    await until(page, () => grainier.ui.care.held?.level > 0.5);
    await touch('touchEnd');
    assert.ok(await page.evaluate(() => grainier.state.slots[10].plant.water) > 0.45, 'l\'eau versée est dans le pot');
    await page.evaluate(() => { const g = grainier; Object.assign(g.state.slots[10].plant, { prog: 1, water: 1 }); g.sim.discOf(g.state, 'menthe').bloomed = true; g.ui.open('harvest', 10); });
    await until(page, () => document.querySelector('#care [data-tool=sell]'));
    await page.waitForTimeout(900);
    const coins = await page.evaluate(() => grainier.state.coins);
    await carry([195, 420], await middle('#care [data-tool=sell]'));
    await touch('touchEnd');
    await until(page, (c) => grainier.state.coins > c && !grainier.state.slots[10].plant, coins);
  },
  async 'apprendre : la loupe, la bonne réponse, puis la plante inconnue'({ page, context }) {
    await readComic(page);
    const cdp = await context.newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await page.evaluate(() => { const g = grainier, d = g.sim.discOf(g.state, 'capucine'); d.seen = d.bloomed = true; g.sim.plantSeed(Object.assign(g.state, { seeds: { capucine: 1 } }), 10, 'capucine'); Object.assign(g.state.slots[10].plant, { prog: 1, water: 1 }); g.ui.open('harvest', 10); });
    await until(page, () => document.querySelector('#care [data-tool=loupe]'));
    await page.waitForTimeout(900);
    const from = await page.evaluate(() => { const b = document.querySelector('#care [data-tool=loupe]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    // Un simple toucher suffit : la loupe va se poser toute seule sur la feuille.
    await touch('touchStart', ...from);
    await touch('touchEnd');
    await until(page, () => document.querySelector('#learn.on .ln-opts button'));
    await page.evaluate(() => [...document.querySelectorAll('#learn .ln-opts button')].find((b) => b.textContent.includes('Au milieu')).click());
    await until(page, () => grainier.state.know?.capucine === 1);
    await page.evaluate(() => { document.querySelector('#learn [data-learn=close]').click(); });
    await until(page, () => !document.querySelector('#learn.on'));
    await page.evaluate(() => { grainier.ui.close(); grainier.ui.learn.identify('muguet', () => { window.picked = true; }); });
    await until(page, () => document.querySelectorAll('#learn .ln-who').length === 3);
    await page.evaluate(() => document.querySelector('#learn [data-learn="who:muguet"]').click());
    await until(page, () => grainier.state.know?.muguet === 4);
    await page.evaluate(() => document.querySelector('#learn [data-learn=close]').click());
    await until(page, () => window.picked);
  },
  async 'la cave : ouvrir un tiroir, se tromper, puis réveiller la graine'({ page, context }) {
    await readComic(page);
    const cdp = await context.newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await page.evaluate(() => { const g = grainier; g.sim.discOf(g.state, 'gentiane').seen = true; g.ui.act('cave-go', ''); });
    await until(page, () => document.querySelector('#cv-cab').textContent.includes('réveiller'));
    await page.evaluate(() => { document.querySelector('#cv-cab').click(); document.querySelector('[data-wake="open:gentiane"]').click(); });
    const hold = async (tool) => {
      await page.waitForTimeout(400);
      const [x, y, dx, dy] = await page.evaluate((t) => { const b = document.querySelector(`#wake [data-tool=${t}]`).getBoundingClientRect(), d = grainier.ui.cave.lab.dish; return [b.x + b.width / 2, b.y + b.height / 2, d.x, d.y]; }, tool);
      await touch('touchStart', x, y);
      await touch('touchMove', dx, dy);
    };
    await hold('eau');
    await until(page, () => document.querySelector('.wk-say.no'));
    await touch('touchEnd');
    await hold('froid');
    await until(page, () => grainier.state.know?.gentiane === 16);
    await touch('touchEnd');
    await page.evaluate(() => document.querySelector('#learn [data-learn=close]').click());
    await until(page, () => document.querySelector('[data-wake="read:gentiane"]'));
  },
  async 'chaque panneau s\'ouvre et tient dans l\'écran'({ page }) {
    await readComic(page);
    await page.evaluate(() => { for (const id of grainier.ids) Object.assign(grainier.sim.discOf(grainier.state, id), { seen: true, bloomed: true, bestQ: 80 }); grainier.state.coins = 1e6; });
    for (const kind of ['almanac', 'market', 'shop', 'trek', 'atelier', 'packets', 'season', 'trophies', 'water', 'quiz', 'legs', 'reglages']) {
      await page.evaluate((k) => grainier.ui.open(k), kind);
      const tabs = await page.evaluate(() => [...document.querySelectorAll('#sheet .tabs [data-act=tab]')].map((x) => x.dataset.arg));
      for (const t of tabs.length ? tabs : [null]) {
        if (t) await page.evaluate((x) => grainier.ui.act('tab', x), t);
        const r = await page.evaluate(() => { const b = document.querySelector('#sheet .sh-body') ?? document.querySelector('#sheet'); return { text: b.textContent.trim().length, over: b.scrollWidth - b.clientWidth, bad: /undefined|NaN|\[object/.test(b.textContent) }; });
        assert.ok(r.text > 10, `${kind} ${t} n'est pas vide`);
        assert.ok(r.over <= 1, `${kind} ${t} déborde de ${r.over} px`);
        assert.ok(!r.bad, `${kind} ${t} affiche une valeur cassée`);
      }
      await page.evaluate(() => grainier.ui.close());
    }
  },
  async 'expédition : une clairière se réveille et ouvre la région suivante'({ page }) {
    await readComic(page);
    await page.evaluate(() => {
      const g = grainier;
      g.state.stock = ['menthe', 'pensee', 'tulipe'].map((sp) => ({ sp, q: 80, vr: 0 }));
      g.ui.out.go();
      for (let k = 0; k < 3; k++) g.ui.out.plant(0, k);
      g.ui.out.wake(0);
    });
    await readComic(page);
    assert.equal(await page.evaluate(() => grainier.sim.trekReach(grainier.state)), 2);
  },
  async 'la partie survit à un rechargement et à une sauvegarde abîmée'({ page, ready }) {
    await readComic(page);
    await page.evaluate(() => { grainier.state.coins = 4321; grainier.sim.save(grainier.state); });
    await page.reload();
    await ready();
    assert.ok(await page.evaluate(() => grainier.state.coins >= 4321), 'pièces gardées');
    assert.equal(await page.evaluate(() => grainier.ui.comic.active), false, 'la planche ne rejoue pas');
    await page.evaluate(() => { const k = 'grainier-save-v1'; localStorage.setItem(k + '-secours', localStorage.getItem(k)); addEventListener('pagehide', () => localStorage.setItem(k, '{cassé')); });
    await page.reload();
    await ready();
    assert.ok(await page.evaluate(() => grainier.state.coins >= 4321), 'copie de secours reprise');
  },
  async 'le jeu s\'ouvre sans réseau'({ page, context, ready }) {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.reload();
    await ready();
    await context.setOffline(false);
  },
  async 'l\'aperçu en un seul fichier démarre'() {
    if (!existsSync('dist/le-grainier.html')) return 'pas construit';
    const { context, page, errors } = await open(pathToFileURL('dist/le-grainier.html').href);
    await readComic(page);
    await context.close();
    assert.deepEqual(errors, []);
  },
};

let failed = 0;
const only = process.argv[2];
await Promise.all([0, 1].map(async (lane) => {
  for (const [name, run] of Object.entries(scenarios).filter(([n], i) => i % 2 === lane && (!only || n.includes(only)))) {
    const t = Date.now(), game = await open();
    try {
      const note = await run(game);
      assert.deepEqual(game.errors, [], 'aucune erreur dans la console');
      console.log(`✓ ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)${note ? ' : ' + note : ''}`);
    } catch (e) {
      failed++;
      console.log(`✗ ${name}\n  ${e.message}\n  ${game.errors.join('\n  ')}`);
    }
    await game.context.close();
  }
}));
await browser.close();
server.kill();
process.exit(failed ? 1 : 0);
