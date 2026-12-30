/* Day planner — app logic. Data lives in your Google Sheet (see Code.gs); a copy is kept on the device for offline use. */
{
/* ================= helpers ================= */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
// Time zone: '' follows this device; otherwise a zone name such as 'Asia/Kolkata' chosen in Settings.
const tzName = () => { try { return (S.settings && S.settings.tz) || ''; } catch (e) { return ''; } };
const _tzc = {};
const tzShift = ts => {
  const z = tzName(); if (!z) return 0;
  const k = z + '|' + Math.floor(ts / 9e5); if (k in _tzc) return _tzc[k];
  let v = 0;
  try {
    const p = new Intl.DateTimeFormat('en-US', {timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'}).formatToParts(new Date(ts));
    const g = ty => +p.find(x => x.type === ty).value, d = new Date(ts);
    v = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
  } catch (e) { v = 0; }
  return (_tzc[k] = v);
};
// A Date whose hours, minutes and day read as the chosen time zone's wall clock.
const tzD = ts => new Date(ts + tzShift(ts));
const NOW = () => tzD(Date.now());
const today = () => ymd(NOW());
const dow = s => parseD(s).getDay();
const mins = t => { if (!t) return null; const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const hm = m => pad(Math.floor(m / 60) % 24) + ':' + pad(Math.round(m % 60));
const nowMin = () => { const d = NOW(); return d.getHours() * 60 + d.getMinutes(); };
const fmtT = t => { if (!t) return ''; let [h, m] = String(t).split(':').map(Number); const ap = h >= 12 && h < 24 ? 'pm' : 'am'; h = h % 12 || 12; return h + (m ? ':' + pad(m) : '') + ap; };
const fmtH = m => { m = Math.round(m || 0); if (m < 60) return m + 'm'; const h = Math.floor(m / 60), r = m % 60; return h + 'h' + (r ? ' ' + r + 'm' : ''); };
const fmtR = n => '₹' + Math.round(n || 0).toLocaleString('en-IN');
const DN = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DNL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], MNL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const fmtDay = s => { const d = parseD(s); return DN[d.getDay()] + ' ' + d.getDate() + ' ' + MN[d.getMonth()]; };
const relDay = s => !s ? 'Anytime' : s === today() ? 'Today' : s === addD(today(), 1) ? 'Tomorrow' : s === addD(today(), -1) ? 'Yesterday' : fmtDay(s);
const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 3600) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const sv = p => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const CLIP = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg>';
const I = {
  goal: sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/><path d="M15 9l5-5M17 4h3v3"/>'),
  journal: sv('<path d="M6 3h11a2 2 0 0 1 2 2v16H8a3 3 0 0 1-3-3V4a1 1 0 0 1 1-1z"/><path d="M5 18a3 3 0 0 1 3-3h11M9 7h6M9 10h4"/>'),
  more: sv('<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>'),
  today: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  week: sv('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  routine: sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'),
  wallet: sv('<path d="M3 7a2 2 0 0 1 2-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13.5h2"/>'),
  habit: sv('<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>'),
  inbox: sv('<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>'),
  chart: sv('<path d="M5 20V11M11 20V5M17 20v-6M3 20h18"/>'),
  gear: sv('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'),
  plus: sv('<path d="M12 5v14M5 12h14"/>'),
  check: sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  play: sv('<path d="M7 5l12 7-12 7z" fill="currentColor"/>'),
  stop: sv('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>'),
  trash: sv('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  x: sv('<path d="M6 6l12 12M18 6L6 18"/>'),
  left: sv('<path d="M15 6l-6 6 6 6"/>'),
  right: sv('<path d="M9 6l6 6-6 6"/>'),
  arrow: sv('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  alert: sv('<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>'),
  pause: sv('<path d="M9 5v14M15 5v14"/>'),
  focus: sv('<path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/><circle cx="12" cy="12" r="3"/>'),
  spark: sv('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  mic: sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  send: sv('<path d="M4 12l16-8-6 16-2-7z"/>')
};
$$('[data-i]').forEach(el => { el.outerHTML = I[el.dataset.i] || ''; });

/* ================= constants ================= */
const WS0 = [
  {id:'work', name:'Work', c:'#a67bff'}, {id:'client', name:'Clients', c:'#ff8a3d'}, {id:'side', name:'Side project', c:'#3ee6c1'},
  {id:'learn', name:'Learning', c:'#5aa9ff'}, {id:'me', name:'Personal', c:'#c9bcff'}
];
const KINDS = {deep:'Deep work', call:'Call', follow:'Follow-up', admin:'Admin', other:'Other'};
const REP = {'':'Does not repeat', daily:'Every day', weekdays:'Mon to Fri', monsat:'Mon to Sat', weekly:'Every week', monthly:'Every month'};
const LEVELS = {
  strict: {name:'Strict', d:'Check-ins pop up and can\'t be dismissed until you answer. Every block starts in full-screen focus. Leaving early or skipping needs a reason.', s:'For building the habit.'},
  firm: {name:'Firm', d:'Every block needs an answer and skipping needs a reason. Check-ins pop up when you open the planner; you can put them off for 30 minutes.', s:'For normal weeks.'},
  gentle: {name:'Gentle', d:'Blocks show on your dashboard, but nothing asks you to report. Mark them if you like.', s:'For busy or loose weeks.'}
};
const REASONS = ['Travelling', 'At an event', 'Work ran over', 'Client call', 'Unwell', 'Family', 'Low energy', 'Overslept', 'Didn\'t plan it'];
const SUGG = [
  ['Morning routine', 'me', '07:00', '07:30', '1,2,3,4,5', true, ['Stretch', 'Look over today\'s plan'], false],
  ['Deep work', 'work', '09:30', '12:30', '1,2,3,4,5', true, [], false],
  ['Lunch and break', '', '13:00', '14:00', '1,2,3,4,5', false, [], false],
  ['Meetings and calls', 'client', '14:00', '16:00', '1,2,3,4,5', true, [], false],
  ['Email and admin', 'work', '16:00', '17:00', '1,2,3,4,5', true, [], false],
  ['Learning', 'learn', '19:00', '19:45', '1,3,5', true, [], false],
  ['Plan tomorrow', '', '21:00', '21:20', '0,1,2,3,4,5,6', true, [], true],
  ['Side project', 'side', '10:00', '12:00', '6', true, [], false],
  ['Weekly review', 'me', '18:00', '18:30', '0', true, [], false]
];
const suggRoutine = () => { const r = set().routine; return Array.isArray(r) && r.length ? r : SUGG; };
const sugBlock = ([name, ws, start, end, days, c, its, pl], i, created) => ({id: uid(), name: name || wsOf(ws).name, ws, start, end, days, chk: c, items: its.slice(), plan: pl, order: i, created});
const FIN0 = {
  cats: [
    {id:'food', name:'Groceries', c:'#3ee6c1', b:0}, {id:'eat', name:'Eating out', c:'#ffb547', b:0}, {id:'fuel', name:'Fuel and transport', c:'#5aa9ff', b:0},
    {id:'bills', name:'Bills and recharges', c:'#a67bff', b:0}, {id:'rent', name:'Rent and EMI', c:'#ff8a3d', b:0}, {id:'shop', name:'Shopping', c:'#ff6fb1', b:0},
    {id:'health', name:'Health', c:'#8be37a', b:0}, {id:'subs', name:'Subscriptions', c:'#c9bcff', b:0}, {id:'travel', name:'Travel', c:'#f7d154', b:0},
    {id:'family', name:'Family and gifts', c:'#ff9db0', b:0}, {id:'other', name:'Other', c:'#8c84ad', b:0}
  ],
  accts: [{id:'cash', name:'Cash', type:'cash'}, {id:'upi', name:'UPI / bank', type:'bank'}, {id:'cc1', name:'Credit card', type:'card', bill:0, due:0}],
  rec: [], defAcct: 'upi'
};
const EXPKW = {
  food: 'food grocery groceries vegetables veggies sabzi milk fruits dmart bigbasket blinkit zepto instamart kirana ration',
  eat: 'restaurant zomato swiggy dinner lunch breakfast coffee tea chai cafe snacks pizza burger eating',
  fuel: 'petrol diesel fuel cng uber ola rapido auto rickshaw cab taxi metro bus parking toll fastag',
  bills: 'electricity light wifi internet broadband recharge mobile phone gas water dth bill',
  rent: 'rent emi loan',
  shop: 'amazon flipkart myntra meesho clothes shoes shopping ajio',
  health: 'medicine medicines doctor pharmacy hospital clinic gym lab',
  subs: 'netflix spotify prime hotstar youtube subscription chatgpt icloud',
  travel: 'flight hotel trip travel airbnb train ticket bus ticket',
  family: 'gift gifts family donation temple'
};
const TB = ['tasks', 'notes', 'blocks', 'days', 'exp'];

/* ================= state ================= */
let cfg = LS.get('dp.cfg', null);
let S = LS.get('dp.state', null) || {};
TB.forEach(k => S[k] = S[k] || {}); S.settings = S.settings || {}; S.events = S.events || []; S.ai = S.ai || {};
let out = LS.get('dp.out', {});
const set = () => ({ws: WS0, remind: 10, start: 6, end: 23, name: '', defWs: 'work', level: 'firm', ...S.settings});
const THEMES = {violet: {n: 'Violet', h: 262, s: 90, dark: false}, blue: {n: 'Blue', h: 214, s: 90, dark: false}, teal: {n: 'Teal', h: 172, s: 68, dark: true}, amber: {n: 'Amber', h: 36, s: 95, dark: true}, rose: {n: 'Rose', h: 340, s: 85, dark: false}};
const MULTI = {'--vio': '#9d6bff', '--vio2': '#6a3df5', '--amb': '#ffb547', '--amb2': '#ff7d3b', '--ok': '#3ee6c1', '--on-v': '#fff'};
const mono = () => set().cmode !== 'multi';
const theme = () => THEMES[set().theme] || THEMES.violet;
function themeVars() {
  if (!mono()) return MULTI;
  const {h, s, dark} = theme();
  return {'--vio': `hsl(${h} ${s}% 68%)`, '--vio2': `hsl(${h} ${s}% ${dark ? 46 : 56}%)`, '--amb': `hsl(${h} ${s}% 80%)`, '--amb2': `hsl(${h} ${s}% 68%)`, '--ok': `hsl(${h} ${Math.round(s * .75)}% 78%)`, '--on-v': dark ? '#0b0a10' : '#fff'};
}
const TONES = [70, 82, 58, 88, 64, 76, 52, 85, 61, 79, 55, 73];
const tone = i => { const {h, s} = theme(); return `hsl(${h} ${Math.round(s * .85)}% ${TONES[i % TONES.length]}%)`; };
let themeKey = '';
function applyTheme() {
  const v = themeVars(), k = JSON.stringify(v) + mono();
  if (k === themeKey) return; themeKey = k;
  const root = document.documentElement;
  Object.entries(v).forEach(([n, x]) => root.style.setProperty(n, x));
  root.classList.toggle('mono', mono());
  LS.set('dp.theme', {...v, mono: mono()});
}
const rawWs = () => set().ws;
const wsList = () => mono() ? rawWs().map((w, i) => ({...w, c: tone(i)})) : rawWs();
const wsOf = id => wsList().find(w => w.id === id) || {id: '', name: 'No workstream', c: 'var(--dim)'};
const level = () => LEVELS[set().level] ? set().level : 'strict';
let view = 'today', curDay = today(), wkOff = 0, seg = 'any', q = '', rr = 'week', scrolled = false, mOff = 0, mq = '', msel = {};

const persist = () => { LS.set('dp.state', S); LS.set('dp.out', out); };
function put(t, row, quiet) {
  row.updated = Date.now();
  S[t][row.id] = row;
  out[t + '|' + row.id] = {t, row};
  persist();
  if (!quiet) render();
  queueSync();
}
function putSettings(patch, quiet) {
  S.settings = {...S.settings, ...patch, updated: Date.now()};
  out['settings|main'] = {t: 'settings', row: S.settings};
  persist(); if (!quiet) render(); queueSync();
}

/* ================= tasks ================= */
function occurs(t, d) {
  if (t.del || !t.date) return false;
  if (!t.repeat) return t.date === d;
  if (d < t.date) return false;
  const w = dow(d);
  switch (t.repeat) {
    case 'daily': return true;
    case 'weekdays': return w > 0 && w < 6;
    case 'monsat': return w > 0;
    case 'weekly': return w === dow(t.date);
    case 'monthly': { const a = parseD(t.date).getDate(), x = parseD(d), last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); return x.getDate() === Math.min(a, last); }
  }
  return false;
}
const dkey = (t, d) => t.date ? d : 'any';
const isDone = (t, d) => !!(t.log && t.log[dkey(t, d)] && t.log[dkey(t, d)].d);
const actual = (t, d) => (t.log && t.log[d] && +t.log[d].a) || 0;
const byTime = (a, b) => (mins(a.time) ?? 9999) - (mins(b.time) ?? 9999) || String(a.title).localeCompare(b.title);
const live = () => Object.values(S.tasks).filter(t => !t.del);
const dayTasks = d => live().filter(t => occurs(t, d)).sort(byTime);
const anytime = () => live().filter(t => !t.date && !isDone(t, today()));
const overdue = () => live().filter(t => t.date && !t.repeat && t.date < today() && !isDone(t, t.date)).sort((a, b) => a.date.localeCompare(b.date));
const running = () => live().find(t => t.run);
const runExtra = d => { const r = running(); return r && r.runDate === d ? (Date.now() - r.run) / 60000 : 0; };
const tracked = d => live().reduce((s, t) => s + actual(t, d), 0) + runExtra(d);
const eventsOn = d => (S.events || []).filter(e => e.date === d);

/* ================= routine ================= */
const blocks = () => Object.values(S.blocks).filter(b => !b.del).sort((a, b) => String(a.start).localeCompare(b.start) || (+a.order || 0) - (+b.order || 0));
const bDays = b => String(b.days ?? '').split(',').filter(x => x !== '').map(Number);
const chk = b => b.chk !== false && b.chk !== 'false';
const dayBlocks = d => blocks().filter(b => bDays(b).includes(dow(d)));
const dayLog = d => (S.days[d] && S.days[d].log) || {};
const paused = d => !!dayLog(d)._pause;
const bornDay = b => ymd(tzD(+b.created || Date.now()));
function bState(b, d) {
  const t = today(), L = dayLog(d)[b.id], s = mins(b.start), e = mins(b.end) || s + 60;
  const within = d === t && nowMin() >= s && nowMin() < e;
  if (!chk(b)) return within ? 'freenow' : 'free';
  if (d < bornDay(b)) return 'na';
  if (L && L.s && L.s !== 'on') return L.s;
  if (isPlanBlock(b) && isPlanned(addD(d, 1))) return 'kept';
  if (paused(d)) return 'paused';
  if (d > t) return 'later';
  if (d < t) return 'pending';
  if (nowMin() < s) return 'later';
  if (within) return L && L.s === 'on' ? 'on' : 'now';
  return 'pending';
}
function logBlock(id, d, s, r, quiet) {
  const day = S.days[d] ? {...S.days[d]} : {id: d, log: {}};
  day.log = {...(day.log || {})};
  const prev = {...(day.log[id] || {})}; delete prev.auto;
  if (s) day.log[id] = {...prev, s, r: r || '', at: Date.now()};
  else { delete prev.s; delete prev.r; if (prev.it && Object.keys(prev.it).length) day.log[id] = prev; else delete day.log[id]; }
  put('days', day, quiet);
}
const items = b => Array.isArray(b.items) ? b.items.filter(Boolean) : [];
const isPlanBlock = b => b.plan === true || b.plan === 'true';
const itemDone = (b, d, it) => { const L = dayLog(d)[b.id]; return !!(L && L.it && L.it[it]); };
function toggleItem(id, d, it) {
  const b = S.blocks[id]; if (!b) return;
  const day = S.days[d] ? {...S.days[d]} : {id: d, log: {}}; day.log = {...(day.log || {})};
  const L = {...(day.log[id] || {})}; L.it = {...(L.it || {})};
  if (L.it[it]) delete L.it[it]; else L.it[it] = 1;
  const all = items(b).length && items(b).every(x => L.it[x]); let msg = '';
  if (all && (!L.s || L.s === 'on')) { L.s = 'kept'; L.auto = 1; L.at = Date.now(); msg = b.name + ' kept. Streak safe.'; }
  else if (!all && L.auto && L.s === 'kept') { delete L.s; delete L.auto; }
  day.log[id] = L; put('days', day);
  if (msg) toast(msg);
}
const isPlanned = d => !!dayLog(d)._planned;
function markPlanned(d) {
  const day = S.days[d] ? {...S.days[d]} : {id: d, log: {}};
  day.log = {...(day.log || {}), _planned: Date.now()}; put('days', day, true);
}
function addChecklist(slot, name) {
  name = String(name || '').trim(); if (!name) return null;
  const ev = slot === 'evening';
  const b = blocks().find(x => !isPlanBlock(x) && (ev ? /evening|night/i.test(x.name) : /morning/i.test(x.name)))
    || {id: uid(), name: ev ? 'Evening routine' : 'Morning routine', ws: 'me', start: ev ? '21:00' : '07:00', end: ev ? '21:30' : '07:30', days: '0,1,2,3,4,5,6', chk: true, plan: false, items: [], order: Date.now(), created: Date.now()};
  const prev = S.blocks[b.id] ? {...S.blocks[b.id]} : null;
  if (items(b).includes(name)) return {b, prev: null, dup: true};
  put('blocks', {...b, items: items(b).concat(name)}, true);
  return {b: S.blocks[b.id], prev};
}
function pending() {
  if (level() === 'gentle' || paused(today())) return [];
  const outp = [];
  [addD(today(), -1), today()].forEach(d => dayBlocks(d).forEach(b => { if (bState(b, d) === 'pending') outp.push({b, d}); }));
  return outp;
}
function dayScore(d) {
  let kept = 0, due = 0, pend = 0, ans = 0;
  dayBlocks(d).forEach(b => {
    const s = bState(b, d);
    if (['kept', 'partly', 'skipped', 'pending'].includes(s)) { due++; if (s === 'kept') kept++; if (s === 'partly') kept += .5; if (s === 'pending') pend++; else ans++; }
  });
  return {kept, due, pend, ans, pct: due ? kept / due * 100 : null};
}
function streakR() {
  const B = blocks().filter(chk); if (!B.length) return 0;
  const first = B.reduce((m, b) => bornDay(b) < m ? bornDay(b) : m, today());
  let s = 0, d = addD(today(), -1);
  for (let i = 0; i < 400 && d >= first; i++, d = addD(d, -1)) {
    if (paused(d)) continue;
    const sc = dayScore(d);
    if (!sc.due) continue;
    if (sc.pend || sc.pct < 70) break;
    s++;
  }
  const t = dayScore(today()), allDone = dayBlocks(today()).filter(chk).every(b => ['kept', 'partly', 'skipped', 'paused', 'na'].includes(bState(b, today())));
  if (t.due && allDone && t.pct >= 70) s++;
  return s;
}
function seedRoutine() {
  const now = Date.now();
  suggRoutine().forEach((x, i) => put('blocks', sugBlock(x, i, now), true));
  render(); toast('Suggested routine loaded. Edit it in Routine.');
}
function setPause(until, reason) {
  let d = today(); const end = until && until >= d ? until : d;
  // Check-ins still waiting from yesterday are covered by the pause too.
  const y = addD(d, -1); if (dayBlocks(y).some(b => bState(b, y) === 'pending')) { const yd = S.days[y] ? {...S.days[y]} : {id: y, log: {}}; yd.log = {...(yd.log || {}), _pause: reason || 'Paused'}; put('days', yd, true); }
  for (let i = 0; i < 31 && d <= end; i++, d = addD(d, 1)) {
    const day = S.days[d] ? {...S.days[d]} : {id: d, log: {}};
    day.log = {...(day.log || {}), _pause: reason || 'Paused'};
    put('days', day, true);
  }
  closeModal(); render(); toast('Routine paused' + (end === today() ? ' for today' : ' until ' + relDay(end)));
}
function resume() {
  let d = today();
  for (let i = 0; i < 31; i++, d = addD(d, 1)) {
    const day = S.days[d]; if (!day || !day.log || !day.log._pause) continue;
    const log = {...day.log}; delete log._pause; put('days', {...day, log}, true);
  }
  render(); toast('Routine is back on');
}

/* ================= money ================= */
const fin = () => { const f = set().fin || {}; return {cats: f.cats && f.cats.length ? f.cats : FIN0.cats, accts: f.accts && f.accts.length ? f.accts : FIN0.accts, rec: f.rec || [], defAcct: f.defAcct || FIN0.defAcct}; };
const putFin = (patch, quiet) => putSettings({fin: {...fin(), ...patch}}, quiet);
const catOf = id => fin().cats.find(c => c.id === id) || {id: 'other', name: 'Other', c: '#8c84ad', b: 0};
const catC = c => { if (!mono()) return c.c; const i = fin().cats.findIndex(x => x.id === c.id); return tone(i < 0 ? 0 : i + 3); };
const acctOf = id => fin().accts.find(a => a.id === id) || {id: '', name: 'Unknown', type: 'cash'};
const exps = () => Object.values(S.exp).filter(e => !e.del && e.date);
const ymOff = o => { const d = NOW(); d.setDate(1); d.setMonth(d.getMonth() + o); return ymd(d).slice(0, 7); };
const dimOf = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
function dayInMonth(y, m, day) { const last = new Date(y, m + 1, 0).getDate(); return ymd(new Date(y, m, Math.min(day, last))); }
function cardCycle(a) {
  const t = today(), td = parseD(t); let bs = null, due = null;
  if (+a.bill) { bs = dayInMonth(td.getFullYear(), td.getMonth(), +a.bill); if (bs > t) bs = dayInMonth(td.getFullYear(), td.getMonth() - 1, +a.bill); }
  if (+a.due) { due = dayInMonth(td.getFullYear(), td.getMonth(), +a.due); if (due < t) due = dayInMonth(td.getFullYear(), td.getMonth() + 1, +a.due); }
  return {bs, due};
}
function genRecurring() {
  const ym = ymOff(0), t = today();
  fin().rec.forEach(r => {
    if (!r || !+r.amount) return;
    const date = ym + '-' + pad(Math.min(+r.day || 1, dimOf(ym)));
    const id = 'r_' + r.id + '_' + ym.replace('-', '');
    if (date > t || S.exp[id] || date < ymd(tzD(+r.created || 0))) return;
    put('exp', {id, date, amount: +r.amount, cat: r.cat, acct: r.acct, note: r.name, rec: r.id, created: Date.now()}, true);
  });
}
function syncDueTasks() {
  const A = fin().accts;
  A.forEach(a => {
    const id = 'due_' + a.id, ex = S.tasks[id];
    if (a.type === 'card' && +a.due) {
      const date = cardCycle(a).due, title = 'Pay ' + a.name + ' bill';
      if (!ex || ex.del || ex.title !== title || parseD(ex.date).getDate() !== parseD(date).getDate())
        put('tasks', {...(ex || {}), id, title, ws: 'me', kind: 'admin', date, time: '10:00', dur: 15, repeat: 'monthly', remind: true, notes: 'Card bill reminder from Money', log: (ex && ex.log) || {}, created: (ex && ex.created) || Date.now(), del: false}, true);
    } else if (ex && !ex.del) put('tasks', {...ex, del: true}, true);
  });
  Object.values(S.tasks).filter(t => t.id.startsWith('due_') && !t.del && !A.some(a => 'due_' + a.id === t.id)).forEach(t => put('tasks', {...t, del: true}, true));
}

/* ================= Start with Google: the planner saves straight to a sheet in the person's own Google Drive ================= */
// This sign-in key is public by design: it only names the app to Google, and works only from this site.
const G_CLIENT = '981865920009-el9io3b2la91un1gvhjsrjr0jv0nc5qu.apps.googleusercontent.com';
const G_SCOPE = 'https://www.googleapis.com/auth/drive.file'; // only files this app creates
const G_COLS = {
  tasks:  ['id', 'title', 'ws', 'kind', 'date', 'time', 'dur', 'repeat', 'remind', 'notes', 'log', 'run', 'runDate', 'cal', 'calSig', 'created', 'updated', 'del'],
  notes:  ['id', 'text', 'kind', 'who', 'since', 'done', 'created', 'updated', 'del'],
  blocks: ['id', 'name', 'ws', 'days', 'start', 'end', 'chk', 'plan', 'items', 'order', 'cal', 'calSig', 'created', 'updated', 'del'],
  days:   ['id', 'log', 'updated', 'del'],
  exp:    ['id', 'date', 'amount', 'cat', 'acct', 'note', 'rec', 'created', 'updated', 'del', 'file']
};
const G_JSON = {log: 1, items: 1}, G_NUM = {dur: 1, run: 1, created: 1, updated: 1, order: 1, amount: 1}, G_BOOL = {remind: 1, done: 1, del: 1, chk: 1, plan: 1};
const GSH = 'https://sheets.googleapis.com/v4/spreadsheets/', GDR = 'https://www.googleapis.com/drive/v3/';
let gTok = LS.get('dp.gtok', null), gNeed = false, gsi = null;
const isG = () => !!(cfg && cfg.g);
function gLoad() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  return gsi || (gsi = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res(); s.onerror = () => { gsi = null; rej(new Error('Google sign-in could not load. Check your internet connection.')); };
    document.head.appendChild(s);
  }));
}
// Opens Google's sign-in window. Call it straight from a tap, or the browser may block the window.
function gAsk(prompt) {
  const go = () => new Promise((res, rej) => {
    const tc = google.accounts.oauth2.initTokenClient({
      client_id: G_CLIENT, scope: G_SCOPE, login_hint: (cfg && cfg.email) || undefined,
      callback: r => {
        if (r.error) return rej(new Error(r.error_description || r.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, G_SCOPE)) return rej(new Error('The planner needs permission to save to its own file in your Drive. Please tick that box.'));
        gTok = {t: r.access_token, exp: Date.now() + (+r.expires_in - 120) * 1000}; LS.set('dp.gtok', gTok); gNeed = false; res(gTok.t);
      },
      error_callback: e => rej(new Error(e && e.type === 'popup_closed' ? 'The Google window was closed before finishing.' : e && e.type === 'popup_failed_to_open' ? 'Your browser blocked the Google window. Allow pop-ups for this site and try again.' : 'Google sign-in did not finish.'))
    });
    tc.requestAccessToken({prompt});
  });
  return window.google && google.accounts && google.accounts.oauth2 ? go() : gLoad().then(go);
}
function gAuthErr() { gNeed = true; const e = new Error('Your Google sign-in has expired. Tap “Reconnect Google” to keep syncing. Nothing is lost meanwhile.'); e.auth = true; return e; }
async function gFetch(url, opt = {}) {
  if (!gTok || gTok.exp < Date.now()) throw gAuthErr();
  const r = await fetch(url, {...opt, headers: {'Authorization': 'Bearer ' + gTok.t, ...(typeof opt.body === 'string' ? {'Content-Type': 'application/json'} : {}), ...(opt.headers || {})}});
  if (r.status === 401) { gTok = null; LS.set('dp.gtok', null); throw gAuthErr(); }
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (!r.ok) {
    if (r.status === 404) throw new Error('Your “Day planner data” sheet was not found. It may have been deleted. Disconnect and tap Start with Google again to make a new one.');
    throw new Error((j.error && j.error.message) || 'Google said no (' + r.status + ')');
  }
  return j;
}
const gCol = n => String.fromCharCode(64 + n);
function gRow(t, r) {
  const o = {};
  G_COLS[t].forEach((c, i) => {
    let v = r[i];
    if (v === '' || v === null || v === undefined) return;
    if (G_JSON[c]) { try { v = JSON.parse(v); } catch (e) { v = {}; } }
    else if (G_NUM[c]) v = Number(v) || 0;
    else if (G_BOOL[c]) v = v === true || v === 'TRUE' || v === 'true' || v === 1 || v === '1';
    else v = String(v);
    o[c] = v;
  });
  return o;
}
const gVals = (t, row) => G_COLS[t].map(c => { const v = row[c]; return v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); });
async function gFind() {
  const q = encodeURIComponent("appProperties has { key='dayplanner' and value='1' } and trashed=false");
  const j = await gFetch(GDR + 'files?q=' + q + '&fields=files(id,name)&orderBy=createdTime&spaces=drive&pageSize=5');
  return j.files && j.files[0] ? j.files[0].id : '';
}
async function gCreate() {
  const f = await gFetch(GDR + 'files?fields=id', {method: 'POST', body: JSON.stringify({name: 'Day planner data', mimeType: 'application/vnd.google-apps.spreadsheet', appProperties: {dayplanner: '1'}, description: 'Your Day planner saves here. Keep this file to keep your planner.'})});
  const id = f.id, meta = await gFetch(GSH + id + '?fields=sheets.properties');
  const first = meta.sheets[0].properties.sheetId, names = [...TB, 'settings'];
  await gFetch(GSH + id + ':batchUpdate', {method: 'POST', body: JSON.stringify({requests: names.map((n, i) => i === 0
    ? {updateSheetProperties: {properties: {sheetId: first, title: n, gridProperties: {frozenRowCount: 1}}, fields: 'title,gridProperties.frozenRowCount'}}
    : {addSheet: {properties: {title: n, gridProperties: {frozenRowCount: 1}}}})})});
  await gFetch(GSH + id + '/values:batchUpdate', {method: 'POST', body: JSON.stringify({valueInputOption: 'RAW', data: names.map(n => ({range: n + '!A1', values: [n === 'settings' ? ['key', 'value'] : G_COLS[n]]}))})});
  return id;
}
async function gRead(names) {
  const q = names.map(n => 'ranges=' + encodeURIComponent(n === 'settings' ? 'settings!A1:B' : n + '!A1:' + gCol(G_COLS[n].length))).join('&');
  const j = await gFetch(GSH + cfg.sheet + '/values:batchGet?' + q + '&valueRenderOption=UNFORMATTED_VALUE');
  const o = {}; names.forEach((n, i) => o[n] = ((j.valueRanges || [])[i] || {}).values || []); return o;
}
function gSettingsOf(rows) { const r = rows.findIndex((x, i) => i > 0 && x[0] === 'settings'); let v = {}; if (r > 0) { try { v = JSON.parse(rows[r][1] || '{}'); } catch (e) {} } return {r: r > 0 ? r + 1 : 0, v}; }
async function gPull() {
  const raw = await gRead([...TB, 'settings']), data = {events: [], ai: {}};
  const fix = TB.filter(t => (raw[t][0] || []).length < G_COLS[t].length).map(t => ({range: t + '!A1', values: [G_COLS[t]]}));
  if (fix.length) await gFetch(GSH + cfg.sheet + '/values:batchUpdate', {method: 'POST', body: JSON.stringify({valueInputOption: 'RAW', data: fix})});
  TB.forEach(t => data[t] = raw[t].slice(1).filter(r => r[0]).map(r => gRow(t, r)));
  data.settings = gSettingsOf(raw.settings).v;
  return data;
}
// Same rules as the Apps Script: the newer edit of a row wins; settings are merged.
async function gPush(ops) {
  ops = ops.filter(o => o && o.row);
  const names = [...new Set(ops.map(o => o.t))].filter(t => t === 'settings' || G_COLS[t]);
  if (!names.length) return [];
  const raw = await gRead(names), res = [], upd = [], app = {};
  const idx = {}; names.filter(t => t !== 'settings').forEach(t => { idx[t] = {}; raw[t].forEach((r, i) => { if (i > 0 && r[0]) idx[t][r[0]] = {r: i + 1, obj: gRow(t, r)}; }); });
  ops.forEach(op => {
    if (op.t === 'settings') {
      const s = gSettingsOf(raw.settings), merged = {...s.v, ...op.row}, cell = [['settings', JSON.stringify(merged)]];
      if (s.r) upd.push({range: 'settings!A' + s.r + ':B' + s.r, values: cell}); else (app.settings = app.settings || []).push(cell[0]);
      res.push({t: 'settings', row: merged}); return;
    }
    if (!G_COLS[op.t] || !op.row.id) return;
    const ex = idx[op.t][op.row.id];
    if (ex && (+ex.obj.updated || 0) > (+op.row.updated || 0)) { res.push({t: op.t, row: ex.obj}); return; }
    const row = {...op.row, cal: '', calSig: ''}, vals = gVals(op.t, row);
    if (ex) upd.push({range: op.t + '!A' + ex.r + ':' + gCol(vals.length) + ex.r, values: [vals]});
    else (app[op.t] = app[op.t] || []).push(vals);
    res.push({t: op.t, row});
  });
  if (upd.length) await gFetch(GSH + cfg.sheet + '/values:batchUpdate', {method: 'POST', body: JSON.stringify({valueInputOption: 'RAW', data: upd})});
  for (const t of Object.keys(app)) await gFetch(GSH + cfg.sheet + '/values/' + encodeURIComponent(t + '!A1') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', {method: 'POST', body: JSON.stringify({values: app[t]})});
  return res;
}
async function gBillsFolder() {
  if (cfg.bills) return cfg.bills;
  const q = encodeURIComponent("appProperties has { key='dayplannerbills' and value='1' } and trashed=false");
  let id = (((await gFetch(GDR + 'files?q=' + q + '&fields=files(id)&spaces=drive&pageSize=1')).files || [])[0] || {}).id;
  if (!id) id = (await gFetch(GDR + 'files?fields=id', {method: 'POST', body: JSON.stringify({name: 'Day planner bills', mimeType: 'application/vnd.google-apps.folder', appProperties: {dayplannerbills: '1'}})})).id;
  cfg.bills = id; LS.set('dp.cfg', cfg); return id;
}
async function gUpload(blob, name) {
  const fd = new FormData();
  fd.append('metadata', new Blob([JSON.stringify({name, parents: [await gBillsFolder()]})], {type: 'application/json'}));
  fd.append('file', blob, name);
  return (await gFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {method: 'POST', body: fd})).id;
}
async function gApi(body) {
  if (body.action === 'ping') return {ok: true};
  if (body.action === 'pull') return {ok: true, data: await gPull()};
  if (body.action === 'push') return {ok: true, rows: await gPush(body.ops || [])};
  throw new Error('This needs the Apps Script version of the planner. The built-in assistant still works.');
}
// Sign in, then find this person's planner sheet in their Drive, or make one.
async function gStart() {
  const msg = $('#gstat'); const say = (t, c) => { if (msg) { msg.className = 'msg' + (c ? ' ' + c : ''); msg.textContent = t; } };
  try {
    say('Opening Google…');
    await gAsk(isG() ? '' : 'select_account');
    say('Finding your planner in Google Drive…');
    let email = ''; try { email = ((await gFetch(GDR + 'about?fields=user(emailAddress)')).user || {}).emailAddress || ''; } catch (e) {}
    let id = await gFind(); const found = !!id;
    if (!id) { say('Making “Day planner data” in your Google Drive…'); id = await gCreate(); }
    const wasDemo = cfg && cfg.demo, wasOther = cfg && !cfg.demo && !cfg.g;
    if (wasDemo) { S = {settings: {}, events: [], ai: {}}; TB.forEach(k => S[k] = {}); out = {}; focusB = null; LS.set('dp.focus', null); }
    else if (!found || !wasOther) { // bring along anything already on this device
      TB.forEach(t => Object.values(S[t]).forEach(r => { if (r && r.id && !out[t + '|' + r.id]) out[t + '|' + r.id] = {t, row: r}; }));
      if (Object.keys(S.settings || {}).length && !out['settings|main']) out['settings|main'] = {t: 'settings', row: S.settings};
    }
    cfg = {g: 1, sheet: id, email}; LS.set('dp.cfg', cfg); LS.set('dp.seen', 1); syncErr = ''; persist();
    $('#welcome').hidden = true;
    say('Signed in. Loading…', 'ok');
    await sync(); render();
    toast(found ? 'Welcome back. Your planner is loaded from Google Drive' : 'You\'re in. Your planner saves to “Day planner data” in your Google Drive');
  } catch (e) { say(e.message || 'Sign-in did not finish', 'err'); toast(e.message || 'Sign-in did not finish'); }
}
async function gReconnect() {
  try { await gAsk(''); syncErr = ''; await sync(); render(); toast('Reconnected to Google'); }
  catch (e) { toast(e.message || 'Could not reconnect'); }
}

/* ================= sync ================= */
let syncing = false, syncT = 0, lastSync = LS.get('dp.last', 0), syncErr = '';
function queueSync() { clearTimeout(syncT); syncT = setTimeout(sync, 900); status(); }
async function api(body, c = cfg) {
  if (c && c.g) return gApi(body);
  const r = await fetch(c.url, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify({...body, key: c.key})});
  let j; try { j = await r.json(); } catch (e) { throw new Error('The script did not answer. Check the Web app URL and that access is "Anyone".'); }
  if (!j.ok) throw new Error(j.error || 'Request failed');
  return j;
}
function merge(data) {
  if (!data) return;
  TB.forEach(t => (data[t] || []).forEach(r => {
    if (!r || !r.id || out[t + '|' + r.id]) return;
    const l = S[t][r.id];
    if (!l || (+r.updated || 0) >= (+l.updated || 0)) S[t][r.id] = r;
  }));
  if (data.settings && !out['settings|main'] && Object.keys(data.settings).length) S.settings = data.settings;
  S.events = data.events || [];
  S.ai = data.ai || {};
}
async function sync() {
  if (!cfg || cfg.demo || syncing) { status(); return; }
  if (!navigator.onLine) { status(); return; }
  syncing = true; status();
  try {
    const sent = {...out}, ops = Object.values(sent);
    for (let i = 0; i < ops.length; i += 60) {
      const j = await api({action: 'push', ops: ops.slice(i, i + 60)});
      (j.rows || []).forEach(({t, row}) => {
        if (t === 'settings' || !S[t]) return;
        const l = S[t][row.id];
        if (!l || (+l.updated || 0) <= (+row.updated || 0)) S[t][row.id] = row;
        else { l.cal = row.cal; l.calSig = row.calSig; }
      });
    }
    Object.keys(sent).forEach(k => { if (out[k] === sent[k]) delete out[k]; });
    const j = await api({action: 'pull'});
    merge(j.data);
    lastSync = Date.now(); LS.set('dp.last', lastSync); syncErr = '';
    genRecurring();
    persist(); render();
  } catch (e) { syncErr = e.message || 'Sync failed'; if (e.auth) render(); }
  syncing = false; status();
}
const ago = t => { const s = Math.round((Date.now() - t) / 1000); return s < 45 ? 'just now' : s < 3600 ? Math.round(s / 60) + 'm ago' : Math.round(s / 3600) + 'h ago'; };
function status() {
  const p = $('#sync'), sp = p.querySelector('span'), pend = Object.keys(out).length;
  p.className = 'pill';
  if (cfg && cfg.demo) { p.classList.add('demo'); sp.textContent = 'Sample data'; }
  else if (!cfg) sp.textContent = 'Not connected';
  else if (syncing) { p.classList.add('busy'); sp.textContent = 'Syncing'; }
  else if (!navigator.onLine) { p.classList.add('busy'); sp.textContent = 'Offline' + (pend ? ' · ' + pend + ' to sync' : ''); }
  else if (isG() && gNeed) { p.classList.add('err'); sp.textContent = 'Reconnect Google'; }
  else if (syncErr) { p.classList.add('err'); sp.textContent = 'Sync problem'; }
  else if (pend) { p.classList.add('busy'); sp.textContent = pend + ' to sync'; }
  else { p.classList.add('ok'); sp.textContent = lastSync ? 'Synced ' + ago(lastSync) : 'Connected'; }
  p.title = syncErr || '';
  const cs = $('#cstat');
  cs.className = 'msg' + (cfg && !cfg.demo ? (syncErr ? ' err' : ' ok') : '');
  cs.textContent = !cfg ? 'Not connected. Your entries stay on this device until you connect.' : cfg.demo ? 'Showing sample data. Tap Start with Google to begin for real; the samples are removed.' : syncErr ? 'Connected, but the last sync failed: ' + syncErr : 'Connected to your Google Sheet. ' + (lastSync ? 'Last synced ' + ago(lastSync) + '.' : '');
  if (isG()) cs.innerHTML = syncErr ? esc(syncErr) : `Saving to <b>Day planner data</b> in the Google Drive of <b>${esc(cfg.email || 'your account')}</b>.${lastSync ? ' Last synced ' + ago(lastSync) + '.' : ''}`;
  const gc = $('#gconn'); if (gc) { gc.hidden = !isG(); $('#gstartbox').hidden = isG(); $('#gopen').href = isG() ? 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(cfg.sheet) + '/edit' : '#'; $('#greauth').hidden = !(isG() && gNeed); }
  const adv = $('#advconn'); if (adv && cfg && !cfg.demo && !cfg.g) adv.open = true;
}

/* ================= toast ================= */
let toastT = 0, undoFn = null;
function toast(msg, undo) {
  $('#tmsg').textContent = msg; undoFn = undo || null; $('#tundo').hidden = !undo;
  $('#toast').classList.add('on'); clearTimeout(toastT);
  toastT = setTimeout(() => $('#toast').classList.remove('on'), undo ? 6000 : 2600);
}
$('#tundo').onclick = () => { if (undoFn) undoFn(); undoFn = null; $('#toast').classList.remove('on'); };

/* ================= task actions ================= */
function toggle(id, d) {
  const t = S.tasks[id]; if (!t) return;
  d = d || t.date || today();
  const k = dkey(t, d), before = JSON.stringify(t.log || {});
  if (t.run) stopRun(id, true);
  const log = {...(S.tasks[id].log || {})}, cur = {...(log[k] || {})};
  cur.d = cur.d ? 0 : 1; log[k] = cur;
  put('tasks', {...S.tasks[id], log});
  
  toast(cur.d ? 'Done. Nice work.' : 'Marked as not done', () => put('tasks', {...S.tasks[id], log: JSON.parse(before)}));
}
function startRun(id) {
  const r = running(); if (r && r.id !== id) stopRun(r.id, true);
  put('tasks', {...S.tasks[id], run: Date.now(), runDate: today()});
  toast('Timer started');
}
function stopRun(id, quiet) {
  const t = S.tasks[id]; if (!t || !t.run) return;
  const m = Math.max(1, Math.round((Date.now() - t.run) / 60000)), d = t.runDate || today();
  const log = {...(t.log || {})}; log[d] = {...(log[d] || {}), a: (+(log[d] || {}).a || 0) + m};
  put('tasks', {...t, run: 0, runDate: '', log}, quiet);
  if (!quiet) toast('Logged ' + fmtH(m));
}
function delTask(id) {
  const t = S.tasks[id]; if (!t) return;
  put('tasks', {...t, del: true, run: 0});
  closeModal();
  toast('Task deleted', () => put('tasks', {...S.tasks[id], del: false}));
}
function moveTo(id, d) {
  const t = S.tasks[id]; if (!t) return;
  if (t.repeat) { toast('Repeating tasks keep their pattern. Edit the task to change it.'); return; }
  const prev = t.date;
  put('tasks', {...t, date: d});
  toast('Moved to ' + relDay(d), () => put('tasks', {...S.tasks[id], date: prev}));
}

/* ================= quick add ================= */
function matchWs(k) {
  k = String(k || '').toLowerCase().replace(/\s+/g, '');
  if (!k) return null;
  return wsList().find(w => w.id.toLowerCase() === k || w.name.toLowerCase().replace(/\s+/g, '').startsWith(k) || w.name.toLowerCase().split(' ').some(p => p.length > 2 && p.startsWith(k)));
}
// Finds a workstream named in plain words ("for Ahmedabad Bedsheet House", "WBIZ", "bedsheet house", "ABH").
function wsInText(s) {
  const toks = String(s).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const low = ' ' + toks.join(' ') + ' ';
  const hits = [];
  const add = (w, f) => { const at = low.indexOf(' ' + f + ' '); if (f.length >= 3 && at >= 0) hits.push({w, f, pref: /\s(for|of)$/.test(low.slice(0, at))}); };
  wsList().forEach(w => {
    const words = w.name.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    add(w, words.join(' '));
    if (words.length >= 3) { add(w, words.slice(-2).join(' ')); add(w, words.map(x => x[0]).join('')); }
    // A short capitalised name like "MVN" also matches its full form, e.g. "Mahapragya Vidya Niketan".
    if (/^[A-Z]{2,5}$/.test(w.name.trim())) {
      const ini = w.name.trim().toLowerCase(), n = ini.length;
      for (let k = 0; k + n <= toks.length; k++) {
        const run = toks.slice(k, k + n);
        if (run.every(x => x.length > 1 && /^[a-z]/.test(x)) && run.map(x => x[0]).join('') === ini) add(w, run.join(' '));
      }
    }
  });
  hits.sort((a, b) => (b.pref - a.pref) || (b.f.length - a.f.length));
  return hits[0] || null;
}
function parseQuick(s) {
  s = understand(s);
  const st = set();
  const t = {id: uid(), title: s, ws: st.defWs, kind: 'other', date: view === 'today' ? curDay : today(), time: '', dur: 30, repeat: '', remind: true, notes: '', log: {}, created: Date.now()};
  let x = ' ' + s + ' ';
  const cut = m => { x = x.replace(m, ' '); };
  let m = x.match(/\s(?:at\s)?(\d{1,2})(?::(\d{2}))?\s?(am|pm)(?=\s)/i) || x.match(/\s(?:at\s)?(\d{1,2}):(\d{2})(?=\s)/);
  if (m) { let h = +m[1]; const mm = +(m[2] || 0); if (m[3]) { const p = m[3].toLowerCase(); if (p === 'pm' && h < 12) h += 12; if (p === 'am' && h === 12) h = 0; } if (h < 24 && mm < 60) { t.time = pad(h) + ':' + pad(mm); cut(m[0]); } }
  m = x.match(/\s(?:for\s)?(\d+(?:\.\d+)?)\s?(hours?|hrs?|h|minutes?|mins?|m)(?=\s)/i);
  if (m) { const n = parseFloat(m[1]); t.dur = Math.max(5, Math.round(/^h/i.test(m[2]) ? n * 60 : n)); t.durSet = true; cut(m[0]); }
  if ((m = x.match(/\s(every\s?day|daily|every night|every morning)(?=\s)/i))) { t.repeat = 'daily'; cut(m[0]); }
  else if ((m = x.match(/\s(weekdays|mon-fri)(?=\s)/i))) { t.repeat = 'weekdays'; cut(m[0]); }
  else if ((m = x.match(/\s(weekly|every\s?week)(?=\s)/i))) { t.repeat = 'weekly'; cut(m[0]); }
  else if ((m = x.match(/\s(monthly|every\s?month)(?=\s)/i))) { t.repeat = 'monthly'; cut(m[0]); }
  if ((m = x.match(/\stomorrow(?=\s)/i))) { t.date = addD(today(), 1); t.dateSet = true; cut(m[0]); }
  else if ((m = x.match(/\s(today|tonight)(?=\s)/i))) { t.date = today(); t.dateSet = true; cut(m[0]); }
  else if ((m = x.match(/\s(anytime|someday)(?=\s)/i))) { t.date = ''; t.dateSet = true; cut(m[0]); }
  else if ((m = x.match(/\s(?:on\s|next\s)?(sun|mon|tue|wed|thu|fri|sat)(?:day|nday|sday|nesday|rsday|rs|urday|s|\.)?(?=\s)/i))) {
    const want = ['sun','mon','tue','wed','thu','fri','sat'].indexOf(m[1].toLowerCase());
    let d = addD(today(), 1); while (dow(d) !== want) d = addD(d, 1); t.date = d; t.dateSet = true; cut(m[0]);
  }
  if ((m = x.match(/\s#(\S+)(?=\s)/))) { const w = matchWs(m[1]); if (w) { t.ws = w.id; t.wsSet = true; cut(m[0]); } }
  if (!t.wsSet) { const hit = wsInText(x); if (hit) { t.ws = hit.w.id; t.wsSet = true; const re = new RegExp('\\s(?:for|in|under|to|on)\\s+(?:the\\s+)?' + hit.f.split(' ').join('\\s+') + '\\s*$', 'i'); x = x.replace(re, ' '); } }
  if (/\b(call|meet|meeting)\b/i.test(x)) t.kind = 'call';
  else if (/\bfollow[\s-]?up\b/i.test(x)) t.kind = 'follow';
  if (/\bnight\b/i.test(s) && !t.time) t.time = '21:00';
  t.title = x.trim().replace(/\s+/g, ' ') || s.trim();
  t.title = t.title.charAt(0).toUpperCase() + t.title.slice(1);
  if (t.repeat && !t.date) t.date = today();
  { const pod = t.title.match(/\b(morning|afternoon|evening|tonight)\b/i);
    if (pod) {
      if (!t.time) { const w = {morning: [9, 12], afternoon: [14, 17], evening: [18, 21], tonight: [20, 23]}[pod[1].toLowerCase()]; const sl = findSlot({date: t.date || today(), dur: t.dur, ws: t.ws, after: w[0] * 60, before: w[1] * 60, plain: true}); if (sl && sl.date === (t.date || today())) t.time = sl.time; else t.time = hm(w[0] * 60); }
      if (/\b(tomorrow|today|tonight)\b/i.test(t.title) === false && !/^(morning|evening|afternoon) (routine|walk|run|review|meeting|call|prayer|yoga)/i.test(t.title.trim())) { t.title = t.title.replace(pod[0], ' ').replace(/\s+/g, ' ').trim(); t.title = t.title.charAt(0).toUpperCase() + t.title.slice(1); }
    }
  }
  t.title = t.title.replace(/^(.+?)\s+(jana|jaana|jaana hai|jana hai)$/i, (_, x) => 'Go to ' + x.toLowerCase());
  if (!t.durSet) { const L = learnedDur(t.ws, t.title); if (L) { t.dur = L; t.durLearned = true; } }
  return t;
}
$('#qa').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#qa-in').value.trim(); if (!v) return;
  const t = parseQuick(v);
  put('tasks', t);
  $('#qa-in').value = '';
  toast('Added' + (t.date ? ' for ' + relDay(t.date) : ' to Anytime') + (t.time ? ' at ' + fmtT(t.time) : ''), () => put('tasks', {...S.tasks[t.id], del: true}));
});

/* ================= modal ================= */
let modalLock = false, modalOnClose = null;
function openModal(html, opt = {}) { modalLock = !!opt.lock; modalOnClose = opt.onClose || null; $('#modal').innerHTML = html; $('#ov').hidden = false; const f = $('#modal input:not([type=hidden]),#modal select'); if (f && !opt.nofocus) setTimeout(() => f.focus(), 30); }
function closeModal() { modalLock = false; modalOnClose = null; $('#ov').hidden = true; $('#modal').innerHTML = ''; }
function dismissModal() { if (modalLock) return; const f = modalOnClose; closeModal(); if (f) f(); }
$('#ov').addEventListener('click', e => { if (e.target.id === 'ov') dismissModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#ov').hidden) dismissModal(); else if (!$('#chat').hidden) closeChat(); } });

function editor(id, preIn = {}) {
  const st = set(), {onDay, ...p0} = preIn;
  const t = id ? {...S.tasks[id]} : {id: uid(), title: '', ws: st.defWs, kind: 'deep', date: curDay, time: '', dur: 30, repeat: '', remind: true, notes: '', log: {}, created: Date.now(), ...p0};
  const durs = [15, 30, 45, 60, 90, 120, 180, 240]; if (!durs.includes(+t.dur)) durs.push(+t.dur); durs.sort((a, b) => a - b);
  const ad = t.date ? (t.repeat ? (onDay || today()) : t.date) : today();
  openModal(`<form class="ef" id="ef"><h2>${id ? 'Edit task' : 'New task'}</h2>
    <label class="f">Task<input type="text" id="e-title" required value="${esc(t.title)}" placeholder="What needs doing?"></label>
    <div class="g2"><label class="f">Workstream<select id="e-ws">${wsList().map(w => `<option value="${esc(w.id)}"${w.id === t.ws ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select></label>
    <label class="f">Type<select id="e-kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${k === t.kind ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <div class="g3"><label class="f">Date<input type="date" id="e-date" value="${esc(t.date)}"></label><label class="f">Start<input type="time" id="e-time" step="300" value="${esc(t.time)}"></label>
    <label class="f">Length<select id="e-dur">${durs.map(m => `<option value="${m}"${m === +t.dur ? ' selected' : ''}>${fmtH(m)}</option>`).join('')}</select></label></div>
    <div class="row" style="margin:0"><button type="button" class="btn ghost sm" id="e-slot">${I.spark} Find a free slot</button><span class="msg" id="e-slotmsg">No date puts it in Anytime. No start time keeps it off the timeline.</span></div>
    <label class="f">Repeat<select id="e-rep">${Object.entries(REP).map(([k, v]) => `<option value="${k}"${k === (t.repeat || '') ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="chk"><input type="checkbox" id="e-rem"${t.remind ? ' checked' : ''}> Phone reminder through Google Calendar</label>
    <label class="f">Notes<textarea id="e-notes" rows="3">${esc(t.notes)}</textarea></label>
    ${id ? `<label class="f">Time tracked on ${relDay(ad)} (minutes)<input type="number" id="e-act" min="0" inputmode="numeric" value="${Math.round(actual(t, ad))}"></label>` : ''}
    <div class="row end">${id ? `<button type="button" class="btn ghost danger" data-del="${esc(t.id)}">${I.trash} Delete</button>` : ''}<span class="sp"></span><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">Save</button></div></form>`);
  $('#e-slot').onclick = () => {
    const sl = findSlot({date: $('#e-date').value || today(), days: $('#e-date').value ? 1 : 14, dur: +$('#e-dur').value, ws: $('#e-ws').value, exclude: t.id});
    if (sl) { $('#e-date').value = sl.date; $('#e-time').value = sl.time; $('#e-slotmsg').textContent = 'Free: ' + relDay(sl.date) + ' ' + fmtT(sl.time) + (inWsBlock(sl, $('#e-ws').value) ? ', inside its routine block' : ''); }
    else $('#e-slotmsg').textContent = 'No free slot found that day. Try another date.';
  };
  $('#ef').onsubmit = e => {
    e.preventDefault();
    const n = {...t, title: $('#e-title').value.trim(), ws: $('#e-ws').value, kind: $('#e-kind').value, date: $('#e-date').value, time: $('#e-time').value, dur: +$('#e-dur').value, repeat: $('#e-rep').value, remind: $('#e-rem').checked, notes: $('#e-notes').value};
    if (!n.title) return;
    if (n.repeat && !n.date) n.date = today();
    if (id && $('#e-act')) { const a = Math.max(0, +$('#e-act').value || 0); if (a !== Math.round(actual(t, ad))) { n.log = {...(n.log || {})}; n.log[ad] = {...(n.log[ad] || {}), a}; } }
    put('tasks', n); closeModal(); toast(id ? 'Saved' : 'Added');
  };
}

/* ================= check-ins ================= */
function ansBtns(b, d, sm = true) {
  const a = `data-b="${esc(b.id)}" data-d="${d}"`;
  return `<button class="btn ${sm ? 'sm' : ''}" data-ans="kept" ${a}>${I.check} Kept</button><button class="btn ghost ${sm ? 'sm' : ''}" data-ans="partly" ${a}>Partly</button><button class="btn ghost danger ${sm ? 'sm' : ''}" data-ans="skipped" ${a}>Skipped</button>`;
}
function answer(id, d, s) {
  const lv = level(), b = S.blocks[id]; if (!b) return;
  const needR = s === 'skipped' ? lv !== 'gentle' : s === 'partly' ? lv === 'strict' : false;
  if (needR) return reasonPick(b, d, s);
  logBlock(id, d, s, '');
  afterAnswer(s);
}
function afterAnswer(s) {
  if (focusB && S.days[focusB.d] && dayLog(focusB.d)[focusB.id] && dayLog(focusB.d)[focusB.id].s !== 'on') closeFocus();
  closeModal(); render();
  if (s) toast(s === 'kept' ? 'Kept. Streak safe.' : s === 'partly' ? 'Logged as partly kept' : 'Logged as skipped');
  setTimeout(maybeCheckin, 400);
}
function reasonPick(b, d, s, cb) {
  const lock = level() === 'strict';
  openModal(`<h2>${s === 'skipped' ? 'Why are you skipping' : s === 'partly' ? 'What got in the way of' : 'Why are you ending'} ${esc(b.name)}?</h2>
    <p class="meta">${relDay(d)} · ${fmtT(b.start)} to ${fmtT(b.end)}. This shows up in your reports, so be honest with yourself.</p>
    <div class="pre" id="rsn-pre">${REASONS.map(r => `<button type="button" data-rsn="${esc(r)}">${esc(r)}</button>`).join('')}</div>
    <label class="f" style="margin-top:12px">In your words<input type="text" id="rsn-in" placeholder="Reason"></label>
    <div class="row end">${lock ? '' : '<button class="btn ghost" data-close>Cancel</button>'}<button class="btn" id="rsn-ok">Save</button></div>`, {lock});
  $('#rsn-pre').onclick = e => { const x = e.target.closest('[data-rsn]'); if (!x) return; $('#rsn-in').value = x.dataset.rsn; $$('#rsn-pre button').forEach(y => y.classList.toggle('on', y === x)); };
  $('#rsn-ok').onclick = () => {
    const r = $('#rsn-in').value.trim();
    if (!r) { $('#rsn-in').focus(); $('#rsn-in').placeholder = 'A reason is needed at this level'; return; }
    logBlock(b.id, d, s, r);
    if (cb) cb(); afterAnswer(s);
  };
}
function pauseModal() {
  openModal(`<h2>Pause the routine</h2><p class="meta">Paused days don't ask for check-ins, don't send block alerts and don't break your streak.</p>
    <div class="pre" id="pz-pre">${['Travelling', 'At an event', 'Unwell', 'Day off', 'Family'].map(r => `<button type="button" data-pz="${r}">${r}</button>`).join('')}</div>
    <div class="g2" style="margin-top:12px"><label class="f">Reason<input type="text" id="pz-r" value="Travelling"></label><label class="f">Until (inclusive)<input type="date" id="pz-u" value="${today()}" min="${today()}"></label></div>
    <div class="row end"><button class="btn ghost" data-close>Cancel</button><button class="btn" id="pz-ok">${I.pause} Pause</button></div>`, {nofocus: true});
  $('#pz-pre').onclick = e => { const x = e.target.closest('[data-pz]'); if (x) $('#pz-r').value = x.dataset.pz; };
  $('#pz-ok').onclick = () => setPause($('#pz-u').value || today(), $('#pz-r').value.trim() || 'Paused');
}
let checkGate = 0;
function maybeCheckin() {
  if (!$('#ov').hidden || !$('#welcome').hidden || focusB || Date.now() < checkGate) return;
  const lv = level(); if (lv === 'gentle' || !blocks().length) return;
  const P = pending();
  if (P.length && (lv === 'strict' || Date.now() > LS.get('dp.later', 0))) return checkinModal(P);
  const d = today(); if (paused(d)) return;
  const cur = dayBlocks(d).find(b => bState(b, d) === 'now');
  if (!cur) return;
  const k = d + cur.id, snz = LS.get('dp.snz', {}), ack = LS.get('dp.ack', {});
  if (snz[k] > Date.now() || (lv === 'firm' && ack[k])) return;
  startModal(cur);
}
function checkinModal(P) {
  const strict = level() === 'strict';
  openModal(`<h2>Check-in: did you follow your routine?</h2><p class="meta">${strict ? 'Strict mode: answer each one to continue.' : 'Answer now, or put it off for 30 minutes.'}</p>
    <div class="ci">${P.map(({b, d}) => `<div class="cirow" style="--c:${esc(wsOf(b.ws).c)}"><div><b><i class="dot"></i>${esc(b.name)}</b><small>${relDay(d)} · ${fmtT(b.start)} to ${fmtT(b.end)}${clNote(b, d)}</small></div><div class="row">${isPlanBlock(b) && d === today() ? `<button class="btn sm" data-plan="${addD(d, 1)}">Plan tomorrow now</button>` : ''}${ansBtns(b, d)}</div></div>`).join('')}</div>
    <div class="row"><button class="linkb" data-pausemod>Travelling or at an event? Pause the routine</button><span class="sp"></span>${strict ? '' : '<button class="btn ghost" data-later>Later</button>'}</div>`, {lock: strict, nofocus: true, onClose: () => LS.set('dp.later', Date.now() + 30 * 60000)});
}
function clNote(b, d) { const n = items(b).length; return n ? ` · checklist ${items(b).filter(it => itemDone(b, d, it)).length} of ${n} done` : ''; }
function clChips(b, d) { return items(b).length ? `<div class="cl">${items(b).map(it => `<button type="button" class="${itemDone(b, d, it) ? 'on' : ''}" data-item="${esc(b.id)}" data-it="${esc(it)}" data-d="${d}">${I.check}${esc(it)}</button>`).join('')}</div>` : ''; }
function startModal(b) {
  const strict = level() === 'strict', d = today(), left = mins(b.end) - nowMin(), k = d + b.id, snz = LS.get('dp.snz', {});
  const T = blockTasks(b, d).slice(0, 4), pl = isPlanBlock(b);
  openModal(`<span class="lbl live">Block in progress</span><h2 style="margin-top:6px">${esc(b.name)} · ${fmtT(b.start)} to ${fmtT(b.end)}</h2>
    <p class="meta">${fmtH(left)} left in this block.${pl ? ' Time to plan tomorrow: it takes about five minutes.' : items(b).length ? ' Tick each item as you do it.' : T.length ? ' Up for it: ' + T.map(t => esc(t.title)).join(', ') + '.' : ''}</p>
    ${clChips(b, d)}
    <div class="row">${pl ? `<button class="btn" data-plan="${addD(d, 1)}">${I.week} Plan tomorrow</button>` : `<button class="btn" data-focus="${esc(b.id)}" data-d="${d}">${I.focus} Start focus</button>`}${strict ? '' : `<button class="btn ghost" data-onit="${esc(b.id)}">I'm on it</button>`}${snz[k] ? '' : `<button class="btn ghost" data-snooze="${esc(b.id)}">Snooze 10 min</button>`}<button class="btn ghost danger" data-ans="skipped" data-b="${esc(b.id)}" data-d="${d}">Skip</button></div>
    <div class="row" style="margin-top:4px"><button class="linkb" data-pausemod>Travelling or at an event? Pause the routine</button></div>`, {lock: strict, nofocus: true, onClose: () => { const ack = LS.get('dp.ack', {}); ack[k] = 1; LS.set('dp.ack', ack); }});
}
function blockTasks(b, d) {
  return live().filter(t => (!b.ws || t.ws === b.ws) && ((occurs(t, d) && !isDone(t, d)) || (!t.date && !isDone(t, d)))).sort(byTime);
}

/* ================= focus mode ================= */
let focusB = LS.get('dp.focus', null);
function openFocus(id, d) {
  const b = S.blocks[id]; if (!b) return;
  focusB = {id, d}; LS.set('dp.focus', focusB);
  const L = dayLog(d)[id]; if (!L || !L.s) logBlock(id, d, 'on', '', true);
  closeModal(); $('#focus').hidden = false; closeChat(); renderFocus(); render();
}
function closeFocus() { focusB = null; LS.set('dp.focus', null); $('#focus').hidden = true; }
function focusLeft() { const b = focusB && S.blocks[focusB.id]; if (!b) return 0; return focusB.d === today() ? (mins(b.end) * 60 - (nowMin() * 60 + NOW().getSeconds())) * 1000 : 0; }
function renderFocus() {
  if (!focusB) { $('#focus').hidden = true; return; }
  const b = S.blocks[focusB.id], d = focusB.d;
  if (!b) { closeFocus(); return; }
  const L = dayLog(d)[b.id]; if (L && L.s && L.s !== 'on') { closeFocus(); return; }
  const w = wsOf(b.ws), left = focusLeft(), total = (mins(b.end) - mins(b.start)) * 60000, ended = left <= 0;
  const T = blockTasks(b, d).slice(0, 12), C = 2 * Math.PI * 80;
  $('#focus').style.setProperty('--c', w.c);
  $('#focus').innerHTML = `<div class="fx"><div class="fxh"><span class="lbl live">Focus · ${fmtT(b.start)} to ${fmtT(b.end)}</span><div class="row" style="margin:0;gap:6px"><button class="btn ghost sm" data-fplan>Plan the day</button><button class="btn ghost sm" data-fmin>Minimize</button></div></div>
    <h2>${esc(b.name)}</h2>
    ${ended ? `<div class="card"><h2 style="font-size:22px;margin-bottom:8px">Block done. Did you keep it?</h2><div class="row">${ansBtns(b, d, false)}</div></div>` : `
    <div class="fxring"><svg class="ring" viewBox="0 0 220 220" aria-hidden="true"><circle class="tick" cx="110" cy="110" r="106"/><circle class="trk" cx="110" cy="110" r="80"/><circle id="fxr" class="main" cx="110" cy="110" r="80" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - left / total)}"/></svg><div class="orbt"><b class="n" id="fxleft">${clock(left)}</b><span>left of ${fmtH(total / 60000)}</span></div></div>
    ${items(b).length ? `<div class="card"><div class="ch"><h2>Checklist</h2><span class="meta">Tick everything and the block counts as kept</span></div>${clChips(b, d)}</div>` : ''}
    <div class="card fxtasks"><div class="ch"><h2>Work on</h2><span class="meta">${b.ws ? esc(w.name) + ' tasks for today and Anytime' : 'Today\'s tasks'}</span></div><ul class="tlist">${T.length ? T.map(t => li(t, t.date ? d : today())).join('') : '<li class="empty">No tasks tagged for this block yet. Add one with #' + esc(b.ws || 'tag') + ' in quick add.</li>'}</ul></div>
    <div class="row"><button class="btn ghost danger" data-fend>End block early</button></div>`}</div>`;
}

/* ================= plan tomorrow (guided) ================= */
let plan = null;
const planTarget = () => (NOW().getHours() < 12 && !isPlanned(today())) ? today() : addD(today(), 1);
function openPlan(d) {
  d = d || planTarget();
  const left = live().filter(t => t.date && !t.repeat && t.date < d && !isDone(t, t.date)).sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b)).map(t => t.id);
  plan = {d, step: 0, left};
  closeModal(); closeChat(); $('#plan').hidden = false; renderPlan(); $('#plan').scrollTop = 0;
}
function closePlan() { plan = null; $('#plan').hidden = true; render(); }
const workBlocks = d => dayBlocks(d).filter(b => chk(b) && !isPlanBlock(b) && !items(b).length);
function inBlockTasks(b, d) { const s = mins(b.start), e = mins(b.end); return dayTasks(d).filter(t => t.time && mins(t.time) >= s && mins(t.time) < e); }
function renderPlan() {
  if (!plan) return;
  const d = plan.d, t0 = today(), steps = ['Close the day', 'Fill your day', 'Check and finish'];
  const head = `<div class="fxh"><span class="lbl">${d === t0 ? 'Plan today' : 'Plan ' + relDay(d).toLowerCase()} · ${fmtDay(d)}</span><button class="ic" data-plx aria-label="Close the planner">${I.x}</button></div>
    <div class="seg3 plday" role="group" aria-label="Day to plan"><button type="button" class="${d === t0 ? 'on' : ''}" data-plday="${t0}">Today</button><button type="button" class="${d === addD(t0, 1) ? 'on' : ''}" data-plday="${addD(t0, 1)}">Tomorrow</button><button type="button" class="${d === addD(t0, 2) ? 'on' : ''}" data-plday="${addD(t0, 2)}">${DN[dow(addD(t0, 2))]}</button></div>
    <h2>${['What\'s left from before?', 'What will you do ' + (d === t0 ? 'today' : relDay(d).toLowerCase()) + '?', 'Does this day look right?'][plan.step]}</h2>
    <div class="pst">${steps.map((x, i) => `<button type="button" class="${i === plan.step ? 'on' : i < plan.step ? 'done' : ''}" data-pls="${i}"><b>${i < plan.step ? I.check : i + 1}</b>${x}</button>`).join('')}</div>`;
  $('#plan').innerHTML = `<div class="fx">${head}${[planStep1, planStep2, planStep3][plan.step](d)}</div>`;
}
function planStep1(d) {
  const t = today(), closing = d === addD(t, 1) ? t : null;
  let sum = '';
  if (closing) { const T = dayTasks(t), dn = T.filter(x => isDone(x, t)).length, sc = dayScore(t); sum = `<div class="kpis" style="margin:0"><div class="card kpi a"><span>Tasks done today</span><b class="n">${dn} of ${T.length}</b></div><div class="card kpi"><span>Time tracked</span><b class="n">${fmtH(tracked(t))}</b></div><div class="card kpi"><span>Routine kept</span><b class="n">${sc.due ? Math.round(sc.pct) + '%' : '–'}</b></div></div>`; }
  const P = pending().filter(x => !isPlanBlock(x.b));
  const L = plan.left.map(id => S.tasks[id]).filter(Boolean);
  const state = x => x.del ? 'drop' : !x.date ? 'any' : x.date === d ? 'move' : '';
  const undecided = L.filter(x => !state(x)).length;
  return `${sum}
    ${P.length ? `<div class="card"><div class="ch"><h2>Answer your check-ins</h2><span class="meta">So your streak and reports stay honest</span></div><div class="ci" style="margin:0">${P.map(({b, d: pd}) => `<div class="cirow" style="--c:${esc(wsOf(b.ws).c)}"><div><b><i class="dot"></i>${esc(b.name)}</b><small>${relDay(pd)} · ${fmtT(b.start)} to ${fmtT(b.end)}${clNote(b, pd)}</small></div><div class="row">${ansBtns(b, pd)}</div></div>`).join('')}</div></div>` : ''}
    <div class="card"><div class="ch"><div><h2>Unfinished tasks</h2><p class="meta">${L.length ? `Decide where each one goes. ${undecided ? undecided + ' still to decide.' : 'All decided.'}` : 'Nothing left over. Clean slate.'}</p></div>${undecided > 1 ? `<button class="btn sm" data-plall>Move all to ${relDay(d)}</button>` : ''}</div>
      ${L.length ? `<ul class="tlist" style="max-height:none">${L.map(x => { const st = state(x), w = wsOf(x.ws); return `<li class="ti${st === 'drop' ? ' done' : ''}" style="--c:${esc(w.c)}"><i class="dot"></i><div class="tt" data-edit="${esc(x.id)}"><b>${esc(x.title)}</b><small>${esc(w.name)} · from ${relDay(plan.orig && plan.orig[x.id] || x.date || '')}</small></div><div class="seg3"><button type="button" class="${st === 'move' ? 'on' : ''}" data-plmv="${esc(x.id)}" data-to="${d}">${relDay(d)}</button><button type="button" class="${st === 'any' ? 'on' : ''}" data-plmv="${esc(x.id)}" data-to="">Anytime</button><button type="button" class="${st === 'drop' ? 'on' : ''}" data-pldrop="${esc(x.id)}">Drop</button></div></li>`; }).join('')}</ul>` : ''}
    </div>
    <div class="pnav"><span></span><button class="btn" data-pls="1">Next: fill your day ${I.arrow}</button></div>`;
}
// Open tasks you could do on day d: Anytime, overdue, or on d without a time.
const planList = d => live().filter(x => !x.repeat && !(x.date === d && x.time) && (
  (!x.date && !isDone(x, today())) || x.date === d || (x.date < d && !isDone(x, x.date))));
// Puts a task on day d: its workstream's block if there is room, otherwise the first free time.
function placeTask(x, d) {
  const dur = +x.dur || 30, sl = findSlot({date: d, dur, ws: x.ws, exclude: x.id});
  if (sl && sl.date === d) {
    const b = dayBlocks(d).find(b => b.ws && b.ws === x.ws && mins(sl.time) >= mins(b.start) && mins(sl.time) < mins(b.end));
    put('tasks', {...x, date: d, time: sl.time});
    toast(`${x.title}: ${relDay(d)} ${fmtT(sl.time)}${b ? ' in ' + b.name : ''}`);
  } else {
    put('tasks', {...x, date: d, time: ''});
    toast(`${x.title} is on ${relDay(d).toLowerCase()}'s list. No free time left, so it has no time yet.`);
  }
}
function planStep2(d) {
  const L = planList(d), T = dayTasks(d).filter(x => x.time && !x.repeat), B = workBlocks(d);
  const groups = wsList().map(w => ({w, xs: L.filter(x => x.ws === w.id)})).filter(g => g.xs.length);
  const other = L.filter(x => !wsList().some(w => w.id === x.ws));
  if (other.length) groups.push({w: {id: '', name: 'Other', c: 'var(--dim)'}, xs: other});
  const tag = x => x.date && x.date < d ? ' · from ' + relDay(x.date).toLowerCase() : x.date === d ? ' · no time' : '';
  const inB = x => B.find(b => mins(x.time) >= mins(b.start) && mins(x.time) < mins(b.end));
  const planMin = T.reduce((a, x) => a + (+x.dur || 30), 0);
  return `<div class="card"><div class="ch"><div><h2>Add tasks</h2><p class="meta">Type a new task, or tap one from your list, to put it on ${relDay(d).toLowerCase()}. It goes into its workstream's routine block if there's room, otherwise into the first free time.</p></div></div>
      <form class="iform" data-plnew="1" style="margin-top:4px;flex-wrap:wrap" autocomplete="off"><input type="text" placeholder="New task, e.g. Call the printer 3pm" aria-label="New task" style="flex:1 1 220px"><select aria-label="Workstream" style="flex:0 1 180px;width:auto">${wsList().map(w => `<option value="${esc(w.id)}"${w.id === set().defWs ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select><select aria-label="Length" style="flex:0 0 96px;width:auto">${[15, 30, 45, 60, 90, 120, 180].map(m => `<option value="${m}"${m === 30 ? ' selected' : ''}>${fmtH(m)}</option>`).join('')}</select><button class="btn v sm">Add</button></form>
      ${groups.length ? '<p class="meta" style="margin:16px 0 0">From your list</p>' + groups.map(g => `<div class="f" style="margin-top:10px;--c:${esc(g.w.c)}"><span><i class="dot" style="background:${esc(g.w.c)}"></i> ${esc(g.w.name)}</span><div class="pre" style="margin-top:4px">${g.xs.map(x => `<button type="button" data-plput="${esc(x.id)}" style="--c:${esc(g.w.c)}">+ ${esc(x.title)} · ${fmtH(x.dur || 30)}${tag(x)}</button>`).join('')}</div></div>`).join('') : '<p class="meta">Your list is empty. Type a new task above.</p>'}
    </div>
    <div class="card"><div class="ch"><div><h2>${relDay(d)} so far</h2><span class="meta">${T.length} task${T.length === 1 ? '' : 's'} with a time · ${fmtH(planMin)}</span></div></div>
      ${T.length ? `<ul class="tlist" style="max-height:none">${T.map(x => { const b = inB(x); return `<li class="ti" style="--c:${esc(wsOf(x.ws).c)}"><i class="dot"></i><div class="tt" data-edit="${esc(x.id)}" data-on="${d}"><b>${esc(x.title)}</b><small>${fmtT(x.time)} · ${fmtH(x.dur || 30)} · ${esc(wsOf(x.ws).name)}${b ? ' · in ' + (b.name === wsOf(x.ws).name ? 'its block' : esc(b.name)) : ''}</small></div><button class="ic" data-plout="${esc(x.id)}" aria-label="Take ${esc(x.title)} off the timeline">${I.x}</button></li>`; }).join('')}</ul>` : '<p class="meta">Nothing yet. Tap tasks above.</p>'}
      ${B.length ? `<p class="meta" style="margin-top:12px">Routine blocks: ${B.map(b => { const s0 = mins(b.start), e0 = mins(b.end), used = T.filter(x => inB(x) === b).reduce((a, x) => a + Math.min(+x.dur || 30, e0 - mins(x.time)), 0); return `${esc(b.name)} ${fmtT(b.start)} to ${fmtT(b.end)} (${fmtH(used)} of ${fmtH(e0 - s0)} filled)`; }).join(' · ')}</p>` : ''}
    </div>
    <div class="pnav"><button class="btn ghost" data-pls="0">${I.left} Back</button><button class="btn" data-pls="2">Next: check and finish ${I.arrow}</button></div>`;
}
function planStep3(d) {
  const T = dayTasks(d), B = dayBlocks(d), E = eventsOn(d).filter(e => !e.allDay && e.start);
  const rows = [];
  B.forEach(b => rows.push({m: mins(b.start), k: 'bk', c: wsOf(b.ws).c, t: fmtT(b.start), x: b.name, s: chk(b) ? (isPlanBlock(b) ? 'Plan the next day' : 'Routine block until ' + fmtT(b.end)) : 'Break until ' + fmtT(b.end)}));
  E.forEach(e => rows.push({m: mins(e.start), k: 'ev', c: 'var(--dim)', t: fmtT(e.start), x: e.title, s: 'Calendar until ' + fmtT(e.end)}));
  T.filter(x => x.time).forEach(x => rows.push({m: mins(x.time) + .1, k: 'tk', c: wsOf(x.ws).c, t: fmtT(x.time), x: x.title, s: fmtH(x.dur || 30) + ' · ' + wsOf(x.ws).name, id: x.id}));
  rows.sort((a, b) => a.m - b.m);
  const un = T.filter(x => !x.time), warn = [];
  const timed = T.filter(x => x.time).map(x => ({x, s: mins(x.time), e: mins(x.time) + (+x.dur || 30)})).concat(E.map(e => ({x: {title: e.title}, s: mins(e.start), e: mins(e.end) || mins(e.start) + 30})));
  timed.sort((a, b) => a.s - b.s);
  for (let i = 1; i < timed.length; i++) if (timed[i].s < timed[i - 1].e) warn.push(`"${timed[i].x.title}" overlaps "${timed[i - 1].x.title}".`);
  const planMin = T.reduce((a, x) => a + (+x.dur || 30), 0), workMin = workBlocks(d).reduce((a, b) => a + mins(b.end) - mins(b.start), 0);
  if (workMin && planMin > workMin + 60) warn.push(`You've planned ${fmtH(planMin)} of tasks, but your blocks hold ${fmtH(workMin)}. Consider moving something to another day.`);
  if (!T.length) warn.push('No tasks planned yet. Go back a step to fill your blocks.');
  return `${warn.map(w => `<div class="alert">${I.alert}<span>${esc(w)}</span></div>`).join('')}
    <div class="card"><div class="ch"><h2>${relDay(d)} at a glance</h2><span class="meta">${T.length} task${T.length === 1 ? '' : 's'} · ${fmtH(planMin)}</span></div>
      <ul class="agl">${rows.map(r => `<li class="ag ${r.k}" style="--c:${esc(r.c)}"><span class="t">${r.t}</span><span class="x"${r.id ? ` data-edit="${esc(r.id)}" data-on="${d}"` : ''}>${esc(r.x)}</span><small>${esc(r.s)}</small></li>`).join('') || '<li class="empty">Nothing on the clock yet.</li>'}</ul></div>
    ${un.length ? `<div class="card"><div class="ch"><div><h2>No time set</h2><p class="meta">These are on ${relDay(d).toLowerCase()}'s list but not on the timeline.</p></div><button class="btn ghost sm" data-plauto>${I.spark} Find times for all</button></div><ul class="tlist" style="max-height:none">${un.map(x => li(x, d)).join('')}</ul></div>` : ''}
    <div class="pnav"><button class="btn ghost" data-pls="1">${I.left} Back</button><button class="btn" data-pldone>${I.check} ${relDay(d)} is planned</button></div>`;
}
function planAction(D, el) {
  const d = plan.d;
  if (D.plx !== undefined) { closePlan(); return true; }
  if (D.pls !== undefined) { plan.step = +D.pls; renderPlan(); $('#plan').scrollTop = 0; return true; }
  if (D.plmv) { const x = S.tasks[D.plmv]; plan.orig = plan.orig || {}; if (!(x.id in plan.orig)) plan.orig[x.id] = x.date; put('tasks', {...x, date: D.to, time: '', del: false}); return true; }
  if (D.pldrop) { const x = S.tasks[D.pldrop]; plan.orig = plan.orig || {}; if (!(x.id in plan.orig)) plan.orig[x.id] = x.date; put('tasks', {...x, del: !x.del}); return true; }
  if (D.plall !== undefined) { plan.orig = plan.orig || {}; plan.left.forEach(id => { const x = S.tasks[id]; if (x && !x.del && x.date && x.date < d) { if (!(id in plan.orig)) plan.orig[id] = x.date; put('tasks', {...x, date: d, time: ''}, true); } }); render(); return true; }
  if (D.plday) { const st = plan.step; openPlan(D.plday); plan.step = st; renderPlan(); return true; }
  if (D.plput) { const x = S.tasks[D.plput]; if (x) placeTask(x, d); return true; }
  if (D.plin) {
    const x = S.tasks[D.plin], b = S.blocks[D.b]; if (!x || !b) return true;
    const sl = findSlot({date: d, dur: +x.dur || 30, inBlock: b, exclude: x.id});
    if (!sl) { toast('No room left in ' + b.name + '. Take something out or shorten a task.'); return true; }
    put('tasks', {...x, date: d, time: sl.time}); return true;
  }
  if (D.plout) { const x = S.tasks[D.plout]; put('tasks', {...x, time: ''}); toast('Kept on ' + relDay(d) + ' without a time'); return true; }
  if (D.plauto !== undefined) {
    let n = 0, miss = 0;
    dayTasks(d).filter(x => !x.time && !x.repeat).forEach(x => { const sl = findSlot({date: d, dur: +x.dur || 30, ws: x.ws, exclude: x.id}); if (sl && sl.date === d) { put('tasks', {...x, time: sl.time}, true); n++; } else miss++; });
    render(); toast(n ? `Found times for ${n} task${n === 1 ? '' : 's'}` + (miss ? `, ${miss} didn't fit` : '') : 'No free time left that day'); return true;
  }
  if (D.pldone !== undefined) {
    markPlanned(d);
    if (d === addD(today(), 1)) dayBlocks(today()).filter(isPlanBlock).forEach(b => { const s = bState(b, today()); if (!['kept', 'partly', 'skipped'].includes(s)) logBlock(b.id, today(), 'kept', '', true); });
    const n = dayTasks(d).length; closePlan(); toast(`${relDay(d)} is planned: ${n} task${n === 1 ? '' : 's'}`); return true;
  }
  return false;
}

/* ================= daily quote ================= */
const QUOTES = [
  ['While we are postponing, life speeds by.', 'Seneca'],
  ['Hold every hour in your grasp.', 'Seneca'],
  ['Nothing is ours, except time.', 'Seneca'],
  ['Life is long if you know how to use it.', 'Seneca'],
  ['Begin at once to live, and count each separate day as a separate life.', 'Seneca'],
  ['When a man does not know what harbour he is making for, no wind is the right wind.', 'Seneca'],
  ['We suffer more often in imagination than in reality.', 'Seneca'],
  ['Philosophy teaches us to act, not to speak.', 'Seneca'],
  ['It is not the man who has too little, but the man who craves more, that is poor.', 'Seneca'],
  ['In the morning when thou risest unwillingly, let this thought be present: I am rising to the work of a human being.', 'Marcus Aurelius'],
  ['No longer talk at all about the kind of man that a good man ought to be, but be such.', 'Marcus Aurelius'],
  ['Do not act as if thou wert going to live ten thousand years.', 'Marcus Aurelius'],
  ['Do not disturb thyself by thinking of the whole of thy life.', 'Marcus Aurelius'],
  ['Very little indeed is necessary for living a happy life.', 'Marcus Aurelius'],
  ['First say to yourself what you would be; and then do what you have to do.', 'Epictetus'],
  ['No great thing is produced suddenly.', 'Epictetus'],
  ['It is impossible for a man to begin to learn that which he thinks that he knows.', 'Epictetus'],
  ['No man is free who is not master of himself.', 'Epictetus'],
  ['The journey of a thousand li commenced with a single step.', 'Lao Tzu'],
  ['He who overcomes others is strong; he who overcomes himself is mighty.', 'Lao Tzu'],
  ['The tree which fills the arms grew from the tiniest sprout.', 'Lao Tzu'],
  ['The superior man is modest in his speech, but exceeds in his actions.', 'Confucius'],
  ['The mechanic, who wishes to do his work well, must first sharpen his tools.', 'Confucius'],
  ['Learning without thought is labour lost; thought without learning is perilous.', 'Confucius'],
  ['To have faults and not to reform them, this, indeed, should be pronounced having faults.', 'Confucius'],
  ['All that we are is the result of what we have thought.', 'The Dhammapada'],
  ['Even by the falling of water-drops a water-pot is filled.', 'The Dhammapada'],
  ['As a solid rock is not shaken by the wind, wise people falter not amidst blame and praise.', 'The Dhammapada'],
  ['You have a right to your actions, but never to the fruits of your actions.', 'Bhagavad Gita 2.47'],
  ['Yoga is skill in action.', 'Bhagavad Gita 2.50'],
  ['Do your allotted work, for action is superior to inaction.', 'Bhagavad Gita 3.8'],
  ['Let a man lift himself by his own Self; let him not lower himself.', 'Bhagavad Gita 6.5'],
  ['Tasks are accomplished by effort, not by mere wishes.', 'Hitopadesha'],
  ['What you would do tomorrow, do today; what you would do today, do now.', 'Kabir'],
  ['Arise, awake, and stop not till the goal is reached.', 'Swami Vivekananda'],
  ['Take up one idea. Make that one idea your life; think of it, dream of it, live on that idea.', 'Swami Vivekananda'],
  ['All the powers in the universe are already ours.', 'Swami Vivekananda'],
  ['Strength is life, weakness is death.', 'Swami Vivekananda'],
  ['You cannot believe in God until you believe in yourself.', 'Swami Vivekananda'],
  ['We are what our thoughts have made us; so take care about what you think.', 'Swami Vivekananda'],
  ['Each work has to pass through these stages: ridicule, opposition, and then acceptance.', 'Swami Vivekananda'],
  ['Do one thing at a time, and while doing it put your whole soul into it to the exclusion of all else.', 'Swami Vivekananda'],
  ['Strength does not come from physical capacity. It comes from an indomitable will.', 'Mahatma Gandhi'],
  ['An ounce of practice is worth more than tons of preaching.', 'Mahatma Gandhi'],
  ['Satisfaction lies in the effort, not in the attainment. Full effort is full victory.', 'Mahatma Gandhi'],
  ['Let me not pray to be sheltered from dangers, but to be fearless in facing them.', 'Rabindranath Tagore'],
  ['If you shut your door to all errors truth will be shut out.', 'Rabindranath Tagore'],
  ['The butterfly counts not months but moments, and has time enough.', 'Rabindranath Tagore'],
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['Lost time is never found again.', 'Benjamin Franklin'],
  ['Dost thou love life? Then do not squander time, for that\'s the stuff life is made of.', 'Benjamin Franklin'],
  ['Diligence is the mother of good luck.', 'Benjamin Franklin'],
  ['Little strokes fell great oaks.', 'Benjamin Franklin'],
  ['Have you somewhat to do tomorrow? Do it today.', 'Benjamin Franklin'],
  ['One today is worth two tomorrows.', 'Benjamin Franklin'],
  ['Sloth makes all things difficult, but industry all easy.', 'Benjamin Franklin'],
  ['Beware of little expenses; a small leak will sink a great ship.', 'Benjamin Franklin'],
  ['Early to bed and early to rise, makes a man healthy, wealthy, and wise.', 'Benjamin Franklin'],
  ['Plough deep while sluggards sleep, and you shall have corn to sell and to keep.', 'Benjamin Franklin'],
  ['Nothing great was ever achieved without enthusiasm.', 'Ralph Waldo Emerson'],
  ['Write it on your heart that every day is the best day in the year.', 'Ralph Waldo Emerson'],
  ['Trust thyself: every heart vibrates to that iron string.', 'Ralph Waldo Emerson'],
  ['The reward of a thing well done is to have done it.', 'Ralph Waldo Emerson'],
  ['Finish each day and be done with it.', 'Ralph Waldo Emerson'],
  ['If you have built castles in the air, your work need not be lost; that is where they should be. Now put the foundations under them.', 'Henry David Thoreau'],
  ['It is not enough to be industrious; so are the ants. What are you industrious about?', 'Henry David Thoreau'],
  ['Our life is frittered away by detail. Simplify, simplify.', 'Henry David Thoreau'],
  ['As if you could kill time without injuring eternity.', 'Henry David Thoreau'],
  ['If one advances confidently in the direction of his dreams, he will meet with a success unexpected in common hours.', 'Henry David Thoreau'],
  ['Knowing is not enough; we must apply. Willing is not enough; we must do.', 'Johann Wolfgang von Goethe'],
  ['He who has begun has half done. Dare to be wise; begin!', 'Horace'],
  ['They can conquer who believe they can.', 'Virgil'],
  ['Fortune favours the bold.', 'Virgil'],
  ['Dripping water hollows a stone.', 'Ovid'],
  ['Let your hook always be cast; in the pool where you least expect it, there will be a fish.', 'Ovid'],
  ['Practice is the best of all instructors.', 'Publilius Syrus'],
  ['No one knows what he can do till he tries.', 'Publilius Syrus'],
  ['The beginning is the most important part of any work.', 'Plato'],
  ['The unexamined life is not worth living.', 'Socrates'],
  ['We become just by doing just acts, temperate by doing temperate acts, brave by doing brave acts.', 'Aristotle'],
  ['One swallow does not make a summer, nor does one day.', 'Aristotle'],
  ['Character is destiny.', 'Heraclitus'],
  ['Iron rusts from disuse; stagnant water loses its purity; even so does inaction sap the vigour of the mind.', 'Leonardo da Vinci'],
  ['Our doubts are traitors, and make us lose the good we oft might win by fearing to attempt.', 'William Shakespeare'],
  ['We know what we are, but know not what we may be.', 'William Shakespeare'],
  ['Things won are done; joy\'s soul lies in the doing.', 'William Shakespeare'],
  ['Men at some time are masters of their fates.', 'William Shakespeare'],
  ['Wisely and slow; they stumble that run fast.', 'William Shakespeare'],
  ['Procrastination is the thief of time.', 'Edward Young'],
  ['Great works are performed not by strength but by perseverance.', 'Samuel Johnson'],
  ['What we hope ever to do with ease, we must learn first to do with diligence.', 'Samuel Johnson'],
  ['Blessed is he who has found his work; let him ask no other blessedness.', 'Thomas Carlyle'],
  ['Our main business is not to see what lies dimly at a distance, but to do what lies clearly at hand.', 'Thomas Carlyle'],
  ['Every noble work is at first impossible.', 'Thomas Carlyle'],
  ['The heights by great men reached and kept were not attained by sudden flight, but they, while their companions slept, were toiling upward in the night.', 'Henry Wadsworth Longfellow'],
  ['Let us, then, be up and doing, with a heart for any fate.', 'Henry Wadsworth Longfellow'],
  ['A wise man will make more opportunities than he finds.', 'Francis Bacon'],
  ['Action may not always bring happiness; but there is no happiness without action.', 'Benjamin Disraeli'],
  ['The secret of success in life is for a man to be ready for his opportunity when it comes.', 'Benjamin Disraeli'],
  ['A man who dares to waste one hour of time has not discovered the value of life.', 'Charles Darwin'],
  ['Genius is one per cent inspiration, ninety-nine per cent perspiration.', 'Thomas Edison'],
  ['Do what you can, with what you have, where you are.', 'Theodore Roosevelt'],
  ['Success is to be measured not so much by the position that one has reached in life as by the obstacles which he has overcome.', 'Booker T. Washington'],
  ['Optimism is the faith that leads to achievement.', 'Helen Keller'],
  ['Put all your eggs in the one basket, and watch that basket.', 'Mark Twain'],
  ['Seize the very first possible opportunity to act on every resolution you make.', 'William James'],
  ['Live in day-tight compartments.', 'William Osler'],
  ['Slow and steady wins the race.', 'Aesop'],
  ['Little by little does the trick.', 'Aesop'],
  ['Fall seven times, stand up eight.', 'Japanese proverb'],
  ['The best time to plant a tree was twenty years ago. The second best time is now.', 'Proverb']
];
const QORDER = (() => { let seed = 20261216; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; return QUOTES.map((q, i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).map(x => QUOTES[x[1]]); })();
function quoteFor(d) {
  const x = parseD(d), dn = Math.round(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5);
  const own = (set().quotes || []).filter(q => q && q.t);
  if (own.length && dn % 4 === 0) { const q = own[Math.floor(dn / 4) % own.length]; return [q.t, q.a || '']; }
  return QORDER[dn % QORDER.length];
}
function renderQuote() {
  const el = $('#qcard'); if (!el) return;
  if (set().quoteOn === false) { el.hidden = true; return; }
  el.hidden = false;
  const [t, a] = quoteFor(today());
  $('#qtext').textContent = t;
  $('#qauth').textContent = a ? a : '';
}
function parseOwnQuotes(txt) {
  return String(txt || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^(.*?)\s+[—–-]\s+([^—–-]+)$/);
    const t = (m ? m[1] : l).replace(/^["“”']+|["“”']+$/g, '').trim();
    return {t, a: m ? m[2].trim() : ''};
  }).filter(q => q.t).slice(0, 365);
}

/* ================= greetings ================= */
const GREET = {
  es: {name: 'Spanish', m: 'Buenos días', a: 'Buenas tardes', e: 'Buenas tardes', n: 'Buenas noches', late: 'Buenas noches'},
  sw: {name: 'Swahili', m: 'Habari za asubuhi', a: 'Habari za mchana', e: 'Habari za jioni', n: 'Habari za usiku', late: 'Habari za usiku'},
  de: {name: 'German', m: 'Guten Morgen', a: 'Guten Tag', e: 'Guten Abend', n: 'Guten Abend', late: 'Guten Abend'},
  nl: {name: 'Dutch', m: 'Goedemorgen', a: 'Goedemiddag', e: 'Goedenavond', n: 'Goedenavond', late: 'Goedenavond'},
  en: {name: 'English', m: 'Good morning', a: 'Good afternoon', e: 'Good evening', n: 'Good evening', late: 'Working late'}
};
const GORDER = ['es', 'sw', 'de', 'nl', 'en'];
// What each greeting means in English, shown under it.
const GMEAN = {
  es: {m: 'Good morning', a: 'Good afternoon', e: 'Good evening', n: 'Good night', late: 'Good night'},
  sw: {m: 'Good morning', a: 'Good afternoon', e: 'Good evening', n: 'Good night', late: 'Good night'},
  de: {m: 'Good morning', a: 'Good day', e: 'Good evening', n: 'Good evening', late: 'Good evening'},
  nl: {m: 'Good morning', a: 'Good afternoon', e: 'Good evening', n: 'Good evening', late: 'Good evening'}
};
function greeting() {
  const h = NOW().getHours(), slot = h < 5 ? 'late' : h < 12 ? 'm' : h < 17 ? 'a' : h < 20 ? 'e' : 'n';
  let langs = (set().greetLangs || ['en']).filter(k => GREET[k]); if (!langs.length) langs = ['en'];
  const x = parseD(today()), dn = Math.round(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5), code = langs[dn % langs.length];
  return {code, text: GREET[code][slot], lang: GREET[code].name, mean: (GMEAN[code] || {})[slot] || ''};
}

/* ================= render: header ================= */
function renderTop() {
  const h = NOW().getHours(), st = set();
  const G = greeting();
  $('#greet').innerHTML = `<span lang="${G.code}">${esc(G.text)}</span>${st.name ? ', ' + esc(st.name) : ''} <span class="glang">${G.lang}</span>`;
  const gm = $('#gmean'); if (gm) { const on = st.greetMean !== false && G.mean; gm.hidden = !on; gm.textContent = on ? `“${G.text}” means “${G.mean}” in ${G.lang}` : ''; }
  const d = NOW(), left = dayTasks(today()).filter(t => !isDone(t, today())).length;
  $('#dline').innerHTML = `${DNL[d.getDay()]}, ${d.getDate()} ${MNL[d.getMonth()]} · <b id="clk">${fmtT(hm(nowMin()))}</b> · ${left ? left + ' task' + (left > 1 ? 's' : '') + ' left today' : 'all clear today'}`;
  $$('.nb').forEach(b => b.classList.toggle('on', b.dataset.nav === view));
  const mb = $('.nb.more'); if (mb) mb.classList.toggle('on', ['routine', 'money', 'inbox', 'reports', 'settings'].includes(view));
  const bn = $('#banner');
  if (cfg && cfg.demo) { bn.hidden = false; bn.innerHTML = `This is sample data to explore. <button class="btn sm" data-gstart>Start with Google</button>`; }
  else if (!cfg) { bn.hidden = false; bn.innerHTML = `Not saved online yet. Entries are kept on this device only. <button class="btn sm" data-gstart>Start with Google</button>`; }
  else if (isG() && gNeed) { bn.hidden = false; bn.innerHTML = `Your Google sign-in has expired, so changes are waiting on this device. <button class="btn sm" data-greauth>Reconnect Google</button>`; }
  else bn.hidden = true;
  status();
  const ai = aiOn();
  $('#chmode').textContent = ai ? 'AI · ' + ({gemini: 'Gemini', anthropic: 'Claude', openai: 'OpenAI'}[S.ai.provider] || 'on') : 'Built-in';
  $('#chmode').className = 'lv' + (ai ? ' lv-firm' : '');
}

/* ================= render: today ================= */
const todayMode = () => LS.get('dp.tmode', 'list');
const MOODS = [['😞', 'Rough'], ['🙁', 'Low'], ['😐', 'Okay'], ['🙂', 'Good'], ['😄', 'Great']];
const DROP = '<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M12 2C9 7 5 11.5 5 16.5A7 7 0 0 0 19 16.5C19 11.5 15 7 12 2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
function setDayVal(d, k, v) {
  const day = S.days[d] ? {...S.days[d]} : {id: d, log: {}};
  day.log = {...(day.log || {})};
  if (v == null || v === '') delete day.log[k]; else day.log[k] = v;
  put('days', day, true);
}
const byStart = (a, b) => mins(a.start) - mins(b.start);
// True while you are typing in a field inside el, so a redraw would not wipe what you typed. Buttons don't count.
const typing = el => { const ae = document.activeElement; return !!el && el.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !['checkbox', 'radio', 'button'].includes(ae.type); };
function statusLine() {
  const d = today(), r = running();
  if (r) return `Tracking <b>${esc(r.title)}</b> now`;
  const T = dayTasks(d), done = T.filter(t => isDone(t, d)).length, n = nowMin(), parts = [];
  parts.push(T.length ? `<b>${done} of ${T.length}</b> task${T.length === 1 ? '' : 's'} done` : 'Nothing planned yet');
  const B = dayBlocks(d).filter(b => chk(b) && !isPlanBlock(b)).sort(byStart);
  const nowB = B.find(b => ['now', 'on'].includes(bState(b, d)));
  const nextT = T.filter(t => t.time && !isDone(t, d) && mins(t.time) + (+t.dur || 30) > n).sort(byTime)[0];
  const nextB = B.find(b => mins(b.start) > n && !paused(d));
  if (nowB && !(nextT && mins(nextT.time) <= n)) parts.push(`now: <b>${esc(nowB.name)}</b> until ${fmtT(nowB.end)}`);
  else if (nextT && (!nextB || mins(nextT.time) <= mins(nextB.start))) parts.push(`${mins(nextT.time) <= n ? 'now' : 'next'}: <b>${esc(nextT.title)}</b>${mins(nextT.time) <= n ? '' : ' at ' + fmtT(nextT.time)}`);
  else if (nextB) parts.push(`next: <b>${esc(nextB.name)}</b> at ${fmtT(nextB.start)}`);
  const sc = dayScore(d); if (sc.due) parts.push(`routine <b>${String(sc.kept).replace('.5', '½')} of ${sc.due}</b> kept`);
  const P = pending().length; if (P) parts.push(`<b>${P}</b> check-in${P === 1 ? '' : 's'} waiting`);
  if (paused(d)) parts.push('routine paused');
  return parts.join(' · ');
}
// Six scenes that follow the clock: early morning, morning, afternoon, evening, twilight and night.
const scenePhase = h => h < 4.5 || h >= 20.5 ? 'night' : h < 7 ? 'early' : h < 12 ? 'morning' : h < 16.5 ? 'afternoon' : h < 19 ? 'evening' : 'twilight';
const PH_NAME = {early: 'Early morning', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', twilight: 'Twilight', night: 'Night'};
function sceneSVG(W) {
  W = Math.max(600, Math.round(W || 1000));
  const now = NOW(), h = now.getHours() + now.getMinutes() / 60, ph = scenePhase(h);
  // sky (4 stops), far / middle / near hills, house wall, roof
  const P = {
    early:     {sky: ['#23244f', '#56478a', '#c97a9c', '#ffc69c'], hill: ['#6e6aa2', '#504f88', '#37386a'], wall: '#bcaacb', roof: '#7d5470'},
    morning:   {sky: ['#5aa6ee', '#8ac5f4', '#cfe8fb', '#fff0cf'], hill: ['#8ec99a', '#63ad74', '#3f8a55'], wall: '#f6ead6', roof: '#c8553d'},
    afternoon: {sky: ['#1b68d2', '#3b8eea', '#7dbaf3', '#d4ebfb'], hill: ['#7cc67e', '#4ea862', '#2d8946'], wall: '#fbf1de', roof: '#c44a33'},
    evening:   {sky: ['#3a3a7c', '#9d508c', '#ee7868', '#ffc06e'], hill: ['#a2735c', '#70504c', '#46313e'], wall: '#d29e7e', roof: '#7a3a36'},
    twilight:  {sky: ['#0f1740', '#28296a', '#62407e', '#d8786a'], hill: ['#3d3e74', '#2c2c5a', '#1d1d41'], wall: '#2e2d55', roof: '#3e3668'},
    night:     {sky: ['#03040f', '#090e29', '#121a44', '#1c2554'], hill: ['#1b2244', '#141835', '#0c1027'], wall: '#232246', roof: '#302b58'}
  }[ph];
  const X = f => Math.round(W * f), hz = 212;
  // Sun: rises about 6:00 on the left, highest at midday, sets about 18:40 on the right.
  const t = (h - 6) / 12.6, el = Math.sin(Math.PI * t);
  let sun = '';
  if (t > -0.12 && t < 1.12) {
    const sx = X(0.12 + 0.8 * Math.min(1.05, Math.max(-0.05, t))), sy = hz - el * 178;
    const low = Math.max(0, Math.min(1, el / 0.45));
    const core = low < 0.5 ? '#ff8f4f' : low < 0.95 ? '#ffd15c' : '#fff7d6';
    const glow = low < 0.5 ? '#ff7a3a' : low < 0.95 ? '#ffd36a' : '#fff3b8';
    const r = 26 + (1 - low) * 12;
    sun = `<circle cx="${sx}" cy="${sy}" r="${170 - low * 40}" fill="url(#sung)"/><circle cx="${sx}" cy="${sy}" r="${r}" fill="${core}"/>
      <defs><radialGradient id="sung"><stop offset="0" stop-color="${glow}" stop-opacity="${ph === 'afternoon' ? .6 : .7}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs>`;
  }
  // Moon: rises about 18:30 on the left, sets about 6:30 on the right.
  const tm = ((h - 18.5 + 24) % 24) / 12;
  let moon = '';
  if ((ph === 'night' || ph === 'twilight' || (ph === 'early' && h < 5.5)) && tm <= 1) {
    const mx = X(0.34 + 0.58 * tm), my = 200 - Math.sin(Math.PI * tm) * 160;
    moon = `<circle cx="${mx}" cy="${my}" r="60" fill="#dfe4ff" opacity=".07"/><circle cx="${mx}" cy="${my}" r="34" fill="#dfe4ff" opacity=".08"/><circle cx="${mx}" cy="${my}" r="21" fill="#eef0ff"/><circle cx="${mx - 6}" cy="${my - 4}" r="4" fill="#cfd4f0"/><circle cx="${mx + 7}" cy="${my + 6}" r="3" fill="#cfd4f0"/><circle cx="${mx + 2}" cy="${my - 9}" r="2" fill="#cfd4f0"/>`;
  }
  // Stars: many at night, a few at twilight, fading ones before sunrise.
  const nStars = ph === 'night' ? 80 : ph === 'twilight' ? 26 : ph === 'early' && h < 6 ? 18 : 0, maxY = ph === 'night' ? 190 : 110;
  let stars = '';
  for (let i = 0; i < nStars; i++) { const x = (i * 211 + 37) % W, y = (i * 97 + 13) % maxY, r = i % 6 ? 1.1 : 1.9; stars += `<circle class="star" style="animation-delay:${(i % 7) * .5}s" cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${ph === 'night' ? .85 : .5}"/>`; }
  // Clouds, coloured by the light of the hour.
  const cloud = (x, y, k, fill, o, under) => `<g opacity="${o}"><ellipse cx="${x}" cy="${y}" rx="${50 * k}" ry="${16 * k}" fill="${under || fill}"/><ellipse cx="${x - 24 * k}" cy="${y - 9 * k}" rx="${26 * k}" ry="${18 * k}" fill="${fill}"/><ellipse cx="${x + 15 * k}" cy="${y - 15 * k}" rx="${30 * k}" ry="${22 * k}" fill="${fill}"/></g>`;
  const C = {
    early: [['#f6cfdc', .55, '#e9a7bf'], [[.32, 120, .8], [.62, 88, .6]]],
    morning: [['#ffffff', .9], [[.5, 96, .9], [.27, 64, .65], [.84, 118, .8]]],
    afternoon: [['#ffffff', .96, '#e6eefa'], [[.44, 82, 1.15], [.2, 54, .8], [.72, 110, 1.05], [.93, 62, .7]]],
    evening: [['#ffd6b8', .85, '#f08aa8'], [[.42, 96, 1], [.18, 70, .7], [.66, 124, .85]]],
    twilight: [['#5a4a8c', .55, '#7a4f86'], [[.34, 104, .9], [.7, 80, .7]]],
    night: [['#262c56', .45], [[.4, 96, .9], [.75, 132, .7]]]
  }[ph];
  const clouds = C[1].map(([f, y, k]) => cloud(X(f), y, k, C[0][0], C[0][1], C[0][2])).join('');
  // Morning mist, and birds in the morning and evening.
  const mist = ph === 'early' ? `<ellipse cx="${X(.3)}" cy="206" rx="${X(.35)}" ry="10" fill="#fff" opacity=".22"/><ellipse cx="${X(.75)}" cy="230" rx="${X(.3)}" ry="9" fill="#fff" opacity=".18"/>` : '';
  const bird = (x, y, k) => `<path d="M${x} ${y} q${5 * k} ${-5 * k} ${10 * k} 0 q${5 * k} ${-5 * k} ${10 * k} 0" fill="none" stroke="${ph === 'evening' ? '#3a2335' : '#2c3e50'}" stroke-width="1.8" stroke-linecap="round" opacity=".75"/>`;
  const birds = ph === 'morning' ? bird(X(.58), 60, 1) + bird(X(.62), 72, .8) + bird(X(.55), 76, .7) : ph === 'evening' ? bird(X(.36), 72, 1) + bird(X(.4), 64, .8) + bird(X(.33), 82, .7) : '';
  // Horizon glow where the sun is rising or setting.
  const hglow = ph === 'early' ? `<ellipse cx="${X(.1)}" cy="${hz}" rx="${X(.5)}" ry="70" fill="#ffb38a" opacity=".45"/>` : ph === 'evening' ? `<ellipse cx="${X(.88)}" cy="${hz}" rx="${X(.55)}" ry="80" fill="#ff9a5a" opacity=".4"/>` : ph === 'twilight' ? `<ellipse cx="${X(.85)}" cy="${hz + 4}" rx="${X(.5)}" ry="34" fill="#f08a6a" opacity=".35"/>` : '';
  // Windows are lit from evening until bedtime, and early in the morning.
  const lit = ph === 'early' || ph === 'twilight' || (ph === 'evening' && h >= 17.5) || (ph === 'night' && (h >= 20.5 || h < 0.5));
  const hx = X(.77), house = `<g transform="translate(${hx} 186)"><path d="M2 22 L22 6 L42 22 V46 H2 Z" fill="${P.wall}"/><path d="M-4 24 L22 2 L48 24" fill="none" stroke="${P.roof}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><rect x="16" y="27" width="12" height="11" rx="2" fill="${lit ? '#ffd27a' : ph === 'night' ? '#1a1a35' : '#8fb6d6'}"${lit ? ' style="filter:drop-shadow(0 0 7px #ffd27a)"' : ''}/></g>`;
  const tree = (x, y, k) => `<g><rect x="${x - 2 * k}" y="${y - 4}" width="${4 * k}" height="${16 * k}" fill="${P.hill[2]}"/><circle cx="${x}" cy="${y - 10 * k}" r="${13 * k}" fill="${P.hill[2]}" opacity=".95"/><circle cx="${x + 8 * k}" cy="${y - 4 * k}" r="${9 * k}" fill="${P.hill[2]}" opacity=".9"/></g>`;
  const trees = tree(X(.66), 214, 1) + tree(X(.9), 212, .8) + tree(X(.55), 220, .7);
  // One flower per routine block today: bloom when kept, bud while waiting, wilted when skipped.
  const B = blocks().length ? dayBlocks(today()).filter(b => chk(b) && !isPlanBlock(b)).sort(byStart) : [];
  let fl = '';
  B.forEach((b, i) => {
    const x = X(.42) + (B.length > 1 ? i * (X(.36) / (B.length - 1)) : X(.18)), s = bState(b, today()), c = wsOf(b.ws).c || '#c9bcff';
    const base = 268 - Math.sin((x / W) * Math.PI) * 18, top = base - 46 - (i % 3) * 8;
    const stem = `<path d="M${x} ${base} Q${x - 6} ${(base + top) / 2} ${x} ${top}" stroke="${ph === 'night' || ph === 'twilight' ? '#2f5a45' : '#4f8a5b'}" stroke-width="3" fill="none"/>`;
    let head;
    if (s === 'kept') head = [0, 72, 144, 216, 288].map(a => `<ellipse cx="${x + Math.cos(a * Math.PI / 180) * 8}" cy="${top + Math.sin(a * Math.PI / 180) * 8}" rx="7" ry="7" fill="${esc(c)}"/>`).join('') + `<circle cx="${x}" cy="${top}" r="5" fill="#ffe59a"/>`;
    else if (s === 'partly') head = `<circle cx="${x}" cy="${top}" r="8" fill="${esc(c)}" opacity=".8"/><circle cx="${x}" cy="${top}" r="3.5" fill="#ffe59a"/>`;
    else if (s === 'skipped') head = `<circle cx="${x + 6}" cy="${top + 8}" r="5" fill="#6f6a7d"/>`;
    else head = `<ellipse cx="${x}" cy="${top}" rx="4.5" ry="7" fill="#6fae7a"/>`;
    fl += `<g class="bloom" style="animation-delay:${i * .4}s"><title>${esc(b.name)}</title>${stem}${head}</g>`;
  });
  const S1 = P.sky;
  return `<svg viewBox="0 0 ${W} 300" preserveAspectRatio="xMidYMax slice" data-ph="${ph}"><defs><linearGradient id="skyg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${S1[0]}"/><stop offset=".4" stop-color="${S1[1]}"/><stop offset=".72" stop-color="${S1[2]}"/><stop offset="1" stop-color="${S1[3]}"/></linearGradient></defs>
    <rect width="${W}" height="300" fill="url(#skyg)"/>${stars}${hglow}${moon}${sun}${clouds}${birds}
    <path d="M0 214 C${X(.15)} 170 ${X(.29)} 196 ${X(.43)} 182 C${X(.59)} 166 ${X(.72)} 150 ${W} 176 V300 H0 Z" fill="${P.hill[0]}"/>${mist}
    <path d="M0 240 C${X(.17)} 214 ${X(.33)} 236 ${X(.52)} 222 C${X(.7)} 208 ${X(.84)} 206 ${W} 226 V300 H0 Z" fill="${P.hill[1]}"/>${trees}${house}
    <path d="M0 268 C${X(.21)} 246 ${X(.42)} 262 ${X(.62)} 252 C${X(.78)} 244 ${X(.9)} 248 ${W} 258 V300 H0 Z" fill="${P.hill[2]}"/>${fl}</svg>`;
}
let _scRs; window.addEventListener('resize', () => { clearTimeout(_scRs); _scRs = setTimeout(renderScene, 200); });
function renderScene() {
  const sk = $('#sky'); if (!sk) return;
  const W = sk.clientHeight ? Math.round(sk.clientWidth / sk.clientHeight * 300 / 50) * 50 : 1000, n = NOW();
  const key = W + '|' + tzName() + '|' + n.getHours() + '|' + n.getMinutes() + '|' + JSON.stringify(dayBlocks(today()).map(b => bState(b, today())));
  if (sk.dataset.k !== key) {
    sk.innerHTML = sceneSVG(W); sk.dataset.k = key;
    const ph = scenePhase(n.getHours() + n.getMinutes() / 60);
    $('#scene').dataset.ph = ph; sk.setAttribute('aria-label', PH_NAME[ph] + ' scene');
  }
  $('#status').innerHTML = statusLine();
}
function renderTrackers() {
  const el = $('#trk'); if (!el) return;
  const d = today(), L = dayLog(d), w = +L._w || 0, goal = +set().water || 8, m = +L._m || 0, en = +L._e || 0;
  const showW = set().waterOn === true;
  el.classList.toggle('nowater', !showW);
  el.innerHTML = (showW ? `<div class="card tk"><div class="tkh"><b>Water</b><span>${w} of ${goal} glasses</span></div><div class="drops">${[...Array(goal)].map((_, i) => `<button type="button" class="drop${i < w ? ' on' : ''}" data-water="${i + 1}" aria-label="${i + 1} glass${i ? 'es' : ''}">${DROP}</button>`).join('')}</div></div>` : '') + `
    <div class="card tk"><div class="tkh"><b>Mood</b><span>${m ? MOODS[m - 1][1] : 'How do you feel?'}</span></div><div class="moods">${MOODS.map(([e, n], i) => `<button type="button" class="${m === i + 1 ? 'on' : ''}" data-mood="${i + 1}" aria-label="${n}" aria-pressed="${m === i + 1}">${e}<small>${n}</small></button>`).join('')}</div></div>
    <div class="card tk"><div class="tkh"><b>Energy</b><span>${en ? en + ' of 5' : 'Tap 1 to 5'}</span></div><div class="ens">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="${en === i ? 'on' : ''}" data-energy="${i}" aria-label="Energy ${i} of 5" aria-pressed="${en === i}">${i}</button>`).join('')}</div></div>`;
}
function bDots(b, d) {
  const out = []; let x = addD(d, -1);
  for (let i = 0; i < 40 && out.length < 7; i++, x = addD(x, -1)) {
    if (x < bornDay(b)) break;
    if (!bDays(b).includes(dow(x))) continue;
    out.unshift(bState(b, x));
  }
  if (!out.length) return '';
  let run = 0; for (let i = out.length - 1; i >= 0 && out[i] === 'kept'; i--) run++;
  const cls = s => s === 'kept' ? 'k' : s === 'partly' ? 'p' : s === 'skipped' ? 's' : 'u';
  return `<span class="dots" title="Last ${out.length} times">${out.map(s => `<i class="${cls(s)}"></i>`).join('')}</span>${run >= 2 ? `<span>${run} in a row</span>` : ''}`;
}
function stLabel(b, s, d) {
  const L = dayLog(d)[b.id] || {}, n = nowMin(), st = mins(b.start), en = mins(b.end);
  const m = {kept: ['k', 'Kept'], partly: ['k', 'Partly kept' + (L.r ? ': ' + L.r : '')], skipped: ['s', 'Skipped' + (L.r ? ': ' + L.r : '')],
    now: ['n', 'Now · ' + fmtH(en - n) + ' left'], on: ['n', 'In progress · ' + fmtH(en - n) + ' left'], pending: ['n', 'Did you follow it?'],
    later: ['', st > n && st - n < 120 && d === today() ? 'In ' + fmtH(st - n) : 'Later'], paused: ['', 'Paused'], freenow: ['', 'Break · now'], free: ['', 'Break'], na: ['', '']}[s] || ['', ''];
  return m[1] ? `<span class="stl ${m[0]}">${esc(m[1])}</span>` : '';
}
function taskRow(t, d) {
  const w = wsOf(t.ws), dn = isDone(t, d);
  return `<div class="dr${dn ? ' done' : ''}" style="--c:${esc(w.c)}" draggable="true" data-drag="${esc(t.id)}"><div class="tm">${t.time ? fmtT(t.time) : ''}</div><button class="ck" data-ck="${esc(t.id)}" data-d="${d}" aria-label="Mark ${esc(t.title)} done">${I.check}</button><div class="bd" data-edit="${esc(t.id)}" data-on="${d}"><b>${esc(t.title)}</b><small><i class="dot" style="--c:${esc(w.c)}"></i>${esc(w.name)} · ${fmtH(t.dur || 30)}${t.repeat ? ' · repeats' : ''}</small></div><div class="dac">${t.run ? `<button class="ic" data-stop="${esc(t.id)}" aria-label="Stop timer" style="color:var(--amb)">${I.stop}</button>` : `<button class="ic" data-play="${esc(t.id)}" aria-label="Start timer for ${esc(t.title)}">${I.play}</button>`}</div></div>`;
}
function blockRow(b, d, inner) {
  const s = bState(b, d), w = wsOf(b.ws), c = b.ws ? w.c : 'var(--dim)', its = items(b), pl = isPlanBlock(b), free = !chk(b);
  let tick;
  if (free) tick = `<span class="ck" style="opacity:.35;border-style:dotted" aria-hidden="true"></span>`;
  else if (pl) tick = `<button class="ck${isPlanned(addD(d, 1)) ? ' on' : ''}" data-plan="${addD(d, 1)}" aria-label="Plan tomorrow">${I.check}</button>`;
  else if (its.length) tick = `<span class="ck${s === 'kept' ? ' on' : ''}" aria-hidden="true">${I.check}</span>`;
  else tick = `<button class="ck${s === 'kept' ? ' on' : ''}" data-bk="${esc(b.id)}" data-d="${d}" aria-label="${s === 'kept' ? 'Unmark' : 'Mark'} ${esc(b.name)} as kept">${I.check}</button>`;
  const meta = [stLabel(b, s, d)];
  if (b.ws && w.name !== b.name) meta.push(esc(w.name));
  if (its.length) meta.push(`${its.filter(it => itemDone(b, d, it)).length} of ${its.length} done`);
  if (!free && !pl) meta.push(bDots(b, d));
  const acts = [];
  if ((s === 'now' || s === 'on') && !its.length && d === today()) acts.push(`<button class="ic" data-focus="${esc(b.id)}" data-d="${d}" aria-label="Focus on ${esc(b.name)}">${I.focus}</button>`);
  if (!free && !pl && !its.length) acts.push(`<button class="ic" data-badd="${esc(b.id)}" data-d="${d}" aria-label="Add a task to ${esc(b.name)}">${I.plus}</button>`);
  let below = '';
  if (s === 'pending' && !free && !pl) below = `<div class="ans">${ansBtns(b, d)}</div>`;
  if (pl && s !== 'kept') below = `<div class="ans"><button class="btn sm" data-plan="${addD(d, 1)}">${isPlanned(addD(d, 1)) ? 'Planned · review' : 'Plan tomorrow'}</button></div>`;
  const sub = its.map(it => { const on = itemDone(b, d, it); return `<div class="dr dri${on ? ' done' : ''}" style="--c:${esc(c)}"><button class="ck sm${on ? ' on' : ''}" data-item="${esc(b.id)}" data-it="${esc(it)}" data-d="${d}" aria-label="${esc(it)}">${I.check}</button><div class="bd" data-item="${esc(b.id)}" data-it="${esc(it)}" data-d="${d}"><b>${esc(it)}</b></div></div>`; }).join('') + inner;
  return `<div class="dr rb st-${s}" style="--c:${esc(c)}"><div class="tm">${fmtT(b.start)}<small>to ${fmtT(b.end)}</small></div>${tick}<div class="bd" data-nav="routine"><b>${esc(b.name)}</b><small>${meta.filter(Boolean).join(' <span aria-hidden="true">·</span> ')}</small></div><div class="dac">${acts.join('')}</div>${below}${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
}
function renderDayList(d) {
  const el = $('#dlist'), T = dayTasks(d), B = dayBlocks(d).slice().sort(byStart), n = nowMin();
  const timed = T.filter(t => t.time).sort(byTime), untimed = T.filter(t => !t.time);
  const inB = t => B.find(b => mins(t.time) >= mins(b.start) && mins(t.time) < mins(b.end) && !items(b).length && !isPlanBlock(b));
  const rows = [];
  B.forEach(b => rows.push({s: mins(b.start), h: blockRow(b, d, timed.filter(t => inB(t) === b).map(t => taskRow(t, d)).join(''))}));
  timed.filter(t => !inB(t)).forEach(t => rows.push({s: mins(t.time), h: taskRow(t, d)}));
  eventsOn(d).filter(e => !e.allDay && e.start).forEach(e => rows.push({s: mins(e.start), h: `<div class="dr ev"><div class="tm">${fmtT(e.start)}<small>to ${fmtT(e.end)}</small></div><span class="ck" style="opacity:.3" aria-hidden="true"></span><div class="bd"><b>${esc(e.title)}</b><small>Calendar</small></div><div></div></div>`}));
  rows.sort((a, b) => a.s - b.s);
  let h = '', placed = d !== today();
  rows.forEach(r => { if (!placed && r.s > n) { h += `<div class="nowmk">Now · ${fmtT(hm(n))}</div>`; placed = true; } h += r.h; });
  if (!placed && rows.length) h += `<div class="nowmk">Now · ${fmtT(hm(n))}</div>`;
  if (untimed.length) h += `<div class="dgrp">Any time ${d === today() ? 'today' : 'that day'}</div>` + untimed.map(t => taskRow(t, d)).join('');
  if (!rows.length && !untimed.length) h = `<div class="dempty">${blocks().length ? `Nothing on ${d === today() ? 'today' : fmtDay(d)} yet.` : 'Give your day a shape with a routine, then add tasks.'}${blocks().length ? '' : '<div class="row" style="justify-content:center;margin-top:12px"><button class="btn" data-rseed>Use the suggested routine</button><button class="btn ghost" data-nav="routine">Build my own</button></div>'}</div>`;
  h += `<form class="dadd" data-dadd="${d}" autocomplete="off"><input type="text" placeholder="Add to ${d === today() ? 'today' : fmtDay(d)}, e.g. Call the printer 3pm" aria-label="Add a task to this day"><button class="btn v sm">Add</button></form>`;
  const ae = document.activeElement; if (el.contains(ae) && ae.tagName === 'INPUT' && ae.value) return;
  el.innerHTML = h;
}
function renderToday() {
  renderQuote(); renderScene(); renderTrackers();
  const d = curDay, T = dayTasks(d), tm = todayMode();
  $$('[data-tmode]').forEach(b => b.classList.toggle('on', b.dataset.tmode === tm));
  $('#dlist').hidden = tm !== 'list'; $('#tlw').hidden = tm !== 'timeline';
  $('#tlh').textContent = d === today() ? 'Your day' : fmtDay(d);
  if (tm === 'list') renderDayList(d); else renderTL();
  renderList(); renderWs(T); renderSmart();
}
function renderNow() { const el = $('#nowc'); if (!el) return; }

/* ================= on-device brain: understanding, learning, suggestions ================= */
// Understanding: Hindi and Gujarati time words, "3 baje", and small typos. Runs before every command and quick add.
const VOCAB = ['tomorrow', 'yesterday', 'today', 'tonight', 'reschedule', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'morning', 'afternoon', 'evening', 'minutes', 'overdue', 'routine', 'remind', 'delete', 'everything', 'unfinished', 'schedule', 'summary', 'insights', 'suggestions'];
function lev(a, b) {
  const d = [...Array(a.length + 1)].map((_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
function understand(raw) {
  let s = ' ' + String(raw) + ' ';
  const low = s.toLowerCase();
  const am = /\b(subah|subha|savare|savar|morning)\b/.test(low), pm = /\b(shaam|saanje|sanje|raat|raate|evening|night|tonight|dopahar|dopaher|bapore|afternoon)\b/.test(low);
  s = s.replace(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(baje|bje|vage|vagye|vaage)\b/gi, (_, h, mm) => { h = +h; const ap = am ? 'am' : pm ? 'pm' : h >= 8 && h <= 11 ? 'am' : 'pm'; return `${h}${mm ? ':' + mm : ''}${ap}`; });
  const two = DNL[dow(addD(today(), 2))].toLowerCase();
  [[/\b(parso|parson|parsoon|parmdivase)\b/gi, two], [/\b(kal|kaal|kale|kaale)\b/gi, 'tomorrow'], [/\b(aaj|aaje|aje)\b/gi, 'today'],
   [/\b(subah|subha|savare|savar)\b/gi, 'morning'], [/\b(dopahar|dopaher|bapore|bapor)\b/gi, 'afternoon'], [/\b(shaam|saanje|sanje)\b/gi, 'evening'], [/\b(raat|raate|raatre)\b/gi, 'tonight'],
   [/\b(ghante|ghanta|ghanto|kalak)\b/gi, 'hours'], [/\b(minat|mint)\b/gi, 'minutes'],
   [/\b(yaad dila(?:na|o|do|dena)?|yaad karana|remind kar(?:na|o|do|dena))\b/gi, 'remind me'],
   [/\s+(karna hai|karna he|karna h|karna|karo|kar do|kar dena|karvanu che|karvanu|hai|che|chhe)\s*$/gi, ' ']
  ].forEach(([re, to]) => { s = s.replace(re, to); });
  s = s.replace(/[A-Za-z]{5,}/g, w => {
    const l = w.toLowerCase(); if (VOCAB.includes(l)) return w;
    let best = '', bd = 9;
    for (const v of VOCAB) { if (Math.abs(v.length - l.length) > 2) continue; const d = lev(l, v); if (d < bd) { bd = d; best = v; } }
    return best && bd <= (l.length >= 8 ? 2 : 1) ? best : w;
  });
  return s.replace(/\s+/g, ' ').trim();
}

// Learning: how long work really takes, from tasks you finished with the timer running.
const STOPW = new Set('the a an to for of and with on in at my new about from'.split(' '));
const sigW = title => norm(title).split(' ').filter(w => w.length > 2 && !STOPW.has(w) && !/^\d/.test(w));
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
const round5 = n => Math.min(240, Math.max(10, Math.round(n / 5) * 5));
function durSamples() {
  const out = [];
  live().forEach(t => Object.entries(t.log || {}).forEach(([d, L]) => { if (d[0] !== '_' && L && L.d && +L.a >= 5) out.push({ws: t.ws, a: +L.a, p: +t.dur || 30, w: sigW(t.title), d}); }));
  return out;
}
function learnedDur(ws, title) {
  const all = durSamples(), w = sigW(title || '');
  const sim = all.filter(x => x.w.some(y => w.includes(y)));
  if (sim.length >= 2) return round5(median(sim.map(x => x.a)));
  const byWs = all.filter(x => x.ws === ws);
  return byWs.length >= 3 ? round5(median(byWs.map(x => x.a))) : 0;
}
const trackedIn = (from, to) => { const m = {}; live().forEach(t => Object.entries(t.log || {}).forEach(([d, L]) => { if (d[0] !== '_' && d >= from && d <= to && L && +L.a) m[t.ws] = (m[t.ws] || 0) + +L.a; })); return m; };
const doneIn = (from, to) => { const m = {}; live().forEach(t => Object.entries(t.log || {}).forEach(([d, L]) => { if (d[0] !== '_' && d >= from && d <= to && L && L.d) m[t.ws] = (m[t.ws] || 0) + 1; })); return m; };
function recentStates(b, upto, n) {
  const out = []; let x = addD(upto, -1);
  for (let i = 0; i < 70 && out.length < n; i++, x = addD(x, -1)) {
    if (x < bornDay(b)) break; if (!bDays(b).includes(dow(x)) || paused(x)) continue;
    const s = bState(b, x); if (['kept', 'partly', 'skipped', 'pending'].includes(s)) out.push({d: x, s});
  }
  return out;
}

// Suggestions: what the planner notices, each with one-tap fixes.
function runCmd(cmd) { const r = engine(cmd); if (r && r.actions && r.actions.length) exec(r.actions); else if (r && r.reply) toast(r.reply.split('\n')[0]); }
function insights() {
  const t0 = today(), n = nowMin(), st = set(), I2 = [], wsN = id => wsOf(id).name;
  const openT = live().filter(t => !t.repeat && !isDone(t, t.date || t0));
  // 1. too much left for today
  const endM = (+st.end || 23) * 60, avail = Math.max(0, endM - Math.max(n, (+st.start || 6) * 60));
  const leftToday = dayTasks(t0).filter(t => !isDone(t, t0) && (!t.time || mins(t.time) + (+t.dur || 30) > n)).reduce((a, t) => a + (+t.dur || 30), 0);
  if (leftToday >= 60 && leftToday > avail) I2.push({id: 'over:' + t0, pri: 90, tone: 'warn', text: `You have ${fmtH(leftToday)} of tasks left today and about ${fmtH(avail)} before ${fmtT(hm(endM))}.`, acts: [{l: 'Move unfinished to tomorrow', f: () => runCmd('push everything unfinished to tomorrow')}, {l: 'Plan today', f: () => openPlan(t0)}]});
  // 2. overdue pile
  const O = overdue();
  if (O.length >= 3) I2.push({id: 'od:' + t0, pri: 80, tone: 'warn', text: `${O.length} tasks are overdue, the oldest from ${relDay(O[0].date).toLowerCase()}.`, acts: [{l: 'Fit them into today', f: () => openPlan(t0)}]});
  // 3. tomorrow not planned yet in the evening
  if (n >= 19 * 60 && blocks().length && !isPlanned(addD(t0, 1))) I2.push({id: 'plan:' + t0, pri: 75, tone: 'info', text: 'Tomorrow isn\'t planned yet. Five minutes now makes the morning easy.', acts: [{l: 'Plan tomorrow', f: () => openPlan(addD(t0, 1))}]});
  // 4. a task that keeps waiting
  const waiting = openT.filter(t => (!t.date || t.date < t0) && t.created && (Date.now() - t.created) / 864e5 >= 7).sort((a, b) => a.created - b.created);
  waiting.slice(0, 2).forEach((t, i) => { const days = Math.floor((Date.now() - t.created) / 864e5); I2.push({id: 'wait:' + t.id, pri: 70 - i, tone: 'info', text: `"${t.title}" has been waiting ${days} days. Do it, shrink it, or drop it.`, acts: [{l: 'Do it today', f: () => placeTask(S.tasks[t.id], t0)}, {l: 'Edit it', f: () => editor(t.id, {})}, {l: 'Drop it', f: () => exec([{type: 'delete_task', id: t.id}])}]}); });
  // 5. a workstream getting no time
  const from7 = addD(t0, -6), tr7 = trackedIn(from7, t0), dn7 = doneIn(from7, t0);
  wsList().forEach(w => {
    const mine = openT.filter(t => t.ws === w.id && t.created && (Date.now() - t.created) / 864e5 >= 3);
    if (mine.length >= 2 && !tr7[w.id] && !dn7[w.id]) { const first = mine.sort((a, b) => a.created - b.created)[0]; I2.push({id: 'neg:' + w.id, pri: 60, tone: 'info', text: `${w.name} has ${mine.length} open tasks but got no time in the last 7 days.`, acts: [{l: 'Find time today', f: () => placeTask(S.tasks[first.id], t0)}]}); }
  });
  // 6. a block you keep skipping, or a streak worth protecting
  let streakShown = false;
  blocks().filter(b => chk(b) && !isPlanBlock(b)).forEach(b => {
    const R = recentStates(b, t0, 8), ans = R.filter(x => x.s !== 'pending'), sk = R.filter(x => x.s === 'skipped' || x.s === 'pending');
    if (R.length >= 4 && sk.length >= 3 && sk.length / R.length >= 0.5) {
      const byWd = {}; sk.forEach(x => { byWd[dow(x.d)] = (byWd[dow(x.d)] || 0) + 1; });
      const wd = Object.entries(byWd).sort((a, b) => b[1] - a[1])[0];
      const reasons = R.map(x => (dayLog(x.d)[b.id] || {}).r).filter(Boolean), top = (reasons.length ? Object.entries(reasons.reduce((m, r) => (m[r] = (m[r] || 0) + 1, m), {})).sort((a, c) => c[1] - a[1])[0][0] : '');
      const bn = bDays(b).length <= 2 ? `${bDays(b).map(x => DNL[x]).join(' and ')} ${b.name}` : b.name;
      I2.push({id: 'skip:' + b.id, pri: 55, tone: 'warn', text: `You missed ${bn} ${sk.length} of the last ${R.length} times${wd && wd[1] >= 2 && bDays(b).length >= 3 ? ', mostly on ' + DNL[+wd[0]] + 's' : ''}${top ? ' (usually: ' + top.toLowerCase() + ')' : ''}. A different time or a shorter block may stick better.`, acts: [{l: 'Adjust in Routine', f: () => location.hash = 'routine'}]});
    } else if (!streakShown && ans.length >= 5) {
      let run = 0; for (const x of R) { if (x.s === 'kept') run++; else break; }
      if (run >= 5) { streakShown = true; I2.push({id: 'streak:' + b.id + ':' + run, pri: 20, tone: 'good', text: `${b.name}: kept ${run} times in a row. Keep it going today.`, acts: []}); }
    }
  });
  // 7. work that takes longer than planned
  const DS = durSamples().filter(x => x.d >= addD(t0, -42));
  wsList().forEach(w => {
    const xs = DS.filter(x => x.ws === w.id); if (xs.length < 3) return;
    const r = median(xs.map(x => x.a / x.p));
    if (r >= 1.4) I2.push({id: 'dur:' + w.id, pri: 40, tone: 'info', text: `${w.name} tasks take about ${r.toFixed(1)} times longer than you plan (usually ${fmtH(round5(median(xs.map(x => x.a))))}). New ${w.name} tasks now start at that length.`, acts: []});
  });
  // 8. what lifts your mood and energy
  const D30 = [...Array(30)].map((_, i) => addD(t0, -i - 1)).filter(d => S.days[d]);
  const moodDays = D30.map(d => ({d, m: +dayLog(d)._m || 0, e: +dayLog(d)._e || 0, w: +dayLog(d)._w || 0, sc: dayScore(d)})).filter(x => x.m);
  const good = moodDays.filter(x => x.sc.due && x.sc.kept / x.sc.due >= 0.7), bad = moodDays.filter(x => x.sc.due && x.sc.kept / x.sc.due <= 0.4);
  if (good.length >= 3 && bad.length >= 3) { const a = good.reduce((s, x) => s + x.m, 0) / good.length, c = bad.reduce((s, x) => s + x.m, 0) / bad.length; if (a - c >= 0.6) I2.push({id: 'mood:' + t0.slice(0, 7), pri: 30, tone: 'good', text: `Your mood is better on days you keep your routine: ${MOODS[Math.round(a) - 1][1].toLowerCase()} versus ${MOODS[Math.round(c) - 1][1].toLowerCase()}.`, acts: []}); }
  const wet = moodDays.filter(x => x.e && x.w >= 6), dry = moodDays.filter(x => x.e && x.w && x.w <= 3);
  if (set().waterOn === true && wet.length >= 3 && dry.length >= 3) { const a = wet.reduce((s, x) => s + x.e, 0) / wet.length, c = dry.reduce((s, x) => s + x.e, 0) / dry.length; if (a - c >= 0.8) I2.push({id: 'water:' + t0.slice(0, 7), pri: 28, tone: 'good', text: `You report more energy on days you drink 6 or more glasses of water (${a.toFixed(1)} versus ${c.toFixed(1)}).`, acts: []}); }
  const dis = LS.get('dp.dis', {});
  return I2.filter(x => !dis[x.id] || Date.now() - dis[x.id] > (x.id.includes(t0) ? 864e5 * 400 : 3 * 864e5)).sort((a, b) => b.pri - a.pri);
}
let insCache = [];
function renderSmart() {
  const el = $('#smart'); if (!el) return;
  insCache = insights(); const top = insCache.slice(0, 3);
  el.hidden = !top.length;
  el.innerHTML = `<div class="ch"><div><h2>Smart suggestions</h2><span class="meta">Worked out on this device from your own history</span></div>${insCache.length > 3 ? `<button class="btn ghost sm" data-nav="reports">All ${insCache.length}</button>` : ''}</div>${top.map(insRow).join('')}`;
}
const insRow = x => `<div class="ins ${x.tone}"><p>${esc(x.text)}</p><div class="row">${x.acts.map((a, i) => `<button class="btn ${i ? 'ghost ' : ''}sm" data-ins="${esc(x.id)}" data-ia="${i}">${esc(a.l)}</button>`).join('')}<button class="linkb" data-insx="${esc(x.id)}">Not now</button></div></div>`;
function renderInsightsCard() {
  const el = $('#rins'); if (!el) return;
  insCache = insights();
  el.innerHTML = `<div class="ch"><div><h2>What I notice</h2><span class="meta">Worked out on this device from your own history. Nothing leaves your phone.</span></div></div><p class="wksum">${weekSummary()}</p>${insCache.length ? insCache.map(insRow).join('') : '<p class="meta">Nothing worth flagging right now. Keep logging and I\'ll learn your patterns.</p>'}`;
}
function weekSummary() {
  const t0 = today(), early = [1, 2].includes(dow(t0)), from = early ? addD(t0, -6) : monday(t0), days = [...Array(Math.round((parseD(t0) - parseD(from)) / 864e5) + 1)].map((_, i) => addD(from, i));
  const tr = trackedIn(from, t0), dn = doneIn(from, t0), totT = Object.values(tr).reduce((a, b) => a + b, 0), totD = Object.values(dn).reduce((a, b) => a + b, 0);
  const topW = Object.entries(tr).sort((a, b) => b[1] - a[1])[0];
  let kept = 0, due = 0; days.filter(d => d < t0).forEach(d => { const sc = dayScore(d); kept += sc.kept; due += sc.due; });
  const ms = days.map(d => +dayLog(d)._m || 0).filter(Boolean);
  const parts = [`${early ? 'Last 7 days' : 'This week'}: <b>${totD}</b> task${totD === 1 ? '' : 's'} done`];
  if (totT) parts.push(`<b>${fmtH(totT)}</b> tracked${topW ? `, most on ${esc(wsOf(topW[0]).name)}` : ''}`);
  if (due) parts.push(`routine <b>${Math.round(kept / due * 100)}%</b> kept`);
  if (ms.length) parts.push(`mood mostly ${MOODS[Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) - 1][0]}`);
  return parts.join(' · ') + '.';
}
function nextBest() {
  const t0 = today(), r = running();
  if (r) return `You're tracking "${r.title}". Finish it, then say "stop".`;
  const B = dayBlocks(t0).filter(b => chk(b) && ['now', 'on'].includes(bState(b, t0)))[0];
  if (B) {
    if (isPlanBlock(B)) return `It's ${B.name} time. Say "plan tomorrow" and I'll open the planner.`;
    const T = blockTasks(B, t0).filter(t => !t.repeat);
    return T.length ? `You're in ${B.name} until ${fmtT(B.end)}. Start with "${T[0].title}" (${fmtH(T[0].dur || 30)})${T[1] ? `, then "${T[1].title}"` : ''}.` : `You're in ${B.name} until ${fmtT(B.end)} with nothing on its list. Pick from Anytime, or say "add … for ${B.name}".`;
  }
  const n = nowMin(), nowT = dayTasks(t0).filter(t => t.time && !isDone(t, t0) && mins(t.time) <= n && mins(t.time) + (+t.dur || 30) > n)[0];
  if (nowT) return `Now: "${nowT.title}" until ${fmtT(hm(mins(nowT.time) + (+nowT.dur || 30)))}.`;
  const O = overdue(); if (O.length) return `Nothing is scheduled right now. Clear the oldest overdue task: "${O[0].title}" (from ${relDay(O[0].date).toLowerCase()}).`;
  const A = live().filter(t => !t.date && !t.repeat && !isDone(t, t0)).sort((a, b) => (a.created || 0) - (b.created || 0));
  if (A.length) return `Nothing is scheduled right now. A good pick from Anytime: "${A[0].title}" (${fmtH(A[0].dur || 30)}).`;
  return 'You\'re clear right now. Take a break, or plan tomorrow.';
}
function insightsText() {
  const L = insights();
  return `${weekSummary().replace(/<\/?b>/g, '')}\n${L.length ? L.slice(0, 5).map(x => '• ' + x.text).join('\n') : 'Nothing worth flagging right now.'}\nI work this out on your device from your own history.`;
}

/* ================= journal ================= */
let jDay = today(), jMon = null;
const jEntry = d => { const L = dayLog(d); return {m: +L._m || 0, e: +L._e || 0, j: L._j || {}}; };
const jHas = d => { const x = jEntry(d); return !!(x.m || (x.j.t && x.j.t.trim()) || (x.j.g || []).some(g => g && g.trim())); };
function renderJournal() {
  const d = jDay, x = jEntry(d), g = x.j.g || ['', '', ''], ae = document.activeElement;
  const all = Object.keys(S.days).filter(jHas).sort();
  $('#jsub').textContent = `${all.length} entr${all.length === 1 ? 'y' : 'ies'} so far. Two minutes a day is plenty.`;
  if (!($('#jentry').contains(ae) && /INPUT|TEXTAREA/.test(ae.tagName))) {
    $('#jentry').innerHTML = `<div class="ch"><div><span class="lbl">${d === today() ? 'Today' : relDay(d)}</span><h2>${DNL[dow(d)]}, ${+d.slice(8)} ${MNL[+d.slice(5, 7) - 1]}</h2></div><div class="dnav"><button class="ic" data-jday="-1" aria-label="Previous day">${I.left}</button>${d === today() ? '' : '<button class="btn ghost sm" data-jday="0">Today</button>'}<button class="ic" data-jday="1" aria-label="Next day"${d >= today() ? ' disabled' : ''}>${I.right}</button></div></div>
      <p class="jq">How are you feeling?</p><div class="moods">${MOODS.map(([e, nm], i) => `<button type="button" class="${x.m === i + 1 ? 'on' : ''}" data-mood="${i + 1}" data-d="${d}" aria-label="${nm}" aria-pressed="${x.m === i + 1}">${e}<small>${nm}</small></button>`).join('')}</div>
      <p class="jq">Energy</p><div class="ens">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="${x.e === i ? 'on' : ''}" data-energy="${i}" data-d="${d}" aria-label="Energy ${i} of 5">${i}</button>`).join('')}</div>
      <p class="jq">Three good things</p><div class="jgood">${['Something small that made you smile', 'Someone you appreciate', 'Something you did well'].map((ph, i) => `<label><span>${i + 1}</span><input type="text" data-jg="${i}" value="${esc(g[i] || '')}" placeholder="${ph}"></label>`).join('')}</div>
      <p class="jq">On your mind</p><div class="jentry"><textarea data-jt placeholder="Write freely. Only you can read this.">${esc(x.j.t || '')}</textarea></div><p class="meta" id="jsaved" style="margin-top:8px">Saves as you type.</p>`;
  }
  const mo = jMon || d.slice(0, 7), [yy, mm] = mo.split('-').map(Number), first = new Date(yy, mm - 1, 1), days = new Date(yy, mm, 0).getDate(), lead = (first.getDay() + 6) % 7;
  let cells = '', cnt = 0, sum = 0;
  for (let i = 1; i <= days; i++) { const dd = `${mo}-${String(i).padStart(2, '0')}`, e = jEntry(dd); if (e.m) { cnt++; sum += e.m; } cells += `<button type="button" class="${e.m ? 'm' + e.m : ''}${dd === d ? ' cur' : ''}" data-jpick="${dd}" aria-label="${i} ${MNL[mm - 1]}${e.m ? ', ' + MOODS[e.m - 1][1] : ''}"${dd > today() ? ' disabled' : ''}>${i}</button>`; }
  const pm = new Date(yy, mm - 2, 1), nm2 = new Date(yy, mm, 1), ym = x2 => `${x2.getFullYear()}-${String(x2.getMonth() + 1).padStart(2, '0')}`;
  $('#jcal').innerHTML = `<div class="ch"><div><span class="lbl">Mood calendar</span><h2>${MNL[mm - 1]} ${yy}</h2></div><div class="dnav"><button class="ic" data-jmon="${ym(pm)}" aria-label="Previous month">${I.left}</button><button class="ic" data-jmon="${ym(nm2)}" aria-label="Next month"${ym(nm2) > today().slice(0, 7) ? ' disabled' : ''}>${I.right}</button></div></div>
    <div class="mcal">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(w => `<span>${w}</span>`).join('')}${'<i></i>'.repeat(lead)}${cells}</div>
    <p class="meta" style="margin-top:12px">${cnt ? `${cnt} day${cnt === 1 ? '' : 's'} logged · average mood ${MOODS[Math.round(sum / cnt) - 1][0]} ${MOODS[Math.round(sum / cnt) - 1][1]}` : 'Pick a mood each day and this fills with colour.'}</p>`;
  const rec = all.slice().reverse().slice(0, 8);
  $('#jrecent').innerHTML = `<div class="ch"><h2>Recent entries</h2></div>${rec.length ? `<ul class="jrl">${rec.map(dd => { const e = jEntry(dd), sn = (e.j.t || (e.j.g || []).filter(Boolean).join(' · ') || '').trim(); return `<li><button type="button" data-jpick="${dd}"><em>${e.m ? MOODS[e.m - 1][0] : '·'}</em><span><b>${relDay(dd)}${dd < addD(today(), -1) ? '' : ''}</b><small>${esc(sn || 'Mood only')}</small></span></button></li>`; }).join('')}</ul>` : '<p class="meta">Your entries will show here.</p>'}`;
}
let jTimer = null;
function saveJournal() {
  const g = $$('#jentry [data-jg]').map(i => i.value), t = ($('#jentry [data-jt]') || {}).value || '';
  setDayVal(jDay, '_j', g.some(Boolean) || t.trim() ? {g, t} : null);
  if (view === 'journal') renderJournal();
  const s = $('#jsaved'); if (s) s.textContent = 'Saved.';
}
document.addEventListener('input', e => {
  if (!e.target.closest('#jentry') || !e.target.matches('[data-jg],[data-jt]')) return;
  const s = $('#jsaved'); if (s) s.textContent = 'Saving…';
  clearTimeout(jTimer); jTimer = setTimeout(saveJournal, 600);
});

/* ================= goals ================= */
const defYear = () => { const n = NOW(); return n.getMonth() >= 10 ? n.getFullYear() + 1 : n.getFullYear(); };
let gYear = defYear();
const goals = () => (Array.isArray(set().goals) ? set().goals : []).filter(g => g && !g.del);
const AREAS = () => wsList().map(w => ({id: w.id, name: w.name, c: w.c})).concat([{id: 'health', name: 'Health and body', c: '#7bd88f'}, {id: 'money', name: 'Money', c: '#f7d154'}, {id: 'growth', name: 'Growth', c: '#9ad0ff'}]);
const areaOf = id => AREAS().find(a => a.id === id) || {id: '', name: 'Other', c: '#c9bcff'};
function gProg(g) {
  if (g.kind === 'count') { const t = +g.target || 0, c = +g.current || 0; return {p: t ? Math.min(1, c / t) : 0, txt: `${fmtNum(c)}${g.unit ? ' ' + g.unit : ''} of ${fmtNum(t)}${g.unit ? ' ' + g.unit : ''}`}; }
  const st = (g.steps || []).filter(s => s && s.t), dn = st.filter(s => s.done).length;
  return {p: st.length ? dn / st.length : 0, txt: st.length ? `${dn} of ${st.length} steps` : 'No steps yet'};
}
const fmtNum = n => Number(n).toLocaleString('en-IN', {maximumFractionDigits: 2});
function ring(p, c) { const C = 2 * Math.PI * 24; return `<div class="gring"><svg viewBox="0 0 58 58"><circle cx="29" cy="29" r="24" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="6"/><circle cx="29" cy="29" r="24" fill="none" stroke="${esc(c)}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}"/></svg><span>${Math.round(p * 100)}%</span></div>`; }
function renderGoals() {
  const G = goals().filter(g => +g.year === gYear), done = G.filter(g => gProg(g).p >= 1).length;
  $('#gsub').textContent = G.length ? `${G.length} goal${G.length === 1 ? '' : 's'}, ${done} done. One small step at a time.` : 'Set a few goals for the year and track each one in small steps.';
  const avg = G.length ? G.reduce((a, g) => a + gProg(g).p, 0) / G.length : 0;
  let h = `<div class="card gtop"><div class="gyr"><button class="ic" data-gyr="-1" aria-label="Previous year">${I.left}</button><b>${gYear}</b><button class="ic" data-gyr="1" aria-label="Next year">${I.right}</button></div>${G.length ? `<div style="display:flex;align-items:center;gap:12px">${ring(avg, 'var(--amb)')}<span class="meta">overall progress</span></div>` : ''}</div>`;
  if (!G.length) h += `<div class="card dempty"><p style="margin:0 0 12px">No goals for ${gYear} yet.</p><button class="btn v" data-gnew>Add your first goal</button></div>`;
  AREAS().concat([{id: '', name: 'Other', c: '#c9bcff'}]).forEach(a => {
    const L = G.filter(g => (AREAS().some(x => x.id === g.area) ? g.area : '') === a.id); if (!L.length) return;
    h += `<section class="garea"><h3><i class="dot" style="--c:${esc(a.c)}"></i>${esc(a.name)}</h3><div class="ggrid">${L.map(g => { const pr = gProg(g); return `<button type="button" class="card gc${pr.p >= 1 ? ' gdone' : ''}" style="--c:${esc(a.c)}" data-gopen="${esc(g.id)}">${ring(pr.p, a.c)}<span><b>${esc(g.title)}</b><small>${esc(pr.txt)}${pr.p >= 1 ? ' · achieved' : ''}</small></span></button>`; }).join('')}</div></section>`;
  });
  $('#gboard').innerHTML = h;
}
function openGoal(id) {
  const g = goals().find(x => x.id === id) || {id: '', title: '', area: set().defWs || '', year: gYear, kind: 'steps', steps: [], current: 0, target: '', unit: ''};
  const stepRow = s => `<label><input type="checkbox"${s.done ? ' checked' : ''} aria-label="Step done"><input type="text" value="${esc(s.t || '')}" placeholder="A step towards it"><button type="button" class="ic" data-gstepdel aria-label="Remove step">${I.x}</button></label>`;
  openModal(`<form data-gform="${esc(g.id)}" autocomplete="off"><h2>${g.id ? 'Edit goal' : 'New goal'}</h2>
    <div class="f"><span>Goal</span><input name="title" required value="${esc(g.title)}" placeholder="e.g. Speak at 5 international events"></div>
    <div class="row" style="gap:10px"><div class="f" style="flex:1 1 180px"><span>Area</span><select name="area">${AREAS().map(a => `<option value="${esc(a.id)}"${a.id === g.area ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
    <div class="f" style="flex:0 1 120px"><span>Year</span><select name="year">${[0, 1, 2, -1].map(k => gYear + k).sort().map(y => `<option${+g.year === y ? ' selected' : ''}>${y}</option>`).join('')}</select></div></div>
    <div class="f"><span>Track it by</span><div class="seg3" role="group"><button type="button" data-gkind="steps" class="${g.kind !== 'count' ? 'on' : ''}">Steps</button><button type="button" data-gkind="count" class="${g.kind === 'count' ? 'on' : ''}">A number</button></div><input type="hidden" name="kind" value="${g.kind === 'count' ? 'count' : 'steps'}"></div>
    <div data-gk="steps"${g.kind === 'count' ? ' hidden' : ''}><div class="gsteps" id="gsteps">${(g.steps || []).map(stepRow).join('') || stepRow({})}</div><button type="button" class="btn ghost sm" data-gstepadd>${I.plus} Add a step</button></div>
    <div data-gk="count"${g.kind === 'count' ? '' : ' hidden'}><div class="gnum"><label class="f"><span>Now</span><input name="current" type="number" step="any" value="${esc(g.current || 0)}"></label><label class="f"><span>Target</span><input name="target" type="number" step="any" value="${esc(g.target || '')}"></label><label class="f"><span>Unit</span><input name="unit" value="${esc(g.unit || '')}" placeholder="₹, books, hours"></label></div></div>
    <div class="row" style="margin-top:16px"><button class="btn v">Save goal</button><button type="button" class="btn ghost" data-close>Cancel</button>${g.id ? `<button type="button" class="btn ghost danger" data-gdel="${esc(g.id)}">Delete</button>` : ''}</div></form>`);
}

const HH = 64;
function renderTL() {
  const st = set(), s0 = (+st.start) * 60, e0 = Math.max(s0 + 60, (+st.end) * 60), d = curDay, tl = $('#tl');
  tl.style.height = ((e0 - s0) / 60 * HH + 12) + 'px';
  let h = '';
  for (let m = s0; m < e0; m += 60) h += `<div class="hr" style="top:${(m - s0) / 60 * HH}px"><span>${fmtT(hm(m))}</span></div>`;
  dayBlocks(d).forEach(b => { const a = Math.max(mins(b.start), s0), z = Math.min(mins(b.end), e0); if (z > a) h += `<div class="band" style="top:${(a - s0) / 60 * HH}px;height:${(z - a) / 60 * HH}px;--c:${esc(wsOf(b.ws).c)}"><span>${esc(b.name)}</span></div>`; });
  const items = [];
  dayTasks(d).filter(t => t.time).forEach(t => { const s = mins(t.time); items.push({k: 't', t, s, e: s + (+t.dur || 30)}); });
  eventsOn(d).filter(e => !e.allDay && e.start).forEach(e => { const s = mins(e.start); items.push({k: 'e', ev: e, s, e: Math.max(s + 15, mins(e.end) || s + 30)}); });
  items.sort((a, b) => a.s - b.s);
  let lanes = [], grp = [], gEnd = -1;
  const close = () => { grp.forEach(x => { x.n = Math.max(1, lanes.length); }); grp = []; lanes = []; };
  items.forEach(it => {
    if (it.s >= gEnd) { close(); gEnd = it.e; } else gEnd = Math.max(gEnd, it.e);
    let i = lanes.findIndex(x => x <= it.s); if (i < 0) { i = lanes.length; lanes.push(0); } lanes[i] = it.e; it.l = i; grp.push(it);
  });
  close();
  items.forEach(it => {
    const n = it.n, a = Math.max(it.s, s0), b = Math.min(it.e, e0); if (b <= s0 || a >= e0) return;
    const pos = `top:${(a - s0) / 60 * HH + 1}px;height:${Math.max(28, (b - a) / 60 * HH - 3)}px;left:calc(56px + (100% - 60px) * ${it.l} / ${n});width:calc((100% - 60px) / ${n} - 4px)`;
    if (it.k === 'e') { h += `<div class="blk ev" style="${pos}"><div><b>${esc(it.ev.title)}</b><small>${fmtT(it.ev.start)} to ${fmtT(it.ev.end)} · Calendar</small></div></div>`; return; }
    const t = it.t, w = wsOf(t.ws), dn = isDone(t, d);
    h += `<div class="blk${dn ? ' done' : ''}${t.run ? ' run' : ''}" draggable="true" data-drag="${esc(t.id)}" data-edit="${esc(t.id)}" data-on="${d}" style="${pos};--c:${esc(w.c)}"><button class="ck sm" data-ck="${esc(t.id)}" data-d="${d}" aria-label="Mark done">${I.check}</button><div><b>${esc(t.title)}</b><small>${fmtT(t.time)} · ${fmtH(t.dur || 30)}${t.repeat ? ' · repeats' : ''}${t.cal ? ' · reminder on' : ''}</small></div></div>`;
  });
  if (d === today()) { const n2 = nowMin(); if (n2 >= s0 && n2 <= e0) h += `<div class="now" style="top:${(n2 - s0) / 60 * HH}px"></div>`; }
  tl.innerHTML = h;
  if (!scrolled) { scrolled = true; $('#tlw').scrollTop = Math.max(0, ((d === today() ? nowMin() : s0 + 180) - s0) / 60 * HH - 120); }
}
function li(t, d, showDay) {
  const w = wsOf(t.ws), dn = d ? isDone(t, d) : false, bits = [];
  if (showDay && t.date) bits.push(relDay(t.date));
  if (t.time) bits.push(fmtT(t.time));
  bits.push(fmtH(t.dur || 30));
  return `<li class="ti${dn ? ' done' : ''}" draggable="true" data-drag="${esc(t.id)}" style="--c:${esc(w.c)}"><button class="ck" data-ck="${esc(t.id)}" data-d="${d || ''}" aria-label="Mark done">${I.check}</button><div class="tt" data-edit="${esc(t.id)}" data-on="${d || ''}"><b>${esc(t.title)}</b><small><i class="dot" style="--c:${esc(w.c)}"></i>${esc(w.name)} · ${bits.map(esc).join(' · ')}${t.repeat ? ' · repeats' : ''}</small></div>${!t.repeat && t.date !== today() && !dn ? `<button class="btn ghost sm" data-totoday="${esc(t.id)}" aria-label="Fit ${esc(t.title)} into today">Today</button>` : ''}${t.run ? `<button class="ic" data-stop="${esc(t.id)}" aria-label="Stop timer" style="color:var(--amb)">${I.stop}</button>` : `<button class="ic" data-play="${esc(t.id)}" aria-label="Start timer">${I.play}</button>`}</li>`;
}
function renderList() {
  const ov = overdue().length, an = anytime().length;
  $$('#tseg button').forEach(b => {
    b.classList.toggle('on', b.dataset.s === seg && !q);
    const c = b.dataset.s === 'over' ? ov : b.dataset.s === 'any' ? an : 0;
    b.innerHTML = {day: curDay === today() ? 'Today' : fmtDay(curDay), any: 'Anytime', over: 'Overdue', next: 'Upcoming'}[b.dataset.s] + (c ? `<b>${c}</b>` : '');
  });
  let html = '';
  if (q) {
    const qq = q.toLowerCase(), R = live().filter(t => (t.title + ' ' + (t.notes || '') + ' ' + wsOf(t.ws).name).toLowerCase().includes(qq)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    html = R.length ? R.slice(0, 80).map(t => li(t, t.date && !t.repeat ? t.date : today(), true)).join('') : `<li class="empty">No tasks match "${esc(q)}"</li>`;
  } else if (seg === 'day') {
    const T = dayTasks(curDay);
    html = T.length ? T.map(t => li(t, curDay)).join('') : `<li class="empty">Nothing planned for ${curDay === today() ? 'today' : fmtDay(curDay)}. Add something above, or pull from Anytime.</li>`;
  } else if (seg === 'any') {
    const T = anytime();
    html = T.length ? T.map(t => li(t, today())).join('') : '<li class="empty">No floating tasks. Type "anytime" in quick add to park one here.</li>';
  } else if (seg === 'over') {
    const T = overdue();
    html = T.length ? `<li style="list-style:none"><button class="btn sm" data-mvall="${today()}" data-from="over" style="width:100%">Move all ${T.length} to today</button></li>` + T.map(t => li(t, t.date, true)).join('') : '<li class="empty">Nothing overdue.</li>';
  } else {
    const T = live().filter(t => t.date && !t.repeat && t.date > today() && t.date <= addD(today(), 14)).sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b));
    html = T.length ? T.map(t => li(t, t.date, true)).join('') : '<li class="empty">Nothing in the next two weeks.</li>';
  }
  $('#tlist').innerHTML = html;
}
function renderWs(T) {
  const by = {};
  T.forEach(t => { by[t.ws] = (by[t.ws] || 0) + (+t.dur || 0); });
  const tot = Object.values(by).reduce((a, b) => a + b, 0);
  $('#wsh').textContent = tot ? fmtH(tot) + ' planned' : '';
  if (!tot) { $('#wsbar').innerHTML = '<p class="empty">Plan a few tasks and see how the day splits across your work.</p>'; return; }
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
  $('#wsbar').innerHTML = `<div class="wsb">${rows.map(([id, m]) => `<i style="width:${m / tot * 100}%;--c:${esc(wsOf(id).c)}" title="${esc(wsOf(id).name)}"></i>`).join('')}</div><ul class="wsl">${rows.map(([id, m]) => `<li><i class="dot" style="--c:${esc(wsOf(id).c)}"></i><span>${esc(wsOf(id).name)}</span><b>${fmtH(m)} · ${Math.round(m / tot * 100)}%</b></li>`).join('')}</ul>`;
}

/* ================= render: week ================= */
function monday(s) { const d = parseD(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); }
function renderWeek() {
  const m0 = monday(addD(today(), wkOff * 7)), days = [...Array(7)].map((_, i) => addD(m0, i));
  const a = parseD(days[0]), b = parseD(days[6]);
  $('#wkt').textContent = (wkOff === 0 ? 'This week' : wkOff === 1 ? 'Next week' : wkOff === -1 ? 'Last week' : 'Week') + ' · ' + a.getDate() + ' ' + MN[a.getMonth()] + ' to ' + b.getDate() + ' ' + MN[b.getMonth()];
  $('#wkg').innerHTML = days.map(d => {
    const T = dayTasks(d), dn = T.filter(t => isDone(t, d)).length, pd = parseD(d), sc = dayScore(d);
    return `<div class="card wd${d === today() ? ' today' : ''}" data-dropday="${d}"><div class="wdh"><b class="n">${pd.getDate()}</b><span>${DNL[pd.getDay()]}${sc.due && d <= today() ? ' · routine ' + Math.round(sc.pct) + '%' : paused(d) ? ' · paused' : ''}</span></div>${d >= today() ? `<button class="btn ${isPlanned(d) ? 'ghost' : 'v'} sm wpl" data-plan="${d}">${isPlanned(d) ? I.check + 'Planned' : 'Plan this day'}</button>` : ''}<i class="mb"><i style="width:${T.length ? dn / T.length * 100 : 0}%"></i></i>
      <ul>${eventsOn(d).map(e => `<li class="chip ev"><span>${e.allDay ? '' : '<em>' + fmtT(e.start) + '</em> '}${esc(e.title)}</span></li>`).join('')}${T.map(t => `<li class="chip${isDone(t, d) ? ' done' : ''}" draggable="true" data-drag="${esc(t.id)}" data-edit="${esc(t.id)}" data-on="${d}" style="--c:${esc(wsOf(t.ws).c)}"><button class="ck sm${isDone(t, d) ? ' on' : ''}" data-ck="${esc(t.id)}" data-d="${d}" aria-label="Mark done">${I.check}</button><span>${t.time ? '<em>' + fmtT(t.time) + '</em> ' : ''}${esc(t.title)}</span></li>`).join('')}</ul>
      <button class="add" data-new data-d="${d}">+ Add</button></div>`;
  }).join('');
}

/* ================= render: routine ================= */
function renderRoutine() {
  const lv = level(), d = today();
  const lvOpen = LS.get('dp.lvopen', false);
  $('#lvtog').setAttribute('aria-expanded', lvOpen ? 'true' : 'false');
  $('#lvtog').innerHTML = `<span>Level: <b>${LEVELS[lv].name}</b></span><span class="lvs">${LEVELS[lv].s}</span><span class="lvch">${lvOpen ? 'Close' : 'Change'}</span><svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
  $('#levels').hidden = !lvOpen;
  $('#levels').innerHTML = Object.entries(LEVELS).map(([k, v]) => `<button class="lvc${k === lv ? ' on' : ''}" data-level="${k}"><b>${v.name}</b><span>${v.d}</span><small>${v.s}</small></button>`).join('');
  $('#pausebox').innerHTML = paused(d) ? `<span class="lv paused">${I.pause}Paused · ${esc(dayLog(d)._pause)}</span><button class="btn ghost sm" data-resume>Resume</button>` : `<button class="btn ghost sm" data-pausemod>${I.pause} Travelling / event</button>`;
  const B = blocks();
  $('#rseedbtn').hidden = B.length > 0;
  if (!typing($('#blist'))) {
    $('#blist').innerHTML = B.length ? B.map(b => { const ds = bDays(b); return `<div class="brow" style="--c:${esc(wsOf(b.ws).c)}" data-bid="${esc(b.id)}">
      <input type="text" class="bn" data-bf="name" value="${esc(b.name)}" aria-label="Block name">
      <select data-bf="ws" aria-label="Workstream"><option value="">No workstream</option>${wsList().map(w => `<option value="${esc(w.id)}"${w.id === b.ws ? ' selected' : ''}>${esc(w.name)}</option>`).join('')}</select>
      <input type="time" data-bf="start" value="${esc(b.start)}" aria-label="Start time"><input type="time" data-bf="end" value="${esc(b.end)}" aria-label="End time">
      <button class="ic" data-bdel="${esc(b.id)}" aria-label="Remove block">${I.trash}</button>
      <div class="bx"><div class="dchips">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button type="button" class="${ds.includes(i) ? 'on' : ''}" data-bday="${i}" aria-label="${DNL[i]}">${'SMTWTFS'[i]}</button>`).join('')}</div>
      <label class="mini"><input type="checkbox" data-bf="chk"${chk(b) ? ' checked' : ''}> Check in</label><label class="mini"><input type="checkbox" data-bf="plan"${isPlanBlock(b) ? ' checked' : ''}> Plan tomorrow block</label></div>
      <div class="bcl"><span class="mini">Checklist</span>${items(b).map((it, i) => `<span class="clx">${esc(it)}<button type="button" data-cldel="${i}" aria-label="Remove ${esc(it)}">${I.x}</button></span>`).join('')}<input type="text" data-cladd placeholder="${items(b).length ? 'Add another item' : 'Optional: add items like Exercise'}" aria-label="Add a checklist item to ${esc(b.name)}"></div></div>`; }).join('') : '<p class="empty">No blocks yet. Load the suggested routine, or add your own.</p>';
  }
  renderConsistency();
}
function renderConsistency() {
  const t = today(), cells = [...Array(35)].map((_, i) => addD(t, i - 34));
  $('#heat').innerHTML = cells.map(d => { const sc = dayScore(d), pz = paused(d), f = !pz && sc.due ? sc.kept / sc.due : 0; return `<i class="${d === t ? 't' : ''}${pz ? ' pz' : ''}" title="${fmtDay(d)}: ${pz ? 'paused' : sc.due ? Math.round(f * 100) + '% kept' : 'nothing due'}" style="${f ? `background:color-mix(in oklab,var(--amb) ${Math.round(f * 100)}%,var(--vio2));opacity:${(.35 + f * .65).toFixed(2)};box-shadow:0 0 ${Math.round(f * 16)}px color-mix(in srgb,var(--amb) ${Math.round(f * 55)}%,transparent)` : ''}"></i>`; }).join('');
  const sc = dayScore(t), last7 = [...Array(7)].map((_, i) => addD(t, -i - 1));
  let k = 0, n = 0; last7.forEach(d => { if (paused(d)) return; const x = dayScore(d); k += x.kept; n += x.due; });
  const planned = last7.filter(d => isPlanned(d)).length;
  $('#hstat').innerHTML = `<div><b class="n">${sc.due ? String(sc.kept).replace('.5', '½') + '/' + sc.due : '–'}</b><span>kept today</span></div><div><b class="n">${streakR()}</b><span>day streak</span></div><div><b class="n">${n ? Math.round(k / n * 100) + '%' : '–'}</b><span>kept, last 7 days</span></div><div><b class="n">${planned}/7</b><span>days planned ahead</span></div>`;
}
/* ================= render: money ================= */
function renderMoney() {
  const ym = ymOff(mOff), F = fin(), E = exps().filter(e => e.date.startsWith(ym)), t = today(), isCur = mOff === 0;
  const [yy, mm] = ym.split('-').map(Number), mName = MNL[mm - 1];
  const spent = E.reduce((s, e) => s + (+e.amount || 0), 0), bud = F.cats.reduce((s, c) => s + (+c.b || 0), 0);
  const dLeft = isCur ? dimOf(ym) - parseD(t).getDate() + 1 : 0;
  $('#mlabel').textContent = isCur ? 'This month' : mName + ' ' + yy;
  $('#mtitle').textContent = !E.length ? `Nothing spent in ${mName} yet` : bud ? `${fmtR(spent)} spent in ${mName} · ${spent <= bud ? fmtR(bud - spent) + ' left' : fmtR(spent - bud) + ' over budget'}` : `${fmtR(spent)} spent in ${mName}`;
  const byCat = {}; E.forEach(e => { byCat[e.cat] = (byCat[e.cat] || 0) + (+e.amount || 0); });
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  $('#mkpi').innerHTML = [
    ['Spent', fmtR(spent), E.length + ' expense' + (E.length === 1 ? '' : 's'), 'a'],
    bud ? ['Budget left', spent > bud ? '−' + fmtR(spent - bud) : fmtR(bud - spent), 'of ' + fmtR(bud), spent > bud ? 'bad' : ''] : ['Budget', 'Not set', 'Set category budgets below', ''],
    ['Safe per day', isCur && bud ? fmtR(Math.max(0, bud - spent) / Math.max(1, dLeft)) : '–', isCur && bud ? dLeft + ' days left' : isCur ? 'Needs a budget' : 'Past month', ''],
    ['Biggest category', top ? fmtR(top[1]) : '–', top ? catOf(top[0]).name + ' · ' + Math.round(top[1] / spent * 100) + '%' : 'No spending yet', '']
  ].map(([l, v, s, c]) => `<div class="card kpi ${c}"><span>${l}</span><b class="n">${esc(v)}</b><small>${esc(s)}</small></div>`).join('');
  const al = [];
  F.cats.forEach(c => { const sp = byCat[c.id] || 0; if (+c.b && sp >= .8 * c.b) al.push({bad: sp > c.b, t: `${c.name} is at ${Math.round(sp / c.b * 100)}% of its ${fmtR(c.b)} budget${isCur ? ' with ' + dLeft + ' day' + (dLeft === 1 ? '' : 's') + ' left' : ''}.`}); });
  if (isCur) F.accts.filter(a => a.type === 'card' && +a.due).forEach(a => { const cy = cardCycle(a), dd = Math.round((parseD(cy.due) - parseD(t)) / 864e5); if (dd <= 5) al.push({bad: dd <= 1, t: `${a.name} bill is due ${dd === 0 ? 'today' : dd === 1 ? 'tomorrow' : 'in ' + dd + ' days'} (${fmtDay(cy.due)}).`}); });
  $('#malerts').innerHTML = al.map(a => `<div class="alert${a.bad ? ' bad' : ''}">${I.alert}<span>${esc(a.t)}</span></div>`).join('');
  const cats = F.cats.slice().sort((a, b) => (byCat[b.id] || 0) - (byCat[a.id] || 0));
  const mx = Math.max(1, ...cats.map(c => Math.max(+c.b || 0, byCat[c.id] || 0)));
  $('#mbudh').textContent = bud ? fmtR(bud) + ' a month' : 'No limits set';
  $('#mbud').innerHTML = cats.filter(c => byCat[c.id] || +c.b).map(c => { const sp = byCat[c.id] || 0, over = +c.b && sp > c.b; return `<div class="r${over ? ' over' : ''}" style="--c:${esc(catC(c))}"><span title="${esc(c.name)}">${esc(c.name)}</span><div class="tr">${+c.b ? `<i class="p" style="width:${c.b / mx * 100}%"></i>` : ''}<i class="a" style="width:${sp / mx * 100}%"></i></div><b>${fmtR(sp)}${+c.b ? ' / ' + fmtR(c.b) : ''}</b></div>`; }).join('') || '<p class="empty">Add an expense and set budgets to see how each category is doing.</p>';
  const days = dimOf(ym), byDay = Array(days).fill(0); E.forEach(e => { byDay[+e.date.slice(8) - 1] += +e.amount || 0; });
  const mxd = Math.max(1, ...byDay), avg = spent / (isCur ? parseD(t).getDate() : days);
  $('#mdailyh').textContent = spent ? 'Average ' + fmtR(avg) + ' a day' : '';
  $('#mdaily').innerHTML = byDay.map((v, i) => { const d = ym + '-' + pad(i + 1); return `<div class="c${d === t ? ' t' : ''}" title="${fmtDay(d)}: ${fmtR(v)}"><div class="bar" style="height:${Math.max(3, v / mxd * 88)}%"><i style="height:${v ? 100 : 0}%"></i></div><small>${i % 5 === 0 || i === days - 1 ? i + 1 : '&nbsp;'}</small></div>`; }).join('');
  $('#macct').innerHTML = F.accts.map(a => { const sp = E.filter(e => e.acct === a.id).reduce((s, e) => s + (+e.amount || 0), 0); let sub = 'This month';
    if (a.type === 'card') { const cy = cardCycle(a); if (cy.bs) { const bill = exps().filter(e => e.acct === a.id && e.date >= cy.bs && e.date <= t).reduce((s, e) => s + (+e.amount || 0), 0); sub = `Current bill ${fmtR(bill)} since ${fmtDay(cy.bs)}`; } if (cy.due) sub += ` · due ${fmtDay(cy.due)}`; }
    return `<div class="dac"><div><b>${esc(a.name)}</b><small>${esc(sub)}</small></div><span class="n">${fmtR(sp)}</span></div>`; }).join('');
  const ql = mq.toLowerCase(), L = E.filter(e => !ql || (e.note + ' ' + catOf(e.cat).name + ' ' + acctOf(e.acct).name).toLowerCase().includes(ql)).sort((a, b) => b.date.localeCompare(a.date) || (+b.created || 0) - (+a.created || 0));
  $('#mcount').textContent = L.length + ' in ' + mName;
  let lastD = '';
  const DP = dupPairs(E);
  $('#mdup').innerHTML = DP.slice(0, 3).map(([a, b]) => `<div class="dupn"><p><b>Possible double entry</b> on ${relDay(a.date)}${a.date !== b.date ? ' and ' + relDay(b.date) : ''}: ${spendLine(a)} and ${spendLine(b)}. A bill and its payment slip?</p><div class="row" style="margin:0;gap:8px;flex-wrap:wrap"><button class="btn sm" data-dupm="${esc(a.id + '|' + b.id)}">Merge into one</button><button class="btn ghost sm" data-dupn="${esc(pairKey(a, b))}">Not the same</button></div></div>`).join('');
  $('#mlist').innerHTML = L.length ? L.slice(0, 200).map(e => { const c = {...catOf(e.cat), c: catC(catOf(e.cat))}, hd = e.date !== lastD ? `<li class="xd">${relDay(e.date)}</li>` : ''; lastD = e.date; return hd + `<li class="xi" data-xedit="${esc(e.id)}" style="--c:${esc(c.c)}"><i class="dot"></i><div><b>${esc(e.note || c.name)}</b><small>${esc(c.name)} · ${esc(acctOf(e.acct).name)}${e.rec ? ' · recurring' : ''}${files(e).length ? ' · bill' + (files(e).length > 1 ? 's' : '') : ''}</small></div><span class="n">${fmtR(e.amount)}</span></li>`; }).join('') : '<li class="empty">No expenses here yet.</li>';
  if (!msel.cat || !F.cats.some(c => c.id === msel.cat)) msel.cat = F.cats[0].id;
  if (!msel.acct || !F.accts.some(a => a.id === msel.acct)) msel.acct = F.defAcct && F.accts.some(a => a.id === F.defAcct) ? F.defAcct : F.accts[0].id;
  $('#m-cats').innerHTML = F.cats.map(c => `<button type="button" class="${c.id === msel.cat ? 'on' : ''}" data-mcat="${esc(c.id)}" style="--c:${esc(catC(c))}">${esc(c.name)}</button>`).join('');
  $('#m-accts').innerHTML = F.accts.map(a => `<button type="button" class="${a.id === msel.acct ? 'on' : ''}" data-macct="${esc(a.id)}">${esc(a.name)}</button>`).join('');
  if (!$('#m-date').value) $('#m-date').value = t;
  $('#mrec').innerHTML = F.rec.length ? F.rec.map(r => `<div class="dac"><div><b>${esc(r.name)}</b><small>${esc(catOf(r.cat).name)} · ${esc(acctOf(r.acct).name)} · every month on day ${+r.day || 1}</small></div><span class="n">${fmtR(r.amount)}</span><button class="ic" data-recdel="${esc(r.id)}" aria-label="Remove ${esc(r.name)}">${I.x}</button></div>`).join('') : '<p class="empty">Rent, EMIs, subscriptions: add them once and they log themselves.</p>';
  const opts = (L2, sel) => L2.map(x => `<option value="${esc(x.id)}"${x.id === sel ? ' selected' : ''}>${esc(x.name)}</option>`).join('');
  if (!typing($('#recform'))) { $('#r-cat').innerHTML = opts(F.cats, 'rent'); $('#r-acct').innerHTML = opts(F.accts, F.defAcct); }
  if (!typing($('#cedit'))) $('#cedit').innerHTML = F.cats.map((c, i) => `<div class="erow"><input type="color" value="${esc(c.c)}" data-cf="c" data-ci="${i}" aria-label="Colour"><input type="text" value="${esc(c.name)}" data-cf="name" data-ci="${i}" aria-label="Category name"><input type="number" value="${+c.b || 0}" min="0" data-cf="b" data-ci="${i}" aria-label="Monthly budget" inputmode="numeric"><button class="ic" data-cdel="${i}" aria-label="Remove ${esc(c.name)}">${I.x}</button></div>`).join('');
  if (!typing($('#aedit'))) $('#aedit').innerHTML = F.accts.map((a, i) => `<div class="arow"><input type="text" value="${esc(a.name)}" data-af="name" data-ai="${i}" aria-label="Payment method name"><select data-af="type" data-ai="${i}" aria-label="Type"><option value="cash"${a.type === 'cash' ? ' selected' : ''}>Cash</option><option value="bank"${a.type === 'bank' ? ' selected' : ''}>UPI / bank</option><option value="card"${a.type === 'card' ? ' selected' : ''}>Credit card</option></select>${a.type === 'card' ? `<input type="number" min="1" max="31" value="${+a.bill || ''}" placeholder="Bill" data-af="bill" data-ai="${i}" aria-label="Bill day" class="cardonly"><input type="number" min="1" max="31" value="${+a.due || ''}" placeholder="Due" data-af="due" data-ai="${i}" aria-label="Due day" class="cardonly">` : '<span class="cardonly"></span><span class="cardonly"></span>'}<button class="ic" data-adel="${i}" aria-label="Remove ${esc(a.name)}">${I.x}</button></div>`).join('');
}
function expEditor(id) {
  const e = S.exp[id]; if (!e) return; const F = fin();
  openModal(`<form class="ef" id="xf"><h2>Edit expense</h2>
    <label class="f">Amount (₹)<input type="number" id="x-amt" min="0" step="any" inputmode="decimal" value="${+e.amount}"></label>
    <div class="g2"><label class="f">Category<select id="x-cat">${F.cats.map(c => `<option value="${esc(c.id)}"${c.id === e.cat ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label class="f">Paid with<select id="x-acct">${F.accts.map(a => `<option value="${esc(a.id)}"${a.id === e.acct ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label></div>
    <div class="g2"><label class="f">Date<input type="date" id="x-date" value="${esc(e.date)}"></label><label class="f">Note<input type="text" id="x-note" value="${esc(e.note)}"></label></div>
    <div class="billrow">${files(e).map((f, i) => `<a class="btn ghost sm" href="${billUrl(f)}" target="_blank" rel="noopener">${CLIP} View bill${files(e).length > 1 ? ' ' + (i + 1) : ''}</a>`).join('')}${files(e).length ? '<button type="button" class="btn ghost sm" id="x-unbill">Remove bills</button>' : ''}<label class="btn ghost sm">${CLIP} ${files(e).length ? 'Add another' : 'Attach bill'}<input type="file" id="x-bill" accept="image/*,application/pdf" hidden></label>${files(e).length ? '' : '<span class="meta">Photo or PDF</span>'}</div>
    <div class="row end"><button type="button" class="btn ghost danger" id="x-del">${I.trash} Delete</button><span class="sp"></span><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">Save</button></div></form>`);
  $('#xf').onsubmit = ev => { ev.preventDefault(); const a = parseFloat($('#x-amt').value); if (!(a > 0)) return; put('exp', {...e, amount: a, cat: $('#x-cat').value, acct: $('#x-acct').value, date: $('#x-date').value || e.date, note: $('#x-note').value.trim()}); closeModal(); toast('Saved'); };
  const xb = $('#x-bill'); if (xb) xb.onchange = async ev => { const f = ev.target.files && ev.target.files[0]; if (!f) return; closeModal(); if (await attachBill(id, f)) expEditor(id); };
  const xu = $('#x-unbill'); if (xu) xu.onclick = () => { put('exp', {...S.exp[id], file: ''}); closeModal(); toast('Bills removed from the expense. The files stay in your Google Drive.', () => put('exp', {...S.exp[id], file: e.file})); };
  $('#x-del').onclick = () => { put('exp', {...e, del: true}); closeModal(); toast('Expense deleted', () => put('exp', {...S.exp[id], del: false})); };
}

/* ================= render: inbox ================= */
const notes = k => Object.values(S.notes).filter(n => !n.del && !n.done && n.kind === k).sort((a, b) => (+b.created || 0) - (+a.created || 0));
function renderInbox() {
  const ideas = notes('idea'), waits = notes('wait').sort((a, b) => (a.since || '').localeCompare(b.since || ''));
  $('#ideas').innerHTML = ideas.length ? ideas.map(n => `<li class="ni"><div><b>${esc(n.text)}</b><small>${relDay(ymd(tzD(+n.created || Date.now())))}</small></div><button class="btn ghost sm" data-n2t="${esc(n.id)}">${I.arrow} Task</button><button class="ic" data-ndel="${esc(n.id)}" aria-label="Delete idea">${I.x}</button></li>`).join('') : '<li class="empty">Your idea inbox is empty. Anything you type here stays until you act on it.</li>';
  $('#waits').innerHTML = waits.length ? waits.map(n => { const dd = Math.round((parseD(today()) - parseD(n.since || today())) / 864e5); return `<li class="ni"><div><b>${esc(n.text)}</b><small>${n.who ? 'from ' + esc(n.who) + ' · ' : ''}since ${relDay(n.since || today())}</small></div><span class="age${dd >= 3 ? ' hot' : ''}">${dd}d</span><button class="btn ghost sm" data-nfu="${esc(n.id)}">Follow up</button><button class="ic" data-ndone="${esc(n.id)}" aria-label="Received">${I.check}</button></li>`; }).join('') : '<li class="empty">Not waiting on anyone. Add a reply or delivery you expect, and it starts counting days.</li>';
}

/* ================= render: reports ================= */
function rangeDays() {
  if (rr === 'week') { const m = monday(today()); return [...Array(7)].map((_, i) => addD(m, i)); }
  const n = rr === '30' ? 30 : 7; return [...Array(n)].map((_, i) => addD(today(), i - n + 1));
}
function renderReports() {
  renderInsightsCard();
  const days = rangeDays(), t = today(), past = days.filter(d => d <= t);
  let occ = 0, dn = 0, plan = 0, trk = 0; const byP = {}, byA = {}, per = [];
  days.forEach(d => {
    const T = dayTasks(d); let o = 0, k = 0;
    T.forEach(x => { plan += +x.dur || 0; byP[x.ws] = (byP[x.ws] || 0) + (+x.dur || 0); if (d <= t) { o++; if (isDone(x, d)) k++; } });
    live().forEach(x => { const a = actual(x, d); if (a) { trk += a; byA[x.ws] = (byA[x.ws] || 0) + a; } });
    occ += o; dn += k; per.push({d, o, k});
  });
  const rx = runExtra(t); if (days.includes(t) && rx) { trk += rx; const r = running(); byA[r.ws] = (byA[r.ws] || 0) + rx; }
  let rk = 0, rd = 0; const byB = {}, why = {};
  past.forEach(d => dayBlocks(d).forEach(b => { const s = bState(b, d); if (!['kept', 'partly', 'skipped', 'pending'].includes(s)) return; const v = s === 'kept' ? 1 : s === 'partly' ? .5 : 0; rk += v; rd++; const k = b.name; byB[k] = byB[k] || {k: 0, n: 0, c: wsOf(b.ws).c}; byB[k].k += v; byB[k].n++; const L = dayLog(d)[b.id]; if ((s === 'skipped' || s === 'partly') && L && L.r) why[L.r] = (why[L.r] || 0) + 1; }));
  const top = Object.entries(byA).sort((a, b) => b[1] - a[1])[0];
  const lbl = rr === 'week' ? 'this week' : rr === '30' ? 'in the last 30 days' : 'in the last 7 days';
  $('#rtitle').textContent = rd && rk / rd < .6 ? `You kept ${Math.round(rk / rd * 100)}% of your routine ${lbl}. Time to tighten up.` : top && trk > 0 ? `${wsOf(top[0]).name} took ${Math.round(top[1] / trk * 100)}% of your tracked time ${lbl}` : occ ? `You finished ${dn} of ${occ} tasks ${lbl}` : 'Track time and keep your routine, and your week tells its story here';
  const plannedN = past.filter(d => isPlanned(d)).length;
  $('#kpis').innerHTML = [
    ['Routine kept', rd ? Math.round(rk / rd * 100) + '%' : '–', rd ? `${String(rk).replace('.5', '½')} of ${rd} blocks · ${streakR()}-day streak` : 'No routine blocks yet', 1],
    ['Tasks finished', occ ? Math.round(dn / occ * 100) + '%' : '–', `${dn} of ${occ} due so far`],
    ['Time tracked', fmtH(trk), plan ? Math.round(trk / plan * 100) + '% of ' + fmtH(plan) + ' planned' : 'No plan yet'],
    ['Days planned ahead', past.length ? plannedN + ' of ' + past.length : '–', plannedN ? 'Planned with Plan tomorrow' : 'Use Plan tomorrow each evening']
  ].map(([l, v, s, a]) => `<div class="card kpi${a ? ' a' : ''}"><span>${l}</span><b class="n">${esc(v)}</b><small>${esc(s)}</small></div>`).join('');
  const mx = Math.max(1, ...per.map(p => p.o)), show = per.length > 14;
  $('#rcols').innerHTML = per.map((p, i) => `<div class="c${p.d === t ? ' t' : ''}" title="${fmtDay(p.d)}: ${p.k} of ${p.o}"><b>${p.o ? p.k : ''}</b><div class="bar" style="height:${Math.max(4, p.o / mx * 82)}%"><i style="height:${p.o ? p.k / p.o * 100 : 0}%"></i></div><small>${!show || i % 5 === 0 || i === per.length - 1 ? (show ? parseD(p.d).getDate() : DN[dow(p.d)]) : '&nbsp;'}</small></div>`).join('');
  const ids = [...new Set([...Object.keys(byP), ...Object.keys(byA)])].sort((a, b) => ((byA[b] || 0) - (byA[a] || 0)) || ((byP[b] || 0) - (byP[a] || 0)));
  const mx2 = Math.max(1, ...ids.map(id => Math.max(byP[id] || 0, byA[id] || 0)));
  $('#rws').innerHTML = ids.length ? ids.map(id => { const w = wsOf(id); return `<div class="r" style="--c:${esc(w.c)}"><span title="${esc(w.name)}">${esc(w.name)}</span><div class="tr"><i class="p" style="width:${(byP[id] || 0) / mx2 * 100}%"></i><i class="a" style="width:${(byA[id] || 0) / mx2 * 100}%"></i></div><b>${fmtH(byA[id] || 0)} / ${fmtH(byP[id] || 0)}</b></div>`; }).join('') : '<p class="empty">No planned or tracked time in this range yet.</p>';
  const BB = Object.entries(byB).sort((a, b) => b[1].k / b[1].n - a[1].k / a[1].n);
  $('#rblk').innerHTML = BB.length ? BB.map(([k, v]) => `<div class="r" style="--c:${esc(v.c)}"><span>${esc(k)}</span><div class="tr"><i class="a" style="width:${v.k / v.n * 100}%"></i></div><b>${Math.round(v.k / v.n * 100)}% · ${v.n}</b></div>`).join('') : '<p class="empty">Answer a few check-ins and you\'ll see which blocks you keep and which slip.</p>';
  const W = Object.entries(why).sort((a, b) => b[1] - a[1]), mw = Math.max(1, ...W.map(x => x[1]));
  $('#rwhy').innerHTML = W.length ? W.map(([r, n]) => `<div class="r" style="--c:var(--amb2)"><span title="${esc(r)}">${esc(r)}</span><div class="tr"><i class="a" style="width:${n / mw * 100}%"></i></div><b>${n}×</b></div>`).join('') : '<p class="empty">No skipped blocks in this range.</p>';
}

/* ================= render: settings ================= */
function renderSettings() {
  const st = set(), hrs = [...Array(24)].map((_, i) => i);
  if (document.activeElement !== $('#s-name')) $('#s-name').value = st.name || '';
  $('#s-start').innerHTML = hrs.filter(h => h <= 12).map(h => `<option value="${h}"${h === +st.start ? ' selected' : ''}>${fmtT(hm(h * 60))}</option>`).join('');
  $('#s-end').innerHTML = hrs.filter(h => h >= 14).concat([24]).map(h => `<option value="${h}"${h === +st.end ? ' selected' : ''}>${h === 24 ? 'Midnight' : fmtT(hm(h * 60))}</option>`).join('');
  $('#s-rem').value = String(st.remind);
  $('#s-level').value = level(); $('#s-levdesc').textContent = LEVELS[level()].d;
  $('#s-defws').innerHTML = wsList().map(w => `<option value="${esc(w.id)}"${w.id === st.defWs ? ' selected' : ''}>${esc(w.name)}</option>`).join('');
  if (!typing($('#s-ws'))) $('#s-ws').innerHTML = rawWs().map((w, i) => `<div class="wsr"><input type="color" value="${esc(w.c)}" data-wsc="${i}" aria-label="Colour for ${esc(w.name)}"><input type="text" value="${esc(w.name)}" data-wsn="${i}" aria-label="Workstream name"><button class="ic" data-wsdel="${i}" aria-label="Remove ${esc(w.name)}">${I.x}</button></div>`).join('');
  if (cfg && !cfg.demo) { if (document.activeElement !== $('#s-url')) $('#s-url').value = cfg.url || ''; if (document.activeElement !== $('#s-key')) $('#s-key').value = cfg.key || ''; }
  const np = 'Notification' in window ? Notification.permission : 'unsupported';
  $('#s-notif').textContent = LS.get('dp.notif', false) && np === 'granted' ? 'Alerts are on here' : 'Turn on alerts here';
  if (np === 'denied') $('#nstat').textContent = 'Alerts are blocked for this site in your browser settings.' + (isG() ? '' : ' Phone alerts still come from Google Calendar.');
  const ai = S.ai || {};
  $('#aistat').textContent = ai.provider ? 'AI on · ' + ({gemini: 'Gemini', anthropic: 'Claude', openai: 'OpenAI'}[ai.provider] || ai.provider) : 'Built-in';
  $('#aistat').className = 'lv' + (ai.provider ? ' lv-firm' : '');
  if (document.activeElement !== $('#ai-prov')) $('#ai-prov').value = ai.provider || 'none';
  if (document.activeElement !== $('#ai-model') && ai.model) $('#ai-model').value = ai.model;
  $$('#s-cmode button').forEach(b => b.classList.toggle('on', b.dataset.cmode === (mono() ? 'single' : 'multi')));
  $('#s-themewrap').hidden = !mono();
  $('#s-themes').innerHTML = Object.entries(THEMES).map(([k, t]) => `<button type="button" class="swb${(set().theme || 'violet') === k ? ' on' : ''}" data-theme="${k}" style="--sw:hsl(${t.h} ${t.s}% 64%)"><i></i>${t.n}</button>`).join('');
  $('#s-cmodemsg').textContent = mono() ? 'Everything uses shades of one colour. Workstreams and money categories are told apart by shade and name. Red is kept only for warnings.' : 'Each workstream and money category has its own colour. Change them under Workstreams and in Money.';
  const gl = st.greetLangs || ['en'];
  $('#s-glangs').innerHTML = GORDER.map(k => `<button type="button" class="${gl.includes(k) ? 'on' : ''}" data-glang="${k}">${GREET[k].name} · ${esc(GREET[k].m)}</button>`).join('');
  $('#s-quoteon').checked = st.quoteOn !== false;
  $('#s-wateron').checked = st.waterOn === true;
  $('#s-gmean').checked = st.greetMean !== false;
  if (document.activeElement !== $('#s-tz')) { $('#s-tz').innerHTML = tzOptions(st.tz || ''); }
  $('#s-tznow').textContent = 'Time there now: ' + fmtT(hm(nowMin())) + ', ' + fmtDay(today());
  if (document.activeElement !== $('#s-quotes')) $('#s-quotes').value = (st.quotes || []).map(q => q.t + (q.a ? ' — ' + q.a : '')).join('\n');
  $('#s-quotecount').textContent = `${QUOTES.length} built-in quotes${(st.quotes || []).length ? ' plus ' + st.quotes.length + ' of yours' : ''}, a new one each day.`;
  status();
}

const devTz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })();
const TZ_FALLBACK = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Colombo', 'Africa/Nairobi', 'Africa/Lagos', 'Africa/Johannesburg', 'Europe/London', 'Europe/Amsterdam', 'Europe/Berlin', 'Europe/Madrid', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'America/Panama', 'America/Sao_Paulo', 'Australia/Sydney', 'UTC'];
let _tzList = null;
function tzOffsetLabel(z) {
  try { const p = new Intl.DateTimeFormat('en-US', {timeZone: z, timeZoneName: 'shortOffset'}).formatToParts(new Date()).find(x => x.type === 'timeZoneName'); return p ? p.value.replace('GMT', 'UTC') : ''; } catch (e) { return ''; }
}
function tzOptions(cur) {
  if (!_tzList) {
    let all = []; try { all = Intl.supportedValuesOf('timeZone'); } catch (e) {} if (!all.length) all = TZ_FALLBACK;
    _tzList = all.map(z => ({z, l: z.replace(/_/g, ' ') + ' (' + (tzOffsetLabel(z) || 'UTC') + ')'}));
  }
  const list = cur && !_tzList.some(x => x.z === cur) ? [{z: cur, l: cur}, ..._tzList] : _tzList;
  return `<option value=""${cur ? '' : ' selected'}>Same as this device${devTz ? ' (' + esc(devTz.replace(/_/g, ' ')) + ')' : ''}</option>` + list.map(x => `<option value="${esc(x.z)}"${x.z === cur ? ' selected' : ''}>${esc(x.l)}</option>`).join('');
}

/* ================= master render + routing ================= */
function render() {
  applyTheme();
  renderTop();
  ({today: renderToday, week: renderWeek, goals: renderGoals, journal: renderJournal, routine: renderRoutine, money: renderMoney, inbox: renderInbox, reports: renderReports, settings: renderSettings}[view] || renderToday)();
  if (focusB) renderFocus();
  { const ae = document.activeElement; if (plan && !($('#plan').contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) renderPlan(); }
  const pb = $('#planbtn'); if (pb) { const tg = planTarget(), done = tg !== today() && isPlanned(tg); pb.dataset.plan = tg; pb.innerHTML = (done ? I.check : I.week) + (tg === today() ? 'Plan today' : done ? 'Tomorrow planned' : 'Plan tomorrow'); pb.className = 'btn ' + (done ? 'ghost' : 'v'); }
}
function route() {
  const h = location.hash.slice(1);
  view = ['today', 'week', 'goals', 'journal', 'routine', 'money', 'inbox', 'reports', 'settings'].includes(h) ? h : h === 'habits' ? 'routine' : 'today';
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + view));
  if (view === 'today') scrolled = false;
  render(); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

/* ================= clicks ================= */
const SEL = '[data-nav],[data-ck],[data-play],[data-stop],[data-edit],[data-new],[data-del],[data-close],[data-mv],[data-mvall],[data-seg],[data-item],[data-cldel],[data-answerall],[data-glang],[data-cmode],[data-theme],[data-plan],[data-plx],[data-pls],[data-plmv],[data-pldrop],[data-plall],[data-plin],[data-plput],[data-plday],[data-plout],[data-plauto],[data-pldone],[data-n2t],[data-ndel],[data-ndone],[data-nfu],[data-wk],[data-wsdel],[data-ans],[data-focus],[data-onit],[data-snooze],[data-later],[data-pausemod],[data-resume],[data-rseed],[data-level],[data-lvtog],[data-gstart],[data-greauth],[data-bdel],[data-bday],[data-fmin],[data-fplan],[data-fend],[data-mm],[data-mcat],[data-macct],[data-xedit],[data-recdel],[data-cdel],[data-adel],[data-chb],[data-tmode],[data-bk],[data-badd],[data-totoday],[data-water],[data-mood],[data-energy],[data-jday],[data-jmon],[data-jpick],[data-gnew],[data-gopen],[data-gyr],[data-gkind],[data-gstepadd],[data-gstepdel],[data-gdel],[data-side],[data-more],[data-ins],[data-insx]';
document.addEventListener('click', e => {
  const el = e.target.closest(SEL); if (!el) return;
  const D = el.dataset;
  if (plan && el.closest('#plan') && planAction(D, el)) return;
  if (D.plan !== undefined) { openPlan(D.plan || planTarget()); return; }
  if (D.cmode) { putSettings({cmode: D.cmode}); toast(D.cmode === 'multi' ? 'Multicolour on' : 'Single colour on'); return; }
  if (D.theme) { putSettings({theme: D.theme, cmode: 'single'}); return; }
  if (D.glang) { const cur = set().greetLangs || ['en'], k = D.glang; const nx = cur.includes(k) ? cur.filter(x => x !== k) : GORDER.filter(x => cur.includes(x) || x === k); putSettings({greetLangs: nx}); return; }
  if (D.answerall !== undefined) { const P = pending(); if (P.length) checkinModal(P); return; }
  if (D.item) { toggleItem(D.item, D.d || today(), D.it); return; }
  if (D.cldel !== undefined) { const b = S.blocks[el.closest('[data-bid]').dataset.bid]; const its = items(b).slice(); its.splice(+D.cldel, 1); put('blocks', {...b, items: its}); return; }
  if (D.side !== undefined) { const c = !$('#app').classList.contains('sidec'); $('#app').classList.toggle('sidec', c); LS.set('dp.side', c ? 1 : 0); el.setAttribute('aria-label', c ? 'Expand the menu' : 'Collapse the menu'); return; }
  if (D.more !== undefined) { const ms = $('#moresheet'); ms.hidden = !ms.hidden; el.setAttribute('aria-expanded', String(!ms.hidden)); return; }
  if (D.ins) { const x = insCache.find(z => z.id === D.ins), a = x && x.acts[+D.ia]; if (a) { a.f(); setTimeout(render, 60); } return; }
  if (D.insx) { const dis = LS.get('dp.dis', {}); dis[D.insx] = Date.now(); LS.set('dp.dis', dis); render(); toast('Hidden. I\'ll bring it up again if it still matters.'); return; }
  if (D.tmode) { LS.set('dp.tmode', D.tmode); scrolled = false; renderToday(); return; }
  if (D.bk) { const b = S.blocks[D.bk], d = D.d || today(); if (!b) return; if (bState(b, d) === 'kept') { logBlock(b.id, d, null); toast(b.name + ': not marked'); } else answer(b.id, d, 'kept'); return; }
  if (D.badd) { const b = S.blocks[D.badd]; if (!b) return; openModal(`<form data-bform="${esc(b.id)}" data-d="${D.d || today()}" autocomplete="off"><h2>Add to ${esc(b.name)}</h2><p class="meta">${fmtT(b.start)} to ${fmtT(b.end)} · goes into the first free time in this block</p><div class="f"><span>Task</span><input name="t" required placeholder="What will you do?"></div><div class="f"><span>Length</span><select name="dur">${[15, 30, 45, 60, 90, 120].map(m => `<option value="${m}"${m === 30 ? ' selected' : ''}>${fmtH(m)}</option>`).join('')}</select></div><div class="row"><button class="btn v">Add</button><button type="button" class="btn ghost" data-close>Cancel</button></div></form>`); return; }
  if (D.totoday) { const x = S.tasks[D.totoday]; if (x) placeTask(x, today()); return; }
  if (D.water) { const d = today(), w = +dayLog(d)._w || 0, n = +D.water; setDayVal(d, '_w', n === w ? n - 1 : n); renderTrackers(); return; }
  if (D.mood) { const d = D.d || today(), cur = +dayLog(d)._m || 0, n = +D.mood; setDayVal(d, '_m', n === cur ? null : n); render(); return; }
  if (D.energy) { const d = D.d || today(), cur = +dayLog(d)._e || 0, n = +D.energy; setDayVal(d, '_e', n === cur ? null : n); render(); return; }
  if (D.jday !== undefined) { clearTimeout(jTimer); if ($('#jentry [data-jt]')) saveJournal(); jDay = +D.jday === 0 ? today() : addD(jDay, +D.jday); if (jDay > today()) jDay = today(); jMon = null; document.activeElement.blur(); renderJournal(); return; }
  if (D.jpick) { clearTimeout(jTimer); if ($('#jentry [data-jt]')) saveJournal(); jDay = D.jpick; jMon = null; document.activeElement.blur(); renderJournal(); return; }
  if (D.jmon) { jMon = D.jmon; renderJournal(); return; }
  if (D.gnew !== undefined) { openGoal(null); return; }
  if (D.gopen) { openGoal(D.gopen); return; }
  if (D.gyr) { gYear += +D.gyr; renderGoals(); return; }
  if (D.gkind) { const f = el.closest('form'); f.querySelectorAll('[data-gkind]').forEach(b => b.classList.toggle('on', b === el)); f.elements.kind.value = D.gkind; f.querySelectorAll('[data-gk]').forEach(x => x.hidden = x.dataset.gk !== D.gkind); return; }
  if (D.gstepadd !== undefined) { const box = $('#gsteps'); box.insertAdjacentHTML('beforeend', `<label><input type="checkbox" aria-label="Step done"><input type="text" placeholder="A step towards it"><button type="button" class="ic" data-gstepdel aria-label="Remove step">${I.x}</button></label>`); box.lastElementChild.querySelector('input[type=text]').focus(); return; }
  if (D.gstepdel !== undefined) { el.closest('label').remove(); return; }
  if (D.gdel) { const prev = set().goals || []; putSettings({goals: prev.filter(g => g.id !== D.gdel)}); closeModal(); toast('Goal deleted', () => putSettings({goals: prev})); return; }
  if (D.nav) { $('#welcome').hidden = true; closeChat(); $('#moresheet').hidden = true; location.hash = D.nav; if (view === D.nav) route(); return; }
  if (D.ck !== undefined) { e.stopPropagation(); toggle(D.ck, D.d || ''); return; }
  if (D.play) { startRun(D.play); return; }
  if (D.stop) { stopRun(D.stop); return; }
  if (D.del) { delTask(D.del); return; }
  if (D.close !== undefined) { dismissModal(); return; }
  if (D.mv) { moveTo(D.mv, D.to); return; }
  if (D.mvall) {
    const to = D.mvall, L = (D.from === 'over' ? overdue() : dayTasks(curDay).filter(t => !isDone(t, curDay))).filter(t => !t.repeat), prev = L.map(t => [t.id, t.date]);
    L.forEach(t => put('tasks', {...t, date: to}, true)); render();
    toast(`Moved ${L.length} task${L.length === 1 ? '' : 's'} to ${relDay(to)}`, () => { prev.forEach(([id, d]) => put('tasks', {...S.tasks[id], date: d}, true)); render(); }); return;
  }
  if (D.seg) { seg = D.seg; q = ''; $('#tsearch').value = ''; renderList(); return; }
  if (D.new !== undefined) { editor(null, D.d ? {date: D.d} : {}); return; }
  if (D.edit) { if (Date.now() - dragEnd < 300) return; editor(D.edit, {onDay: D.on || ''}); return; }
  if (D.n2t) { const n = S.notes[D.n2t]; put('tasks', {id: uid(), title: n.text, ws: set().defWs, kind: 'other', date: '', time: '', dur: 30, repeat: '', remind: true, notes: '', log: {}, created: Date.now()}, true); put('notes', {...n, done: true}); toast('Moved to Anytime tasks'); return; }
  if (D.ndel) { const n = S.notes[D.ndel]; put('notes', {...n, del: true}); toast('Deleted', () => put('notes', {...S.notes[n.id], del: false})); return; }
  if (D.ndone) { const n = S.notes[D.ndone]; put('notes', {...n, done: true}); toast('Marked as received', () => put('notes', {...S.notes[n.id], done: false})); return; }
  if (D.nfu) { const n = S.notes[D.nfu]; editor(null, {title: 'Follow up: ' + n.text + (n.who ? ' (' + n.who + ')' : ''), kind: 'follow', date: today()}); return; }
  if (D.wk) { const v = +D.wk; wkOff = v === 0 ? 0 : wkOff + v; renderWeek(); return; }
  if (D.wsdel !== undefined) { const ws = rawWs().slice(); const [r] = ws.splice(+D.wsdel, 1); putSettings({ws}); toast('Removed ' + r.name, () => { const w2 = rawWs().slice(); w2.splice(+D.wsdel, 0, r); putSettings({ws: w2}); }); return; }
  if (D.ans) { answer(D.b, D.d, D.ans); return; }
  if (D.focus) { openFocus(D.focus, D.d || today()); return; }
  if (D.onit) { logBlock(D.onit, today(), 'on'); const ack = LS.get('dp.ack', {}); ack[today() + D.onit] = 1; LS.set('dp.ack', ack); closeModal(); toast('Go get it'); return; }
  if (D.snooze) { const snz = LS.get('dp.snz', {}); snz[today() + D.snooze] = Date.now() + 10 * 60000; LS.set('dp.snz', snz); closeModal(); checkGate = Date.now() + 10 * 60000; toast('Snoozed for 10 minutes'); return; }
  if (D.later !== undefined) { LS.set('dp.later', Date.now() + 30 * 60000); closeModal(); toast('I\'ll ask again in 30 minutes'); return; }
  if (D.pausemod !== undefined) { pauseModal(); return; }
  if (D.resume !== undefined) { resume(); return; }
  if (D.rseed !== undefined) { seedRoutine(); return; }
  if ('gstart' in D) { gStart(); return; }
  if ('greauth' in D) { gReconnect(); return; }
  if ('lvtog' in D) { LS.set('dp.lvopen', !LS.get('dp.lvopen', false)); renderRoutine(); return; }
  if (D.level) { LS.set('dp.lvopen', false); putSettings({level: D.level}); toast(LEVELS[D.level].name + ' level on'); return; }
  if (D.bdel) { const b = S.blocks[D.bdel]; put('blocks', {...b, del: true}); toast('Block removed', () => put('blocks', {...S.blocks[b.id], del: false})); return; }
  if (D.bday !== undefined) { const row = el.closest('[data-bid]'), b = S.blocks[row.dataset.bid]; let ds = bDays(b); const i = +D.bday; ds = ds.includes(i) ? ds.filter(x => x !== i) : ds.concat(i).sort(); put('blocks', {...b, days: ds.join(',')}, true); el.classList.toggle('on'); return; }
  if (D.fmin !== undefined) { closeFocus(); render(); toast('Focus minimized. The block keeps running.'); return; }
  if (D.fplan !== undefined) { closeFocus(); render(); openPlan(); return; }
  if (D.fend !== undefined) { const b = S.blocks[focusB.id], d = focusB.d; if (level() === 'gentle') { logBlock(b.id, d, 'partly', 'Ended early'); closeFocus(); afterAnswer('partly'); } else reasonPick(b, d, 'partly', () => closeFocus()); return; }
  if (D.mm) { const v = +D.mm; mOff = v === 0 ? 0 : Math.min(0, mOff + v); renderMoney(); return; }
  if (D.mcat) { msel.cat = D.mcat; $$('#m-cats button').forEach(b => b.classList.toggle('on', b === el)); return; }
  if (D.macct) { msel.acct = D.macct; $$('#m-accts button').forEach(b => b.classList.toggle('on', b === el)); return; }
  if (D.xedit) { expEditor(D.xedit); return; }
  if (D.recdel) { const rec = fin().rec.filter(r => r.id !== D.recdel); putFin({rec}); toast('Recurring expense removed'); return; }
  if (D.cdel !== undefined) { const cats = fin().cats.slice(); if (cats.length < 2) return; cats.splice(+D.cdel, 1); putFin({cats}); return; }
  if (D.adel !== undefined) { const accts = fin().accts.slice(); if (accts.length < 2) return; accts.splice(+D.adel, 1); putFin({accts}, true); syncDueTasks(); render(); return; }
  if (D.chb) { const fn = chH[D.chb]; if (fn) { delete chH[D.chb]; fn(); } return; }
});

$('#dprev').onclick = () => { curDay = addD(curDay, -1); scrolled = false; renderToday(); };
$('#dnext').onclick = () => { curDay = addD(curDay, 1); scrolled = false; renderToday(); };
$('#dtoday').onclick = () => { curDay = today(); scrolled = false; renderToday(); };
$$('#tseg button').forEach(b => b.onclick = () => { seg = b.dataset.s; q = ''; $('#tsearch').value = ''; renderList(); });
$('#tsearch').addEventListener('input', e => { q = e.target.value.trim(); renderList(); });
$$('#rseg button').forEach(b => b.onclick = () => { rr = b.dataset.r; $$('#rseg button').forEach(x => x.classList.toggle('on', x === b)); renderReports(); });
$('#tl').addEventListener('click', e => {
  if (e.target.closest('.blk')) return;
  const y = e.clientY - $('#tl').getBoundingClientRect().top, m = (+set().start) * 60 + Math.floor(y / HH * 4) * 15;
  editor(null, {date: curDay, time: hm(Math.max(0, Math.min(1425, m)))});
});
$('#sync').onclick = () => { if (!cfg || cfg.demo) location.hash = 'settings'; else if (isG() && gNeed) gReconnect(); else sync(); };

/* ================= drag and drop ================= */
let dragEnd = 0;
document.addEventListener('dragstart', e => { const el = e.target.closest && e.target.closest('[data-drag]'); if (!el) return; e.dataTransfer.setData('text/plain', el.dataset.drag); e.dataTransfer.effectAllowed = 'move'; });
document.addEventListener('dragend', () => { dragEnd = Date.now(); $$('.over').forEach(x => x.classList.remove('over')); });
const tlEl = $('#tl');
tlEl.addEventListener('dragover', e => { e.preventDefault(); tlEl.classList.add('over'); });
tlEl.addEventListener('dragleave', e => { if (!tlEl.contains(e.relatedTarget)) tlEl.classList.remove('over'); });
tlEl.addEventListener('drop', e => {
  e.preventDefault(); tlEl.classList.remove('over');
  const id = e.dataTransfer.getData('text/plain'), t = S.tasks[id]; if (!t) return;
  const y = e.clientY - tlEl.getBoundingClientRect().top - 10, m = Math.max(0, Math.min(1425, (+set().start) * 60 + Math.round(y / HH * 4) * 15));
  const prev = {date: t.date, time: t.time};
  put('tasks', {...t, time: hm(m), date: t.repeat ? t.date : curDay});
  toast('Scheduled for ' + fmtT(hm(m)), () => put('tasks', {...S.tasks[id], ...prev}));
});
$('#wkg').addEventListener('dragover', e => { const c = e.target.closest('[data-dropday]'); if (!c) return; e.preventDefault(); $$('.wd.over').forEach(x => x !== c && x.classList.remove('over')); c.classList.add('over'); });
$('#wkg').addEventListener('drop', e => { const c = e.target.closest('[data-dropday]'); if (!c) return; e.preventDefault(); c.classList.remove('over'); moveTo(e.dataTransfer.getData('text/plain'), c.dataset.dropday); });

/* ================= forms ================= */
document.addEventListener('submit', e => {
  const f = e.target;
  if (f.dataset.dadd) {
    e.preventDefault(); const inp = f.querySelector('input'), v = inp.value.trim(), d = f.dataset.dadd; if (!v) return;
    const q2 = parseQuick(v), x = {id: uid(), title: q2.title || v, ws: q2.wsSet ? q2.ws : set().defWs, kind: q2.kind || 'deep', date: d, time: '', dur: q2.dur || 30, repeat: q2.repeat || '', remind: true, notes: '', log: {}, created: Date.now()};
    inp.value = ''; inp.blur();
    if (q2.time) { put('tasks', {...x, time: q2.time}); toast(`${x.title}: ${relDay(d)} ${fmtT(q2.time)}`); } else { S.tasks[x.id] = x; placeTask(x, d); }
    return;
  }
  if (f.dataset.bform) {
    e.preventDefault(); const b = S.blocks[f.dataset.bform], d = f.dataset.d, t = f.t.value.trim(), dur = +f.dur.value || 30; if (!b || !t) return;
    const sl = findSlot({date: d, dur, inBlock: b});
    const x = {id: uid(), title: t, ws: b.ws || set().defWs, kind: 'deep', date: d, time: sl && sl.date === d ? sl.time : '', dur, repeat: '', remind: true, notes: '', log: {}, created: Date.now()};
    closeModal(); put('tasks', x); toast(x.time ? `${t}: ${fmtT(x.time)} in ${b.name}` : `${b.name} is full, so ${t} is on the list without a time`); return;
  }
  if (f.dataset.gform !== undefined && f.matches('[data-gform]')) {
    e.preventDefault(); const id = f.dataset.gform || uid(), kind = f.elements.kind.value;
    const steps = $$('#gsteps label').map(l => ({t: l.querySelector('input[type=text]').value.trim(), done: l.querySelector('input[type=checkbox]').checked})).filter(x => x.t);
    const g = {id, title: f.elements.title.value.trim(), area: f.elements.area.value, year: +f.elements.year.value, kind, steps, current: +f.elements.current.value || 0, target: +f.elements.target.value || 0, unit: f.elements.unit.value.trim(), updated: Date.now()};
    if (!g.title) return;
    const list = (set().goals || []).filter(x => x.id !== id).concat(g);
    putSettings({goals: list}); closeModal(); gYear = g.year; toast(gProg(g).p >= 1 ? 'Goal achieved. Well done.' : 'Goal saved'); return;
  }
  if (f.dataset.plnew && plan) {
    e.preventDefault(); const inp = f.querySelector('input'), [wsSel, durSel] = f.querySelectorAll('select'), v = inp.value.trim(); if (!v) return;
    const q = parseQuick(v), id = uid();
    const x = {id, title: q.title || v, ws: q.wsSet ? q.ws : wsSel.value, kind: q.kind || 'deep', date: plan.d, time: '', dur: q.durSet || q.durLearned ? q.dur : +durSel.value || 30, repeat: '', remind: true, notes: '', log: {}, created: Date.now()};
    if (q.time) { put('tasks', {...x, time: q.time}); toast(`${x.title}: ${relDay(plan.d)} ${fmtT(q.time)}`); } else { S.tasks[id] = x; placeTask(x, plan.d); }
    inp.value = ''; inp.blur(); renderPlan(); setTimeout(() => { const n = $('#plan form[data-plnew] input'); n && n.focus(); }, 50);
    return;
  }
  if (f.dataset.pladd && plan) {
    e.preventDefault(); const b = S.blocks[f.dataset.pladd], inp = f.querySelector('input'), title = inp.value.trim(), dur = +f.querySelector('select').value || 30; if (!title || !b) return;
    const sl = findSlot({date: plan.d, dur, inBlock: b});
    put('tasks', {id: uid(), title: title.charAt(0).toUpperCase() + title.slice(1), ws: b.ws || set().defWs, kind: 'deep', date: plan.d, time: sl ? sl.time : '', dur, repeat: '', remind: true, notes: '', log: {}, created: Date.now()});
    if (!sl) toast('No room left in ' + b.name + '. Added without a time.');
    return;
  }
});
$('#fidea').onsubmit = e => { e.preventDefault(); const v = $('#idea-in').value.trim(); if (!v) return; put('notes', {id: uid(), text: v, kind: 'idea', created: Date.now()}); $('#idea-in').value = ''; };
$('#fwait').onsubmit = e => { e.preventDefault(); const v = $('#wait-in').value.trim(); if (!v) return; put('notes', {id: uid(), text: v, who: $('#wait-who').value.trim(), kind: 'wait', since: today(), created: Date.now()}); $('#wait-in').value = ''; $('#wait-who').value = ''; };
$('#badd').onclick = () => { const B = blocks(), last = B[B.length - 1], s = last ? mins(last.end) : 9 * 60; put('blocks', {id: uid(), name: 'New block', ws: '', start: hm(Math.min(s, 22 * 60)), end: hm(Math.min(s + 60, 23 * 60 + 59)), days: '1,2,3,4,5', chk: true, order: Date.now(), created: Date.now()}); };
$('#blist').addEventListener('change', e => {
  if (e.target.dataset.cladd !== undefined) { const b = S.blocks[e.target.closest('[data-bid]').dataset.bid], v = e.target.value.trim(); if (!b || !v) return; e.target.value = ''; e.target.blur(); if (!items(b).includes(v)) put('blocks', {...b, items: items(b).concat(v)}); return; }
  const f = e.target.dataset.bf; if (!f) return;
  const b = S.blocks[e.target.closest('[data-bid]').dataset.bid]; if (!b) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if ((f === 'start' || f === 'end') && !v) return;
  const n = {...b, [f]: f === 'name' ? (String(v).trim() || b.name) : v};
  if (mins(n.end) <= mins(n.start)) { toast('A block has to end after it starts'); e.target.value = b[f]; return; }
  e.target.blur(); put('blocks', n);
});

/* ================= settings controls ================= */
$('#s-name').addEventListener('change', e => putSettings({name: e.target.value.trim()}));
$('#s-quoteon').addEventListener('change', e => putSettings({quoteOn: e.target.checked}));
$('#s-gmean').addEventListener('change', e => putSettings({greetMean: e.target.checked}));
$('#s-tz').addEventListener('change', e => { putSettings({tz: e.target.value}); const sk = $('#sky'); if (sk) sk.dataset.k = ''; render(); });
$('#s-wateron').addEventListener('change', e => { putSettings({waterOn: e.target.checked}); renderTrackers(); });
$('#s-quotes').addEventListener('change', e => { const qs = parseOwnQuotes(e.target.value); putSettings({quotes: qs}); toast(qs.length ? qs.length + ' quote' + (qs.length === 1 ? '' : 's') + ' of yours added to the rotation' : 'Your quotes cleared'); });
$('#s-start').addEventListener('change', e => { scrolled = false; putSettings({start: +e.target.value}); });
$('#s-end').addEventListener('change', e => putSettings({end: +e.target.value}));
$('#s-rem').addEventListener('change', e => putSettings({remind: +e.target.value}));
$('#s-level').addEventListener('change', e => putSettings({level: e.target.value}));
$('#s-defws').addEventListener('change', e => putSettings({defWs: e.target.value}));
$('#s-ws').addEventListener('change', e => {
  const ws = rawWs().map(w => ({...w}));
  if (e.target.dataset.wsn !== undefined) { const v = e.target.value.trim(); if (v) ws[+e.target.dataset.wsn].name = v; }
  if (e.target.dataset.wsc !== undefined) ws[+e.target.dataset.wsc].c = e.target.value;
  e.target.blur(); putSettings({ws});
});
$('#s-wsadd').onclick = () => { const ws = rawWs().slice(); const pal = ['#a67bff', '#ffb547', '#3ee6c1', '#5aa9ff', '#ff6fb1', '#ff8a3d', '#8be37a', '#f7d154']; ws.push({id: uid(), name: 'New workstream', c: pal[ws.length % pal.length]}); putSettings({ws}); };
$('#s-connect').onclick = async () => {
  const url = $('#s-url').value.trim(), key = $('#s-key').value.trim(), cs = $('#cstat');
  if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { cs.className = 'msg err'; cs.textContent = 'That doesn\'t look like an Apps Script web app URL. It starts with https://script.google.com/macros/s/'; return; }
  if (!key) { cs.className = 'msg err'; cs.textContent = 'Paste the key from the script log.'; return; }
  cs.className = 'msg'; cs.textContent = 'Testing the connection…';
  try {
    await api({action: 'ping'}, {url, key});
    if (cfg && cfg.demo) { S = {settings: {}, events: [], ai: {}}; TB.forEach(k => S[k] = {}); out = {}; focusB = null; LS.set('dp.focus', null); }
    cfg = {url, key}; LS.set('dp.cfg', cfg); persist();
    cs.className = 'msg ok'; cs.textContent = 'Connected. Syncing your sheet…';
    await sync(); toast('Connected to your Google Sheet');
  } catch (err) { cs.className = 'msg err'; cs.textContent = 'Could not connect: ' + (err.message === 'Failed to fetch' ? 'the script could not be reached. Check the URL, and that the deployment has access set to "Anyone".' : err.message); }
};
$('#s-syncnow').onclick = () => { if (cfg && !cfg.demo) sync(); else toast('Connect your sheet first'); };
$('#s-syncnow2').onclick = () => { if (isG() && gNeed) gReconnect(); else sync(); };
$('#s-disc2').onclick = () => $('#s-disc').click();
$('#s-disc').onclick = () => {
  if (!cfg) return;
  const pend = Object.keys(out).length;
  openModal(`<h2>Disconnect this device?</h2><p class="meta">The planner on this device stops syncing. Your Google Sheet keeps everything${pend ? `, except ${pend} change${pend > 1 ? 's' : ''} not synced yet` : ''}.</p><div class="row end"><button class="btn ghost" data-close>Cancel</button><button class="btn" id="dyes">Disconnect</button></div>`);
  $('#dyes').onclick = () => { cfg = null; gTok = null; gNeed = false; syncErr = ''; try { localStorage.removeItem('dp.cfg'); localStorage.removeItem('dp.gtok'); } catch (e) {} closeModal(); render(); toast('Disconnected'); };
};
$('#ai-prov').addEventListener('change', e => { $('#ai-model').placeholder = {gemini: 'gemini-3.7-flash', anthropic: 'claude-haiku-5-5', openai: 'Type the model name', none: ''}[e.target.value] || ''; });
$('#ai-save').onclick = async () => {
  const msg = $('#ai-msg');
  if (!cfg || cfg.demo) { msg.className = 'msg err'; msg.textContent = 'Connect your Google Sheet first. The key is stored in your script.'; return; }
  if (isG()) { msg.className = 'msg err'; msg.textContent = 'Online AI needs the Apps Script version of the planner, which keeps your AI key private. The built-in assistant works without it.'; return; }
  msg.className = 'msg'; msg.textContent = 'Saving…';
  try {
    const j = await api({action: 'setai', provider: $('#ai-prov').value, model: $('#ai-model').value.trim(), apiKey: $('#ai-key').value.trim()});
    S.ai = j.ai || {}; persist(); $('#ai-key').value = '';
    msg.className = 'msg ok'; msg.textContent = S.ai.provider ? 'Saved. The assistant can now answer anything.' : 'Back to built-in only.';
    render();
  } catch (err) { msg.className = 'msg err'; msg.textContent = err.message; }
};
$('#s-export').onclick = () => {
  const data = {exported: new Date().toISOString(), settings: S.settings}; TB.forEach(t => data[t] = S[t]);
  const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'day-planner-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
$('#s-import').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const j = JSON.parse(await f.text()); let n = 0;
    TB.forEach(t => Object.values(j[t] || {}).forEach(r => { if (r && r.id) { put(t, {...r}, true); n++; } }));
    if (j.settings) putSettings(j.settings); else render();
    $('#dstat').textContent = 'Imported ' + n + ' items.';
  } catch (err) { $('#dstat').textContent = 'That file could not be read as a planner backup.'; }
  e.target.value = '';
};

/* ================= bills: attach a photo or PDF, and read the amount and date from a photo ================= */
// Reads amount, date and shop name from bill text (Indian bills: day before month).
function readBill(text, todayStr) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.replace(/[¥®€£]\s*(?=\d)/g, '₹').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const NOISE = /\b(gstin?|gst\s*no|tin|fssai|pan|cin|hsn|sac|mob(ile)?|ph(one)?|tel|auth|code|rrn|txn|order|serial|mid|tid|aid|card\s*no|bill\s*no|invoice\s*no|receipt|token|table|kot|pin|lic|plate|vehi|trns|id)\b/i;
  const num = s => [...s.replace(/(?<=\d)[oOQq]|[oOQq](?=\d)/g, '0').replace(/(\d)\s*[.,]\s*(\d{2})\b(?!\d)/g, '$1.$2').matchAll(/(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?!\s*%)(?![\d/:-])/g)].map(x => parseFloat(x[1].replace(/,/g, ''))).filter(n => n > 0 && n < 1e7);
  const RANK = [
    [/grand\s*total|total\s*amount|amount\s*payable|net\s*payable|net\s*amount|bill\s*amount|total\s*payable|amount\s*due|balance\s*due|amount\s*paid|total\s*due|payable/i, 4],
    [/gross\s*total|(^|\W)total(?!\s*(qty|quantity|items?|savings?|discount|tax|gst))|\bsale\b/i, 3],
    [/\b(amount|amt|paid|cash|card|upi|net)\b|\brs\b\.?|₹|\binr\b/i, 1]];
  let best = null;
  const take = (v, w) => { if (!best || w > best.w || (w === best.w && v > best.v)) best = {v, w}; };
  lines.forEach((l, i) => {
    // a lone amount right under "Payment successful" (card/UPI slips); the ₹ often reads as a leading 2
    if (i > 0 && /successful|amount\s*paid|you\s*paid/i.test(lines[i - 1]) && /^\W*[\d,.]+\W*$/.test(l)) {
      let s = l.replace(/[^\d,.]/g, ''); if (/^[237]\d{1,3}(,\d{2,3})+(\.\d{1,2})?$/.test(s)) s = s.slice(1);
      const v = parseFloat(s.replace(/,/g, '')); if (v > 0) take(v, 4);
    }
    if (/sub\s*-?\s*total|gst|cgst|sgst|igst|tax\b|discount|saving|rate\b|qty|change|round|net\s*total/i.test(l) && !/grand|net\s*pay|payable|net\s*amount/i.test(l)) return;
    for (const [re, w] of RANK) if (re.test(l)) {
      let ns = num(l.replace(NOISE, ' '));
      if (!ns.length && w >= 3) { // the amount is often printed on the line just above or below the label
        const c = [1, -1, 2].map(k => lines[i + k]).filter(o => o && !NOISE.test(o) && !/[a-z]{4}/i.test(o)).flatMap(o => [...o.matchAll(/\d[\d,]*(?:\.\d{1,2})?/g)].map(m => ({v: parseFloat(m[0].replace(/,/g, '')), d: /\.\d{2}$/.test(m[0])}))).filter(x => x.v > 0 && x.v < 1e7);
        const pick = c.find(x => x.d) || c.sort((a, b) => b.v - a.v)[0]; if (pick) ns = [pick.v];
      }
      if (ns.length) take(ns[ns.length - 1], w);
      break;
    }
  });
  let amount = best ? best.v : 0;
  // Restaurant bills: grand total = sub total + taxes. Use it to confirm or fill the total.
  const subL = lines.find(l => /sub\s*-?\s*total/i.test(l)), subN = subL ? num(subL.replace(/qty\s*:?\s*\d+/i, ' ')) : [];
  if (subN.length) {
    const sub = subN[subN.length - 1];
    const tax = lines.filter(l => /\b(c|s|i)?gst\b|vat|service\s*charge/i.test(l) && !/gstin|gst\s*no|gst\s*\d{2}[a-z]/i.test(l)).map(l => num(l.replace(/\d+(\.\d+)?\s*%/g, ' ')).filter(n => n < sub * 0.3).pop()).filter(Boolean);
    const exp = sub + tax.reduce((a, b) => a + b, 0), near = lines.flatMap(num).filter(n => Math.abs(n - exp) <= 1.5);
    if (near.length && Math.abs(amount - exp) > 1.5) { amount = near[0]; best = {v: amount, w: 4}; }
    else if ((!amount || amount < sub) && tax.length) { amount = Math.round(exp); best = {v: amount, w: 2}; }
  }
  if (!amount) { const all = lines.filter(l => !NOISE.test(l) && !/date|time|\d{1,2}:\d{2}/i.test(l)).flatMap(num).filter(n => n % 1 !== 0 || n >= 10); if (all.length) amount = Math.max(...all); }
  const MON = {jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12};
  const T = todayStr ? new Date(todayStr + 'T12:00') : new Date(), mk = (y, m, d) => { if (y < 100) y += 2000; const dt = new Date(y, m - 1, d, 12); if (dt.getMonth() !== m - 1 || dt > new Date(T.getTime() + 864e5) || dt < new Date(T.getTime() - 730 * 864e5)) return ''; return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); };
  let date = '';
  const all = lines.join('\n').replace(/(\d)\s*[|lI]\s*(?=\d)/g, '$1/');
  for (const m of all.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) { if ((date = mk(+m[1], +m[2], +m[3]))) break; }
  if (!date) for (const m of all.matchAll(/\b(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{2,4})\b/g)) { if ((date = mk(+m[3], +m[2], +m[1]))) break; }
  if (!date) for (const m of all.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?[\s-]*(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*[\s,.-]*(\d{2,4})\b/gi)) { if ((date = mk(+m[3], MON[m[2].toLowerCase()], +m[1]))) break; }
  if (!date) for (const m of all.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*[\s.-]*(\d{1,2})(?:st|nd|rd|th)?,?[\s-]*(\d{2,4})\b/gi)) { if ((date = mk(+m[3], MON[m[1].toLowerCase()], +m[2]))) break; }
  const paidAt = lines.map(l => l.match(/\bpaid\s*a[tl]\s+(.{3,})/i)).find(Boolean);
  const shop = (paidAt ? paidAt[1] : (lines.find((l, i) => i < 6 && /[a-z]{3}/i.test(l) && (l.match(/[a-z]/gi) || []).length >= l.length * 0.6 && !/tax\s*invoice|gstin|invoice|receipt|bill\s*no|date|cash\s*memo|duplicate|original|^\W*welcome|payment|successful|paytm|phonepe|gpay/i.test(l)) || ''))
    .replace(/[^\w &'.-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return {amount: Math.round(amount * 100) / 100, date, shop, rank: best ? best.w : 0, text: lines.join('\n')};
}
// Combine two readings of the same bill: keep the surer amount, and any date or shop that one found.
function mergeBill(a, b) {
  if (!b) return a;
  const m = (b.rank || 0) > (a.rank || 0) || (!a.amount && b.amount) ? {...b} : {...a};
  m.date = a.date || b.date; m.shop = m.shop || a.shop || b.shop; m.text = a.text + '\n' + b.text; return m;
}
const loadJs = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('The bill reader could not load. Check your internet and try again.')); document.head.appendChild(s); });
let ocrP = null, ocrLog = null;
// The reader runs on this device. Its files come from this site the first time (about 10 MB) and are kept after that.
function ocrReady() {
  return ocrP || (ocrP = (async () => {
    if (!window.Tesseract) await loadJs('ocr/tesseract.min.js');
    const base = new URL('ocr/', location.href).href;
    return Tesseract.createWorker('eng', 1, {workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: true, logger: m => ocrLog && ocrLog(m)});
  })().catch(e => { ocrP = null; throw e; }));
}
async function shrinkImg(file, max, q) {
  if (!/^image\//.test(file.type)) return file;
  try {
    const bm = await createImageBitmap(file, {imageOrientation: 'from-image'}), k = Math.min(1, max / Math.max(bm.width, bm.height));
    const c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
    c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', q));
  } catch (e) { return file; }
}
// Draws the photo turned by deg, at most max px on its long side, in greys with stretched contrast.
// even=true also evens out shadows and uneven light first (helps faint or crumpled bills).
async function billCanvas(bm, deg, max, even) {
  const k = Math.min(1, max / Math.max(bm.width, bm.height)), w = Math.round(bm.width * k), h = Math.round(bm.height * k), side = deg % 180 !== 0;
  const c = document.createElement('canvas'); c.width = side ? h : w; c.height = side ? w : h;
  const x = c.getContext('2d', {willReadFrequently: true}); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.translate(c.width / 2, c.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(bm, -w / 2, -h / 2, w, h); x.setTransform(1, 0, 0, 1, 0, 0);
  const id = x.getImageData(0, 0, c.width, c.height), p = id.data, n = c.width * c.height, g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = p[i * 4] * 0.299 + p[i * 4 + 1] * 0.587 + p[i * 4 + 2] * 0.114;
  if (even) { // divide by a blurred copy (the paper's own brightness), so shadows and faint areas even out
    const sw = Math.max(8, Math.round(c.width / 24)), sh = Math.max(8, Math.round(c.height / 24)), s1 = document.createElement('canvas'); s1.width = sw; s1.height = sh;
    const sx = s1.getContext('2d', {willReadFrequently: true}); sx.filter = 'blur(2px)'; sx.drawImage(c, 0, 0, sw, sh);
    const s2 = document.createElement('canvas'); s2.width = c.width; s2.height = c.height; const bx = s2.getContext('2d', {willReadFrequently: true}); bx.imageSmoothingQuality = 'high'; bx.drawImage(s1, 0, 0, c.width, c.height);
    const bp = bx.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < n; i++) { const b = bp[i * 4] * 0.299 + bp[i * 4 + 1] * 0.587 + bp[i * 4 + 2] * 0.114; g[i] = Math.min(255, g[i] * 255 / Math.max(1, b)); }
  }
  const hist = new Uint32Array(256); for (let i = 0; i < n; i++) hist[g[i] | 0]++;
  const pct = q => { let t = 0; for (let v = 0; v < 256; v++) { t += hist[v]; if (t >= n * q) return v; } return 255; };
  const lo = pct(even ? 0.01 : 0.02), hi = Math.max(lo + 1, pct(even ? 0.99 : 0.98));
  for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, (g[i] - lo) * 255 / (hi - lo))); p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = v; p[i * 4 + 3] = 255; }
  x.putImageData(id, 0, 0); return c;
}
// How well a turned photo reads: the number of clear words found.
async function billScore(w, bm, deg) {
  const {data} = await w.recognize(await billCanvas(bm, deg, 1200, false), {}, {blocks: true});
  return (data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words))).filter(x => x.confidence > 60 && /[a-z0-9]{2,}/i.test(x.text)).length;
}
// Reads a bill photo on this device: finds which way up it is, then reads it (twice, cleaned up differently, if the first try is unsure).
async function scanBill(file, say) {
  const w = await ocrReady(), bm = await createImageBitmap(file, {imageOrientation: 'from-image'});
  say('Finding which way up the bill is…');
  await w.setParameters({tessedit_pageseg_mode: '4'}); // one column of lines: sideways text scores near zero, so the right way up stands out
  const tries = bm.width > bm.height ? [270, 90] : [0, 180], sc = {};
  for (const d of tries) { sc[d] = await billScore(w, bm, d); if (d === tries[0] && sc[d] >= 25) break; }
  if (Math.max(...Object.values(sc)) < 8) for (const d of [0, 90, 180, 270]) if (!(d in sc)) sc[d] = await billScore(w, bm, d);
  const deg = +Object.keys(sc).sort((a, b) => sc[b] - sc[a])[0];
  say('Reading the bill…');
  let r = readBill((await w.recognize(await billCanvas(bm, deg, 2200, false))).data.text, today());
  if (!(r.rank >= 3 && r.date && r.amount)) { say('Looking closer…'); r = mergeBill(r, readBill((await w.recognize(await billCanvas(bm, deg, 2200, true))).data.text, today())); }
  if (!r.date || !r.amount) { say('Looking closer…'); r = mergeBill(r, readBill((await w.recognize(await billCanvas(bm, deg, 3200, true))).data.text, today())); }
  return r;
}
const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Could not read the file')); r.readAsDataURL(blob); });
const billUrl = id => 'https://drive.google.com/file/d/' + encodeURIComponent(id) + '/view';
const billName = (x, f) => `Bill ${x.date || today()} ${(x.note || catOf(x.cat).name || '').replace(/[^\w -]/g, '').slice(0, 40)} ${fmtR(x.amount).replace(/[^\d.]/g, '')}`.replace(/\s+/g, ' ').trim() + (/pdf/.test(f.type) ? '.pdf' : '.jpg');
// Guesses the category from words on the bill: the category with the most matching words wins.
const BILLKW = {
  eat: 'dine din restaurant cafe caterers caterer kitchen dhaba food naan roti paneer pizza fries soup dosa biryani thali kot table waiter cashier persons swiggy zomato',
  fuel: 'petrol diesel fuel cng nozl nozzle volume litre ltr indianoil hpcl bpcl petroleum parking carpark toll fastag pump',
  food: 'mart supermarket kirana grocery', health: 'pharmacy chemist medical tablet syrup', travel: 'airline flight boarding pnr'
};
function billCat(text) {
  const F = fin(), t = ' ' + norm(text) + ' ', ids = F.cats.map(c => c.id);
  let best = '', top = 0;
  ids.forEach(id => {
    const kw = ((EXPKW[id] || '') + ' ' + (BILLKW[id] || '')).split(' ').filter(Boolean);
    const n = kw.reduce((a, k) => a + (t.split(' ' + k + ' ').length - 1) + (k.length > 4 ? (t.split(' ' + k + 's ').length - 1) : 0), 0);
    if (n > top) { top = n; best = id; }
  });
  return best || (catFor(text) !== 'other' ? catFor(text) : '');
}
// Saves the bill to Google Drive: your own Apps Script folder, or the planner's folder in your Drive.
async function uploadBill(file, x) {
  if (!cfg || cfg.demo) throw new Error('Sign in with Google to save bill photos. The expense itself is saved.');
  if (!navigator.onLine) throw new Error('No internet right now. The expense is saved; attach the bill later from the expense.');
  if (file.size > 10 * 1024 * 1024) throw new Error('That file is over 10 MB.');
  const blob = /^image\//.test(file.type) ? await shrinkImg(file, 1700, 0.82) : file, name = billName(x, blob);
  if (isG()) return gUpload(blob, name);
  try { return (await api({action: 'upload', name, mime: blob.type || 'application/octet-stream', data: await b64(blob)})).id; }
  catch (e) { if (/unknown action/i.test(e.message)) throw new Error('Your Apps Script needs the new Code.gs to save bills. See Settings. Reading bills still works.'); throw e; }
}
async function attachBill(id, file) {
  toast('Saving the bill to Google Drive…');
  try { const fid = await uploadBill(file, S.exp[id]); put('exp', {...S.exp[id], file: [...files(S.exp[id]), fid].join(',')}); toast('Bill saved with the expense'); return fid; }
  catch (e) { toast(e.message || 'The bill could not be saved'); return ''; }
}
let billPend = null;
function billInfo(html) { $('#m-billinfo').innerHTML = html; $('#m-billx').hidden = !billPend; }
$('#m-bill').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
  billPend = f;
  const save = !cfg || cfg.demo ? ' <span class="faint">(sign in with Google to keep the photo itself)</span>' : '';
  if (!/^image\//.test(f.type)) { billInfo(`<b>${esc(f.name)}</b> attached. Type the amount; the file is saved with the expense.${save}`); return; }
  billInfo('<b>Reading the bill…</b>');
  try {
    ocrLog = m => { if (billPend === f && m.status && /load|init/.test(m.status) && m.progress < 1) billInfo(`<b>Getting the bill reader ready…</b> ${Math.round((m.progress || 0) * 100)}% <span class="faint">(first time only)</span>`); };
    await ocrReady(); if (billPend !== f) return;
    const r = await scanBill(f, t => { if (billPend === f) billInfo('<b>' + esc(t) + '</b>'); }); if (billPend !== f) return;
    const got = [];
    if (r.amount && !$('#m-amt').value.trim()) { $('#m-amt').value = r.amount; got.push(fmtR(r.amount)); }
    if (r.date && (!$('#m-date').value || $('#m-date').value === today())) { $('#m-date').value = r.date; got.push(relDay(r.date)); }
    const shop = r.shop && r.shop === r.shop.toUpperCase() ? r.shop.toLowerCase().replace(/\b[a-z]/g, ch => ch.toUpperCase()) : r.shop;
    if (shop && !$('#m-note').value.trim()) { $('#m-note').value = shop; got.push(esc(shop)); }
    const c = billCat(r.shop + '\n' + r.text); if (c) msel.cat = c;
    if (/\b(upi|gpay|phonepe|paytm|cash|card|visa|mastercard|rupay)\b/i.test(r.text)) msel.acct = acctFor(r.text);
    render();
    billInfo(got.length ? `Read from the bill: <b>${got.join(' · ')}</b>. Check it, then tap Add expense.${save}` : `I couldn't read the total on this one. Type it in; the photo is still saved with the expense.${save}`);
  } catch (err) { billInfo(esc(err.message || 'Could not read the bill') + ' You can still type the amount.' + save); }
});
$('#m-billx').onclick = () => { billPend = null; billInfo(''); };

/* ================= same spend twice: a bill and its card or UPI slip for one payment ================= */
const files = e => String((e && e.file) || '').split(',').filter(Boolean);
const dayGap = (a, b) => Math.abs(Math.round((parseD(a) - parseD(b)) / 864e5));
// Same spend: within a day of each other, and the amounts differ by no more than rounding (₹2 or 0.5%).
const sameSpend = (a, b) => a.id !== b.id && !a.del && !b.del && a.date && b.date && dayGap(a.date, b.date) <= 1 && Math.abs(+a.amount - +b.amount) <= Math.max(2, +a.amount * 0.005);
function dupOf(x) { return Object.values(S.exp).filter(e => sameSpend(e, x)).sort((a, b) => Math.abs(a.amount - x.amount) - Math.abs(b.amount - x.amount))[0] || null; }
const pairKey = (a, b) => [a.id, b.id].sort().join('|');
function dupPairs(list) {
  const no = new Set(set().notDup || []), out = [], used = new Set();
  const L = list.filter(e => !e.del && !e.rec).sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  L.forEach((a, i) => { if (used.has(a.id)) return; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (dayGap(a.date, b.date) > 1) break; if (!used.has(b.id) && sameSpend(a, b) && !no.has(pairKey(a, b))) { out.push([a, b]); used.add(a.id); used.add(b.id); break; } } });
  return out;
}
const fmtX = n => +n % 1 ? '₹' + (+n).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2}) : fmtR(+n);
const spendLine = e => `<b>${fmtX(e.amount)}</b> ${esc(e.note || catOf(e.cat).name)} · ${esc(acctOf(e.acct).name)}`;
// Keeps a (the more exact amount, with decimals), takes b's photos, note and payment method where a has none, and removes b.
function mergeSpend(a, b) {
  const keep = String(b.amount).includes('.') && !String(a.amount).includes('.') ? b : a, gone = keep === a ? b : a;
  const card = fin().accts.find(x => x.id === gone.acct), keepAcct = fin().accts.find(x => x.id === keep.acct);
  const acct = card && card.type === 'card' && (!keepAcct || keepAcct.type !== 'card') ? gone.acct : keep.acct; // a card slip tells which card paid
  const merged = {...keep, acct, note: keep.note || gone.note, file: [...new Set([...files(keep), ...files(gone)])].join(',')};
  put('exp', merged, true); put('exp', {...gone, del: true});
  toast('Kept one: ' + fmtX(merged.amount) + ' · ' + (merged.note || catOf(merged.cat).name), () => { put('exp', {...S.exp[gone.id], del: false}, true); put('exp', {...S.exp[keep.id], ...keep}); });
}
$('#mdup').addEventListener('click', e => {
  const m = e.target.closest('[data-dupm]'), n = e.target.closest('[data-dupn]');
  if (m) { const [a, b] = m.dataset.dupm.split('|').map(id => S.exp[id]); if (a && b) mergeSpend(a, b); }
  if (n) { putSettings({notDup: [...(set().notDup || []), n.dataset.dupn].slice(-300)}); toast('Okay, kept both'); }
});

/* ================= money controls ================= */
$('#mform').onsubmit = e => {
  e.preventDefault();
  const a = parseFloat(String($('#m-amt').value).replace(/,/g, ''));
  if (!(a > 0)) { $('#m-amt').focus(); return; }
  const x = {id: uid(), date: $('#m-date').value || today(), amount: a, cat: msel.cat, acct: msel.acct, note: $('#m-note').value.trim(), created: Date.now()};
  const d = dupOf(x);
  if (d) {
    openModal(`<h2>Same spend?</h2><p class="meta">You already have ${spendLine(d)} on ${relDay(d.date)}. This one is ${spendLine(x)} on ${relDay(x.date)}.</p><p class="meta">A bill and its card or UPI slip for one payment should be kept once.</p><div class="row end" style="flex-wrap:wrap"><button class="btn ghost" id="dupsep">No, add it separately</button><button class="btn" id="dupsame">Same spend: keep one</button></div>`);
    $('#dupsame').onclick = () => { closeModal(); const bf = billPend; billPend = null; billInfo(''); $('#m-amt').value = ''; $('#m-note').value = ''; $('#m-date').value = '';
      put('exp', x, true); mergeSpend(d, x); const kept = S.exp[d.id] && !S.exp[d.id].del ? d.id : x.id; if (bf) attachBill(kept, bf); };
    $('#dupsep').onclick = () => { closeModal(); addExp(x); };
    return;
  }
  addExp(x);
};
function addExp(x) {
  put('exp', x); $('#m-amt').value = ''; $('#m-note').value = ''; $('#m-date').value = '';
  const bf = billPend; billPend = null; billInfo('');
  if (bf) { attachBill(x.id, bf); return; }
  toast(`Logged ${fmtR(x.amount)} · ${catOf(x.cat).name}`, () => put('exp', {...S.exp[x.id], del: true}));
}
$('#msearch').addEventListener('input', e => { mq = e.target.value.trim(); renderMoney(); });
$('#recform').onsubmit = e => {
  e.preventDefault();
  const name = $('#r-name').value.trim(), amount = parseFloat($('#r-amt').value), day = Math.min(31, Math.max(1, +$('#r-day').value || 1));
  if (!name || !(amount > 0)) { toast('Add a name and an amount'); return; }
  putFin({rec: fin().rec.concat({id: uid(), name, amount, cat: $('#r-cat').value, acct: $('#r-acct').value, day, created: Date.now()})});
  $('#r-name').value = ''; $('#r-amt').value = ''; $('#r-day').value = '';
  toast(name + ' will be logged on day ' + day + ' each month');
};
$('#cedit').addEventListener('change', e => {
  const i = +e.target.dataset.ci, f = e.target.dataset.cf; if (isNaN(i) || !f) return;
  const cats = fin().cats.map(c => ({...c}));
  cats[i][f] = f === 'b' ? Math.max(0, +e.target.value || 0) : f === 'name' ? (e.target.value.trim() || cats[i].name) : e.target.value;
  e.target.blur(); putFin({cats});
});
$('#cadd').onclick = () => { const cats = fin().cats.concat({id: uid(), name: 'New category', c: '#5aa9ff', b: 0}); putFin({cats}); };
$('#aedit').addEventListener('change', e => {
  const i = +e.target.dataset.ai, f = e.target.dataset.af; if (isNaN(i) || !f) return;
  const accts = fin().accts.map(a => ({...a}));
  accts[i][f] = f === 'bill' || f === 'due' ? Math.min(31, Math.max(0, +e.target.value || 0)) : f === 'name' ? (e.target.value.trim() || accts[i].name) : e.target.value;
  e.target.blur(); putFin({accts}, true); syncDueTasks(); render();
});
$('#aadd').onclick = () => { const accts = fin().accts.concat({id: uid(), name: 'New card', type: 'card', bill: 0, due: 0}); putFin({accts}); };

/* ================= assistant: slots and parsing ================= */
function inWsBlock(sl, ws) { return ws && dayBlocks(sl.date).some(b => b.ws === ws && mins(sl.time) >= mins(b.start) && mins(sl.time) < mins(b.end)); }
function findSlot({date, days = 1, dur = 30, ws = '', after = 0, before = 0, inBlock = null, exclude = '', plain = false}) {
  const st = set();
  for (let i = 0; i < days; i++) {
    const d = addD(date || today(), i);
    if (d < today()) continue;
    const lo = Math.max(st.start * 60, d === today() ? Math.ceil((nowMin() + 5) / 15) * 15 : 0, i === 0 ? after : 0), hi = Math.min(st.end * 60, before && i === 0 ? before : 1440);
    const busy = dayTasks(d).filter(t => t.time && t.id !== exclude && !isDone(t, d)).map(t => [mins(t.time), mins(t.time) + (+t.dur || 30)])
      .concat(eventsOn(d).filter(e => !e.allDay && e.start).map(e => [mins(e.start), mins(e.end) || mins(e.start) + 30]));
    const tryWin = (a, b, extra = []) => { for (let m = Math.max(a, lo); m + dur <= Math.min(b, hi); m += 15) if (!busy.concat(extra).some(([x, y]) => m < y && m + dur > x)) return m; return null; };
    if (plain && !inBlock) { const m0 = tryWin(lo, hi); if (m0 != null) return {date: d, time: hm(m0)}; continue; }
    const wins = inBlock ? (bDays(inBlock).includes(dow(d)) ? [[mins(inBlock.start), mins(inBlock.end)]] : []) : ws ? dayBlocks(d).filter(b => b.ws === ws).map(b => [mins(b.start), mins(b.end)]) : [];
    for (const [a, b] of wins) { const m = tryWin(a, b); if (m != null) return {date: d, time: hm(m)}; }
    if (inBlock) continue;
    const other = dayBlocks(d).filter(b => (b.ws && b.ws !== ws) || !chk(b)).map(b => [mins(b.start), mins(b.end)]);
    let m = tryWin(lo, hi, other); if (m != null) return {date: d, time: hm(m)};
    m = tryWin(lo, hi); if (m != null) return {date: d, time: hm(m)};
  }
  return null;
}
const norm = s => String(s).toLowerCase().replace(/(\d),(\d)/g, '$1$2').replace(/[’']/g, '').replace(/[^a-z0-9₹\s:./-]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set('the a an my to for of on at in by with and task block please can you could would it this that me i is be up'.split(' '));
const toks = s => norm(s).split(' ').filter(w => w && !STOP.has(w));
const WDS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
function rank(list, ph, text) {
  const qt = toks(ph); if (!qt.length) return [];
  const np = norm(ph);
  return list.map(x => {
    const tt = toks(text(x)); let sc = 0;
    qt.forEach(w => { if (tt.includes(w)) sc += 2; else if (tt.some(y => (y.startsWith(w) && w.length > 2) || (w.startsWith(y) && y.length > 2))) sc += 1; });
    if (norm(text(x)).includes(np)) sc += 2;
    return {x, sc: sc / qt.length};
  }).filter(r => r.sc >= 1).sort((a, b) => b.sc - a.sc);
}
function matchTasks(ph) {
  const t0 = today();
  return rank(live(), ph, t => t.title).map(r => { const t = r.x; let sc = r.sc; if (t.date && !t.repeat && t.date < addD(t0, -14)) sc -= .6; if (!t.repeat && isDone(t, t.date || t0)) sc -= .8; return {t, sc}; }).filter(r => r.sc >= .8).sort((a, b) => b.sc - a.sc);
}
const matchBlocks = ph => rank(blocks().filter(chk), ph, b => b.name + ' ' + wsOf(b.ws).name).map(r => ({b: r.x, sc: r.sc}));
function parseWhen(str) {
  const s = ' ' + norm(str) + ' ', r = {}; let m;
  const t = today();
  if (/ day after tomorrow /.test(s)) r.date = addD(t, 2);
  else if (/ tomorrow /.test(s)) r.date = addD(t, 1);
  else if (/ (today|tonight) /.test(s)) r.date = t;
  else if (/ yesterday /.test(s)) r.date = addD(t, -1);
  if ((m = s.match(/ in (\d+) days? /))) r.date = addD(t, +m[1]);
  else if (/ next week /.test(s)) r.date = monday(addD(t, 7));
  else if (/ (this )?weekend /.test(s)) { let d = t; while (dow(d) !== 6) d = addD(d, 1); r.date = d; }
  if (!r.date && (m = s.match(/ (next |this |on )?(sun|mon|tue|wed|thu|fri|sat)(day|sday|nesday|urday|rsday)? /))) {
    let d = addD(t, 1); while (dow(d) !== WDS.indexOf(m[2])) d = addD(d, 1);
    r.date = d;
  }
  if (!r.date && (m = s.match(/ (\d{1,2})(?:st|nd|rd|th)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* /) || s.match(/ (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d{1,2})(?:st|nd|rd|th)? /))) {
    const day = +(isNaN(+m[1]) ? m[2] : m[1]), mon = MN.map(x => x.toLowerCase()).indexOf(isNaN(+m[1]) ? m[1] : m[2]);
    let y = NOW().getFullYear(), d = ymd(new Date(y, mon, day)); if (d < t) d = ymd(new Date(y + 1, mon, day)); r.date = d;
  } else if (!r.date && (m = s.match(/ (\d{1,2})[/-](\d{1,2}) /))) {
    let y = NOW().getFullYear(), d = ymd(new Date(y, +m[2] - 1, +m[1])); if (d < t) d = ymd(new Date(y + 1, +m[2] - 1, +m[1])); r.date = d;
  }
  m = s.match(/ (?:at |by |around )?(\d{1,2})(?::(\d{2}))? ?(am|pm) /) || s.match(/ (?:at|around) (\d{1,2})(?::(\d{2}))? /) || s.match(/ (\d{1,2}):(\d{2}) /);
  if (m) { let h = +m[1]; const mm = +(m[2] || 0); if (m[3] === 'pm' && h < 12) h += 12; else if (m[3] === 'am' && h === 12) h = 0; else if (!m[3] && h < 8) h += 12; if (h < 24 && mm < 60) r.time = pad(h) + ':' + pad(mm); }
  if (!r.time) {
    if (/ (morning) /.test(s)) { r.after = 9 * 60; r.before = 12 * 60; }
    else if (/ (afternoon) /.test(s)) { r.after = 14 * 60; r.before = 17 * 60; }
    else if (/ (evening) /.test(s)) { r.after = 18 * 60; r.before = 21 * 60; }
    else if (/ (tonight|night) /.test(s)) { r.after = 20 * 60; r.before = 23 * 60; if (!r.date) r.date = t; }
  }
  const bd = r.date || t;
  if ((m = s.match(/ after (lunch|break) /))) { const b = dayBlocks(bd).find(x => /lunch|break/i.test(x.name)); r.after = b ? mins(b.end) : 14 * 60; }
  else if ((m = s.match(/ (after|before) ([a-z0-9 ]+?) (?:block |today |tomorrow |on |at |$)/)) || (m = s.match(/ (after|before) ([a-z0-9]+(?: [a-z0-9]+)?) /))) {
    const hit = rank(dayBlocks(bd), m[2], b => b.name + ' ' + wsOf(b.ws).name)[0];
    if (hit) { if (m[1] === 'after') r.after = mins(hit.x.end); else r.before = mins(hit.x.start); }
  }
  if ((m = s.match(/ (?:in|during|inside) (?:my |the )?([a-z0-9 ]+?) block /))) { const hit = rank(blocks(), m[1], b => b.name + ' ' + wsOf(b.ws).name)[0]; if (hit) r.inBlock = hit.x; }
  if (/ (later|sometime|whenever|free slot|next free|next slot|asap|soon) /.test(s)) r.auto = true;
  return r;
}
const WSTART = new Set(['to', 'on', 'at', 'after', 'before', 'till', 'until', 'in', 'by', 'tomorrow', 'today', 'tonight', 'next', 'this', 'morning', 'afternoon', 'evening', 'night', 'later', 'sometime', 'during', 'around', 'day', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'asap', 'soon', 'for']);
function splitWhen(rest) {
  const w = norm(rest).split(' ');
  for (let i = 1; i < w.length; i++) if (WSTART.has(w[i])) { const tail = w.slice(i).join(' '); if (Object.keys(parseWhen(tail)).length) return {target: w.slice(0, i).join(' '), when: tail}; }
  return {target: norm(rest), when: ''};
}
function resolveMove(t, when) {
  const w = parseWhen(when), dur = +t.dur || 30, has = Object.keys(w).length;
  if (w.time) { let d = w.date || (t.date && t.date > today() ? t.date : today()); if (!w.date && d === today() && mins(w.time) <= nowMin()) d = addD(d, 1); return {date: d, time: w.time}; }
  if (w.date && !w.after && !w.before && !w.inBlock && !t.time) return {date: w.date, time: ''};
  const from = w.date || today();
  const after = w.after || (!has && t.date === today() && t.time ? mins(t.time) + dur : 0);
  const sl = findSlot({date: from, days: w.date ? 1 : 14, dur, ws: t.ws, after, before: w.before || 0, inBlock: w.inBlock || null, exclude: t.id, plain: !!(w.after || w.before)});
  if (sl) return sl;
  if (w.date) return {date: w.date, time: ''};
  return null;
}
function catFor(text) {
  const F = fin(), s = ' ' + norm(text) + ' ';
  const byName = F.cats.find(c => toks(c.name).some(w => w.length > 3 && s.includes(' ' + w)));
  if (byName) return byName.id;
  for (const [id, kw] of Object.entries(EXPKW)) if (F.cats.some(c => c.id === id) && kw.split(' ').some(k => s.includes(' ' + k + ' ') || s.includes(' ' + k + 's '))) return id;
  return F.cats.some(c => c.id === 'other') ? 'other' : F.cats[F.cats.length - 1].id;
}
function acctFor(text) {
  const F = fin(), s = ' ' + norm(text) + ' ';
  const named = F.accts.slice().sort((a, b) => b.name.length - a.name.length).find(a => toks(a.name).filter(w => !['card', 'bank', 'credit'].includes(w)).some(w => w.length > 2 && s.includes(' ' + w + ' ')));
  if (named) return named.id;
  if (/ cash /.test(s)) { const a = F.accts.find(x => x.type === 'cash'); if (a) return a.id; }
  if (/ (upi|gpay|google pay|phonepe|paytm|bank|debit|neft|imps|netbanking|transfer) /.test(s)) { const a = F.accts.find(x => x.type === 'bank'); if (a) return a.id; }
  if (/ (card|credit|cc) /.test(s)) { const a = F.accts.find(x => x.type === 'card'); if (a) return a.id; }
  return F.defAcct && F.accts.some(a => a.id === F.defAcct) ? F.defAcct : F.accts[0].id;
}
function parseExp(raw) {
  const tk = norm(raw).replace(/₹/g, ' ₹ ').split(' ').filter(Boolean);
  let amt = null, idx = -1;
  for (let i = 0; i < tk.length; i++) {
    let w = tk[i].replace(/^(rs\.?|inr)/, ''); const k = /^\d+(\.\d+)?k$/.test(w); w = w.replace(/k$/, '');
    if (/^\d+(\.\d+)?$/.test(w)) { const nx = tk[i + 1] || ''; if (/^(am|pm|h|hr|hrs|hours?|m|min|mins|minutes?|days?|weeks?)$/.test(nx)) continue; amt = parseFloat(w) * (k ? 1000 : 1); idx = i; break; }
  }
  if (!(amt > 0)) return null;
  const w = parseWhen(raw); let date = today();
  if (/\byesterday\b/i.test(raw)) date = addD(today(), -1); else if (w.date && w.date <= today()) date = w.date;
  const cat = catFor(raw), acct = acctFor(raw), an = toks(acctOf(acct).name);
  const drop = new Set(['spent', 'spend', 'paid', 'pay', 'bought', 'expense', 'exp', 'purchase', 'rs', 'rs.', 'inr', 'rupees', '₹', 'via', 'using', 'through', 'from', 'yesterday', 'today', 'cash', 'upi', 'card', 'credit', 'debit', 'gpay', 'phonepe', 'paytm', 'bank'].concat(an));
  let note = tk.filter((x, i) => i !== idx && !drop.has(x) && !STOP.has(x)).join(' ').trim();
  note = note ? note.charAt(0).toUpperCase() + note.slice(1) : catOf(cat).name;
  return {actions: [{type: 'add_expense', amount: amt, cat, acct, date, note}]};
}

/* ================= assistant: built-in engine ================= */
const HELP = 'Here\'s what I understand (no AI needed):\n• "Plan tomorrow" (opens the guided planner)\n• "Move report to tomorrow after lunch" or just "reschedule report"\n• "Push everything unfinished to tomorrow"\n• "Add reading 30m every night" / "add call accountant 3pm #work"\n• "Add meditation to morning routine"\n• "Find 2 hours for the proposal before Friday"\n• "Done report" / "delete old draft"\n• "Skip learning today, work ran over" / "kept deep work"\n• "Start deep work block" / "start report timer" / "stop"\n• "Spent 450 on petrol by card" / "300 lunch cash"\n• "How much did I spend this month?" / "on food?"\n• "What should I do now?" / "how am I doing?" / "summary"\n• Hindi or Gujarati time words work too: "call printer kal 3 baje", "aaj shaam MVN review"\n• "What\'s next?" / "my day" / "tomorrow" / "this week"\n• "How much time on Clients this week?" / "routine score"\n• "I\'m travelling till Sunday" / "resume" / "strict mode"\n• "Idea: weekly newsletter" / "waiting for laptop quote from the shop"';
function choose(list, label, run) {
  return {reply: 'Which one do you mean?', btns: list.slice(0, 4).map(x => ({l: label(x), fn: () => run(x)}))};
}
function engine(raw) {
  raw = understand(raw);
  const s = norm(raw); let m;
  if (!s) return null;
  if (/^(help|commands|what can you do|\?)/.test(s)) return {reply: HELP};
  if (/^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/.test(s) && s.split(' ').length < 4) return {reply: `${greeting().text}${set().name ? ', ' + set().name : ''} (${greeting().lang}). ${nextText()}\nAsk "help" to see what I can do.`};
  if ((m = s.match(/\b(strict|firm|gentle)\b/)) && /\b(mode|level|switch|set|make|go|use|change|be)\b/.test(s)) return {actions: [{type: 'set_level', level: m[1]}]};
  if (/^(resume|unpause|back to routine|im back|i am back)\b/.test(s)) return {actions: [{type: 'resume'}]};
  if (/^(quote|todays quote|today s quote|daily quote|motivate me|motivation|inspire me)\b/.test(s)) { const [qt, qa] = quoteFor(today()); return {reply: `“${qt}”${qa ? '\n— ' + qa : ''}`}; }
  if (/^(lets |let us )?plan (my |the )?(tomorrow|today|day|next day)\b|^plan$|^planning$/.test(s)) { const d = /today/.test(s) ? today() : /^plan$|^planning$|day\b/.test(s) && !/tomorrow|next/.test(s) ? planTarget() : addD(today(), 1); return {fn: () => openPlan(d), reply: 'Opening the planner for ' + relDay(d).toLowerCase() + '.'}; }
  if (/\b(travel|travelling|traveling|trip|at an event|event today|day off|off today|pause( my)? routine|pause today|sick today|unwell today|not well today)\b/.test(s) && !/^(add|move|reschedule|push|skip|spent|paid)/.test(s)) {
    let until = today();
    if ((m = s.match(/for (\d+) days?/))) until = addD(today(), +m[1] - 1);
    else if ((m = s.match(/\b(?:until|till|through|to) (.+)$/))) { const w = parseWhen(m[1]); if (w.date) until = w.date; }
    const reason = /event/.test(s) ? 'At an event' : /travel|trip/.test(s) ? 'Travelling' : /sick|unwell|not well/.test(s) ? 'Unwell' : 'Day off';
    return {actions: [{type: 'pause', until, reason}]};
  }
  if ((/^(how much|what did i spend|what have i spent|show (my )?(spending|expenses)|spending|budget|expenses)\b/.test(s) && /(spen|expense|budget|money|cost)/.test(s)) || (/^how much (did i |have i )?(spend |spent )?on /.test(s) && !/\btime\b/.test(s))) return {reply: spendText(s)};
  if (/^(spent|spend|paid|bought|expense|exp|purchase)\b/.test(s) || /^(₹ ?|rs\.? ?|inr ?)?\d[\d.]*k?\b(?! ?(am|pm|h\b|hr|hour|min|m\b|:))/.test(s)) { const r = parseExp(raw); if (r) return r; }
  if (/what should i (do|work on)|what do i do now|what now\b|kya karu|shu karu/.test(s)) return {reply: nextBest()};
  if (/^(how am i doing|how is it going|hows it going|insights?|suggestions?|any suggestions|what do you notice|analy[sz]e( me)?|review me|my patterns|kaisa chal raha|kaise chal raha|kya haal)/.test(s)) return {reply: insightsText()};
  if (/^(summary|week summary|weekly summary|weekly review|week review|recap|how was my week|how was this week)/.test(s)) return {reply: weekSummary().replace(/<\/?b>/g, '')};
  if (/^(whats|what is|what s) (next|now)|^next\b/.test(s)) return {reply: nextText()};
  if (/^(my day|today|agenda|plan for today|whats (on )?today|what do i have today|schedule today|todays plan|(what is|whats|how is|hows|show) (my )?(day|schedule|plan)( today)?|my schedule)( kya| kya hai| plan| please| schedule)?$/.test(s)) return {reply: agendaText(today())};
  if (/^(tomorrow|whats tomorrow|what about tomorrow|plan for tomorrow|agenda tomorrow|what do i have tomorrow)( kya| kya hai| plan| please| schedule)?$/.test(s)) return {reply: agendaText(addD(today(), 1))};
  if (/^(this week|my week|week|how does my week look|whats this week)/.test(s)) return {reply: weekText()};
  if (/^(overdue|what is overdue|whats overdue|what am i behind on|behind)/.test(s)) { const O = overdue(); return {reply: O.length ? 'Overdue:\n' + O.slice(0, 10).map(t => `• ${t.title} (${relDay(t.date)})`).join('\n') + '\nSay "push everything overdue to today" to bring them back.' : 'Nothing overdue.'}; }
  if ((m = s.match(/^(?:find|block|make|reserve|get)(?: me)? (\d+(?:\.\d+)?) ?(hours?|hrs?|h|minutes?|mins?|m) (?:for|to work on|to) (.+?)(?: (before|by|on) (.+))?$/))) {
    const dur = Math.round(/^h/.test(m[2]) ? parseFloat(m[1]) * 60 : parseFloat(m[1])), what = m[3];
    let days = 14, endD = null; if (m[5]) { const w = parseWhen(m[5]); if (w.date) { endD = m[4] === 'on' ? w.date : addD(w.date, -1); days = Math.max(1, Math.round((parseD(endD) - parseD(today())) / 864e5) + 1); } }
    const T = matchTasks(what), ex = T[0] && T[0].sc >= 1.5 ? T[0].t : null, ws = ex ? ex.ws : (matchWs(toks(what)[0]) || {}).id || set().defWs;
    const sl = findSlot({date: m[4] === 'on' && endD ? endD : today(), days: m[4] === 'on' ? 1 : days, dur, ws, exclude: ex ? ex.id : ''});
    if (!sl) return {reply: `I couldn't find ${fmtH(dur)} free${endD ? ' by ' + relDay(endD) : ' in the next two weeks'}. Try a shorter block or clear something.`};
    return {actions: [ex ? {type: 'update_task', id: ex.id, date: sl.date, time: sl.time, dur} : {type: 'add_task', title: what.charAt(0).toUpperCase() + what.slice(1), date: sl.date, time: sl.time, dur, ws}]};
  }
  if ((m = s.match(/^(?:how much time|how many hours|time spent|hours spent)(?: did i (?:spend|put|track))? (?:on|for) (.+?)(?: (today|this week|this month|last week))?$/))) return {reply: timeText(m[1], m[2] || 'this week')};
  if (/(routine score|streak|how did i do|how am i doing|skip reasons|why do i skip)/.test(s)) return {reply: routineText()};
  if ((m = s.match(/^(?:idea|note)[: ]+(.+)$/))) return {actions: [{type: 'add_note', kind: 'idea', text: raw.replace(/^\s*(idea|note)\s*:?\s*/i, '')}]};
  if ((m = s.match(/^(?:waiting (?:for|on)) (.+?)(?: from (.+))?$/))) return {actions: [{type: 'add_note', kind: 'wait', text: m[1], who: m[2] || ''}]};
  if (/^stop\b/.test(s)) { const r = running(); return r ? {fn: () => stopRun(r.id), reply: 'Stopped the timer on ' + r.title + '.'} : {reply: 'No timer is running.'}; }
  if ((m = s.match(/^(?:start|begin|focus(?: on)?)\s+(.+?)(?: block| timer)?$/))) {
    const ph = m[1].replace(/\b(block|timer|now)\b/g, '').trim(), B = matchBlocks(ph), T = matchTasks(ph);
    if (B.length && (!T.length || B[0].sc >= T[0].sc || /block|focus/.test(s))) { const b = B[0].b; return {fn: () => openFocus(b.id, today()), reply: 'Focus mode on for ' + b.name + '.'}; }
    if (T.length) { const t = T[0].t; return {fn: () => startRun(t.id), reply: 'Timer started on ' + t.title + '.'}; }
    return {reply: `I couldn't find a block or task called "${ph}".`};
  }
  if ((m = s.match(/^(?:skip|skipping|skipped|missed|miss|cant do|cannot do|couldnt do|no) (.+)$/))) {
    let rest = m[1], reason = '';
    const rm = raw.replace(/^\s*\S+(\s+do)?\s+/i, '').match(/^(.+?)(?:,|;|\s+because\s+|\s+cause\s+|\s+due to\s+|\s+as\s+|\s+since\s+|\s+-\s+)(.+)$/i);
    if (rm) { rest = norm(rm[1]); reason = rm[2].trim(); }
    const d = /\byesterday\b/.test(rest) ? addD(today(), -1) : today();
    let ph = rest.replace(/\b(today|yesterday|block|the|my)\b/g, '').replace(/\s+/g, ' ').trim(), B = matchBlocks(ph).filter(x => dayBlocks(d).includes(x.b));
    if (!B.length && !reason) { const w = ph.split(' '); for (let n = w.length - 1; n > 0 && !B.length; n--) { const hit = matchBlocks(w.slice(0, n).join(' ')).filter(x => dayBlocks(d).includes(x.b)); if (hit.length) { B = hit; reason = raw.split(/\s+/).slice(-(w.length - n)).join(' '); } } }
    if (B.length) {
      const b = B[0].b;
      if (!reason && level() !== 'gentle') return {reply: `Why are you skipping ${b.name}?`, btns: REASONS.slice(0, 6).map(r => ({l: r, fn: () => runActions([{type: 'log_block', id: b.id, date: d, status: 'skipped', reason: r}])}))};
      return {actions: [{type: 'log_block', id: b.id, date: d, status: 'skipped', reason: reason ? reason.charAt(0).toUpperCase() + reason.slice(1) : ''}]};
    }
  }
  if ((m = s.match(/^(?:kept|did|done with|finished|completed|followed)\s+(.+?)(?: block)?(?: today| yesterday)?$/)) && matchBlocks(m[1]).length && (!matchTasks(m[1]).length || /block/.test(s) || matchBlocks(m[1])[0].sc > matchTasks(m[1])[0].sc)) {
    const d = /yesterday/.test(s) ? addD(today(), -1) : today(), B = matchBlocks(m[1]).filter(x => dayBlocks(d).includes(x.b));
    if (B.length) return {actions: [{type: 'log_block', id: B[0].b.id, date: d, status: 'kept', reason: ''}]};
  }
  if ((m = s.match(/^(move|reschedule|shift|push|postpone|delay|bump|put off|change)\s+(.+)$/))) {
    let rest = m[2];
    if ((/^(everything|all|unfinished|pending|the rest|rest|remaining|todays|today s|my tasks|tasks|overdue)\b/.test(rest))) {
      const fromOver = /overdue/.test(rest), w = parseWhen(rest.replace(/^.*?\b(to|till|until)\b/, ' ')), to = w.date || (fromOver ? today() : addD(today(), 1));
      const T = (fromOver ? overdue() : dayTasks(today()).filter(t => !isDone(t, today()))).filter(t => !t.repeat);
      if (!T.length) return {reply: fromOver ? 'Nothing overdue.' : 'Nothing unfinished today to move.'};
      return {actions: T.map(t => ({type: 'update_task', id: t.id, date: to})), confirm: T.length > 3};
    }
    const {target, when} = splitWhen(rest.replace(/^(the |my )/, ''));
    const T = matchTasks(target);
    if (!T.length) return {reply: `I couldn't find a task matching "${target}". Try a word from its title.`};
    const go = t => { const r = resolveMove(t, when); if (!r) return {reply: `No free slot for ${t.title} in the next two weeks. Give me a day and I'll fit it in.`}; return {actions: [{type: 'update_task', id: t.id, date: r.date, time: r.time}]}; };
    if (T.length > 1 && T[1].sc >= T[0].sc - .25) return choose(T.map(x => x.t), t => t.title + (t.date ? ' · ' + relDay(t.date) : ''), t => handle(go(t)));
    return go(T[0].t);
  }
  if ((m = s.match(/^(?:done|finished|complete|completed|mark|tick|did|close)\s+(.+?)(?: as done| done| complete)?$/))) {
    const T = matchTasks(m[1].replace(/\b(today|yesterday)\b/, ''));
    if (!T.length) return {reply: `I couldn't find "${m[1]}".`};
    const go = t => ({actions: [{type: 'complete_task', id: t.id, date: t.repeat || !t.date ? today() : t.date}]});
    if (T.length > 1 && T[1].sc >= T[0].sc - .25) return choose(T.map(x => x.t), t => t.title, t => handle(go(t)));
    return go(T[0].t);
  }
  if ((m = s.match(/^(?:delete|remove|cancel|drop)\s+(.+)$/))) {
    if (/\bexpense|spend|spent\b/.test(m[1])) return {reply: 'Delete expenses from Money: tap the expense, then Delete.'};
    const T = matchTasks(m[1]);
    if (!T.length) return {reply: `I couldn't find "${m[1]}".`};
    const go = t => ({actions: [{type: 'delete_task', id: t.id}], confirm: true});
    if (T.length > 1 && T[1].sc >= T[0].sc - .25) return choose(T.map(x => x.t), t => t.title, t => handle(go(t)));
    return go(T[0].t);
  }
  if ((m = raw.trim().match(/^(?:add|create|new|remind me to|remind me|schedule|plan|book|todo|to do|set up)\s+(.+)$/i))) {
    const body = m[1].replace(/^(?:a\s+|an\s+|new\s+|the\s+)?(?:task|todo|to-do|to do)\s*:?\s+/i, '') || m[1];
    if (/\bhabit\b/i.test(body)) { const name = body.replace(/\b(a|an|new)?\s*(morning|evening|night)?\s*habit:?\s*(to|of)?\b/gi, ' ').replace(/\s+/g, ' ').trim(); return {actions: [{type: 'add_habit', name: name.charAt(0).toUpperCase() + name.slice(1), slot: /evening|night/i.test(body) ? 'evening' : 'morning'}]}; }
    if ((m = body.match(/^(.+?)\s+to\s+(?:my\s+|the\s+)?(morning|evening|night)\s+(?:routine|checklist)$/i))) return {actions: [{type: 'add_habit', name: m[1].charAt(0).toUpperCase() + m[1].slice(1), slot: /morning/i.test(m[2]) ? 'morning' : 'evening'}]};
    if (/^(an )?idea\b/i.test(body)) return {actions: [{type: 'add_note', kind: 'idea', text: body.replace(/^(an )?idea:?\s*/i, '')}]};
    const t = parseQuick(body); if (!t.dateSet) t.date = (t.time || t.repeat) ? today() : '';
    return {actions: [{type: 'add_task', title: t.title, date: t.date, time: t.time, dur: t.dur, ws: t.ws, repeat: t.repeat, kind: t.kind}]};
  }
  // No command word, but it names a day or a time: treat it as a task to add.
  if (/\b(today|tomorrow|tonight|morning|afternoon|evening|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2}(:\d{2})? ?(am|pm))\b/.test(s) && s.split(' ').length >= 3 && !/\?$/.test(String(raw).trim())) {
    const t = parseQuick(raw); if (!t.dateSet) t.date = today();
    if (t.title && t.title.length > 1) return {actions: [{type: 'add_task', title: t.title, date: t.date, time: t.time, dur: t.dur, ws: t.ws, repeat: t.repeat, kind: t.kind}]};
  }
  return null;
}
function nextText() {
  const r = running(); if (r) return `You're on ${r.title} (${clock(Date.now() - r.run)} so far).`;
  const d = today(), n = nowMin(), cur = dayBlocks(d).find(b => ['now', 'on'].includes(bState(b, d)));
  const nx = dayTasks(d).find(t => t.time && !isDone(t, d) && mins(t.time) + (+t.dur || 30) > n);
  const un = dayTasks(d).filter(t => !t.time && !isDone(t, d));
  let s = cur ? `You're in your ${cur.name} block until ${fmtT(cur.end)}. ` : '';
  if (nx) s += `Next: ${nx.title} at ${fmtT(nx.time)}${mins(nx.time) > n ? ' (in ' + fmtH(mins(nx.time) - n) + ')' : ' (now)'}.`;
  else if (un.length) s += `Nothing else on the clock. Unscheduled for today: ${un.slice(0, 3).map(t => t.title).join(', ')}.`;
  else s += 'Nothing left on the clock today.';
  return s;
}
function agendaText(d) {
  const B = dayBlocks(d), T = dayTasks(d), E = eventsOn(d);
  if (!B.length && !T.length && !E.length) return `${relDay(d)} is empty.`;
  let s = `${relDay(d)}${paused(d) ? ' (routine paused)' : ''}:`;
  if (B.length) s += '\nRoutine: ' + B.map(b => `${fmtT(b.start)} ${b.name}`).join(' · ');
  if (E.length) s += '\nCalendar: ' + E.map(e => (e.allDay ? '' : fmtT(e.start) + ' ') + e.title).join(' · ');
  if (T.length) s += '\nTasks:\n' + T.map(t => `• ${t.time ? fmtT(t.time) + ' ' : ''}${t.title}${isDone(t, d) ? ' (done)' : ''}`).join('\n');
  return s;
}
function weekText() {
  const m0 = monday(today());
  return 'This week:\n' + [...Array(7)].map((_, i) => { const d = addD(m0, i), T = dayTasks(d), sc = dayScore(d); return `• ${fmtDay(d)}: ${T.length} task${T.length === 1 ? '' : 's'}${T.length ? ', ' + T.filter(t => isDone(t, d)).length + ' done' : ''}${sc.due && d <= today() ? ' · routine ' + Math.round(sc.pct) + '%' : ''}`; }).join('\n');
}
function timeText(ph, range) {
  const w = matchWs(toks(ph)[0]) || (rank(wsList(), ph, x => x.name)[0] || {}).x;
  if (!w) return `I don't have a workstream called "${ph}".`;
  let days;
  if (range === 'today') days = [today()];
  else if (range === 'this month') { const ym = ymOff(0); days = [...Array(parseD(today()).getDate())].map((_, i) => ym + '-' + pad(i + 1)); }
  else if (range === 'last week') { const m0 = monday(addD(today(), -7)); days = [...Array(7)].map((_, i) => addD(m0, i)); }
  else { const m0 = monday(today()); days = [...Array(7)].map((_, i) => addD(m0, i)).filter(d => d <= today()); }
  let a = 0, p = 0; days.forEach(d => { live().filter(t => t.ws === w.id).forEach(t => { a += actual(t, d); }); dayTasks(d).filter(t => t.ws === w.id).forEach(t => { p += +t.dur || 0; }); });
  return `${w.name} ${range}: ${fmtH(a)} tracked of ${fmtH(p)} planned.`;
}
function routineText() {
  const sc = dayScore(today()), why = {};
  [...Array(7)].map((_, i) => addD(today(), -i)).forEach(d => Object.entries(dayLog(d)).forEach(([k, v]) => { if (k[0] !== '_' && v && v.r && (v.s === 'skipped' || v.s === 'partly')) why[v.r] = (why[v.r] || 0) + 1; }));
  const W = Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const st = streakR();
  return `Today: ${sc.due ? Math.round(sc.pct) + '% kept (' + sc.due + ' block' + (sc.due === 1 ? '' : 's') + ' so far)' : 'no blocks finished yet'}. Streak: ${st} day${st === 1 ? '' : 's'}. Level: ${LEVELS[level()].name}.` + (W.length ? '\nTop skip reasons this week: ' + W.map(([r, n]) => `${r} (${n})`).join(', ') + '.' : '');
}
function spendText(s) {
  const ym = ymOff(/last month/.test(s) ? -1 : 0), F = fin(), E = exps().filter(e => e.date.startsWith(ym)), mName = MNL[+ym.slice(5) - 1];
  const tot = E.reduce((a, e) => a + (+e.amount || 0), 0), bud = F.cats.reduce((a, c) => a + (+c.b || 0), 0);
  const cm = s.match(/\bon ([a-z ]+?)(?: this month| last month| so far)?$/), c = cm ? (rank(F.cats, cm[1], x => x.name + ' ' + (EXPKW[x.id] || ''))[0] || {}).x : null;
  if (c) { const sp = E.filter(e => e.cat === c.id).reduce((a, e) => a + (+e.amount || 0), 0); return `${c.name} in ${mName}: ${fmtR(sp)}${+c.b ? ' of ' + fmtR(c.b) + ' budget (' + Math.round(sp / c.b * 100) + '%)' : ''}.`; }
  const byC = {}; E.forEach(e => { byC[e.cat] = (byC[e.cat] || 0) + (+e.amount || 0); });
  const top = Object.entries(byC).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return `${mName}: ${fmtR(tot)} spent${bud ? ' of ' + fmtR(bud) + ' budget (' + (tot <= bud ? fmtR(bud - tot) + ' left' : fmtR(tot - bud) + ' over') + ')' : ''}.` + (top.length ? '\nBiggest: ' + top.map(([k, v]) => `${catOf(k).name} ${fmtR(v)}`).join(', ') + '.' : '');
}

/* ================= assistant: actions ================= */
function describe(a) {
  const t = a.id && S.tasks[a.id], when = (d, tm) => relDay(d) + (tm ? ' ' + fmtT(tm) : '');
  switch (a.type) {
    case 'add_task': return `Add "${a.title}"${a.date ? ' for ' + when(a.date, a.time) : ' to Anytime'}${a.repeat ? ' (' + (REP[a.repeat] || a.repeat).toLowerCase() + ')' : ''}`;
    case 'update_task': return t ? (a.date !== undefined || a.time !== undefined ? `Move "${t.title}" to ${when(a.date !== undefined ? a.date : t.date, a.time !== undefined ? a.time : t.time)}` : `Update "${t.title}"`) : 'Update a task';
    case 'complete_task': return t ? `Mark "${t.title}" done` : 'Mark a task done';
    case 'delete_task': return t ? `Delete "${t.title}"` : 'Delete a task';
    case 'add_expense': return `Log ${fmtR(a.amount)} · ${catOf(a.cat).name} · ${acctOf(a.acct).name}${a.date && a.date !== today() ? ' · ' + relDay(a.date) : ''}${a.note ? ' (' + a.note + ')' : ''}`;
    case 'log_block': { const b = S.blocks[a.id]; return `${b ? b.name : 'Block'}: ${a.status}${a.reason ? ' (' + a.reason + ')' : ''}${a.date && a.date !== today() ? ', ' + relDay(a.date) : ''}`; }
    case 'add_habit': return `Add "${a.name}" to your ${a.slot === 'evening' ? 'evening' : 'morning'} routine checklist`;
    case 'open_plan': return `Open the planner for ${relDay(a.date || addD(today(), 1)).toLowerCase()}`;
    case 'add_note': return a.kind === 'wait' ? `Waiting on "${a.text}"${a.who ? ' from ' + a.who : ''}` : `Save idea "${a.text}"`;
    case 'set_level': return `Switch to ${(LEVELS[a.level] || {}).name || a.level} level`;
    case 'pause': return `Pause the routine${a.until && a.until !== today() ? ' until ' + relDay(a.until) : ' for today'} (${a.reason || 'Paused'})`;
    case 'resume': return 'Resume the routine';
  }
  return 'Unknown action';
}
function exec(acts) {
  const undo = [], lines = [];
  acts.forEach(a => {
    try {
      const t = a.id && S.tasks[a.id];
      switch (a.type) {
        case 'add_task': {
          const n = {id: uid(), title: String(a.title || 'New task').slice(0, 200), ws: wsList().some(w => w.id === a.ws) ? a.ws : set().defWs, kind: KINDS[a.kind] ? a.kind : 'other', date: a.date || '', time: a.time || '', dur: +a.dur || 30, repeat: REP[a.repeat] !== undefined ? a.repeat || '' : '', remind: true, notes: a.notes || '', log: {}, created: Date.now()};
          if (n.repeat && !n.date) n.date = today();
          put('tasks', n, true); undo.push(() => put('tasks', {...S.tasks[n.id], del: true}, true)); break;
        }
        case 'update_task': {
          if (!t) return; const prev = {...t}, n = {...t};
          ['title', 'date', 'time', 'ws', 'notes'].forEach(k => { if (a[k] !== undefined && a[k] !== null) n[k] = String(a[k]); });
          if (a.dur) n.dur = +a.dur;
          put('tasks', n, true); undo.push(() => put('tasks', prev, true)); break;
        }
        case 'complete_task': {
          if (!t) return; const prev = {...t}, d = a.date || t.date || today(), k = dkey(t, d), log = {...(t.log || {})}; log[k] = {...(log[k] || {}), d: 1};
          put('tasks', {...t, log, run: 0}, true); undo.push(() => put('tasks', prev, true)); break;
        }
        case 'delete_task': { if (!t) return; const prev = {...t}; put('tasks', {...t, del: true, run: 0}, true); undo.push(() => put('tasks', {...prev, del: false}, true)); break; }
        case 'add_expense': {
          const amount = parseFloat(a.amount); if (!(amount > 0)) return;
          const x = {id: uid(), date: a.date && /^\d{4}-\d{2}-\d{2}$/.test(a.date) ? a.date : today(), amount, cat: fin().cats.some(c => c.id === a.cat) ? a.cat : catFor(a.note || ''), acct: fin().accts.some(c => c.id === a.acct) ? a.acct : acctFor(a.note || ''), note: String(a.note || '').slice(0, 120), created: Date.now()};
          put('exp', x, true); undo.push(() => put('exp', {...S.exp[x.id], del: true}, true)); break;
        }
        case 'log_block': {
          const b = S.blocks[a.id]; if (!b) return; const d = a.date || today(), prevL = dayLog(d)[b.id];
          logBlock(b.id, d, ['kept', 'partly', 'skipped'].includes(a.status) ? a.status : 'kept', a.reason || '', true);
          undo.push(() => logBlock(b.id, d, prevL ? prevL.s : '', prevL ? prevL.r : '', true)); break;
        }
        case 'add_habit': { const r = addChecklist(a.slot, a.name); if (!r || r.dup) return; undo.push(() => r.prev ? put('blocks', r.prev, true) : put('blocks', {...S.blocks[r.b.id], del: true}, true)); break; }
        case 'open_plan': { setTimeout(() => openPlan(a.date || addD(today(), 1)), 50); break; }
        case 'add_note': { const n = {id: uid(), text: String(a.text || '').trim(), kind: a.kind === 'wait' ? 'wait' : 'idea', who: a.who || '', since: today(), created: Date.now()}; if (!n.text) return; put('notes', n, true); undo.push(() => put('notes', {...S.notes[n.id], del: true}, true)); break; }
        case 'set_level': { if (!LEVELS[a.level]) return; const prev = level(); putSettings({level: a.level}, true); undo.push(() => putSettings({level: prev}, true)); break; }
        case 'pause': { setPause(a.until || today(), a.reason || 'Paused'); undo.push(() => resume()); break; }
        case 'resume': { resume(); break; }
        default: return;
      }
      lines.push(describe(a));
    } catch (e) { /* skip a bad action */ }
  });
  render();
  return {lines, undo: () => { undo.reverse().forEach(f => f()); render(); }};
}

/* ================= assistant: chat UI ================= */
let chat = LS.get('dp.chat', []), chH = {}, chN = 0;
const aiOn = () => !!(S.ai && S.ai.provider && cfg && !cfg.demo && navigator.onLine);
function saveChat() { LS.set('dp.chat', chat.slice(-60).map(m => ({r: m.r, t: m.t}))); }
function addMsg(r, t, btns) {
  const m = {r, t: String(t || ''), btns: (btns || []).map(b => { const k = 'b' + (++chN); chH[k] = b.fn; return {l: b.l, k, c: b.c}; })};
  chat.push(m); saveChat(); renderChat(); return m;
}
function renderChat() {
  const L = $('#chlog');
  L.innerHTML = chat.length ? chat.map(m => `<div class="bub ${m.r}${m.typing ? ' typing' : ''}">${esc(m.t)}${m.btns && m.btns.some(b => chH[b.k]) ? `<div class="row">${m.btns.filter(b => chH[b.k]).map(b => `<button class="btn ${b.c || 'ghost'} sm" data-chb="${b.k}">${esc(b.l)}</button>`).join('')}</div>` : ''}</div>`).join('')
    : `<div class="bub a">${esc(greeting().text)}${set().name ? ', ' + esc(set().name) : ''} (${greeting().lang}). Tell me what to change in plain words, like "move report to tomorrow after lunch" or "spent 450 on petrol by card". ${aiOn() ? 'AI is connected, so you can ask me anything too.' : 'I run inside the app, so I\'m free and private. Ask "help" for everything I understand.'}</div>`;
  L.scrollTop = L.scrollHeight;
  const sug = ['What\'s next?', 'Push unfinished to tomorrow', 'Spent 250 on lunch by UPI', 'How much did I spend this month?', 'Skip learning today, travelling', 'Find 2 hours for the proposal before Friday', 'Routine score'];
  $('#chsug').innerHTML = sug.map(x => `<button type="button">${esc(x)}</button>`).join('');
}
function runActions(acts, prefix) {
  const res = exec(acts);
  if (!res.lines.length) { addMsg('a', 'Nothing changed. I couldn\'t match that to anything in your planner.'); return; }
  addMsg('a', (prefix ? prefix + '\n' : 'Done:\n') + res.lines.map(l => '• ' + l).join('\n'), [{l: 'Undo', fn: () => { res.undo(); addMsg('a', 'Undone.'); }}]);
}
function handle(r) {
  if (!r) return;
  if (r.fn) { r.fn(); addMsg('a', r.reply || 'Done.'); return; }
  if (r.btns) { addMsg('a', r.reply, r.btns.map(b => ({l: b.l, fn: b.fn}))); return; }
  const acts = (r.actions || []).filter(a => a && a.type);
  if (!acts.length) { addMsg('a', r.reply || 'Okay.'); return; }
  const confirmIt = r.confirm || acts.some(a => a.type === 'delete_task') || acts.length > 3;
  if (confirmIt) { addMsg('a', (r.ai && r.reply ? r.reply + '\n\n' : '') + 'I\'ll do this:\n' + acts.map(a => '• ' + describe(a)).join('\n'), [{l: 'Apply', c: '', fn: () => runActions(acts)}, {l: 'Cancel', fn: () => addMsg('a', 'Cancelled. Nothing changed.')}]); return; }
  runActions(acts, r.ai && r.reply ? r.reply : '');
}
function aiContext() {
  const t = today(), F = fin(), ym = ymOff(0), E = exps().filter(e => e.date.startsWith(ym)), byC = {};
  E.forEach(e => { byC[e.cat] = (byC[e.cat] || 0) + (+e.amount || 0); });
  const lo = addD(t, -7), hi = addD(t, 30);
  const tasks = live().filter(x => !x.date || x.repeat || (x.date >= lo && x.date <= hi) || (x.date < t && !isDone(x, x.date))).slice(0, 180)
    .map(x => ({id: x.id, title: x.title, date: x.date || '', time: x.time || '', dur: +x.dur || 30, ws: x.ws, repeat: x.repeat || '', done: x.date && !x.repeat ? isDone(x, x.date) : isDone(x, t)}));
  return {
    now: t + ' ' + hm(nowMin()) + ' (' + DNL[dow(t)] + ')', name: set().name, dayHours: [set().start, set().end], level: level(), pausedToday: paused(t),
    workstreams: wsList().map(w => ({id: w.id, name: w.name})),
    routineBlocks: blocks().map(b => ({id: b.id, name: b.name, ws: b.ws, days: b.days, start: b.start, end: b.end, checkIn: chk(b), checklist: items(b), planTomorrowBlock: isPlanBlock(b)})),
    routineToday: dayBlocks(t).map(b => ({id: b.id, name: b.name, status: bState(b, t)})),
    tasks, calendar: (S.events || []).filter(e => e.date >= t).slice(0, 40).map(e => ({title: e.title, date: e.date, start: e.start, end: e.end})),
    tomorrowPlanned: isPlanned(addD(t, 1)),
    money: {month: ym, spent: E.reduce((a, e) => a + (+e.amount || 0), 0), categories: F.cats.map(c => ({id: c.id, name: c.name, budget: +c.b || 0, spent: byC[c.id] || 0})), accounts: F.accts.map(a => ({id: a.id, name: a.name, type: a.type})), recent: E.slice(-15).map(e => ({date: e.date, amount: e.amount, cat: e.cat, acct: e.acct, note: e.note}))},
    trackedThisWeek: (() => { const m0 = monday(t), o = {}; [...Array(7)].map((_, i) => addD(m0, i)).forEach(d => live().forEach(x => { const a = actual(x, d); if (a) o[x.ws] = (o[x.ws] || 0) + a; })); return o; })()
  };
}
async function sendChat(text) {
  text = String(text || '').trim(); if (!text) return;
  addMsg('u', text);
  let r = null;
  try { r = engine(text); } catch (e) { r = null; }
  if (r) { handle(r); return; }
  if (aiOn()) {
    const typing = addMsg('a', 'Thinking…'); typing.typing = true; renderChat();
    try {
      const hist = chat.filter(m => !m.typing && m.t).slice(-10, -1).map(m => ({role: m.r === 'u' ? 'user' : 'assistant', content: m.t}));
      const j = await api({action: 'chat', messages: hist.concat({role: 'user', content: text}), context: aiContext()});
      chat = chat.filter(m => m !== typing);
      handle({reply: j.reply, actions: j.actions, ai: true});
    } catch (e) {
      chat = chat.filter(m => m !== typing);
      addMsg('a', 'The AI couldn\'t answer just now (' + e.message + '). I can still handle planner commands. Ask "help" to see them.');
    }
    return;
  }
  addMsg('a', 'I didn\'t catch that one. ' + (cfg && !cfg.demo ? 'Add a free Gemini key in Settings and I\'ll be able to answer anything. ' : '') + 'Ask "help" to see the commands I understand.');
}
function openChat() { $('#chat').hidden = false; $('#fab').hidden = true; renderChat(); setTimeout(() => $('#chin').focus(), 50); }
function closeChat() { $('#chat').hidden = true; $('#fab').hidden = false; }
$('#fab').onclick = openChat;
$('#chx').onclick = closeChat;
$('#chclear').onclick = () => { chat = []; chH = {}; saveChat(); renderChat(); };
$('#chf').onsubmit = e => { e.preventDefault(); const v = $('#chin').value; $('#chin').value = ''; sendChat(v); };
$('#chsug').onclick = e => { const b = e.target.closest('button'); if (b) sendChat(b.textContent); };
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
  $('#chmic').hidden = false;
  let rec = null;
  $('#chmic').onclick = () => {
    if (rec) { rec.stop(); return; }
    try {
      rec = new SR(); rec.lang = 'en-IN'; rec.interimResults = false; rec.maxAlternatives = 1;
      rec.onresult = ev => { const t = ev.results[0][0].transcript; $('#chin').value = t; sendChat(t); $('#chin').value = ''; };
      rec.onend = () => { rec = null; $('#chmic').classList.remove('on'); };
      rec.onerror = () => { rec = null; $('#chmic').classList.remove('on'); };
      rec.start(); $('#chmic').classList.add('on');
    } catch (e) { rec = null; toast('Voice input isn\'t available here'); }
  };
}

/* ================= alerts on this device ================= */
let swReg = null;
$('#s-notif').onclick = async () => {
  if (!('Notification' in window)) { toast('This browser does not support alerts'); return; }
  const p = await Notification.requestPermission();
  LS.set('dp.notif', p === 'granted'); renderSettings();
  if (p === 'granted') notify('Alerts are on', 'You\'ll get a nudge for each routine block and timed task while the planner is open.');
};
function notify(title, body) {
  try {
    if (swReg && swReg.showNotification) swReg.showNotification(title, {body, icon: 'icon-192.png', badge: 'icon-192.png', tag: title});
    else new Notification(title, {body, icon: 'icon-192.png'});
  } catch (e) {}
}
function checkAlerts() {
  if (!LS.get('dp.notif', false) || !('Notification' in window) || Notification.permission !== 'granted') return;
  const d = today(), n = nowMin(), lead = +set().remind || 0, fired = LS.get('dp.fired', {});
  if (fired.d !== d) { fired.d = d; fired.k = {}; }
  dayTasks(d).filter(t => t.time && !isDone(t, d)).forEach(t => {
    const s = mins(t.time);
    if (lead && n >= s - lead && n < s && !fired.k[t.id + 'a']) { fired.k[t.id + 'a'] = 1; notify(t.title, 'Starts in ' + (s - n) + ' min · ' + wsOf(t.ws).name); }
    if (n >= s && n < s + 2 && !fired.k[t.id + 'b']) { fired.k[t.id + 'b'] = 1; notify(t.title, 'Starting now · ' + fmtH(t.dur || 30)); }
  });
  if (!paused(d)) dayBlocks(d).filter(chk).forEach(b => { const s = mins(b.start); if (n >= s && n < s + 2 && !fired.k[b.id + 'r']) { fired.k[b.id + 'r'] = 1; notify('Routine: ' + b.name, fmtT(b.start) + ' to ' + fmtT(b.end) + '. Open the planner to start focus.'); } });
  LS.set('dp.fired', fired);
}

/* ================= install prompt ================= */
let inst = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; $('#s-install').hidden = false; });
$('#s-install').onclick = async () => { if (!inst) return; inst.prompt(); await inst.userChoice; inst = null; $('#s-install').hidden = true; };

/* ================= sample data ================= */
const DEMO_V = 2;
function seedDemo() {
  LS.set('dp.demov', DEMO_V);
  const t = today(), y = addD(t, -1), n = Math.min(Math.max(nowMin(), 13 * 60), 19 * 60), at = off => hm(Math.max(6 * 60, Math.min(22 * 60, Math.round((n + off) / 15) * 15)));
  const now = Date.now(), old = now - 40 * 864e5;
  const mk = (title, ws, kind, date, time, dur, extra = {}) => { const id = uid(); S.tasks[id] = {id, title, ws, kind, date, time, dur, repeat: '', remind: true, notes: '', log: {}, created: now, updated: now, ...extra}; return id; };
  mk('Inbox zero', 'me', 'admin', addD(t, -20), '08:30', 15, {repeat: 'weekdays', log: {[t]: {d: 1, a: 15}, [y]: {d: 1, a: 20}}});
  mk('Prepare the monthly report', 'work', 'deep', t, at(-240), 60, {log: {[t]: {d: 1, a: 70}}});
  mk('Call the electrician', 'me', 'call', t, at(-150), 30, {log: {[t]: {d: 1, a: 25}}});
  mk('Draft the project proposal', 'work', 'deep', t, at(-60), 90, {log: {[t]: {a: 40}}});
  mk('Send invoice to the client', 'client', 'admin', t, at(45), 30);
  mk('Fix the contact form on the website', 'side', 'deep', t, at(120), 45);
  mk('Follow up with the landlord', 'me', 'follow', t, at(200), 30);
  mk('Finish chapter 3 of the course', 'learn', 'deep', '', '', 90);
  mk('Update the portfolio page', 'side', 'deep', '', '', 60);
  mk('Pay the electricity bill online', 'me', 'admin', y, '16:00', 45);
  mk('Client feedback call', 'client', 'call', addD(t, 1), '11:00', 60);
  mk('Team presentation', 'work', 'deep', addD(t, 2), '15:00', 90);
  [-6, -5, -4, -3, -2].forEach((k, i) => { const d = addD(t, k); mk(['Weekly numbers review', 'Blog post draft', 'Website speed fixes', 'Budget spreadsheet', 'Client check-in'][i], ['work', 'side', 'side', 'me', 'client'][i], 'deep', d, '11:00', 60, {log: {[d]: {d: i % 3 ? 1 : 0, a: 40 + i * 12}}}); });
  const nt = (text, kind, extra = {}) => { const id = uid(); S.notes[id] = {id, text, kind, created: now, updated: now, ...extra}; };
  nt('Start a weekly newsletter', 'idea'); nt('Try a morning walk before work', 'idea');
  nt('Laptop repair quote', 'wait', {who: 'Repair shop', since: addD(t, -4)}); nt('Signed contract', 'wait', {who: 'Client', since: addD(t, -1)});
  SUGG.forEach((x, i) => { const b = sugBlock(x, i, old); b.updated = now; S.blocks[b.id] = b; });
  const why = ['Client call', 'Work ran over', 'Low energy', 'Family', 'Travelling'];
  for (let k = 1; k <= 30; k++) {
    const d = addD(t, -k), log = {};
    if (k === 12 || k === 13) { log._pause = 'Travelling'; S.days[d] = {id: d, log, updated: now}; continue; }
    dayBlocks(d).filter(chk).forEach((b, i) => { if (k === 1 && i === 2) return; const r = Math.random(); log[b.id] = r < .68 ? {s: 'kept'} : r < .84 ? {s: 'partly', r: why[(k + i) % 5]} : {s: 'skipped', r: why[(k * 3 + i) % 5]}; if (items(b).length && log[b.id].s === 'kept') log[b.id].it = Object.fromEntries(items(b).map(x => [x, 1])); });
    if (k !== 3 && k !== 8) log._planned = now;
    S.days[d] = {id: d, log, updated: now};
  }
  const fin0 = JSON.parse(JSON.stringify(FIN0));
  const B = {food: 8000, eat: 4000, fuel: 5000, bills: 4000, rent: 15000, shop: 5000, health: 2000, subs: 1500, travel: 5000, family: 3000, other: 2000};
  fin0.cats.forEach(c => { c.b = B[c.id] || 0; });
  fin0.accts = [{id: 'cash', name: 'Cash', type: 'cash'}, {id: 'upi', name: 'UPI / bank', type: 'bank'}, {id: 'cc1', name: 'Credit card', type: 'card', bill: 5, due: 25}, {id: 'cc2', name: 'Shopping card', type: 'card', bill: 18, due: 5}];
  fin0.rec = [{id: 'rr1', name: 'Rent', amount: 15000, cat: 'rent', acct: 'upi', day: 1, created: old}, {id: 'rr2', name: 'Streaming subscription', amount: 499, cat: 'subs', acct: 'cc1', day: 8, created: old}];
  S.settings = {...S.settings, level: 'firm', fin: fin0};
  const ex = [['Weekly groceries', 2340, 'food', 'cc1'], ['Petrol', 1500, 'fuel', 'cc1'], ['Food delivery', 620, 'eat', 'upi'], ['Electricity bill', 2180, 'bills', 'upi'], ['Auto', 120, 'fuel', 'cash'], ['Milk and vegetables', 460, 'food', 'cash'], ['Shoes', 3200, 'shop', 'cc2'], ['Coffee meeting', 380, 'eat', 'upi'], ['Pharmacy', 540, 'health', 'upi'], ['Mobile recharge', 299, 'bills', 'upi'], ['Lunch with a friend', 1450, 'eat', 'cc1'], ['Taxi', 340, 'fuel', 'upi'], ['Birthday gift', 1200, 'family', 'cc2'], ['Grocery delivery', 860, 'food', 'upi'], ['Petrol', 1200, 'fuel', 'cc1'], ['Chai and snacks', 140, 'eat', 'cash'], ['Household items', 1890, 'shop', 'cc2'], ['Dinner out', 1780, 'eat', 'cc1']];
  const dToday = parseD(t).getDate(), ym = ymOff(0);
  ex.forEach(([note, amount, cat, acct], i) => { const day = Math.max(1, Math.round(1 + (dToday - 1) * i / ex.length)); const id = uid(); S.exp[id] = {id, date: ym + '-' + pad(day), amount, cat, acct, note, created: now - (ex.length - i) * 1000, updated: now}; });
  const pym = ymOff(-1); [['Groceries', 6400, 'food', 'cc1'], ['Rent', 15000, 'rent', 'upi'], ['Fuel', 4200, 'fuel', 'cc1'], ['Eating out', 5100, 'eat', 'upi'], ['Festival gifts', 4800, 'family', 'cc2']].forEach(([note, amount, cat, acct], i) => { const id = uid(); S.exp[id] = {id, date: pym + '-' + pad(3 + i * 5), amount, cat, acct, note, created: now, updated: now}; });
  { const day = S.days[t] || {id: t, log: {}}; day.log = {...day.log, _planned: now}; S.days[t] = day; }
  S.events = [{id: 'x1', title: 'Team stand-up', date: t, start: at(-30), end: hm(mins(at(-30)) + 30), allDay: false}];
  persist();
  genRecurring(); syncDueTasks(); out = {}; persist();
}

/* ================= welcome + boot ================= */
applyTheme();
if (LS.get('dp.side', 0)) { $('#app').classList.add('sidec'); const sc = $('.sbc'); if (sc) sc.setAttribute('aria-label', 'Expand the menu'); }
$('#moresheet').addEventListener('click', e => { if (e.target.id === 'moresheet') e.target.hidden = true; });
// Keeps every open tab on the newest published version.
const APP_V = '38';
let updBusy = false;
async function checkUpdate() {
  if (updBusy || !navigator.onLine) return; updBusy = true;
  try {
    const j = await (await fetch('./version.json?t=' + Date.now(), {cache: 'no-store'})).json();
    if (j && j.v && String(j.v) !== APP_V) {
      const ae = document.activeElement;
      const busy = !$('#ov').hidden || ($('#focus') && !$('#focus').hidden) || ($('#plan') && !$('#plan').hidden) || ($('#chat') && !$('#chat').hidden) || (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName));
      if (!busy || document.hidden) {
        // Refresh the browser's saved copy of the page first, so the reload gets the new version.
        await Promise.all(['./', './index.html'].map(u => fetch(u, {cache: 'reload'}).catch(() => null)));
        location.reload();
      }
    }
  } catch (e) { /* offline or blocked: try again later */ }
  updBusy = false;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
window.addEventListener('focus', checkUpdate);
setInterval(() => { if (!document.hidden) checkUpdate(); }, 2 * 60 * 1000);
setTimeout(checkUpdate, 8000);
// Sample data saved by an older version is replaced with the current sample data.
if (cfg && cfg.demo && LS.get('dp.demov', 0) !== DEMO_V) { S = {settings: {}, events: [], ai: {}}; TB.forEach(k => S[k] = {}); out = {}; focusB = null; LS.set('dp.focus', null); seedDemo(); }
$('#w-connect').onclick = () => { $('#welcome').hidden = true; LS.set('dp.seen', 1); location.hash = 'settings'; const d = $('#advconn'); if (d) d.open = true; };
$('#w-google').onclick = () => gStart();
if (!cfg || cfg.demo || isG()) gLoad().catch(() => {}); // ready before the first tap
$('#w-demo').onclick = () => { $('#welcome').hidden = true; LS.set('dp.seen', 1); cfg = {demo: true}; LS.set('dp.cfg', cfg); seedDemo(); route(); setTimeout(maybeCheckin, 900); };

route();
if (focusB) { const b = S.blocks[focusB.id], st = b ? bState(b, focusB.d) : ''; if (st === 'on' || st === 'pending') { $('#focus').hidden = false; renderFocus(); } else closeFocus(); }
if (!cfg && !LS.get('dp.seen', 0)) $('#welcome').hidden = false;
if (cfg && !cfg.demo) sync(); else genRecurring();
setTimeout(maybeCheckin, 1200);
let tick = 0, lastDay = today();
setInterval(() => {
  tick++;
  const c = $('#clk'); if (c) c.textContent = fmtT(hm(nowMin()));
  const r = running(), el = $('#elapsed'); if (r && el) el.textContent = clock(Date.now() - r.run);
  if (focusB) { const left = focusLeft(), fl = $('#fxleft'); if (left <= 0 && fl) renderFocus(); else if (fl) { fl.textContent = clock(left); const b = S.blocks[focusB.id], total = (mins(b.end) - mins(b.start)) * 60000, C = 2 * Math.PI * 80; $('#fxr').style.strokeDashoffset = C * (1 - left / total); } }
  if (tick % 30 === 0) {
    if (today() !== lastDay) { lastDay = today(); curDay = today(); genRecurring(); }
    checkAlerts();
    if (view === 'today' && $('#ov').hidden && !document.querySelector('#v-today :focus')) { renderTop(); renderToday(); }
    status(); maybeCheckin();
  }
  if (tick % 60 === 0 && cfg && !cfg.demo && document.visibilityState === 'visible') sync();
}, 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (curDay < today() && view === 'today') curDay = today(); render(); if (cfg && !cfg.demo) sync(); setTimeout(maybeCheckin, 600); } });
window.addEventListener('online', () => { status(); sync(); });
window.addEventListener('offline', status);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(() => {});
checkAlerts();
}
