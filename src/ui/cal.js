import { S, dayInfo, foodStatus, targetOf, daysAgo } from '../data/model.js';
import { tracked, sportOf, itemsOn, weekCount, weekDone, goalOf, itemLine, totalOf } from '../data/sports.js';
import { R, ACT, show, originOf } from './nav.js';
import { ic } from '../lib/icons.js';
import { fmt, esc, key, keyOf, fromKey, todayKey, dayLabel, MONTHS, MO, weekKeys, weekStart } from '../lib/util.js';
import { isPro } from '../services/plan.js';
import { adSlot } from '../services/ads.js';
import { goodChip } from './food.js';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const sameMonthAsToday = (y, m) => { const t = new Date(); return t.getFullYear() === y && t.getMonth() === m; };
const isPastMonth = (y, m) => { const t = new Date(); return y < t.getFullYear() || (y === t.getFullYear() && m < t.getMonth()); };
export const dayLocked = k => !isPro() && !k.startsWith(todayKey().slice(0, 7)) && daysAgo(k) > 7;

function monthGrid(y, m) {
  const first = new Date(y, m, 1), off = (first.getDay() + 6) % 7, weeks = [];
  for (let w = 0; w < 6; w++) { const row = []; for (let i = 0; i < 7; i++) row.push(new Date(y, m, 1 - off + w * 7 + i)); weeks.push(row); }
  while (weeks.length > 4 && weeks[weeks.length - 1][0].getMonth() !== m) weeks.pop();
  return weeks;
}
// Food dot plus one dot per tracked sport, in its color. With more than 4 sports: 3 dots and a "+"
// (sports done that day come first, and the "+" lights up if a hidden one was done too).
export function dots(k) {
  const inf = dayInfo(k), today = k === todayKey();
  let f = ''; if (inf.food) { const hit = foodStatus(inf.food).hit; f = hit ? 'hit' : today ? '' : 'miss'; }
  const all = tracked().map(id => ({ d: sportOf(id).dot, on: itemsOn(id, k).length > 0 }));
  let shown = all, more = '';
  if (all.length > 4) { const done = [...all.filter(x => x.on), ...all.filter(x => !x.on)]; shown = done.slice(0, 3); more = `<i class="dot more${done.slice(3).some(x => x.on) ? ' on' : ''}"></i>`; }
  return `<span class="cdots${all.length >= 4 ? ' many' : ''}"><i class="dot f ${f}"></i>${shown.map(x => `<i class="dot ${x.d}${x.on ? ' on' : ''}"></i>`).join('')}${more}</span>`;
}
function calRow(row, m) {
  const keys = row.map(keyOf), today = todayKey();
  let badge = '<span class="cwk"></span>';
  if (keys[6] < today && weekDone(keys[0])) badge = `<span class="cwk ok" role="img" aria-label="Week goals hit">${ic('check', 11, 3.4)}</span>`;
  return `<div class="cal-row">${row.map((d, i) => { const k = keys[i], other = d.getMonth() !== m, fut = k > today;
    return `<button class="cday${other ? ' other' : ''}${k === today ? ' today' : ''}${fut ? ' future' : ''}" data-act="cal-day" data-d="${k}"${fut ? ' disabled' : ''} aria-label="${dayLabel(d)}"><span class="cnum">${d.getDate()}</span>${other || fut ? '<span class="cdots"></span>' : dots(k)}</button>`; }).join('')}${badge}</div>`;
}
function weekSummary() {
  const keys = weekKeys(todayKey()), today = todayKey();
  const food = keys.map(k => { if (k > today) return ''; const inf = dayInfo(k); if (!inf.food) return ''; return foodStatus(inf.food).hit ? 'hit' : k === today ? 'open' : 'miss'; });
  const pips = (n, goal, c) => Array.from({ length: Math.max(goal, n) }, (_, i) => `<i class="wp ${c} ${i < n ? 'on' : ''}"></i>`).join('');
  const s = fromKey(keys[0]), e = fromKey(keys[6]);
  return `<section class="card wsum"><div class="wsum-title"><b>This week</b><span>${MO[s.getMonth()]} ${s.getDate()}–${s.getMonth() === e.getMonth() ? '' : MO[e.getMonth()] + ' '}${e.getDate()}</span></div>
    <div class="wsum-row"><span class="wsum-k"><i class="dot f hit"></i>Food</span><span class="wsum-pips">${food.map(x => `<i class="wp f ${x}"></i>`).join('')}</span><span class="wsum-v">${food.filter(x => x === 'hit').length} of ${keys.filter(k => k <= today).length} days</span></div>
    ${tracked().map(id => { const sp = sportOf(id), n = weekCount(id, today), g = goalOf(id); return `<div class="wsum-row"><span class="wsum-k"><i class="dot ${sp.dot} on"></i><span>${esc(sp.name)}</span></span><span class="wsum-pips">${pips(n, g, sp.dot)}</span><span class="wsum-v">${n} of ${g}</span></div>`; }).join('')}</section>`;
}
function monthSummary(y, m) {
  const n = new Date(y, m + 1, 0).getDate(), today = todayKey(), days = [];
  for (let d = 1; d <= n; d++) { const k = key(y, m, d); if (k > today) break; days.push(k); }
  let fh = 0, fd = 0; for (const k of days) { const inf = dayInfo(k); if (inf.food && k !== today) { fd++; if (foodStatus(inf.food).hit) fh++; } }
  const rows = tracked().map(id => { const items = days.flatMap(k => itemsOn(id, k)), sp = sportOf(id), cnt = id === 'lift' ? days.filter(k => itemsOn(id, k).length).length : items.length; return { sp, id, items, cnt }; });
  if (!fd && rows.every(r => !r.cnt)) return `<section class="card wsum"><div class="wsum-title"><b>${MONTHS[m]}</b><span>${y}</span></div><p class="dc-sub">${isPastMonth(y, m) ? 'Nothing was logged this month.' : 'Days fill in here as you log food and training.'}</p></section>`;
  return `<section class="card wsum"><div class="wsum-title"><b>${MONTHS[m]} in total</b><span>${y}</span></div>
    <div class="wsum-row"><span class="wsum-k"><i class="dot f hit"></i>Food</span><span class="dc-sub">Hit ${fh} of ${fd} logged days</span><span></span></div>
    ${rows.map(r => { const tot = totalOf(r.id, r.items); return `<div class="wsum-row"><span class="wsum-k"><i class="dot ${r.sp.dot} on"></i><span>${esc(r.sp.name)}</span></span><span class="dc-sub">${plural(r.cnt, r.id === 'lift' ? 'workout' : r.sp.one)}${tot && r.cnt ? ` · ${tot}` : ''}</span><span></span></div>`; }).join('')}</section>`;
}
const lockCard = (title, text) => `<div class="lock-card">${ic('lock', 22, 2)}<b>${title}</b><span>${text}</span><button class="btn btn-accent" data-act="open-pro" data-reason="history">See OMEGA Pro</button></div>`;

R.cal = () => {
  if (!S.ui.cal) { const t = new Date(); S.ui.cal = { y: t.getFullYear(), m: t.getMonth(), day: todayKey() }; }
  const { y, m } = S.ui.cal, locked = !isPro() && isPastMonth(y, m);
  const grid = `<div class="cal"><div class="cal-wd">${'MTWTFSS'.split('').map(l => `<span>${l}</span>`).join('')}<span></span></div>${monthGrid(y, m).map(r => calRow(r, m)).join('')}</div>`;
  const summary = sameMonthAsToday(y, m) ? weekSummary() : monthSummary(y, m);
  return `<header class="ah"><div class="ah-row"><div><h1>${MONTHS[m]}</h1><p class="ah-sub">${y}</p></div>
    <div class="cal-nav"><button class="icon-btn" data-act="cal-prev" aria-label="Previous month">${ic('left', 20, 2.4)}</button><button class="icon-btn" data-act="cal-next" aria-label="Next month">${ic('right', 20, 2.4)}</button></div></div></header>
  <div class="pg">
    ${locked ? `<div class="locked"><div class="lock-body">${grid}${summary}</div>${lockCard('Past months are in Pro', 'Free shows this month. Pro keeps every month and your streaks.')}</div>` : grid}
    <div class="legend"><span><i class="dot f hit"></i>Food hit</span><span><i class="dot f miss"></i>Food missed</span>${tracked().map(id => { const sp = sportOf(id); return `<span><i class="dot ${sp.dot} on"></i>${esc(sp.name)}</span>`; }).join('')}<span><span class="cwk ok">${ic('check', 9, 3.4)}</span>Week goals</span></div>
    ${locked ? '' : summary}
    ${adSlot('calendar')}
  </div>`;
};
R.calDay = () => {
  const k = S.ui.cal.day, t = fromKey(k), inf = dayInfo(k), g = S.settings, today = todayKey(), isToday = k === today;
  const strip = weekKeys(k);
  const stripHtml = `<div class="wstrip">${strip.map(dk => { const d = fromKey(dk), fut = dk > today; return `<button class="sd${dk === k ? ' on' : ''}${dk === today ? ' today' : ''}${fut ? ' future' : ''}" data-act="strip" data-d="${dk}"${fut ? ' disabled' : ''} aria-label="${dayLabel(d)}"><small>${'SMTWTFS'[d.getDay()]}</small><b>${d.getDate()}</b>${fut ? '<span class="cdots"></span>' : dots(dk)}</button>`; }).join('')}</div>`;
  const head = `<header class="ah"><div class="ah-nav"><button class="nav-back" data-act="cal-back">${ic('left', 24, 2.4)}${MONTHS[t.getMonth()]}</button>${isToday ? '' : '<button class="lh-btn" data-act="cal-today">Today</button>'}</div><h1>${dayLabel(t)}</h1></header>`;
  if (dayLocked(k)) return `${head}<div class="pg">${stripHtml}<div class="locked" style="min-height:320px"><div class="lock-body"><section class="card dcard"><div class="skel"><i style="width:40%"></i><i style="width:70%;height:22px"></i><i style="width:100%"></i></div></section><section class="card dcard"><div class="skel"><i style="width:30%"></i><i style="width:60%"></i></div></section></div>${lockCard('Older days are in Pro', 'Free keeps this month and the last 7 days.')}</div></div>`;
  const target = targetOf(g);
  let food;
  if (inf.food) {
    const f = inf.food, fs = foodStatus(f);
    food = `<div class="dc-head"><span class="dc-k"><i class="dot f hit"></i>Food</span>${fs.hit ? goodChip('Hit') : `<span class="miss-chip">${isToday ? 'In progress' : 'Missed'}</span>`}</div>
      <p class="dc-big"><b>${fmt(f.kcal)}</b>/ ${fmt(target)} kcal</p>
      <span class="bar"><span class="bar-fill" style="width:${(Math.min(1, f.kcal / (target || 1)) * 100).toFixed(1)}%"></span></span>
      <p class="dc-mac"><span>Protein <b>${fmt(f.p)}</b>${g.protein ? ` / ${fmt(g.protein)} g` : ' g'}</span><span>Carbs <b>${fmt(f.c)}</b>${g.carbs ? ` / ${fmt(g.carbs)} g` : ' g'}</span><span>Fat <b>${fmt(f.f)}</b>${g.fat ? ` / ${fmt(g.fat)} g` : ' g'}</span></p>
      ${fs.hit || isToday ? '' : `<p class="dc-sub">${fs.reason}</p>`}`;
  } else food = `<div class="dc-head"><span class="dc-k"><i class="dot f"></i>Food</span></div><p class="dc-title">Nothing logged</p>`;
  const ids = tracked(), s = fromKey(weekStart(k));
  const cards = ids.map(id => {
    const sp = sportOf(id), items = itemsOn(id, k), n = weekCount(id, k), g = goalOf(id);
    const body = items.length ? items.map(x => { const l = itemLine(id, x); return `<p class="dc-title">${esc(l.t)}</p><p class="dc-sub">${esc(l.s)}</p>`; }).join('')
      : `<p class="dc-title">${id === 'lift' ? 'Rest day' : `No ${esc(sp.one)}`}</p><p class="dc-sub">${n} of ${g} ${g === 1 ? esc(sp.one) : esc(sp.many)} that week</p>`;
    return `<section class="card dcard" data-domain="${sp.domain}"><div class="dc-head"><span class="dc-k"><i class="dot ${sp.dot} on"></i>${esc(sp.long)}</span>${items.length ? goodChip('Done') : ''}</div>${body}</section>`;
  }).join('');
  return `${head}<div class="pg">${stripHtml}
    <section class="card dcard" data-domain="food">${food}</section>
    ${cards}
    <p class="dc-week">Week of ${MO[s.getMonth()]} ${s.getDate()}: ${ids.map(id => { const sp = sportOf(id), g = goalOf(id); return `${weekCount(id, k)} of ${g} ${g === 1 ? esc(sp.one) : esc(sp.many)}`; }).join(' · ')}</p></div>`;
};
ACT['cal-prev'] = ACT['cal-next'] = b => {
  const dir = b.dataset.act === 'cal-next' ? 1 : -1; let { y, m } = S.ui.cal; m += dir;
  if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
  S.ui.cal.y = y; S.ui.cal.m = m; show('cal', dir > 0 ? 'fwd' : 'back');
};
ACT['cal-day'] = b => { S.ui.cal.day = b.dataset.d; show('calDay', 'zoomIn', originOf(b)); };
ACT['cal-back'] = () => {
  const k = S.ui.cal.day, t = fromKey(k); S.ui.cal.y = t.getFullYear(); S.ui.cal.m = t.getMonth();
  show('cal', 'zoomOut', p => { const c = p.querySelector(`[data-d="${k}"]`); return c ? originOf(c) : '50% 45%'; });
};
ACT['cal-today'] = () => { const before = S.ui.cal.day; S.ui.cal.day = todayKey(); show('calDay', todayKey() > before ? 'fwd' : 'back'); };
ACT.strip = b => { const k = b.dataset.d, before = S.ui.cal.day; if (k === before) return; S.ui.cal.day = k; show('calDay', k > before ? 'fwd' : 'back'); };
