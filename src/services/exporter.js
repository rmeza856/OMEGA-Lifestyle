import { S, dayInfo, foodStatus, targetOf, totalsOn, MODE } from '../data/model.js';
import { tracked, sportOf, itemsOn, itemLine, totalOf, goalOf, weekCount, swimDist } from '../data/sports.js';
import { key, todayKey, timeLabel, clock, pace, fmtMi, fmt, MONTHS, weekKeys, fromKey, dayLabel } from '../lib/util.js';

// Pro exports: a spreadsheet of everything logged (CSV, opens in Numbers, Excel or Google Sheets) and a
// monthly PDF report. Both are made on the phone; nothing is sent anywhere.

// Share sheet on iPhone (save to Files, AirDrop, Mail...), or a download elsewhere.
export async function saveFile(file, title) {
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return 'shared'; } } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  return 'saved';
}

const cell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function buildCSV() {
  const rows = [];
  for (const e of S.entries) rows.push([e.date, timeLabel(e.ts), 'Food', e.name, e.kcal, e.p, e.c, e.f ?? '', '', '', '', [e.note, e.items && e.items.map(i => i.name).join('; ')].filter(Boolean).join(' · ')]);
  for (const s of S.sessions) { const sets = s.ex.reduce((a, x) => a + x.sets.length, 0); rows.push([s.date, timeLabel(s.startedAt), 'Gym', s.name, '', '', '', '', '', '', clock((s.endedAt - s.startedAt) / 1000), `${sets} sets: ${s.ex.map(x => `${x.n} ${x.sets.map(t => `${t.w}x${t.r}`).join(' ')}`).join('; ')}`]); }
  for (const r of S.runs) rows.push([r.date, '', 'Run', r.type, '', '', '', '', fmtMi(r.mi), 'mi', clock(r.t), `${pace(r.mi, r.t)} per mile`]);
  for (const r of S.swims) rows.push([r.date, '', 'Swim', r.type, '', '', '', '', Math.round(swimDist(r, r.u || 'yd')), r.u || 'yd', clock(r.t), itemLine('swim', r).s]);
  for (const r of S.rides) rows.push([r.date, '', 'Bike', r.type, '', '', '', '', fmtMi(r.mi), 'mi', clock(r.t), itemLine('bike', r).s]);
  for (const a of S.acts) { const sp = sportOf(a.sport), name = sp ? sp.name : 'Custom sport'; rows.push([a.date, '', name, a.what || a.note || name, '', '', '', '', a.mi ? fmtMi(a.mi) : '', a.mi ? 'mi' : '', a.t ? clock(a.t) : '', a.log === 'sets' ? `${a.sets} x ${a.reps}${a.w ? ` at ${a.w} lbs` : ''}` : '']); }
  rows.sort((a, b) => b[0].localeCompare(a[0]) || String(b[1]).localeCompare(String(a[1])));
  const head = ['Date', 'Time', 'Category', 'Name', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Distance', 'Unit', 'Duration', 'Details'];
  return [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n');
}

// One month's numbers, used by the PDF and easy to test on its own.
export function monthReport(y, m) {
  const today = todayKey(), n = new Date(y, m + 1, 0).getDate(), days = [];
  for (let d = 1; d <= n; d++) { const k = key(y, m, d); if (k <= today) days.push(k); }
  const logged = days.filter(k => totalsOn(k).n), past = logged.filter(k => k < today);
  const hits = past.filter(k => foodStatus(totalsOn(k)).hit).length;
  const avg = f => logged.length ? logged.reduce((a, k) => a + totalsOn(k)[f], 0) / logged.length : 0;
  const sports = tracked().map(id => { const items = days.flatMap(k => itemsOn(id, k)), sp = sportOf(id), cnt = id === 'lift' ? days.filter(k => itemsOn(id, k).length).length : items.length; return { name: sp.long, cnt, total: cnt ? totalOf(id, items) : '', goal: goalOf(id), one: sp.one, many: sp.many }; });
  const weeks = [...new Set(days.map(k => weekKeys(k)[0]))].filter(ws => weekKeys(ws)[6] < today);
  const weeksHit = weeks.filter(ws => tracked().length && tracked().every(id => weekCount(id, ws) >= goalOf(id))).length;
  const rows = days.filter(k => { const inf = dayInfo(k); return inf.food || tracked().some(id => itemsOn(id, k).length); }).map(k => {
    const t = totalsOn(k), training = tracked().flatMap(id => itemsOn(id, k).map(x => itemLine(id, x).t));
    return { k, kcal: t.n ? fmt(t.kcal) : '', p: t.n ? fmt(t.p) : '', c: t.n ? fmt(t.c) : '', f: t.n ? fmt(t.f) : '', hit: !t.n ? '' : k === today ? 'Today' : foodStatus(t).hit ? 'Hit' : 'Missed', training: training.join(', ') };
  });
  return { title: `${MONTHS[m]} ${y}`, logged: logged.length, past: past.length, hits, avg: { kcal: avg('kcal'), p: avg('p'), c: avg('c'), f: avg('f') }, sports, weeks: weeks.length, weeksHit, rows };
}

export async function buildPDF(y, m) {
  const { jsPDF } = await import('jspdf');
  const r = monthReport(y, m), g = S.settings, doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const W = 612, L = 48, R = W - 48; let Y = 0;
  const ink = () => doc.setTextColor(18, 21, 27), soft = () => doc.setTextColor(96, 104, 118);
  const text = (s, x, size = 10, bold = false, align) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.text(String(s), x, Y, align ? { align } : undefined); };
  const newPage = () => { doc.addPage(); Y = 56; };
  // header band
  doc.setFillColor(231, 102, 36); doc.rect(0, 0, W, 6, 'F');
  Y = 52; soft(); text('OMEGA LIFESTYLE · MONTHLY REPORT', L, 9, true);
  Y = 80; ink(); text(r.title, L, 24, true);
  Y = 98; soft(); text(`${S.email || ''}${S.email ? ' · ' : ''}Made ${dayLabel(new Date())}`, L, 9.5);
  // food summary
  Y = 132; ink(); text('Food', L, 13, true);
  Y = 150; soft(); text(`Goal: ${MODE[g.mode].name}, ${fmt(targetOf(g))} kcal a day${g.protein ? `, ${fmt(g.protein)} g protein` : ''}${g.carbs ? `, ${fmt(g.carbs)} g carbs` : ''}${g.fat ? `, ${fmt(g.fat)} g fat` : ''}`, L, 10);
  const stats = [[`${r.hits} of ${r.past}`, 'days on target'], [String(r.logged), 'days logged'], [fmt(r.avg.kcal), 'avg kcal'], [`${fmt(r.avg.p)} g`, 'avg protein'], [`${fmt(r.avg.c)} g`, 'avg carbs'], [`${fmt(r.avg.f)} g`, 'avg fat']];
  stats.forEach(([v, l], i) => { const x = L + i * 86; Y = 178; ink(); text(v, x, 15, true); Y = 192; soft(); text(l, x, 8.5); });
  // training summary
  Y = 226; ink(); text('Training', L, 13, true); Y = 228;
  for (const s of r.sports) { Y += 18; ink(); text(s.name, L, 10, true); soft(); text(`${s.cnt} ${s.cnt === 1 ? s.one : s.many}${s.total ? ` · ${s.total}` : ''} · goal ${s.goal} a week`, L + 110, 10); }
  Y += 18; soft(); text(`Weeks with every goal hit: ${r.weeksHit} of ${r.weeks} full weeks`, L, 10);
  // daily table
  Y += 30; ink(); text('Day by day', L, 13, true);
  const cols = [[L, 'Day'], [L + 86, 'kcal', 'right'], [L + 126, 'Prot', 'right'], [L + 166, 'Carbs', 'right'], [L + 200, 'Fat', 'right'], [L + 212, 'Food'], [L + 262, 'Training']];
  const header = () => { Y += 18; doc.setFillColor(238, 240, 243); doc.rect(L - 6, Y - 11, R - L + 12, 16, 'F'); soft(); cols.forEach(([x, h, a]) => text(h, a ? x : x, 8.5, true, a)); };
  header();
  for (const row of r.rows) {
    const training = doc.splitTextToSize(row.training || '-', R - (L + 262));
    if (Y + 14 * training.length > 750) { newPage(); header(); }
    Y += 16; ink();
    text(dayLabel(fromKey(row.k)), L, 9.5); text(row.kcal, L + 86, 9.5, false, 'right'); text(row.p, L + 126, 9.5, false, 'right'); text(row.c, L + 166, 9.5, false, 'right'); text(row.f, L + 200, 9.5, false, 'right');
    if (row.hit === 'Hit') doc.setTextColor(19, 128, 31); else if (row.hit === 'Missed') doc.setTextColor(180, 35, 24); else soft();
    text(row.hit, L + 212, 9.5, true); soft();
    training.forEach((t, i) => { if (i) Y += 12; text(t, L + 262, 9); });
    doc.setDrawColor(228, 230, 234); doc.line(L - 6, Y + 5, R + 6, Y + 5);
  }
  if (!r.rows.length) { Y += 18; soft(); text('Nothing was logged this month.', L, 10); }
  return doc.output('blob');
}
