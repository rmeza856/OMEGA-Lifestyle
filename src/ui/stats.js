import { S } from '../data/model.js';
import { BUILTIN, sportOf, tracked, goalOf, weekCount, weekDone, isCustom, swimUnit, swimDist, per100, mph } from '../data/sports.js';
import { R, ACT, CHG, DOMAIN, show, refresh } from './nav.js';
import { ic } from '../lib/icons.js';
import { esc, fmt, fmtMi, clock, pace, todayKey, addDays, weekStart, fromKey, keyOf, dayLabel, MO, MONTHS } from '../lib/util.js';
import { bars, stack, line, spark } from '../lib/charts.js';
import { isPro } from '../services/plan.js';
import { openPro } from './pro.js';
import { trainHead } from './train.js';

// ----- Analytics: the first pill on Training. An overview of every tracked sport (time a week, goals,
// personal bests) and a page per sport with its own charts. Free sees the last 4 weeks; Pro also gets
// 3 months and 1 year. Everything is worked out from what's already logged.
export const RANGES = [['4w', '4 weeks'], ['3m', '3 months'], ['1y', '1 year']];
export const rangeId = () => { const r = S.ui.statsRange || '4w'; return r !== '4w' && !isPro() ? '4w' : r; };
const rangeName = r => RANGES.find(x => x[0] === r)[1];

// The range split into bars: 28 days, 13 weeks or 12 months, plus the same stretch just before it.
export function period(r, today = todayKey()) {
  const t = fromKey(today), list = [];
  if (r === '1y') {
    for (let i = 11; i >= 0; i--) {
      const m = new Date(t.getFullYear(), t.getMonth() - i, 1), from = keyOf(m), last = keyOf(new Date(m.getFullYear(), m.getMonth() + 1, 0));
      list.push({ from, to: last < today ? last : today, label: MO[m.getMonth()], name: `${MONTHS[m.getMonth()]} ${m.getFullYear()}` });
    }
  } else if (r === '3m') {
    const ws = weekStart(today);
    for (let i = 12; i >= 0; i--) {
      const k = addDays(ws, -7 * i), d = fromKey(k), end = addDays(k, 6);
      list.push({ from: k, to: end < today ? end : today, label: d.getDate() <= 7 ? MO[d.getMonth()] : '', name: `Week of ${MO[d.getMonth()]} ${d.getDate()}` });
    }
  } else {
    for (let i = 27; i >= 0; i--) { const k = addDays(today, -i), d = fromKey(k); list.push({ from: k, to: k, label: d.getDay() === 1 ? `${MO[d.getMonth()]} ${d.getDate()}` : '', name: dayLabel(d) }); }
  }
  const from = list[0].from, f = fromKey(from), days = Math.round((t - f) / 864e5) + 1;
  const prevFrom = r === '1y' ? keyOf(new Date(f.getFullYear() - 1, f.getMonth(), 1)) : addDays(from, -days);
  return { r, list, from, to: today, prevFrom, prevTo: addDays(from, -1), per: r === '4w' ? 'day' : r === '3m' ? 'week' : 'month', days };
}
// Week starts (Monday) that touch the range, oldest first.
function weeksOf(P) { const out = [], last = weekStart(P.to); for (let k = weekStart(P.from); k <= last; k = addDays(k, 7)) out.push(k); return out; }

// ----- what was logged -----
const ALL = id => id === 'lift' ? S.sessions : id === 'run' ? S.runs : id === 'swim' ? S.swims : id === 'bike' ? S.rides : S.acts.filter(a => a.sport === id);
const within = (xs, a, b) => xs.filter(x => x.date >= a && x.date <= b);
const minsOf = (id, x) => id === 'lift' ? Math.max(0, ((x.endedAt || 0) - (x.startedAt || 0)) / 60000) : (Number(x.t) || 0) / 60;
const sumBy = (xs, f) => xs.reduce((a, x) => a + (f(x) || 0), 0);
const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
export const hm = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? ` ${r}m` : ''}` : `${r}m`; };
const hoursAxis = v => v === 0 ? '0' : v < 1 ? `${Math.round(v * 60)}m` : `${Math.round(v * 10) / 10}h`;
const kAxis = v => v >= 1000 ? `${Math.round(v / 100) / 10}k` : fmt(v);

// The headline amount for a sport: workouts, miles, yards or meters, reps or minutes.
function amount(id, xs) {
  if (id === 'lift') return xs.length;
  if (id === 'run' || id === 'bike') return sumBy(xs, x => +x.mi);
  if (id === 'swim') return sumBy(xs, x => swimDist(x));
  const log = sportOf(id)?.log;
  if (log === 'dist') return sumBy(xs, x => +x.mi);
  if (log === 'sets') return sumBy(xs, x => (+x.sets || 0) * (+x.reps || 0));
  return sumBy(xs, x => (+x.t || 0) / 60);
}
function amountText(id, v) {
  if (id === 'lift') return plural(v, 'workout');
  if (id === 'run' || id === 'bike' || sportOf(id)?.log === 'dist') return `${fmtMi(v)} miles`;
  if (id === 'swim') return `${fmt(v)} ${swimUnit() === 'm' ? 'meters' : 'yards'}`;
  if (sportOf(id)?.log === 'sets') return plural(v, 'rep');
  return hm(v);
}
const amountAxis = id => id === 'run' || id === 'bike' || sportOf(id)?.log === 'dist' ? (v => `${Math.round(v * 10) / 10}`) : id === 'swim' ? kAxis : sportOf(id)?.log === 'dur' ? hoursAxisMin : fmt;
const hoursAxisMin = v => hoursAxis(v / 60);

// Gym: the best set of an exercise as an estimated best single lift, weight × (1 + reps ÷ 30).
const e1rm = (w, r) => r > 1 ? w * (1 + r / 30) : w;
function bestSet(e) {
  let b = null;
  for (const x of e.sets || []) { const w = Number(x.w) || 0, r = Number(x.r) || 0; if (w > 0 && r > 0) { const v = e1rm(w, r); if (!b || v > b.v) b = { v, w, r }; } }
  return b;
}
const exKey = n => String(n || '').trim().toLowerCase();
// Exercises done in a list of sessions, most often first: [{ key, name, n }].
function exercisesIn(sessions) {
  const m = new Map();
  for (const s of sessions) for (const e of s.ex || []) { if (!bestSet(e)) continue; const k = exKey(e.n), o = m.get(k) || { key: k, name: e.n, n: 0 }; o.n++; m.set(k, o); }
  return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}
// [{ date, v, w, r, at }] for one exercise, oldest first.
function exHistory(sessions, k) {
  return [...sessions].sort((a, b) => (a.endedAt || 0) - (b.endedAt || 0)).flatMap(s => (s.ex || []).filter(e => exKey(e.n) === k).map(e => { const b = bestSet(e); return b && { date: s.date, at: s.endedAt, ...b }; }).filter(Boolean));
}

// New personal bests over all history. A best counts when it beats an earlier record (the first time
// doesn't count). Newest first: [{ id, date, t, s }].
export function personalBests() {
  const out = [], push = (id, date, t, s) => out.push({ id, date, t, s });
  const top = {};
  [...S.sessions].sort((a, b) => (a.endedAt || 0) - (b.endedAt || 0)).forEach(s => (s.ex || []).forEach(e => {
    const b = bestSet(e); if (!b) return; const k = exKey(e.n);
    if (top[k] != null && b.v > top[k] + 0.5) push('lift', s.date, e.n, `${fmt(b.w)} lbs × ${b.r}`);
    if (top[k] == null || b.v > top[k]) top[k] = b.v;
  }));
  const seq = xs => [...xs].sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
  const track = (id, xs, o) => {
    let long = null, fast = null;
    for (const x of seq(xs)) {
      const d = o.dist(x); if (!(d > 0)) continue;
      if (long != null && d > long + 1e-9) push(id, x.date, o.longT, o.longS(x, d));
      if (long == null || d > long) long = d;
      const t = Number(x.t) || 0;
      if (o.fastT && d >= o.minD && t > 0) { const v = d / t; if (fast != null && v > fast * 1.0001) push(id, x.date, o.fastT, o.fastS(x, d, t)); if (fast == null || v > fast) fast = v; }
    }
  };
  track('run', S.runs, { dist: x => +x.mi, longT: 'Longest run', longS: (x, d) => `${fmtMi(d)} mi`, minD: 1, fastT: 'Fastest run pace', fastS: (x, d, t) => `${pace(d, t)} a mile, ${fmtMi(d)} mi` });
  track('bike', S.rides, { dist: x => +x.mi, longT: 'Longest ride', longS: (x, d) => `${fmtMi(d)} mi`, minD: 3, fastT: 'Fastest ride', fastS: (x, d, t) => `${mph(d, t)} mph, ${fmtMi(d)} mi` });
  const u = swimUnit();
  track('swim', S.swims, { dist: x => swimDist(x, u), longT: 'Longest swim', longS: (x, d) => `${fmt(d)} ${u}`, minD: 200, fastT: 'Fastest swim pace', fastS: (x, d, t) => `${per100(d, t)} per 100 ${u}` });
  for (const c of S.settings.customSports || []) {
    const xs = S.acts.filter(a => a.sport === c.id);
    if (c.log === 'sets') track(c.id, xs, { dist: x => (+x.sets || 0) * (+x.reps || 0), longT: `Most ${c.name} reps`, longS: x => `${x.sets} × ${x.reps}` });
    else if (c.log === 'dist') track(c.id, xs, { dist: x => +x.mi, longT: `Longest ${c.name}`, longS: (x, d) => `${fmtMi(d)} mi` });
    else track(c.id, xs, { dist: x => (+x.t || 0) / 60, longT: `Longest ${c.name}`, longS: (x, d) => `${fmt(d)} min` });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

// ----- shared pieces -----
function rangeBar() {
  const r = rangeId(), crown = ic('crown', 12, 2.4);
  return `<div class="st-range" role="tablist" aria-label="Time range">${RANGES.map(([id, name]) => `<button class="st-seg${id === r ? ' on' : ''}" data-act="stats-range" data-r="${id}" role="tab" aria-selected="${id === r}">${name}${id !== '4w' && !isPro() ? `<span class="st-crown">${crown}</span>` : ''}</button>`).join('')}</div>`;
}
// A change against the stretch just before. better: 'up' (more is better), 'down' (less is better).
function delta(now, before, { pct = true, better = 'up', fmtV = v => fmt(v) } = {}) {
  if (!(before > 0) || !(now > 0)) return '';
  const d = now - before; if (Math.abs(d) < 1e-9) return '<i class="flat">same</i>';
  const good = better === 'up' ? d > 0 : d < 0, v = pct ? `${Math.round(Math.abs(d) / before * 100)}%` : fmtV(Math.abs(d));
  if (v === '0%' || v === '0') return '<i class="flat">same</i>';
  return `<i class="${good ? 'up' : 'flat'}">${d > 0 ? '▲' : '▼'} ${v}</i>`;
}
const kpis = tiles => `<div class="st-kpis">${tiles.map(([v, l, d]) => `<div class="st-kpi"><b>${v}</b><span>${l}</span>${d || '<i>&nbsp;</i>'}</div>`).join('')}</div>`;
const card = (title, note, chart, tip, extra = '') => `<div class="card st-card"><div class="st-ch"><b>${title}</b>${note ? `<span>${note}</span>` : ''}</div>${chart}${extra}<p class="ch-tip" data-k="tip">${esc(tip)}</p></div>`;
const emptyCard = (title, text) => `<div class="card st-empty"><b>${title}</b><span>${text}</span></div>`;
const sinceText = P => P.r === '1y' ? 'the year before' : `the ${rangeName(P.r)} before`;

function bestsList(list) {
  return `<div class="card st-bests">${list.map(b => { const sp = sportOf(b.id), d = fromKey(b.date); return `<div class="st-best" data-domain="${sp.domain}">${ic(sp.icon, 18, 2.2)}<span><b>${esc(b.t)}</b><small>${esc(b.s)}</small></span><em>${MO[d.getMonth()]} ${d.getDate()}</em></div>`; }).join('')}</div>`;
}

// Per-sport headline for the overview cards.
function cardLine(id, xs) {
  const n = xs.length, mins = sumBy(xs, x => minsOf(id, x));
  if (!n) return [amountText(id, 0), 'Nothing logged in this range'];
  if (id === 'lift') {
    let best = null;
    for (const e of exercisesIn(xs)) { const h = exHistory(xs, e.key); if (h.length > 1) { const g = h.at(-1).v - h[0].v; if (g >= 1 && (!best || g > best.g)) best = { g, name: e.name }; } }
    return [amountText(id, n), best ? `${best.name} up ${fmt(best.g)} lbs` : `${fmt(mins / n)} min average`];
  }
  const a = amount(id, xs);
  if (id === 'run') return [amountText(id, a), `${plural(n, 'run')} · ${pace(a, sumBy(xs, x => +x.t))} /mi`];
  if (id === 'swim') return [amountText(id, a), `${plural(n, 'swim')} · ${per100(a, sumBy(xs, x => +x.t))} /100${swimUnit()}`];
  if (id === 'bike') return [amountText(id, a), `${plural(n, 'ride')} · ${mph(a, sumBy(xs, x => +x.t))} mph`];
  return [amountText(id, a), plural(n, 'session')];
}

// ----- the overview -----
R.stats = () => {
  const ids = tracked();
  if (!ids.length) return `${trainHead('stats')}<div class="pg">${emptyCard('No sports yet', 'Pick the sports you train and their trends show up here.')}</div>`;
  const P = period(rangeId()), today = P.to;
  const inR = id => within(ALL(id), P.from, P.to), inPrev = id => within(ALL(id), P.prevFrom, P.prevTo);
  const sessions = ids.reduce((a, id) => a + inR(id).length, 0), prevSessions = ids.reduce((a, id) => a + inPrev(id).length, 0);
  const minutes = ids.reduce((a, id) => a + sumBy(inR(id), x => minsOf(id, x)), 0), prevMinutes = ids.reduce((a, id) => a + sumBy(inPrev(id), x => minsOf(id, x)), 0);
  const thisWeek = weekStart(today), full = weeksOf(P).filter(k => k >= P.from && k < thisWeek), hit = full.filter(k => weekDone(k)).length;

  let top;
  if (!sessions) top = emptyCard(`Nothing logged in the last ${rangeName(P.r)}`, 'Log a workout, run, swim or ride and your trends show up here.');
  else {
    // Custom sports share the gold color, so they're stacked together as one series.
    const groups = ids.filter(id => !isCustom(id)).map(id => ({ ids: [id], domain: sportOf(id).domain, name: sportOf(id).name }));
    const customs = ids.filter(isCustom);
    if (customs.length) groups.push({ ids: customs, domain: 'gold', name: customs.length === 1 ? sportOf(customs[0]).name : 'Other sports' });
    const minsIn = (g, b) => g.ids.reduce((a, id) => a + sumBy(within(ALL(id), b.from, b.to), x => minsOf(id, x)), 0);
    const series = groups.map(g => ({ domain: g.domain, vals: P.list.map(b => minsIn(g, b) / 60) }));
    const tips = P.list.map((b, i) => { const per = groups.map((g, j) => [g.name, series[j].vals[i] * 60]).filter(x => x[1] > 0); return `${b.name}: ${per.length ? `${hm(per.reduce((a, x) => a + x[1], 0))} (${per.map(([n, m]) => `${n} ${hm(m)}`).join(', ')})` : 'no training'}`; });
    const legend = `<div class="st-lg">${groups.map((g, j) => `<span data-domain="${g.domain}"><i></i>${esc(g.name)} <b>${hm(sumBy(series[j].vals, v => v * 60))}</b></span>`).join('')}</div>`;
    top = kpis([
      [fmt(sessions), sessions === 1 ? 'session' : 'sessions', delta(sessions, prevSessions)],
      [minutes >= 600 ? `${fmt(minutes / 60)}h` : hm(minutes), 'training', delta(minutes, prevMinutes)],
      [full.length ? `${hit} of ${full.length}` : '–', 'goal weeks', '']
    ]) + `<p class="st-note">Changes compare with ${sinceText(P)}.</p>`
      + card(`Time training a ${P.per}`, 'by sport', stack({ series, labels: P.list.map(b => b.label), tips, fmtY: hoursAxis }), tips.at(-1), legend);
  }

  const cards = ids.map(id => {
    const sp = sportOf(id), xs = inR(id), [h, sub] = cardLine(id, xs), vals = P.list.map(b => amount(id, within(xs, b.from, b.to)));
    return `<button class="st-sc" data-domain="${sp.domain}" data-act="stats-sport" data-sp="${esc(id)}"><span class="si">${ic(sp.icon, 18, 2.2)}</span><span class="tx"><small class="nm">${esc(sp.long)}</small><b>${h}</b><small>${esc(sub)}</small></span>${spark(vals, sp.domain)}${ic('right', 16, 2.4)}</button>`;
  }).join('');

  const meters = ids.map(id => {
    const sp = sportOf(id), n = weekCount(id, today), g = goalOf(id), done = n >= g;
    return `<div class="st-meter" data-domain="${sp.domain}"><span class="nm">${ic(sp.icon, 15, 2.2)}<span>${esc(sp.name)}</span></span><span class="tr"><span class="bar-fill" style="width:${Math.min(100, n / g * 100)}%"></span></span><span class="v">${done ? ic('check', 13, 3) : ''}${n} of ${g}</span></div>`;
  }).join('');

  const strip = weeksOf(P).slice(-13), wd = k => { const d = fromKey(k); return `${MO[d.getMonth()]} ${d.getDate()}`; };
  const weeks = `<div class="st-weeks">${strip.map(k => { const now = k === thisWeek, ok = !now && weekDone(k); return `<span class="${now ? 'now' : ok ? 'ok' : 'miss'}" title="Week of ${wd(k)}: ${now ? 'this week' : ok ? 'every goal hit' : 'a goal missed'}">${ok ? ic('check', 13, 3) : ''}</span>`; }).join('')}</div>
    <div class="st-wk-lab"><span>${wd(strip[0])}</span><span>This week</span></div>`;

  const bests = personalBests().filter(b => b.date >= P.from && ids.includes(b.id)).slice(0, 6);
  return `${trainHead('stats')}
  <div class="pg st-pg">
    ${rangeBar()}
    ${top}
    <div class="list-head"><span>Your sports</span><span>Tap for more</span></div>
    <div class="st-sports">${cards}</div>
    <div class="list-head"><span>This week’s goals</span></div>
    <div class="card st-meters">${meters}</div>
    <div class="list-head"><span>Weeks with every goal hit</span></div>
    <div class="card st-wk">${weeks}<p class="st-wk-note">${full.length ? `${hit} of the last ${full.length} full ${full.length === 1 ? 'week' : 'weeks'}.` : 'Your first full week shows up here.'} A week counts when every sport meets its goal.</p></div>
    <div class="list-head"><span>New personal bests</span></div>
    ${bests.length ? bestsList(bests) : emptyCard('None yet in this range', 'Beat your longest, fastest or heaviest and it shows up here.')}
  </div>`;
};

// ----- one sport -----
function sportCharts(id, P, xs, prev) {
  const sp = sportOf(id), dom = sp.domain, labels = P.list.map(b => b.label), per = P.per, out = [];
  const inB = b => within(xs, b.from, b.to);
  // count a week against the goal (lifts count once a day, like the week card)
  const wks = weeksOf(P), wkVals = wks.map(k => weekCount(id, k)), goal = goalOf(id), wkLab = wks.map((k, i) => { const d = fromKey(k); return P.r === '4w' ? `${MO[d.getMonth()]} ${d.getDate()}` : d.getDate() <= 7 || i === 0 && P.r === '1y' ? MO[d.getMonth()] : ''; });
  const wkTips = wks.map((k, i) => { const d = fromKey(k); return `Week of ${MO[d.getMonth()]} ${d.getDate()}: ${wkVals[i]} of ${goal}${k === weekStart(P.to) ? ' so far' : ''}`; });
  const weekly = `${sp.many[0].toUpperCase()}${sp.many.slice(1)} a week`;
  const weekCard = card(id === 'lift' ? 'Workouts a week' : weekly, `goal ${goal}`, bars({ vals: wkVals, domain: dom, labels: wkLab, tips: wkTips, goal, H: 110 }), wkTips.at(-1));

  if (id === 'lift') {
    const exs = exercisesIn(xs);
    if (exs.length) {
      const k = exs.some(e => e.key === S.ui.statsEx) ? S.ui.statsEx : exs[0].key, name = exs.find(e => e.key === k).name, h = exHistory(xs, k);
      const span = Math.max(1, P.days - 1), pts = h.map(p => ({ x: Math.min(1, Math.max(0, (fromKey(p.date) - fromKey(P.from)) / 864e5 / span)), v: Math.round(p.v), tip: `${dayLabel(fromKey(p.date))}: ${fmt(p.w)} lbs × ${p.r}, about ${fmt(p.v)} lbs for one rep` }));
      const pick = `<label class="st-pick"><select data-change="stats-ex" aria-label="Exercise">${exs.map(e => `<option value="${esc(e.key)}"${e.key === k ? ' selected' : ''}>${esc(e.name)}</option>`).join('')}</select>${ic('down', 14, 2.4)}</label>`;
      out.push(`<div class="card st-card"><div class="st-ch">${pick}<span>est. best single lift</span></div>${line({ pts, domain: dom, labels, fmtY: v => fmt(v), end: `${fmt(pts.at(-1).v)} lbs`, H: 124 })}<p class="ch-tip" data-k="tip">${esc(pts.at(-1).tip)}</p></div>`);
    }
    out.push(weekCard);
    const vol = P.list.map(b => sumBy(inB(b), s => sumBy(s.ex || [], e => sumBy(e.sets || [], x => (Number(x.w) || 0) * (Number(x.r) || 0)))));
    const vTips = P.list.map((b, i) => `${b.name}: ${fmt(vol[i])} lbs`);
    if (vol.some(v => v > 0)) out.push(card(`Weight lifted a ${per}`, 'all sets, lbs', bars({ vals: vol, domain: dom, labels, tips: vTips, fmtY: kAxis, H: 110 }), vTips.at(-1)));
    return out.join('');
  }
  // distance (or reps / minutes) a bar
  const amt = P.list.map(b => amount(id, inB(b))), aTips = P.list.map((b, i) => `${b.name}: ${amountText(id, amt[i])}`);
  const unitNote = id === 'swim' ? swimUnit() === 'm' ? 'meters' : 'yards' : sportOf(id).log === 'sets' ? 'reps' : sportOf(id).log === 'dur' ? 'time' : 'miles';
  const aTitle = id === 'swim' ? `Distance a ${per}` : sportOf(id).log === 'sets' ? `Reps a ${per}` : sportOf(id).log === 'dur' ? `Time a ${per}` : `Miles a ${per}`;
  out.push(card(aTitle, unitNote, bars({ vals: amt, domain: dom, labels, tips: aTips, fmtY: amountAxis(id), H: 110 }), aTips.at(-1)));
  // pace or speed over time, one point per bar that has sessions
  const speedOf = { run: 'pace', bike: 'mph', swim: 'p100' }[id] || (sportOf(id).log === 'dist' ? 'pace' : null);
  if (speedOf) {
    const n = P.list.length, pts = [];
    P.list.forEach((b, i) => {
      const ys = inB(b), d = id === 'swim' ? sumBy(ys, x => swimDist(x)) : sumBy(ys, x => +x.mi), t = sumBy(ys, x => +x.t);
      if (!(d > 0 && t > 0)) return;
      const v = speedOf === 'mph' ? d / (t / 3600) : speedOf === 'p100' ? t / (d / 100) : t / d;
      const txt = speedOf === 'mph' ? `${v.toFixed(1)} mph` : speedOf === 'p100' ? `${clock(v)} per 100 ${swimUnit()}` : `${clock(v)} a mile`;
      pts.push({ x: n > 1 ? i / (n - 1) : 0, v: speedOf === 'mph' ? Math.round(v * 10) / 10 : Math.round(v), tip: `${b.name}: ${txt}` });
    });
    if (pts.length) {
      const isSpeed = speedOf === 'mph', end = isSpeed ? `${pts.at(-1).v} mph` : speedOf === 'p100' ? `${clock(pts.at(-1).v)} /100` : `${clock(pts.at(-1).v)} /mi`;
      out.push(card(isSpeed ? 'Average speed' : 'Average pace', isSpeed ? 'higher is faster' : 'lower is faster', line({ pts, domain: dom, labels, fmtY: isSpeed ? v => `${v}` : v => clock(v), end, H: 124, lowerIsBetter: !isSpeed }), pts.at(-1).tip));
    }
  }
  out.push(weekCard);
  return out.join('');
}

function sportKpis(id, P, xs, prev) {
  const n = xs.length, pn = prev.length, cnt = [fmt(n), id === 'lift' ? (n === 1 ? 'workout' : 'workouts') : n === 1 ? sportOf(id).one : sportOf(id).many, delta(n, pn, { pct: false })];
  if (id === 'lift') {
    const mins = sumBy(xs, x => minsOf(id, x)), exs = exercisesIn(xs), k = exs.some(e => e.key === S.ui.statsEx) ? S.ui.statsEx : exs[0]?.key, h = k ? exHistory(xs, k) : [];
    const third = h.length ? [fmt(h.at(-1).v), 'best lift, lbs', h.length > 1 ? delta(h.at(-1).v, h[0].v, { pct: false }) : ''] : [fmt(sumBy(xs, s => sumBy(s.ex || [], e => (e.sets || []).length))), 'sets', ''];
    return kpis([cnt, [n ? `${fmt(mins / n)}m` : '–', 'avg workout', ''], third]);
  }
  const a = amount(id, xs), pa = amount(id, prev), log = sportOf(id).log;
  const aTile = [id === 'swim' ? fmt(a) : log === 'sets' ? fmt(a) : log === 'dur' ? hm(a) : fmtMi(a), id === 'swim' ? swimUnit() === 'm' ? 'meters' : 'yards' : log === 'sets' ? 'reps' : log === 'dur' ? 'time' : 'miles', delta(a, pa)];
  const dist = ys => id === 'swim' ? sumBy(ys, x => swimDist(x)) : sumBy(ys, x => +x.mi), time = ys => sumBy(ys, x => +x.t);
  if (id === 'run' || id === 'swim' || log === 'dist') {
    const per = id === 'swim' ? 100 : 1, v = dist(xs) > 0 ? time(xs) / (dist(xs) / per) : 0, pv = dist(prev) > 0 ? time(prev) / (dist(prev) / per) : 0;
    return kpis([aTile, cnt, [v ? clock(v) : '–', id === 'swim' ? `avg /100${swimUnit()}` : 'avg pace', delta(v, pv, { pct: false, better: 'down', fmtV: clock })]]);
  }
  if (id === 'bike') {
    const v = time(xs) > 0 ? dist(xs) / (time(xs) / 3600) : 0, pv = time(prev) > 0 ? dist(prev) / (time(prev) / 3600) : 0;
    return kpis([aTile, cnt, [v ? v.toFixed(1) : '–', 'avg mph', delta(v, pv, { pct: false, fmtV: d => d.toFixed(1) })]]);
  }
  return kpis([cnt, aTile, [hm(sumBy(xs, x => minsOf(id, x))), 'time', '']]);
}

R.statsSport = () => {
  const id = S.ui.statsSp, sp = sportOf(id);
  const head = `<header class="ah"><div class="ah-nav"><button class="nav-back" data-act="stats-back">${ic('left', 24, 2.4)}Analytics</button></div><h1>${esc(sp ? sp.long : 'Sport')}</h1><p class="ah-sub">Last ${rangeName(rangeId())}</p></header>`;
  if (!sp) return `${head}<div class="pg">${emptyCard('This sport is gone', 'It was removed from Training.')}</div>`;
  const P = period(rangeId()), xs = within(ALL(id), P.from, P.to), prev = within(ALL(id), P.prevFrom, P.prevTo);
  const bests = personalBests().filter(b => b.id === id && b.date >= P.from).slice(0, 6);
  return `${head}
  <div class="pg st-pg">
    ${rangeBar()}
    ${xs.length ? `${sportKpis(id, P, xs, prev)}<p class="st-note">Changes compare with ${sinceText(P)}.</p>${sportCharts(id, P, xs, prev)}` : emptyCard(`No ${sp.many} in the last ${rangeName(P.r)}`, `Log ${sp.one === 'lift' ? 'a workout' : `a ${sp.one}`} and the charts fill in.`)}
    <div class="list-head"><span>New personal bests</span></div>
    ${bests.length ? bestsList(bests) : emptyCard('None yet in this range', sp.custom ? 'Beat your best session and it shows up here.' : 'Beat your longest, fastest or heaviest and it shows up here.')}
  </div>`;
};

// ----- taps -----
ACT['stats-range'] = b => {
  const r = b.dataset.r;
  if (r !== '4w' && !isPro()) { openPro('stats'); return; }
  if (r === rangeId()) return;
  S.ui.statsRange = r; refresh();
};
ACT['stats-sport'] = b => {
  const id = b.dataset.sp, sp = sportOf(id); if (!sp) return;
  S.ui.statsSp = id; DOMAIN.statsSport = sp.domain;
  show('statsSport', 'push');
};
ACT['stats-back'] = () => show('stats', 'pop');
CHG['stats-ex'] = s => { S.ui.statsEx = s.value; refresh(); };
// Tap a bar or point: its numbers show under the chart and the others dim.
ACT['chart-tip'] = b => {
  const c = b.closest('.st-card'); if (!c) return;
  const t = c.querySelector('.ch-tip'); if (t) t.textContent = b.dataset.tip;
  const svg = b.closest('svg'); if (!svg) return;
  svg.querySelectorAll('.hl').forEach(x => x.classList.remove('hl'));
  const g = svg.querySelector(`.cb[data-i="${b.dataset.i}"]`);
  if (g) { g.classList.add('hl'); svg.classList.add('has-hl'); } else svg.classList.remove('has-hl');
};
