// End-to-end check in demo mode on an iPhone-sized screen. Run: npm run build && npx vite preview --port 4173 & node tests/smoke.mjs
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL = process.env.AVRIX_URL || process.env.OMEGA_URL || process.env.AMBI_URL || 'http://localhost:4173/';
const SHOTS = process.env.SHOTS || '';
const results = [], errors = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); };

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: true, hasTouch: true, acceptDownloads: true });
const p = await ctx.newPage();
p.on('pageerror', e => errors.push('pageerror: ' + e.message));
p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
const shot = async n => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.png` }); };
const tap = async sel => { await p.click(`#app .page.current ${sel}`); };
const sheetTap = async sel => { await p.click(`#app .sheet ${sel}`); };
const wait = ms => p.waitForTimeout(ms);
const text = async sel => (await p.textContent(sel)) || '';

await p.goto(URL); await p.evaluate(() => document.fonts.ready); await wait(900);
ok('login screen shows app name', (await p.getAttribute('#app .page.current .auth-brand h1', 'aria-label')) === 'AVRIX' && (await text('#app .page.current .auth-brand h1')) === 'VRIX');
ok('home screen name is AVRIX', (await p.getAttribute('meta[name="apple-mobile-web-app-title"]', 'content')) === 'AVRIX' && (await p.title()) === 'AVRIX');
await shot('01-login');
await tap('[data-act="forgot-pw"]'); await wait(600);
await p.fill('#fp-email', 'test@example.com'); await sheetTap('[data-act="fp-send"]'); await wait(900);
ok('forgot password sends a reset link (demo explains)', (await text('#app .sheet [data-k="fp-msg"]')).includes('reset link'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await tap('[data-act="auth-mode"]'); await wait(200);
await p.fill('#li-email', 'test@example.com'); await p.fill('#li-pass', 'secret123');
await tap('[data-act="auth-submit"]'); await wait(500);
ok('sign-up needs the agreement box', (await p.getAttribute('#app .page.current', 'data-screen')) === 'login' && (await text('#app [data-k="auth-msg"]')).includes('agree'));
await p.check('#li-consent');
await tap('[data-act="auth-submit"]'); await wait(1200);

// --- sport picker: Food always on, Free = 2 sports ---
ok('sign up leads to the sport picker', (await p.getAttribute('#app .page.current', 'data-screen')) === 'pickSports');
ok('Gym and Running picked by default', (await p.$$('#app .page.current .pk.on')).length === 2 && (await text('#app [data-k="pk-count"]')).includes('2 of 2'));
await tap('[data-act="pick"][data-sp="swim"]'); await wait(700);
ok('3rd sport on Free opens the paywall', (await text('#app .sheet .pro-head p')).includes('2 sports'));
await shot('02b-picker-paywall');
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await tap('[data-act="custom-new"]'); await wait(700);
ok('custom sport on Free opens the paywall', (await text('#app .sheet .pro-head p')).includes('Custom sports are part of Pro'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await tap('[data-act="pick"][data-sp="run"]'); await wait(200);
await tap('[data-act="pick"][data-sp="bike"]'); await wait(200);
ok('swapping a pick works on Free', (await p.$$('#app .page.current .pk.on')).length === 2 && await p.isVisible('#app .page.current .pk.on[data-sp="bike"]'));
await tap('[data-act="pick"][data-sp="bike"]'); await wait(200);
await tap('[data-act="pick"][data-sp="run"]'); await wait(200);
await shot('02a-picker');
await tap('[data-act="pick-done"]'); await wait(900);
ok('picker leads to goal setup', await p.isVisible('#app .page.current .onboard'));
await p.fill('#ob-maint', '2500'); await wait(100);
ok('cut/bulk follow maintenance', (await p.inputValue('#ob-cut')) === '2000' && (await p.inputValue('#ob-bulk')) === '2800');
await p.fill('#ob-p', '185');
await shot('02-onboard');
await tap('[data-act="ob-done"]'); await wait(1300);
ok('food page after setup', (await p.getAttribute('#app .page.current', 'data-screen')) === 'food');
ok('ring shows target 2,500', (await text('#app .ring-center span')).includes('2,500'));
ok('free scan note visible', (await text('#app .scan-left')).includes('3 of 3'));

// --- Free: meal photos are Pro; label photos and barcodes share 3 label scans a day ---
await tap('[data-act="open-pro"][data-reason="mealphoto"]'); await wait(700);
ok('meal photos are Pro on Free', (await text('#app .sheet .pro-head p')).includes('AI meal photos are part of Pro'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);

// a label photo with no barcode: the cheap AI reads it, then "how many servings?"
await p.setInputFiles('#label-file', 'tests/meal.jpg'); await wait(400);
ok('scan sheet opens while reading', await p.isVisible('#app .sheet .photo.scanning'));
await shot('03-scanning');
await wait(2600);
ok('label read by the AI', (await text('#app .sheet .photo-tag')).includes('Nutrition label'));
ok('asks how many servings', (await text('#app .sheet .ask-q')).includes('How many servings'));
await sheetTap('[data-act="serv"][data-v="2"]'); await wait(100);
ok('2 servings doubles calories', (await text('#app .sheet .nf-cal b')) === '480');
await shot('05-label');
await sheetTap('[data-act="add-label"]'); await wait(1500);
ok('entry added to today', (await p.$$('#app .page.current .entry')).length === 1);
ok('label scan counted', (await text('#app .scan-left')).includes('2 of 3'));

// a barcode: read on the phone, looked up in Open Food Facts (answer mocked here)
await p.route('**/world.openfoodfacts.org/api/v2/product/**', route => {
  const code = route.request().url().match(/product\/(\d+)/)[1];
  if (code === '5012345678900') return route.fulfill({ json: { status: 1, product: { product_name: 'Oat Protein Bar', brands: 'Trailmix Co', serving_size: '1 bar (50 g)', serving_quantity: 50, product_quantity: 300, nutriments: { 'energy-kcal_serving': 210, proteins_serving: 12, carbohydrates_serving: 24 } } } });
  return route.fulfill({ json: { status: 0 } });
});
await p.setInputFiles('#label-file', 'tests/barcode.png'); await wait(2500);
ok('barcode read and found in the database', (await text('#app .sheet .photo-tag')).includes('Barcode found') && (await text('#app .sheet .ai-seen b')) === 'Trailmix Co Oat Protein Bar');
await sheetTap('[data-act="serv"][data-v="1.5"]'); await wait(100);
ok('servings work for barcodes', (await text('#app .sheet .nf-cal b')) === '315');
await sheetTap('[data-act="serv-step"][data-d="1"]'); await wait(100);
ok('plus adds a quarter serving', (await p.inputValue('#serv-in')) === '1.75' && (await text('#app .sheet .nf-cal b')) === '368');
await p.fill('#serv-in', '1.3'); await wait(100);
ok('servings can be typed', (await text('#app .sheet .nf-cal b')) === '273' && (await text('#app .sheet .nf-title')) === 'For 1.3 servings');
await sheetTap('[data-act="serv-step"][data-d="-1"]'); await wait(100);
ok('minus snaps to the quarter below', (await p.inputValue('#serv-in')) === '1.25');
await sheetTap('[data-act="serv"][data-v="1.5"]'); await wait(100);
await shot('05b-barcode');
await sheetTap('[data-act="add-label"]'); await wait(1500);
ok('barcode counts as a label scan', (await text('#app .scan-left')).includes('1 of 3'));

// third label scan, then the limit
await p.setInputFiles('#label-file', 'tests/meal.jpg'); await wait(2600);
await sheetTap('[data-act="add-label"]'); await wait(1500);
ok('three entries logged', (await p.$$('#app .page.current .entry')).length === 3);
ok('label button now opens Pro', (await p.getAttribute('#app .page.current .actions > :first-child', 'data-act')) === 'open-pro');
await tap('.actions > :first-child'); await wait(700);
ok('limit sheet explains reset', (await text('#app .sheet .pro-head p')).includes('reset at midnight'));
await shot('06-limit');
await p.fill('#pro-code', 'WRONG'); await sheetTap('[data-act="redeem"]'); await wait(800);
ok('bad code rejected', (await text('#app .sheet [data-k="pro-msg"]')).includes('isn’t valid'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);

// --- type it in, recents, edit, delete ---
await tap('[data-act="manual"]'); await wait(600);
await p.fill('#m-name', 'Protein shake'); await p.fill('#m-kcal', '240'); await p.fill('#m-p', '33'); await p.fill('#m-c', '15');
await sheetTap('[data-act="add-manual"]'); await wait(1300);
ok('one blank box is worked out (fat)', (await text('#app .page.current .entry-nums small')).includes('15 C · 5 F'));
ok('today shows protein, carbs and fat', (await p.$$('#app .page.current .macros .macro')).length === 3);
await tap('[data-act="manual"]'); await wait(600);
ok('recents list shows earlier food', (await p.$$('#app .sheet .recents li')).length >= 2);
await sheetTap('[data-act="recent"][data-i="0"]'); await wait(1300);
ok('five entries after typing and recent', (await p.$$('#app .page.current .entry')).length === 5);
await tap('.entry'); await wait(600);
await p.fill('#e-kcal', '250'); await sheetTap('[data-act="entry-save"]'); await wait(700);
await tap('.entry'); await wait(600); await sheetTap('[data-act="entry-delete"]'); await wait(700);
ok('edit and delete work', (await p.$$('#app .page.current .entry')).length === 4);
await shot('07-food-today');

// --- saved meals: save from the log, build two more, then Free's limit of 3 ---
await tap('[data-act="sel-start"]'); await wait(300);
for (const id of (await p.$$eval('#app .page.current [data-act="sel-toggle"]', els => els.slice(0, 2).map(e => e.dataset.id)))) { await tap(`[data-act="sel-toggle"][data-id="${id}"]`); await wait(150); }
ok('select mode picks foods', (await text('#app .page.current .sel-bar .btn-accent')).includes('Save 2'));
await shot('07b-select');
await tap('[data-act="sel-save"]'); await wait(600);
await p.fill('#sm-name', 'Lunch combo'); await sheetTap('[data-act="save-meal-now"]'); await wait(900);
for (const name of ['Protein oats', 'Snack plate']) {
  await tap('[data-act="manual"]'); await wait(600);
  await sheetTap('[data-act="meal-new"]'); await wait(700);
  await p.fill('#md-name', name);
  await tap('[data-act="md-type"]'); await wait(500);
  await p.fill('#mt-name', 'Rolled oats, 1/2 cup'); await p.fill('#mt-kcal', '150'); await p.fill('#mt-p', '5'); await p.fill('#mt-c', '27'); await sheetTap('[data-act="mt-add"]'); await wait(500);
  await tap('[data-act="md-recent"]'); await wait(500); await sheetTap('[data-act="md-pick"][data-i="0"]'); await wait(500);
  if (name === 'Protein oats') await shot('07c-meal-builder');
  await tap('[data-act="meal-save"]'); await wait(900);
}
await tap('[data-act="manual"]'); await wait(600);
ok('three meals in My meals', (await p.$$('#app .sheet .mcard[data-act="meal-open"]')).length === 3 && (await text('#app .sheet [data-k="meal-count"]')).includes('3 of 3'));
await shot('07d-my-meals');
await sheetTap('[data-act="meal-new"]'); await wait(700);
ok('4th meal on Free opens Pro', (await text('#app .sheet .pro-head p')).includes('3 saved meals'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await tap('[data-act="manual"]'); await wait(600);
await sheetTap('[data-act="recipe-open"]'); await wait(700);
ok('recipe import is Pro', (await text('#app .sheet .pro-head p')).includes('Recipe import is part of Pro'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await tap('[data-act="manual"]'); await wait(600);
await sheetTap('.mcard[data-act="meal-open"]:nth-child(2)'); await wait(700);
await sheetTap('[data-act="meal-portion"][data-v="0.5"]'); await wait(200);
const half = (await text('#app .sheet [data-act="meal-log"]')).match(/· ([\d,]+) kcal/)[1];
await shot('07e-log-meal');
await sheetTap('[data-act="meal-log"]'); await wait(1300);
ok('saved meal logs as one line', (await text('#app .page.current .entry-main b')) === 'Protein oats' && (await text('#app .page.current .entry-nums b')) === half);
await tap('.entry'); await wait(600);
ok('logged meal shows what is inside', (await p.$$('#app .sheet .ml-list li')).length === 2 && (await text('#app .sheet .list-head')).includes('½ portion'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);

// --- "What should I order?": Free gets one try a week ---
await tap('[data-act="menu-open"]'); await wait(600);
ok('menu helper shows what is left today', (await text('#app .sheet .mn-left')).includes('kcal'));
await p.setInputFiles('#mn-file', 'tests/meal.jpg'); await wait(700);
await sheetTap('[data-act="menu-run"]'); await wait(2400);
ok('menu helper ranks 3 picks and 1 to avoid', (await p.$$('#app .sheet .mn-pick')).length === 3 && !!(await p.$('#app .sheet .mn-avoid')));
await shot('07f-menu');
await sheetTap('[data-act="menu-log"][data-i="0"]'); await wait(1300);
ok('menu pick logged', (await text('#app .page.current .entry-main b')).includes('Grilled chicken salad'));
ok('free menu try used', !!(await p.$('#app .page.current .menu-btn .pro-tag')));
await tap('[data-act="menu-open"]'); await wait(600);
ok('second try this week opens Pro', (await text('#app .sheet .pro-head p')).includes('free'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);

// --- goal menu ---
await tap('[data-act="goal-menu"]'); await wait(400);
await shot('08-goal-menu');
await p.click('#app .goal-menu [data-m="cut"]'); await wait(700);
ok('cut target applied', (await text('#app .ring-center span')).includes('2,000'));
ok('cut wording', (await text('#app .hero-rule')).includes('At or under'));

// --- seed past data straight into the on-device database, then reload ---
await p.evaluate(async () => {
  const open = indexedDB.open('omega'); const db = await new Promise(r => { open.onsuccess = () => r(open.result); });
  const tx = db.transaction('records', 'readwrite'), st = tx.objectStore('records');
  const k = d => { const t = new Date(); t.setDate(t.getDate() - d); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  for (let d = 1; d <= 45; d++) {
    const hit = d % 4 !== 0, kcal = hit ? 1950 : 2400;
    st.put({ id: 'e' + d, kind: 'entry', deleted: 0, dirty: 1, mtime: Date.now(), data: { date: k(d), ts: Date.now() - d * 86400000, name: 'Logged day', kcal, p: hit ? 190 : 150, c: 200, src: 'typed', thumb: null } });
    if (d % 7 === 1 || d % 7 === 3 || d % 7 === 5) st.put({ id: 's' + d, kind: 'session', deleted: 0, dirty: 1, mtime: Date.now(), data: { date: k(d), workoutId: 'x', name: 'Back', startedAt: Date.now() - d * 86400000, endedAt: Date.now() - d * 86400000 + 3000000, ex: [{ n: 'Row', lo: 8, hi: 12, sets: [{ w: 135, r: 10 }] }] } });
    if (d % 7 === 2 || d % 7 === 6) st.put({ id: 'r' + d, kind: 'run', deleted: 0, dirty: 1, mtime: Date.now(), data: { date: k(d), type: 'Easy', mi: 3.2, t: 1700, ts: 1 } });
  }
  await new Promise(r => { tx.oncomplete = r; });
});
await p.reload(); await p.evaluate(() => document.fonts.ready); await wait(1500);
ok('session survives reload', (await p.getAttribute('#app .page.current', 'data-screen')) === 'food');
ok('goal survives reload', (await text('#app .ring-center span')).includes('2,000'));
await tap('[data-act="food-view"][data-v="log"]'); await wait(700);
ok('log shows past days', (await p.$$('#app .page.current .log-row')).length === 7);
ok('older days locked on free', await p.isVisible('#app .page.current .lock-row'));
ok('ad slot on free log', await p.isVisible('#app .page.current .ad-slot'));
await shot('09-log-free');

// --- Train tab: switcher holds Gym and Runs ---
ok('tab bar is Food, Training, Calendar, Settings', (await p.$$eval('#app .tab span', els => els.map(e => e.textContent).join(','))) === 'Food,Training,Calendar,Settings');
await p.click('#app .tab[data-tab="train"]'); await wait(700);
ok('Train opens on Gym', (await p.getAttribute('#app .page.current', 'data-screen')) === 'gym');
ok('switcher shows Analytics, then the 2 picked sports', (await p.$$eval('#app .page.current .sw-pill[data-sp]', els => els.map(e => e.dataset.sp).join(','))) === 'stats,lift,run');
ok('header says Training', (await text('#app .page.current .ah h1')) === 'Training');

// --- Analytics: first pill; Free sees 4 weeks ---
await tap('[data-act="train-go"][data-sp="stats"]'); await wait(900);
ok('Analytics opens from the first pill', (await p.getAttribute('#app .page.current', 'data-screen')) === 'stats');
ok('Analytics totals the seeded training', parseInt(await text('#app .page.current .st-kpi b'), 10) > 0 && await p.isVisible('#app .page.current .st-card svg.chart'));
ok('a card per sport', (await p.$$('#app .page.current .st-sc')).length === 2);
await p.click('#app .page.current .st-card .chit[data-i="26"]'); await wait(300);
ok('tapping a bar shows its numbers', (await text('#app .page.current .st-card .ch-tip')).length > 5 && !!(await p.$('#app .page.current .st-card svg.has-hl')));
await shot('20-analytics');
await tap('[data-act="stats-range"][data-r="3m"]'); await wait(700);
ok('longer ranges are Pro on Free', (await text('#app .sheet .pro-head p')).includes('last 4 weeks'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await tap('[data-act="stats-sport"][data-sp="lift"]'); await wait(900);
ok('gym page shows the exercise and its chart', (await p.getAttribute('#app .page.current', 'data-screen')) === 'statsSport' && (await p.$eval('#app .page.current .st-pick select', e => e.selectedOptions[0].textContent)) === 'Row' && (await p.$$('#app .page.current svg.chart')).length >= 2);
await shot('20b-analytics-gym');
await tap('[data-act="stats-back"]'); await wait(800);
ok('back returns to Analytics', (await p.getAttribute('#app .page.current', 'data-screen')) === 'stats');
await tap('[data-act="train-go"][data-sp="lift"]'); await wait(700);

// --- gym ---
await tap('[data-act="starters"]'); await wait(900);
const liftsBefore = parseInt(await text('#app .page.current .wk-big'), 10);
ok('starter workouts added', (await p.$$('#app .page.current .wo')).length === 3);
await tap('[data-act="new-workout"]'); await wait(700);
ok('4th workout opens Pro on free', await p.isVisible('#app .sheet-layer.open .pro-head'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await tap('[data-act="start"]'); await wait(800);
ok('workout started', (await p.getAttribute('#app .page.current', 'data-screen')) === 'gymActive');
await p.fill('#app .page.current .set.cur [data-f="w"]', '120'); await p.fill('#app .page.current .set.cur [data-f="r"]', '12');
await tap('.set.cur .chk'); await wait(300);
await p.fill('#app .page.current .set.cur [data-f="w"]', '120'); await p.fill('#app .page.current .set.cur [data-f="r"]', '11');
await tap('.set.cur .chk'); await wait(300);
ok('two sets checked', (await text('#app [data-k="wcount"]')).startsWith('2 of'));
await shot('10-workout');
await tap('[data-act="finish"]'); await wait(600);
await sheetTap('[data-act="finish-now"]'); await wait(1300);
ok('workout saved to week', parseInt(await text('#app .page.current .wk-big'), 10) === liftsBefore + 1, `${liftsBefore} -> ${await text('#app .page.current .wk-big')}`);
await tap('[data-act="start"]'); await wait(800);
ok('last time shown next session', (await text('#app .page.current .set-last')).includes('120 × 12'));
await tap('[data-act="finish"]'); await wait(600); await sheetTap('[data-act="discard"]'); await wait(1000);

// --- runs ---
await tap('[data-act="train-go"][data-sp="run"]'); await wait(700);
ok('switcher moves to Runs', (await p.getAttribute('#app .page.current', 'data-screen')) === 'runs');
await tap('[data-act="rtype"][data-t="Fartlek"]');
await p.fill('#run-mi', '4'); await p.fill('#run-time', '32:10'); await wait(100);
ok('pace calculated', (await text('#app [data-k="pace"]')) === '8:03');
await shot('11-runs');
await tap('[data-act="save-run"]'); await wait(800);
ok('run saved', (await text('#app .page.current .run-main b')).includes('Fartlek'));

// --- weekly goals from the Gym and Runs pages ---
await tap('[data-act="week-goal-menu"][data-k="runs"]'); await wait(400);
await shot('11b-runs-goal-menu');
await p.click('#app .goal-menu [data-n="1"]'); await wait(600);
ok('run goal set to 1 from Runs page', (await text('#app .page.current .goal-pill')).includes('1 run a week') && (await text('#app .page.current .wk-big')).includes('of 1 run'));
await tap('[data-act="train-go"][data-sp="lift"]'); await wait(700);
await tap('[data-act="week-goal-menu"][data-k="lifts"]'); await wait(400);
await shot('11c-gym-goal-menu');
await p.click('#app .goal-menu [data-n="5"]'); await wait(600);
ok('lift goal set to 5 from Gym page', (await text('#app .page.current .wk-big')).includes('of 5 lifts'));
await tap('[data-act="week-goal-menu"][data-k="lifts"]'); await wait(300); await tap('.ah h1'); await wait(300);
ok('menu closes on outside tap', !(await p.$('#app .goal-menu')));
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
ok('settings shows the same goals', (await text('#app [data-k="g-lifts"]')) === '5' && (await text('#app [data-k="g-runs"]')) === '1');
await tap('[data-act="step"][data-k="runs"][data-d="1"]'); await wait(300);
await tap('[data-act="step"][data-k="lifts"][data-d="-1"]'); await wait(300);
await tap('[data-act="step"][data-k="lifts"][data-d="-1"]'); await wait(300);
await p.click('#app .tab[data-tab="train"]'); await wait(700);
ok('Train remembers the last sport (Gym)', (await p.getAttribute('#app .page.current', 'data-screen')) === 'gym' && (await text('#app .page.current .wk-big')).includes('of 3 lifts'));
await tap('[data-act="train-go"][data-sp="run"]'); await wait(700);
ok('settings stepper updates Runs page', (await text('#app .page.current .goal-pill')).includes('2 runs a week'));

// --- calendar ---
await p.click('#app .tab[data-tab="cal"]'); await wait(700);
await shot('12-calendar');
ok('calendar shows food, lift and run dots', (await p.$$('#app .page.current .cday.today .dot')).length === 3);
ok('past weeks checked when lifts and runs met their goals', (await p.$$('#app .page.current .cal-row .cwk.ok')).length > 0);
const firstDay = await p.$('#app .page.current .cday.today'); await firstDay.click(); await wait(800);
ok('day view opens', (await p.getAttribute('#app .page.current', 'data-screen')) === 'calDay');
await shot('13-day');
await tap('[data-act="cal-back"]'); await wait(700);
await tap('[data-act="cal-prev"]'); await wait(500);
ok('past month locked on free', await p.isVisible('#app .page.current .lock-card'));
await shot('14-cal-locked');
await tap('[data-act="cal-next"]'); await wait(500);

// --- Settings › Sports on Free: limit, then swap Runs for Swimming ---
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
await tap('[data-act="sport-on"][data-sp="swim"]'); await wait(700);
ok('3rd sport in Settings opens the paywall', (await text('#app .sheet .pro-head p')).includes('2 sports'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await tap('[data-act="sport-off"][data-sp="run"]'); await wait(500);
await tap('[data-act="sport-on"][data-sp="swim"]'); await wait(500);
ok('Free can swap a sport', (await p.$$('#app .page.current .sp-row:not(.off) [data-act="sport-off"]')).length === 2 && !!(await p.$('#app .page.current [data-act="sport-off"][data-sp="swim"]')));
ok('swim goal stepper appears', !!(await p.$('#app [data-k="g-swims"]')) && !(await p.$('#app [data-k="g-runs"]')));
await shot('15a-settings-sports');
await p.click('#app .tab[data-tab="cal"]'); await wait(700);
ok('hidden sport leaves the calendar', !(await p.$('#app .page.current .legend .dot.r')) && !!(await p.$('#app .page.current .legend .dot.s')));
ok('no week check while swims are missing', (await p.$$('#app .page.current .cal-row .cwk.ok')).length === 0);

// --- swimming ---
await p.click('#app .tab[data-tab="train"]'); await wait(700);
ok('switcher swapped Runs for Swim', (await p.$$eval('#app .page.current .sw-pill[data-sp]', els => els.map(e => e.dataset.sp).join(','))) === 'stats,lift,swim');
await tap('[data-act="train-go"][data-sp="swim"]'); await wait(700);
await tap('[data-act="cd-type"][data-t="Drills"]');
await p.fill('#cd-d', '1650'); await p.fill('#cd-t', '38:20'); await wait(100);
ok('swim pace per 100 yd', (await text('#app [data-k="cd-calc"]')) === '2:19');
await tap('[data-act="cd-unit"]'); await wait(400);
ok('meters switch converts the distance', (await p.inputValue('#cd-d')) === '1509' && (await text('#app .page.current .unit-pill')) === 'm');
await tap('[data-act="cd-unit"]'); await wait(400);
await p.fill('#cd-d', '1650'); await p.fill('#cd-t', '38:20');
await shot('16a-swim');
await tap('[data-act="cd-save"]'); await wait(800);
ok('swim saved', (await text('#app .page.current .run-main b')).includes('Drills') && (await text('#app .page.current .run-mi b')) === '1,650');
ok('swim counts toward the week', (await text('#app .page.current .wk-big')).includes('1 of 2 swims'));
ok('run data kept while hidden', await p.evaluate(async () => { const open = indexedDB.open('omega'); const db = await new Promise(r => { open.onsuccess = () => r(open.result); }); return new Promise(r => { const q = db.transaction('records').objectStore('records').getAll(); q.onsuccess = () => r(q.result.filter(x => x.kind === 'run' && !x.deleted).length > 5); }); }));

// --- settings: theme, goals, redeem ---
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
await tap('[data-act="theme"][data-look="day"]'); await wait(800);
ok('day theme on', (await p.getAttribute('#app', 'data-look')) === 'day');
await p.fill('#app .page.current [data-k="cut"]', '2100'); await p.press('#app .page.current [data-k="cut"]', 'Tab'); await wait(400);
ok('custom cut target saved', (await text('#app [data-k="target"]')) === '2,100');
await shot('15-settings-day');
ok('settings links to the legal pages', (await p.$$eval('#app .page.current .sg-link', els => els.map(e => e.getAttribute('href')).join(','))) === 'legal/privacy.html,legal/terms.html,legal/health-data.html,legal/cookies.html');
ok('privacy page is served', await p.evaluate(async () => (await fetch('legal/privacy.html')).ok));
await tap('[data-act="change-pw"]'); await wait(600);
await p.fill('#np-pass', 'newsecret1'); await sheetTap('[data-act="np-save"]'); await wait(900);
ok('password can be changed from Settings', (await text('#app .toast')).includes('Password saved'));
await tap('[data-act="contact-support"]'); await wait(600);
await sheetTap('[data-act="fb-send"]'); await wait(300);
ok('support needs a message', (await text('#app .sheet [data-k="fb-msg"]')).includes('Write a message'));
await p.fill('#fb-text', 'Hello'); await sheetTap('[data-act="fb-send"]'); await wait(1000);
ok('support message sent', (await text('#app .toast')).includes('Message sent'));
await tap('[data-act="theme"][data-look="black"]'); await wait(700);
ok('Pro themes locked on Free', (await text('#app .sheet .pro-head p')).includes('themes are part of Pro') && (await p.getAttribute('#app', 'data-look')) === 'day');
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await tap('[data-act="export-csv"]'); await wait(700);
ok('exports locked on Free', (await text('#app .sheet .pro-head p')).includes('Spreadsheet export'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await p.click('#app .tab[data-tab="train"]'); await wait(700);
await shot('16b-swim-day');
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
await tap('[data-act="open-pro"]'); await wait(600);
await p.fill('#pro-code', 'avrix-demo'); await sheetTap('[data-act="redeem"]'); await wait(1300);
ok('code unlocks Pro', (await text('#app .page.current .plan-badge')).includes('Pro'));
ok('Pro shows its scan limits', (await text('#app .page.current .sg-note')).includes('20 AI meal photos and 50 label'));
await p.click('#app .tab[data-tab="train"]'); await wait(700);
await tap('[data-act="train-go"][data-sp="stats"]'); await wait(800);
await tap('[data-act="stats-range"][data-r="3m"]'); await wait(800);
ok('Pro sees 3 months of trends', (await text('#app .page.current .st-seg.on')) === '3 months' && (await text('#app .page.current .st-card .st-ch b')) === 'Time training a week');
await tap('[data-act="train-go"][data-sp="lift"]'); await wait(700);
// --- Pro: AI meal photo with a portion choice ---
await p.click('#app .tab[data-tab="food"]'); await wait(700);
await tap('[data-act="food-view"][data-v="today"]'); await wait(700);
ok('Pro puts Snap a meal first', (await p.getAttribute('#app .page.current .actions > :first-child', 'for')) === 'snap-file');
await p.setInputFiles('#snap-file', 'tests/meal.jpg'); await wait(2400);
ok('meal estimate shown', (await text('#app .sheet .ai-seen b')).length > 0 && await p.isVisible('#app .sheet [data-act="portion"]'));
ok('demo meal photo says it is a sample', (await text('#app .sheet .demo-note')).includes('not your photo') && (await text('#app .sheet .photo-tag')).includes('Sample answer'));
ok('meal estimate lists the items and asks one question', (await p.$$('#app .sheet .ai-items li')).length === 5 && (await text('#app .sheet .ai-check')).includes('To be more exact'));
await sheetTap('[data-act="report-est"]'); await wait(600);
await sheetTap('[data-act="fb-reason"][data-r="portion"]'); await wait(100);
await p.fill('#fb-text', 'It was a pizza'); await sheetTap('[data-act="fb-send"]'); await wait(1400);
ok('a wrong estimate can be reported, then the result comes back', (await text('#app .toast')).includes('report sent') && await p.isVisible('#app .sheet [data-act="portion"]') && (await p.evaluate(() => JSON.parse(localStorage.getItem('omega.demo.feedback') || '[]').at(-1)?.reason)) === 'portion');
await sheetTap('[data-act="portion"][data-v="0.5"]'); await wait(100);
ok('half portion halves calories', (await text('#app .sheet [data-nf="kcal"]')) === '320');
await shot('04-meal');
await sheetTap('[data-act="add-ai"]'); await wait(1600);
ok('meal photo logged', (await text('#app .page.current .entry-main b')) === 'Chicken, rice & broccoli');
// two blank boxes: carbs and fat estimated from the name, keeping the typed calories and protein
await tap('[data-act="manual"]'); await wait(600);
await p.fill('#m-name', 'Turkey sandwich low calorie bread'); await p.fill('#m-kcal', '500'); await p.fill('#m-p', '30');
await shot('04b-type-it-in');
await sheetTap('[data-act="add-manual"]'); await wait(1800);
ok('carbs and fat estimated from the name', (await text('#app .page.current .entry-nums small')) === '30 P · 58 C · 17 F' && (await text('#app .page.current .entry-nums b')) === '500');
await shot('04c-filled');
await p.click('#app .tab[data-tab="settings"]'); await wait(700);

// --- Pro: any number of sports, plus custom sports ---
await tap('[data-act="theme"][data-look="night"]'); await wait(800);
await tap('[data-act="sport-on"][data-sp="run"]'); await wait(400);
await tap('[data-act="sport-on"][data-sp="bike"]'); await wait(400);
ok('Pro tracks a 3rd and 4th sport', (await p.$$('#app .page.current .sp-row:not(.off) [data-act="sport-off"]')).length === 4);
await tap('[data-act="custom-new"]'); await wait(700);
await p.fill('#cs-name', 'Climbing'); await sheetTap('[data-act="cs-goal"][data-n="1"]'); await sheetTap('[data-act="cs-log"][data-l="dur"]');
await shot('17a-custom-editor');
await sheetTap('[data-act="cs-save"]'); await wait(900);
ok('custom sport added in gold', !!(await p.$('#app .page.current .sp-row[data-domain="gold"] [data-act="sport-off"]')));
await shot('17b-settings-sports-pro');
await p.click('#app .tab[data-tab="train"]'); await wait(700);
ok('switcher holds Analytics and 5 sports', (await p.$$('#app .page.current .sw-pill[data-sp]')).length === 6);
await tap('[data-act="train-go"][data-sp="bike"]'); await wait(700);
await tap('[data-act="cd-type"][data-t="Road"]');
await p.fill('#cd-mi', '18.2'); await p.fill('#cd-t', '1:05:30'); await wait(100);
ok('bike average mph', (await text('#app [data-k="cd-calc"]')) === '16.7');
await shot('18-bike');
await tap('[data-act="cd-save"]'); await wait(800);
ok('ride saved', (await text('#app .page.current .run-main small')).includes('16.7 mph'));
const climbId = await p.$eval('#app .page.current .sw-pill[data-domain="gold"]', e => e.dataset.sp);
await tap(`[data-act="train-go"][data-sp="${climbId}"]`); await wait(700);
await p.fill('#cd-t', '50'); await p.fill('#cd-note', 'Bouldering gym'); await wait(100);
await tap('[data-act="cd-save"]'); await wait(800);
ok('custom session saved', (await text('#app .page.current .run-main b')).includes('Bouldering gym') && (await text('#app .page.current .wk-big')).includes('1 of 1 session'));
await shot('19-custom');
await p.click('#app .tab[data-tab="cal"]'); await wait(700);
ok('more than 4 sports: 3 dots and a +', (await p.$$('#app .page.current .cday.today .dot:not(.f):not(.more)')).length === 3 && !!(await p.$('#app .page.current .cday.today .dot.more')));
ok('week summary lists every sport', (await p.$$('#app .page.current .wsum-row')).length === 6);
await shot('20-calendar-pro');
await (await p.$('#app .page.current .cday.today')).click(); await wait(800);
ok('day view has a card per sport', (await p.$$('#app .page.current .dcard')).length === 6);
await shot('21-day-pro');
await p.reload(); await p.evaluate(() => document.fonts.ready); await wait(1500);
await p.click('#app .tab[data-tab="train"]'); await wait(700);
ok('Train remembers the last sport after a reload', (await p.getAttribute('#app .page.current', 'data-screen')) === 'custom');

// --- Pro: recipe import, unlimited meals, exports, themes ---
await p.click('#app .tab[data-tab="food"]'); await wait(700);
await tap('[data-act="manual"]'); await wait(600);
await sheetTap('[data-act="recipe-open"]'); await wait(700);
await p.fill('#rc-text', 'Turkey chili: 2 lb ground turkey, 2 cans kidney beans, 1 can tomatoes, onion, peppers, olive oil. Serves 6.');
await sheetTap('[data-act="recipe-read"]'); await wait(2000);
ok('recipe read into ingredients', (await p.$$('#app .sheet .ml-list li')).length === 6 && (await text('#app .sheet .ml-total')).includes('410'));
await shot('17c-recipe');
await sheetTap('[data-act="recipe-save"]'); await wait(900);
await tap('[data-act="manual"]'); await wait(600);
ok('Pro saves more than 3 meals', (await p.$$('#app .sheet .mcard[data-act="meal-open"]')).length === 4 && !(await p.$('#app .sheet [data-k="meal-count"]')));
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
const [csv] = await Promise.all([p.waitForEvent('download'), tap('[data-act="export-csv"]')]);
const csvText = fs.readFileSync(await csv.path(), 'utf8');
ok('spreadsheet export has food and training', csvText.startsWith('Date,Time,Category') && /,Food,/.test(csvText) && /,Swim,/.test(csvText) && /,Gym,/.test(csvText));
await tap('[data-act="export-pdf"]'); await wait(600);
const [pdf] = await Promise.all([p.waitForEvent('download'), sheetTap('[data-act="report-month"]')]);
ok('monthly PDF report', fs.readFileSync(await pdf.path()).subarray(0, 5).toString() === '%PDF-');
if (SHOTS) fs.copyFileSync(await pdf.path(), `${SHOTS}/report.pdf`);
await wait(500);
await tap('[data-act="theme"][data-look="midnight"]'); await wait(800);
ok('Pro theme applies', (await p.getAttribute('#app', 'data-look')) === 'midnight');
await shot('23-theme-midnight');
await tap('[data-act="theme"][data-look="gold"]'); await wait(800);
await p.click('#app .tab[data-tab="cal"]'); await wait(700);
await shot('24-theme-gold-calendar');
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
await tap('[data-act="theme"][data-look="day"]'); await wait(800);
await p.click('#app .tab[data-tab="food"]'); await wait(700);
await tap('[data-act="food-view"][data-v="log"]'); await wait(700);
ok('no scan limit note on Pro', !(await p.$('#app .page.current .scan-left')));
ok('no ads on Pro', !(await p.$('#app .page.current .ad-slot')));
ok('full history on Pro', !(await p.$('#app .page.current .lock-row')) && (await p.$$('#app .page.current .log-row')).length > 30);
await shot('16-log-pro-day');
// --- Pro daily meal photo limit (20): seed 20 used today, then reload ---
await p.evaluate(() => { const t = new Date(), k = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; localStorage.setItem('omega.demo.usage', JSON.stringify({ day: k, labels: 2, photos: 20 })); });
await p.reload(); await p.evaluate(() => document.fonts.ready); await wait(1500);
ok('Pro sees meal photos left near the limit', (await text('#app .scan-left')).includes('0 of 20 meal photos'));
await tap('.actions [data-act="open-pro"]'); await wait(700);
ok('Pro limit sheet explains the 20 a day', (await text('#app .sheet h2')) === 'Daily AI limit reached' && (await text('#app .sheet .confirm-text')).includes('20 meal photos a day'));
await shot('22-pro-limit');
await sheetTap('[data-act="close-sheet"]'); await wait(500);
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
await tap('[data-act="logout"]'); await wait(600); await sheetTap('[data-act="logout-now"]'); await wait(1200);
ok('log out returns to login', (await p.getAttribute('#app .page.current', 'data-screen')) === 'login');

console.log(results.join('\n'));
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
console.log(`${results.filter(r => r.startsWith('PASS')).length}/${results.length} passed`);
await b.close();
