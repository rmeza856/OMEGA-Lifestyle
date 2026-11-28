// End-to-end check in demo mode on an iPhone-sized screen. Run: npm run build && npx vite preview --port 4173 & node tests/smoke.mjs
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL = process.env.AMBI_URL || 'http://localhost:4173/';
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
ok('login screen shows app name', (await text('#app .page.current .auth-brand h1')) === 'Ambi');
await shot('01-login');
await tap('[data-act="auth-mode"]'); await wait(200);
await p.fill('#li-email', 'test@example.com'); await p.fill('#li-pass', 'secret123');
await tap('[data-act="auth-submit"]'); await wait(1200);
ok('sign up leads to goal setup', await p.isVisible('#app .page.current .onboard'));
await p.fill('#ob-maint', '2500'); await wait(100);
ok('cut/bulk follow maintenance', (await p.inputValue('#ob-cut')) === '2000' && (await p.inputValue('#ob-bulk')) === '2800');
await p.fill('#ob-p', '185');
await shot('02-onboard');
await tap('[data-act="ob-done"]'); await wait(1300);
ok('food page after setup', (await p.getAttribute('#app .page.current', 'data-screen')) === 'food');
ok('ring shows target 2,500', (await text('#app .ring-center span')).includes('2,500'));
ok('free scan note visible', (await text('#app .scan-left')).includes('3 of 3'));

// --- AI photo: meal with portion ---
await p.setInputFiles('#snap-file', 'tests/meal.jpg'); await wait(400);
ok('scan sheet opens while reading', await p.isVisible('#app .sheet .photo.scanning'));
await shot('03-scanning');
await wait(2000);
ok('meal estimate shown', (await text('#app .sheet .ai-seen b')).length > 0 && await p.isVisible('#app .sheet [data-act="portion"]'));
await sheetTap('[data-act="portion"][data-v="0.5"]'); await wait(100);
ok('half portion halves calories', (await text('#app .sheet [data-nf="kcal"]')) === '320');
await shot('04-meal');
await sheetTap('[data-act="add-ai"]'); await wait(1600);
ok('entry added to today', (await p.$$('#app .page.current .entry')).length === 1);
ok('scan counter went down', (await text('#app .scan-left')).includes('2 of 3'));

// --- AI photo: label with servings ---
await p.setInputFiles('#snap-file', 'tests/meal.jpg'); await wait(2300);
ok('label detected', (await text('#app .sheet .photo-tag')).includes('Nutrition label'));
ok('asks how many servings', (await text('#app .sheet .ask-q')).includes('How many servings'));
await sheetTap('[data-act="serv"][data-v="2"]'); await wait(100);
ok('2 servings doubles calories', (await text('#app .sheet .nf-cal b')) === '480');
await shot('05-label');
await sheetTap('[data-act="add-label"]'); await wait(1500);

// --- third scan, then the limit ---
await p.setInputFiles('#snap-file', 'tests/meal.jpg'); await wait(2300);
await sheetTap('[data-act="add-ai"]'); await wait(1500);
ok('three entries logged', (await p.$$('#app .page.current .entry')).length === 3);
ok('snap button now opens Pro', (await p.getAttribute('#app .page.current .actions > :first-child', 'data-act')) === 'open-pro');
await tap('.actions [data-act="open-pro"]'); await wait(700);
ok('limit sheet explains reset', (await text('#app .sheet .pro-head p')).includes('reset at midnight'));
await shot('06-limit');
await p.fill('#pro-code', 'WRONG'); await sheetTap('[data-act="redeem"]'); await wait(800);
ok('bad code rejected', (await text('#app .sheet [data-k="pro-msg"]')).includes('isn’t valid'));
await sheetTap('[data-act="close-sheet"]'); await wait(500);

// --- type it in, recents, edit, delete ---
await tap('[data-act="manual"]'); await wait(600);
await p.fill('#m-name', 'Protein shake'); await p.fill('#m-kcal', '240'); await p.fill('#m-p', '33'); await p.fill('#m-c', '15');
await sheetTap('[data-act="add-manual"]'); await wait(1300);
await tap('[data-act="manual"]'); await wait(600);
ok('recents list shows earlier food', (await p.$$('#app .sheet .recents li')).length >= 2);
await sheetTap('[data-act="recent"][data-i="0"]'); await wait(1300);
ok('five entries after typing and recent', (await p.$$('#app .page.current .entry')).length === 5);
await tap('.entry'); await wait(600);
await p.fill('#e-kcal', '250'); await sheetTap('[data-act="entry-save"]'); await wait(700);
await tap('.entry'); await wait(600); await sheetTap('[data-act="entry-delete"]'); await wait(700);
ok('edit and delete work', (await p.$$('#app .page.current .entry')).length === 4);
await shot('07-food-today');

// --- goal menu ---
await tap('[data-act="goal-menu"]'); await wait(400);
await shot('08-goal-menu');
await p.click('#app .goal-menu [data-m="cut"]'); await wait(700);
ok('cut target applied', (await text('#app .ring-center span')).includes('2,000'));
ok('cut wording', (await text('#app .hero-rule')).includes('At or under'));

// --- seed past data straight into the on-device database, then reload ---
await p.evaluate(async () => {
  const open = indexedDB.open('ambi'); const db = await new Promise(r => { open.onsuccess = () => r(open.result); });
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

// --- gym ---
await p.click('#app .tab[data-tab="gym"]'); await wait(700);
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
await p.click('#app .tab[data-tab="runs"]'); await wait(700);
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
await p.click('#app .tab[data-tab="gym"]'); await wait(700);
await tap('[data-act="week-goal-menu"][data-k="lifts"]'); await wait(400);
await shot('11c-gym-goal-menu');
await p.click('#app .goal-menu [data-n="5"]'); await wait(600);
ok('lift goal set to 5 from Gym page', (await text('#app .page.current .wk-big')).includes('of 5 lifts'));
await tap('[data-act="week-goal-menu"][data-k="lifts"]'); await wait(300); await tap('.ah h1'); await wait(300);
ok('menu closes on outside tap', !(await p.$('#app .goal-menu')));
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
ok('settings shows the same goals', (await text('#app [data-k="g-lifts"]')) === '5' && (await text('#app [data-k="g-runs"]')) === '1');
await tap('[data-act="step"][data-k="runs"][data-d="1"]'); await wait(300);
await p.click('#app .tab[data-tab="runs"]'); await wait(700);
ok('settings stepper updates Runs page', (await text('#app .page.current .goal-pill')).includes('2 runs a week'));

// --- calendar ---
await p.click('#app .tab[data-tab="cal"]'); await wait(700);
await shot('12-calendar');
const firstDay = await p.$('#app .page.current .cday.today'); await firstDay.click(); await wait(800);
ok('day view opens', (await p.getAttribute('#app .page.current', 'data-screen')) === 'calDay');
await shot('13-day');
await tap('[data-act="cal-back"]'); await wait(700);
await tap('[data-act="cal-prev"]'); await wait(500);
ok('past month locked on free', await p.isVisible('#app .page.current .lock-card'));
await shot('14-cal-locked');

// --- settings: theme, goals, redeem ---
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
await tap('[data-act="look"]'); await wait(800);
ok('day theme on', (await p.getAttribute('#app', 'data-look')) === 'day');
await p.fill('#app .page.current [data-k="cut"]', '2100'); await p.press('#app .page.current [data-k="cut"]', 'Tab'); await wait(400);
ok('custom cut target saved', (await text('#app [data-k="target"]')) === '2,100');
await shot('15-settings-day');
await tap('[data-act="open-pro"]'); await wait(600);
await p.fill('#pro-code', 'ambi-demo'); await sheetTap('[data-act="redeem"]'); await wait(1300);
ok('code unlocks Pro', (await text('#app .page.current .plan-badge')).includes('Pro'));
await p.click('#app .tab[data-tab="food"]'); await wait(700);
ok('no scan limit note on Pro', !(await p.$('#app .page.current .scan-left')));
ok('no ads on Pro', !(await p.$('#app .page.current .ad-slot')));
ok('full history on Pro', !(await p.$('#app .page.current .lock-row')) && (await p.$$('#app .page.current .log-row')).length > 30);
await shot('16-log-pro-day');
await p.click('#app .tab[data-tab="settings"]'); await wait(700);
await tap('[data-act="logout"]'); await wait(600); await sheetTap('[data-act="logout-now"]'); await wait(1200);
ok('log out returns to login', (await p.getAttribute('#app .page.current', 'data-screen')) === 'login');

console.log(results.join('\n'));
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
console.log(`${results.filter(r => r.startsWith('PASS')).length}/${results.length} passed`);
await b.close();
