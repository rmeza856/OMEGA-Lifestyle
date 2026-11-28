import { S, MODE, totalsOn, targetOf, recents } from '../data/model.js';
import { upsert, remove } from '../data/actions.js';
import { R, SH, ACT, INP, CHG, cur, show, openSheet, closeSheet, renderSheet, sheetEl, sheetKind, okToast, toast } from './nav.js';
import { ic } from '../lib/icons.js';
import { fmt, esc, uid, todayKey, num, frac } from '../lib/util.js';
import { isPro, limits, scansLeft, menuTryBack } from '../services/plan.js';
import { prepImage } from '../services/image.js';
import { app } from '../services/app.js';
import { openPro } from './pro.js';
import { addEntry, refreshFood, startScan } from './food.js';

// Saved meals ("My meals"): a name and a list of foods. A recipe is a meal that makes several servings;
// its foods are the whole pot and one serving is the total divided by `servings`.
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const proTag = () => `<span class="pro-tag">${ic('crown', 11, 2.4)}PRO</span>`;
const sum = items => items.reduce((a, x) => ({ kcal: a.kcal + (+x.kcal || 0), p: a.p + (+x.p || 0), c: a.c + (+x.c || 0) }), { kcal: 0, p: 0, c: 0 });
export function mealTotals(m) {
  const n = Math.max(1, Number(m.servings) || 1), s = sum(m.items || []);
  return { kcal: Math.round(s.kcal / n), p: Math.round(s.p / n), c: Math.round(s.c / n) };
}
const canAddMeal = () => S.meals.length < limits().meals;
const line = t => `${fmt(t.kcal)} kcal · ${fmt(t.p)} P · ${fmt(t.c)} C`;
const itemList = (items, del) => `<ul class="ml-list">${items.map((x, i) => `<li><span class="ml-n"><b>${esc(x.name)}</b><small>${fmt(x.p)} P · ${fmt(x.c)} C</small></span><span class="ml-k">${fmt(x.kcal)}</span>${del ? `<button class="bx-del" data-act="${del}" data-i="${i}" aria-label="Remove ${esc(x.name)}">${ic('x', 15, 2.4)}</button>` : ''}</li>`).join('')}</ul>`;

// ----- My meals, at the top of the "Add food" sheet -----
export function myMealsHtml() {
  const cards = S.meals.map(m => { const t = mealTotals(m); return `<button class="mcard" data-act="meal-open" data-id="${m.id}"><b>${esc(m.name)}</b><small>${fmt(t.kcal)} kcal · ${m.servings > 1 ? 'per serving' : plural((m.items || []).length, 'food')}</small></button>`; }).join('');
  return `<div class="list-head sh-lh"><span>My meals</span>${isPro() ? '' : `<span data-k="meal-count">${S.meals.length} of ${limits().meals} on Free</span>`}</div>
  <div class="mcards">${cards}<button class="mcard new" data-act="meal-new">${ic('plus', 16, 2.4)}<span>New meal</span></button><button class="mcard new" data-act="recipe-open">${ic('list', 16, 2.2)}<span>Add a recipe</span>${isPro() ? '' : proTag()}</button></div>`;
}

// ----- log a saved meal in one go -----
const MEAL_PORTIONS = [['All', 1], ['¾', 0.75], ['½', 0.5], ['¼', 0.25]];
const SERVINGS = [['½', 0.5], ['1', 1], ['1½', 1.5], ['2', 2]];
SH.logMeal = () => {
  const m = S.meals.find(x => x.id === S.ui.mealId); if (!m) return '';
  const recipe = m.servings > 1, x = S.ui.mealPortion, per = mealTotals(m), t = { kcal: per.kcal * x, p: per.p * x, c: per.c * x };
  return `<div class="grabber"></div><div class="sh-head"><h2>${esc(m.name)}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="ml-sub">${recipe ? `Recipe · makes ${m.servings} servings` : plural(m.items.length, 'food')} · <button class="lh-btn" data-act="meal-edit">Edit</button></p>
  ${itemList(m.items)}
  <div class="portion"><p class="portion-q">${recipe ? 'How many servings?' : 'How much did you eat?'}</p><div class="opts" style="--n:4">${(recipe ? SERVINGS : MEAL_PORTIONS).map(([l, v]) => `<button class="chip${x === v ? ' on' : ''}" data-act="meal-portion" data-v="${v}">${l}</button>`).join('')}</div></div>
  <p class="ml-total"><b>${fmt(t.kcal)}</b> kcal · ${fmt(t.p)} P · ${fmt(t.c)} C</p>
  <button class="btn btn-accent wide" data-act="meal-log">Log ${esc(m.name)} · ${fmt(t.kcal)} kcal</button>
  <p class="note">Goes in today's log as one line. Tap it there to see what's inside.</p>`;
};
ACT['meal-open'] = b => { S.ui.mealId = b.dataset.id; const m = S.meals.find(x => x.id === b.dataset.id); S.ui.mealPortion = 1; closeSheet(); setTimeout(() => openSheet('logMeal'), m ? 280 : 0); };
ACT['meal-portion'] = b => { S.ui.mealPortion = Number(b.dataset.v); renderSheet(); };
ACT['meal-log'] = () => {
  const m = S.meals.find(x => x.id === S.ui.mealId); if (!m) return;
  const x = S.ui.mealPortion, f = x / Math.max(1, Number(m.servings) || 1), per = mealTotals(m), recipe = m.servings > 1;
  addEntry({
    name: m.name, kcal: Math.round(per.kcal * x), p: Math.round(per.p * x), c: Math.round(per.c * x), src: 'meal', thumb: null, mealId: m.id,
    items: m.items.map(i => ({ name: i.name, kcal: Math.round(i.kcal * f), p: Math.round(i.p * f), c: Math.round(i.c * f) })),
    note: recipe ? `${frac(x)} ${x > 1 ? 'servings' : 'serving'}` : x !== 1 ? `${frac(x)} portion` : ''
  });
};

// ----- save today's entries as a meal (Select on the Food page) -----
ACT['sel-start'] = () => {
  if (!canAddMeal()) { openPro('meals'); return; }
  S.ui.selecting = true; S.ui.selEntries = []; refreshFood();
};
ACT['sel-toggle'] = b => {
  const id = b.dataset.id, sel = S.ui.selEntries, i = sel.indexOf(id);
  if (i >= 0) sel.splice(i, 1); else sel.push(id);
  refreshFood();
};
ACT['sel-cancel'] = () => { S.ui.selecting = false; S.ui.selEntries = []; refreshFood(); };
ACT['sel-save'] = () => {
  const items = selectedItems(); if (!items.length) { toast(`${ic('info', 16, 2.2)}Tap the foods to put in the meal`); return; }
  S.ui.saveName = items.length === 1 ? items[0].name : items.map(x => x.name).join(', ').slice(0, 40);
  openSheet('saveMeal');
};
function selectedItems() { return S.ui.selEntries.map(id => S.entries.find(e => e.id === id)).filter(Boolean).map(e => ({ name: e.name, kcal: +e.kcal || 0, p: +e.p || 0, c: +e.c || 0 })); }
SH.saveMeal = () => {
  const items = selectedItems();
  return `<div class="grabber"></div><div class="sh-head"><h2>Save as a meal</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <div class="field-block" style="margin:0"><label class="f-label" for="sm-name">Meal name</label><input class="f-input" id="sm-name" maxlength="40" autocomplete="off" value="${esc(S.ui.saveName || '')}"></div>
  ${itemList(items)}
  <p class="ml-total">${plural(items.length, 'food')} · <b>${fmt(sum(items).kcal)}</b> kcal · ${fmt(sum(items).p)} P · ${fmt(sum(items).c)} C</p>
  <button class="btn btn-accent wide" data-act="save-meal-now">Save meal</button>`;
};
ACT['save-meal-now'] = async () => {
  const input = sheetEl().querySelector('#sm-name'), name = input.value.trim().slice(0, 40);
  if (!name) { input.focus(); return; }
  if (!canAddMeal()) { closeSheet(); openPro('meals'); return; }
  await upsert('meal', { id: uid(), name, items: selectedItems(), servings: 1, src: 'log', created: Date.now() });
  S.ui.selecting = false; S.ui.selEntries = []; closeSheet(); refreshFood(); okToast(`${esc(name)} saved to My meals`);
};

// ----- build or edit a meal -----
const draft = () => S.ui.mealDraft || (S.ui.mealDraft = { id: null, name: '', items: [], servings: 1 });
ACT['meal-new'] = () => {
  if (!canAddMeal()) { closeSheet(); openPro('meals'); return; }
  S.ui.mealDraft = { id: null, name: '', items: [], servings: 1 }; closeSheet(); show('mealEdit', 'push');
};
ACT['meal-edit'] = () => {
  const m = S.meals.find(x => x.id === S.ui.mealId); if (!m) return;
  S.ui.mealDraft = { id: m.id, name: m.name, items: m.items.map(x => ({ ...x })), servings: m.servings || 1, src: m.src, created: m.created };
  closeSheet(); show('mealEdit', 'push');
};
R.mealEdit = () => {
  const d = draft(), t = sum(d.items), per = mealTotals(d);
  return `<header class="ah"><div class="ah-nav"><button class="nav-back" data-act="meal-back">${ic('left', 24, 2.4)}Food</button><button class="btn-sm" data-act="meal-save">Save</button></div><h1>${d.id ? 'Edit meal' : 'New meal'}</h1></header>
  <div class="pg">
    <div class="field-block"><label class="f-label" for="md-name">Meal name</label><input class="f-input" id="md-name" data-in="md-name" maxlength="40" autocomplete="off" placeholder="e.g. Protein oats" value="${esc(d.name)}"></div>
    <div class="list-head"><span>Foods</span><span>${d.items.length}</span></div>
    ${d.items.length ? `<div class="card md-card">${itemList(d.items, 'md-del')}</div>` : `<div class="empty"><b>No foods yet</b>Add foods from your recent list, type them in, or snap a photo.</div>`}
    <div class="md-adds"><button class="btn btn-quiet" data-act="md-recent">${ic('plus', 16, 2.4)}Recent</button><button class="btn btn-quiet" data-act="md-type">${ic('plus', 16, 2.4)}Type it</button>${scansLeft() > 0 ? `<label class="btn btn-quiet" for="md-snap">${ic('camera', 16)}Snap</label>` : `<button class="btn btn-quiet" data-act="open-pro" data-reason="limit">${ic('camera', 16)}Snap</button>`}</div>
    <input type="file" id="md-snap" accept="image/*" data-change="snap-meal" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" tabindex="-1" aria-hidden="true">
    <section class="card md-total">
      <div class="md-row"><span>Makes</span><span class="stepper"><button data-act="md-serv" data-d="-1" aria-label="Fewer servings">${ic('minus', 14, 2.6)}</button><b data-k="md-serv">${d.servings}</b>${d.servings === 1 ? 'serving' : 'servings'}<button data-act="md-serv" data-d="1" aria-label="More servings">${ic('plus', 14, 2.6)}</button></span></div>
      <div class="md-row"><span>${d.servings > 1 ? 'One serving' : 'Total'}</span><span class="md-sum"><b>${fmt(per.kcal)}</b> kcal · ${fmt(per.p)} P · ${fmt(per.c)} C</span></div>
      ${d.servings > 1 ? `<p class="note" style="text-align:left">Whole batch: ${line(t)}</p>` : ''}
    </section>
    ${d.id ? `<button class="btn btn-text" data-act="meal-delete" style="margin:0 16px">${ic('trash', 16, 2)}Delete this meal</button>` : ''}
  </div>`;
};
function rerenderDraft() { const p = cur(); if (p && p.dataset.screen === 'mealEdit') { const y = p.scrollTop; p.innerHTML = R.mealEdit(); p.scrollTop = y; } }
INP['md-name'] = t => { draft().name = t.value; };
ACT['meal-back'] = () => show('food', 'pop');
ACT['md-del'] = b => { draft().items.splice(Number(b.dataset.i), 1); rerenderDraft(); };
ACT['md-serv'] = b => { const d = draft(); d.servings = Math.min(24, Math.max(1, d.servings + Number(b.dataset.d))); rerenderDraft(); };
export function addToDraft(item) { draft().items.push({ name: item.name, kcal: Math.round(+item.kcal || 0), p: Math.round(+item.p || 0), c: Math.round(+item.c || 0) }); closeSheet(); rerenderDraft(); okToast(`${esc(item.name)} added`); }
ACT['meal-save'] = async () => {
  const d = draft(), name = d.name.trim().slice(0, 40);
  if (!name) { cur().querySelector('#md-name').focus(); toast(`${ic('info', 16, 2.2)}Give the meal a name`); return; }
  if (!d.items.length) { toast(`${ic('info', 16, 2.2)}Add at least one food`); return; }
  if (!d.id && !canAddMeal()) { openPro('meals'); return; }
  const meal = { id: d.id || uid(), name, items: d.items, servings: d.servings, src: d.src || 'built', created: d.created || Date.now() };
  await upsert('meal', meal); S.ui.mealDraft = null;
  show('food', 'pop'); setTimeout(() => okToast(`${esc(name)} saved to My meals`), 380);
};
ACT['meal-delete'] = () => openSheet('mealDelete');
SH.mealDelete = () => `<div class="grabber"></div><div class="sh-head"><h2>Delete ${esc(draft().name || 'this meal')}?</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <p class="confirm-text">It's removed from My meals. Anything you already logged stays in your log.</p>
  <div class="row2"><button class="btn btn-quiet" data-act="close-sheet">Keep it</button><button class="btn btn-danger" data-act="meal-delete-now">Delete</button></div>`;
ACT['meal-delete-now'] = async () => { await remove('meal', draft().id); S.ui.mealDraft = null; closeSheet(); show('food', 'pop'); setTimeout(() => okToast('Meal deleted'), 380); };

// Add a food to the meal: from recent foods, or typed (with the optional AI fill-in), or a photo (food.js).
SH.mdRecent = () => {
  const rec = recents(12);
  return `<div class="grabber"></div><div class="sh-head"><h2>Recent foods</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  ${rec.length ? `<ul class="recents">${rec.map((r, i) => `<li><button data-act="md-pick" data-i="${i}"><span><b>${esc(r.name)}</b><small>${fmt(r.kcal)} kcal · ${fmt(r.p)} P · ${fmt(r.c)} C</small></span>${ic('plus', 18, 2.4)}</button></li>`).join('')}</ul>` : '<p class="confirm-text">Foods you log show up here.</p>'}`;
};
ACT['md-recent'] = () => openSheet('mdRecent');
ACT['md-pick'] = b => { const r = recents(12)[Number(b.dataset.i)]; if (r) addToDraft(r); };
SH.mdType = () => `<div class="grabber"></div><div class="sh-head"><h2>Add a food</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>
  <div class="field-block" style="margin:0"><label class="f-label" for="mt-name">Food</label><input class="f-input" id="mt-name" autocomplete="off" placeholder="e.g. 2 eggs"></div>
  <div class="m-grid"><label class="m-f"><span>Calories</span><input id="mt-kcal" inputmode="numeric" autocomplete="off" placeholder="0"></label><label class="m-f"><span>Protein g</span><input id="mt-p" inputmode="numeric" autocomplete="off" placeholder="0"></label><label class="m-f"><span>Carbs g</span><input id="mt-c" inputmode="numeric" autocomplete="off" placeholder="0"></label></div>
  <button class="btn btn-ghost" data-act="mt-estimate">${ic('sparkles', 17, 2.2)}Fill in the numbers from the name</button>
  <p class="msg" data-k="mt-msg"></p>
  <button class="btn btn-accent wide" data-act="mt-add">Add to meal</button>`;
ACT['md-type'] = () => openSheet('mdType');
ACT['mt-estimate'] = async b => {
  const sh = sheetEl(), name = sh.querySelector('#mt-name'), msg = sh.querySelector('[data-k="mt-msg"]');
  if (!name.value.trim()) { name.focus(); return; }
  if (scansLeft() <= 0) { closeSheet(); setTimeout(() => openPro('limit'), 300); return; }
  b.disabled = true; const r = await app.B.aiText({ text: name.value.trim() }); b.disabled = false;
  if (r && r.used != null) S.usage = { ...S.usage, used: r.used, limit: r.limit };
  if (!r || r.error || !r.result) { msg.className = 'msg bad'; msg.textContent = r && r.error === 'limit' ? 'No AI scans left today. Type the numbers instead.' : 'Couldn’t estimate that. Type the numbers instead.'; return; }
  sh.querySelector('#mt-kcal').value = Math.round(r.result.calories); sh.querySelector('#mt-p').value = Math.round(r.result.protein_g); sh.querySelector('#mt-c').value = Math.round(r.result.carbs_g);
  msg.className = 'msg ok'; msg.textContent = r.demo ? 'Sample estimate (demo mode).' : 'Estimated. Adjust anything that looks off.';
};
ACT['mt-add'] = () => {
  const sh = sheetEl(), q = s => sh.querySelector(s), kcal = num(q('#mt-kcal').value, NaN);
  if (!q('#mt-name').value.trim()) { q('#mt-name').focus(); return; }
  if (!(kcal >= 0)) { q('#mt-kcal').focus(); return; }
  addToDraft({ name: q('#mt-name').value.trim(), kcal, p: num(q('#mt-p').value), c: num(q('#mt-c').value) });
};
CHG['snap-meal'] = input => { const file = input.files && input.files[0]; input.value = ''; if (file) startScan(file, true); };

// ----- recipe import (Pro): photo or pasted text, read by the AI, saved to My meals -----
const fileIn = (id, change) => `<input type="file" id="${id}" accept="image/*" data-change="${change}" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" tabindex="-1" aria-hidden="true">`;
ACT['recipe-open'] = () => {
  if (!limits().recipes) { closeSheet(); openPro('recipe'); return; }
  if (!canAddMeal()) { closeSheet(); openPro('meals'); return; }
  S.rc = { phase: 'start', text: '' }; closeSheet(); setTimeout(() => openSheet('recipe'), 280);
};
SH.recipe = () => {
  const r = S.rc || { phase: 'start' }, head = `<div class="grabber"></div><div class="sh-head"><h2>Add a recipe</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>`;
  if (r.phase === 'scan') return `${head}${r.img ? `<div class="photo scanning"><img class="photo-img" src="${r.img}" alt="Your recipe"><span class="scan"></span><span class="photo-tag">${ic('sparkles', 14, 2.2)}<span>Reading your recipe…</span></span></div>` : ''}<div class="skel"><i style="width:55%;height:18px"></i><i style="width:90%"></i><i style="width:100%;height:120px;border-radius:14px"></i></div>`;
  if (r.phase === 'result') {
    const n = r.servings, t = sum(r.items), per = { kcal: t.kcal / n, p: t.p / n, c: t.c / n };
    return `${head}<div class="field-block" style="margin:0"><label class="f-label" for="rc-name">Recipe name</label><input class="f-input" id="rc-name" maxlength="40" autocomplete="off" value="${esc(r.name)}"></div>
    <p class="ml-sub">${r.demo ? 'Sample recipe (demo mode). ' : ''}Remove anything that doesn't belong.</p>
    ${itemList(r.items, 'rc-del')}
    <div class="md-row rc-serv"><span>Makes</span><span class="stepper"><button data-act="rc-serv" data-d="-1" aria-label="Fewer servings">${ic('minus', 14, 2.6)}</button><b>${n}</b>${n === 1 ? 'serving' : 'servings'}<button data-act="rc-serv" data-d="1" aria-label="More servings">${ic('plus', 14, 2.6)}</button></span></div>
    <p class="ml-total">One serving: <b>${fmt(per.kcal)}</b> kcal · ${fmt(per.p)} P · ${fmt(per.c)} C</p>
    <button class="btn btn-accent wide" data-act="recipe-save">Save to My meals</button>`;
  }
  return `${head}${r.phase === 'error' ? `<div class="ai-error"><b>${esc(r.errTitle)}</b><span>${esc(r.err)}</span></div>` : '<p class="ml-sub">Snap a recipe card or cookbook page, or paste the recipe. The AI lists the ingredients and works out one serving.</p>'}
    <label class="btn btn-quiet wide" for="rc-file">${ic('camera', 18)}Snap the recipe</label>${fileIn('rc-file', 'recipe-snap')}
    <div class="field-block" style="margin:0"><label class="f-label" for="rc-text">Or paste it</label><textarea class="f-input rc-text" id="rc-text" rows="5" placeholder="Ingredients, and how many servings it makes">${esc(r.text || '')}</textarea></div>
    <button class="btn btn-accent wide" data-act="recipe-read">Read the recipe</button>
    <p class="note">Uses 1 AI scan${isPro() ? ` (${scansLeft()} left today)` : ''}.</p>`;
};
CHG['recipe-snap'] = async input => {
  const file = input.files && input.files[0]; input.value = ''; if (!file) return;
  let img; try { img = await prepImage(file, 1568); } catch { toast(`${ic('info', 16, 2.2)}That photo couldn’t be opened. Try another.`); return; }
  S.rc = { phase: 'start', img: img.dataUrl, base64: img.base64, mediaType: img.mediaType, text: '' }; readRecipe();
};
ACT['recipe-read'] = () => {
  const text = (sheetEl().querySelector('#rc-text') || {}).value || '';
  if (!text.trim()) { toast(`${ic('info', 16, 2.2)}Snap the recipe or paste it first`); return; }
  S.rc = { phase: 'start', text: text.trim().slice(0, 6000) }; readRecipe();
};
async function readRecipe() {
  const r = S.rc;
  if (scansLeft() <= 0) { closeSheet(); setTimeout(() => openPro('limit'), 300); return; }
  r.phase = 'scan'; if (sheetKind === 'recipe') renderSheet(); else openSheet('recipe');
  const res = await app.B.aiRecipe({ image: r.base64, mediaType: r.mediaType, text: r.text });
  if (S.rc !== r) return;
  if (res && res.used != null) S.usage = { ...S.usage, used: res.used, limit: res.limit };
  if (res && res.error === 'limit') { closeSheet(); setTimeout(() => openPro('limit'), 300); return; }
  if (res && res.error === 'pro_only') { closeSheet(); setTimeout(() => openPro('recipe'), 300); return; }
  const out = res && res.result;
  if (!out || res.error || out.kind !== 'recipe' || !out.ingredients || !out.ingredients.length) {
    Object.assign(r, { phase: 'error', errTitle: out && out.kind === 'not_recipe' ? 'No recipe found' : 'Couldn’t read that', err: out && out.kind === 'not_recipe' ? 'Try a clearer photo of the ingredient list, or paste the recipe.' : 'Try again, or paste the recipe instead.' });
  } else Object.assign(r, { phase: 'result', demo: !!res.demo, name: out.name || 'Recipe', servings: Math.max(1, Math.round(out.servings) || 1), items: out.ingredients.map(x => ({ name: x.name, kcal: Math.round(x.calories), p: Math.round(x.protein_g), c: Math.round(x.carbs_g) })) });
  if (sheetKind === 'recipe') renderSheet();
}
ACT['rc-del'] = b => { S.rc.items.splice(Number(b.dataset.i), 1); keepName(); renderSheet(); };
ACT['rc-serv'] = b => { S.rc.servings = Math.min(24, Math.max(1, S.rc.servings + Number(b.dataset.d))); keepName(); renderSheet(); };
function keepName() { const n = sheetEl().querySelector('#rc-name'); if (n) S.rc.name = n.value; }
ACT['recipe-save'] = async () => {
  keepName(); const r = S.rc, name = (r.name || '').trim().slice(0, 40) || 'Recipe';
  if (!r.items.length) { toast(`${ic('info', 16, 2.2)}Keep at least one ingredient`); return; }
  if (!canAddMeal()) { closeSheet(); openPro('meals'); return; }
  await upsert('meal', { id: uid(), name, items: r.items, servings: r.servings, src: 'recipe', created: Date.now() });
  S.rc = null; closeSheet(); okToast(`${esc(name)} saved to My meals`);
};

// ----- "What should I order?": ranks menu dishes against what's left today -----
export function leftToday() {
  const g = S.settings, t = totalsOn(todayKey()), target = targetOf(g);
  return { kcal: Math.round(target - t.kcal), p: g.protein ? Math.round(g.protein - t.p) : null, c: g.carbs ? Math.round(g.carbs - t.c) : null, mode: g.mode, target, protein: g.protein || null, carbs: g.carbs || null };
}
const backDay = d => d.toLocaleDateString('en-US', { weekday: 'long' });
export function menuButton() {
  const back = menuTryBack();
  const tag = isPro() ? '' : back ? proTag() : '<span class="try-tag">1 free try this week</span>';
  return `<button class="btn btn-ghost menu-btn" data-act="menu-open">${ic('sparkles', 17, 2.2)}What should I order?${tag}</button>`;
}
function leftCard() {
  const l = leftToday(), over = l.kcal < 0;
  return `<div class="mn-left"><span><small>Left today</small><b>${over ? `${fmt(-l.kcal)} kcal over` : `${fmt(l.kcal)} kcal`}${l.p != null && l.p > 0 ? ` · ${fmt(l.p)} g protein` : ''}</b></span><span class="mn-mode">${MODE[l.mode].name}</span></div>`;
}
ACT['menu-open'] = () => {
  if (menuTryBack()) { openPro('menu'); return; }
  if (isPro() && scansLeft() <= 0) { openPro('limit'); return; }
  S.mn = { phase: 'start', imgs: [] }; openSheet('menu');
};
SH.menu = () => {
  const m = S.mn || { phase: 'start', imgs: [] }, head = `<div class="grabber"></div><div class="sh-head"><h2>What should I order?</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ic('x', 20, 2.4)}</button></div>`;
  if (m.phase === 'scan') return `${head}${leftCard()}<div class="mn-imgs">${m.imgs.map(i => `<img src="${i.dataUrl}" alt="Menu page">`).join('')}</div><p class="ml-sub">${ic('sparkles', 14, 2.2)} Reading the menu and ranking dishes for your goal…</p><div class="skel"><i style="width:80%"></i><i style="width:100%;height:56px;border-radius:12px"></i><i style="width:100%;height:56px;border-radius:12px"></i></div>`;
  if (m.phase === 'result') {
    const r = m.res, pick = (x, i) => `<li class="mn-pick"><span class="mn-n">${i + 1}</span><span class="mn-t"><b>${esc(x.name)}</b><small>About ${fmt(x.calories)} kcal · ${fmt(x.protein_g)} g protein</small><small>${esc(x.why)}</small></span><button class="btn-sm" data-act="menu-log" data-i="${i}">Log</button></li>`;
    return `${head}${leftCard()}
    <div class="list-head sh-lh"><span>Best picks for you</span>${m.demo ? '<span>Sample answer</span>' : ''}</div>
    <ul class="mn-list">${r.picks.slice(0, 3).map(pick).join('')}</ul>
    ${r.avoid && r.avoid.name ? `<div class="mn-avoid"><span class="mn-n">${ic('x', 12, 3)}</span><span class="mn-t"><b>Go easy on: ${esc(r.avoid.name)}</b><small>About ${fmt(r.avoid.calories)} kcal · ${esc(r.avoid.why)}</small></span></div>` : ''}
    <p class="note">Tap Log after you eat. Restaurant numbers are estimates.</p>`;
  }
  return `${head}${leftCard()}
    ${m.phase === 'error' ? `<div class="ai-error"><b>${esc(m.errTitle)}</b><span>${esc(m.err)}</span></div>` : '<p class="ml-sub">Snap the menu. Add a second or third page if the mains are spread out. You get 3 picks that fit what you have left, and one to go easy on.</p>'}
    ${m.imgs.length ? `<div class="mn-imgs">${m.imgs.map(i => `<img src="${i.dataUrl}" alt="Menu page">`).join('')}</div>` : ''}
    ${m.imgs.length < 3 ? `<label class="btn btn-quiet wide" for="mn-file">${ic('camera', 18)}${m.imgs.length ? 'Add another page' : 'Snap the menu'}</label>${fileIn('mn-file', 'menu-snap')}` : ''}
    <button class="btn btn-accent wide" data-act="menu-run"${m.imgs.length ? '' : ' disabled'}>Find my best picks</button>
    <p class="note">${isPro() ? `Uses 1 AI scan (${scansLeft()} left today).` : 'This is your free try for the week. Pro can use it any time.'}</p>`;
};
CHG['menu-snap'] = async input => {
  const file = input.files && input.files[0]; input.value = ''; if (!file || !S.mn) return;
  let img; try { img = await prepImage(file, 1568); } catch { toast(`${ic('info', 16, 2.2)}That photo couldn’t be opened. Try another.`); return; }
  S.mn.imgs.push({ dataUrl: img.dataUrl, base64: img.base64, mediaType: img.mediaType }); if (S.mn.phase === 'error') S.mn.phase = 'start';
  renderSheet();
};
ACT['menu-run'] = async () => {
  const m = S.mn; if (!m || !m.imgs.length) return;
  m.phase = 'scan'; renderSheet();
  const res = await app.B.aiMenu({ images: m.imgs.map(i => ({ data: i.base64, media_type: i.mediaType })), left: leftToday() });
  if (S.mn !== m) return;
  if (res && res.used != null) S.usage = { ...S.usage, used: res.used, limit: res.limit };
  if (res && res.menu_last) S.usage = { ...S.usage, menuLast: res.menu_last };
  if (res && res.error === 'menu_week') { closeSheet(); refreshFood(); setTimeout(() => openPro('menu'), 300); return; }
  if (res && res.error === 'limit') { closeSheet(); setTimeout(() => openPro('limit'), 300); return; }
  const out = res && res.result;
  if (!out || res.error || out.kind !== 'menu' || !out.picks || !out.picks.length) Object.assign(m, { phase: 'error', imgs: [], errTitle: out && out.kind === 'not_menu' ? 'No menu found' : 'Couldn’t read that', err: out && out.kind === 'not_menu' ? 'Try a closer, sharper photo of the menu.' : 'Check your connection and try again.' });
  else Object.assign(m, { phase: 'result', res: out, demo: !!res.demo });
  if (sheetKind === 'menu') renderSheet();
  refreshFood();
};
ACT['menu-log'] = b => {
  const x = S.mn && S.mn.res && S.mn.res.picks[Number(b.dataset.i)]; if (!x) return;
  addEntry({ name: x.name, kcal: Math.round(x.calories), p: Math.round(x.protein_g), c: Math.round(x.carbs_g), src: 'menu', thumb: null, note: 'Menu pick' });
};
export { backDay };
