const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const S = { ex: [], te: [] }, DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cmp = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true });
const uniq = (a, k) => [...new Set(a.map(x => (x[k] || '').trim()).filter(Boolean))].sort(cmp);
const fill = (el, v, all) => el.innerHTML = `<option value="">${all}</option>` + v.map(x => `<option>${esc(x)}</option>`).join('');
/* the PDFs spell Education programmes many ways (B.Ed, B. Ed., BED, Bachelor of Education) and Science as Sc/Sci/Science: make them one spelling */
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\b(bachelor of education|education|b ed)\b/g, 'bed').replace(/\bb tech\b/g, 'btech').replace(/\b(sc|sci|science)\b/g, 'sci');
/* 4 = whole words (cs = "BSc CS"), 2 = same abbreviation (cs = "Computer Science", not "Computer Systems Engineering"), 3 = word starts (cs -> CSE), 1 = anywhere (searches over 3 letters) */
const DEG = /^(of|and|in|the|bsc|btech|bed|bachelor|masters?|msc|phd)$/, YR = /^(first|second|third|fourth|year|semester|stage|sem|y\d.*)$/;
const ini = s => { const w = []; for (const t of norm(s).split(' ')) { if (YR.test(t)) break; if (!DEG.test(t)) w.push(t[0]) } return w.join('') };
const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
/* pull a year out of what was typed: "year 3", "y3", "y3s1", "third", or a lone 1-5 */
const splitYear = q => {
  let y = 0; const t = norm(q).split(' '), out = [];
  for (let i = 0; i < t.length; i++) {
    const w = t[i]; let m;
    if (ORD[w]) { y = ORD[w]; continue }
    if (m = /^y(\d)(?:[st]\d)?$/.exec(w)) { y = +m[1]; continue }
    if (/^(year|yr|y)$/.test(w)) { if (/^\d$/.test(t[i + 1] || '')) { y = +t[i + 1]; i++ } continue }
    if (/^[1-5]$/.test(w)) { y = +w; continue }
    out.push(w)
  }
  return { q: out.join(' '), y }
};
const nameYear = s => { s = String(s || ''); let m = /\by([1-9])/i.exec(s) || /year\s*([1-9])/i.exec(s); if (m) return +m[1]; m = /\b(first|second|third|fourth|fifth)\b/i.exec(s); return m ? ORD[m[1].toLowerCase()] : 0 };
const recYear = x => { const m = /^y(\d)/i.exec(x.yearSemester || ''); return m ? +m[1] : nameYear(x.programme) };
/* score: 4 = whole words, 2 = same abbreviation, 3 = word starts, 1 = anywhere. Degree words (bsc, btech...) are only a small bonus, because the PDF often leaves them out.
   A leading "b" is allowed (cse finds BCSE) and a long name matches its abbreviation (computer science finds CS). */
const pscore = (name, q) => {
  q = norm(q); if (!q) return 1; const n = norm(name), w = n.split(' '), all = q.split(' '), core = all.filter(t => !DEG.test(t)), qs = core.length ? core : all;
  if (all.includes('bed') && !w.includes('bed')) return 0;
  const has = t => w.includes(t) || w.includes('b' + t), deg = all.filter(t => DEG.test(t)), bonus = deg.length && deg.every(t => w.includes(t)) ? .1 : 0;
  if (qs.every(has)) return 4 + bonus;
  const qa = qs.length > 1 ? qs.map(t => t[0]).join('') : ''; if (qa && has(qa)) return 4 + bonus;
  const qi = qs.join(''); if (qi && ini(name) == qi) return 2 + bonus;
  if (qs.every(t => w.some(x => x.startsWith(t)))) return 3 + bonus;
  return qi.length > 3 && qs.every(t => n.includes(t)) ? 1 : 0
};
/* when something matches the typed word exactly (cs), do not also return longer look-alikes (cse); otherwise fall back to partial matches */
function pfind(names, q) {
  const p = splitYear(q); if (p.y) names = names.filter(n => { const ny = nameYear(n); return !ny || ny == p.y });
  const sc = names.map(n => [n, pscore(n, p.q)]).filter(x => x[1]), strong = sc.filter(x => [4, 2].includes(Math.floor(x[1])));
  return (strong.length ? strong : sc).sort((a, b) => b[1] - a[1] || cmp(a[0], b[0])).map(x => x[0])
}
function suggest(input, names) {
  const box = document.createElement('div'); box.className = 'sug'; box.hidden = true; box.setAttribute('role', 'listbox'); input.parentElement.appendChild(box);
  let idx = -1, pick = false; const btns = () => [...box.children];
  const show = () => {
    if (pick) return; const m = input.value.trim() ? pfind(typeof names == 'function' ? names() : names, input.value).slice(0, 30) : [];
    box.innerHTML = m.map(n => `<button type="button" role="option">${esc(n)}</button>`).join(''); box.hidden = !m.length; idx = -1
  };
  const choose = t => { input.value = t; box.hidden = true; pick = true; input.dispatchEvent(new Event('input', { bubbles: true })); pick = false };
  input.addEventListener('input', show); input.addEventListener('focus', show);
  input.addEventListener('blur', () => setTimeout(() => box.hidden = true, 200));
  input.addEventListener('keydown', e => {
    const b = btns(); if (box.hidden || !b.length) return;
    if (e.key == 'ArrowDown' || e.key == 'ArrowUp') { e.preventDefault(); idx = (idx + (e.key == 'ArrowDown' ? 1 : -1) + b.length) % b.length; b.forEach((x, i) => x.classList.toggle('on', i == idx)); b[idx].scrollIntoView({ block: 'nearest' }) }
    else if (e.key == 'Enter' && idx >= 0) { e.preventDefault(); choose(b[idx].textContent) } else if (e.key == 'Escape') box.hidden = true
  });
  box.addEventListener('mousedown', e => e.preventDefault());
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(b.textContent) });
}
const PGRX = /^(master|msc|mba|mtec|phd|pgde?)\b/i, lvlOf = p => PGRX.test(String(p || '').trim()) ? 'Postgraduate' : 'Undergraduate';
const pool = id => { const l = $(`#${id}-lvl`).value; return S[id].filter(x => !l || x.level === l) };
const load = f => fetch(f, { cache: 'no-cache' }).then(r => r.json()).catch(() => []);

const unitTxt = (x, hg) => `${x.unitCode} ${x.unitName}` + ((!hg && x.group) || x.sub ? '\n' + [!hg && x.group ? 'Group ' + x.group : '', x.sub].filter(Boolean).join(' · ') : '');
const cap = s => s ? s[0] + s.slice(1).toLowerCase() : '';
const card = (x, bad, hp, hy) => {
  const m = /^(\w{3})\w*\s+(\d+)\w*\s+(\w{3})/.exec(x.day || ''), d = m ? `${cap(m[1])} ${m[2]} ${cap(m[3])}` : x.day;
  const t = /(\d+:\d+)\s*(AM|PM)\s*[-–]\s*(\d+:\d+)\s*(AM|PM)/i.exec(x.timeSlot || ''), tm = t ? (t[2].toUpperCase() == t[4].toUpperCase() ? `${t[1]} – ${t[3]} ${t[4].toUpperCase()}` : `${t[1]} ${t[2].toUpperCase()} – ${t[3]} ${t[4].toUpperCase()}`) : x.timeSlot;
  return `<article class="ec${bad ? ' bad' : ''}"><div><b>${esc(d)}</b><div class="t">${esc(tm)}</div><div class="v">${esc(x.venue)}</div></div><div><div class="c">${esc(x.unitCode)}</div><div class="n">${esc(x.unitName)}</div></div>${(() => { const m = [hp ? '' : `<div class="p">${esc(x.programme)}</div>`, hy ? '' : `<div>${esc(x.yearSemester)}</div>`, x.numberOfStudents != null ? `<div>${x.numberOfStudents} students</div>` : ''].join(''); return m ? `<div class="m">${m}</div>` : '' })()}</article>`
};
function view(id, cols, text, def) {
  const E = n => $(`#${id}-${n}`); let st = { key: null, dir: 1, all: false };
  const run = () => {
    const p = E('prog').value.toLowerCase().trim(), y = E('year')?.value || '', g = E('grp')?.value || '', d = E('day').value, q = E('q').value.toLowerCase().trim();
    if (id == 'te') { E('tbl').classList.toggle('np', !!p); S.te.forEach(x => x.unit = unitTxt(x, !!g)) }
    const ok = p ? new Set(pfind(uniq(pool(id), 'programme'), p)) : null, qy = p ? splitYear(p).y : 0;
    const r = pool(id).filter(x => (!ok || ok.has(x.programme.trim())) && (!qy || recYear(x) == qy) && (!y || x.yearSemester === y) && (!g || x.group === g) && (!d || x.day === d) && (!q || text(x).includes(q)));
    const keys = id == 'ex' ? def : st.key ? [st.key] : p ? ['programme', ...def] : def;
    r.sort((a, b) => { for (const k of keys) { const c = cmp(a[k], b[k]); if (c) return c * st.dir } return 0 });
    const shown = st.all ? r : r.slice(0, 150);
    if (id == 'ex') {
      const g = {}, ky = x => [x.programme, x.yearSemester, x.date, x.timeSlot].join('|');
      r.forEach(x => (g[ky(x)] = g[ky(x)] || new Set()).add(x.unitCode)); const bad = new Set(Object.keys(g).filter(k => g[k].size > 1)), nb = bad.size;
      E('count').innerHTML = `${r.length} result${r.length == 1 ? '' : 's'}${nb ? ` · <span class="warn">${nb} clash${nb > 1 ? 'es' : ''}</span>` : ''}`;
      E('tbl').innerHTML = shown.map(x => card(x, bad.has(ky(x)), !!p, !!(y || qy))).join('') || '<p class="empty">Nothing matches. Try a shorter search or press Reset.</p>'
    }
    else {
      E('count').textContent = `${r.length} result${r.length == 1 ? '' : 's'}`;
      E('tbl').innerHTML = '<thead><tr>' + cols.map(c => `<th data-k="${c[2] || c[0]}">${c[1]}${st.key == (c[2] || c[0]) ? (st.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('') + '</tr></thead><tbody>' +
        (shown.map(x => '<tr>' + cols.map(c => `<td data-l="${c[1]}">${esc(x[c[0]])}</td>`).join('') + '</tr>').join('') || `<tr><td colspan="${cols.length}">Nothing matches. Try a shorter search or press Reset.</td></tr>`) + '</tbody>'
    }
    E('more').hidden = r.length <= 150; E('more').textContent = st.all ? 'Show fewer' : `Show all ${r.length}`;
    $$(`#${id}-tbl th`).forEach(th => th.onclick = () => { st.dir = st.key == th.dataset.k ? -st.dir : 1; st.key = th.dataset.k; run() });
  };
  const refill = () => { if (E('year')) { const keep = E('year').value, pl = pool(id), ok = new Set(pfind(uniq(pl, 'programme'), E('prog').value)); fill(E('year'), uniq(pl.filter(x => !E('prog').value.trim() || ok.has(x.programme.trim())), 'yearSemester'), 'All'); E('year').value = keep } };
  ['prog', 'lvl'].forEach(n => E(n).addEventListener('input', refill));
  ['prog', 'lvl', 'year', 'grp', 'day', 'q'].forEach(n => E(n)?.addEventListener('input', run));
  E('more').onclick = () => { st.all = !st.all; run() };
  E('reset').onclick = () => { ['prog', 'q'].forEach(n => E(n).value = ''); E('day').value = ''; E('lvl').value = ''; if (E('grp')) E('grp').value = ''; if (E('year')) { fill(E('year'), uniq(S[id], 'yearSemester'), 'All') } st = { key: null, dir: 1, all: false }; run() };
  return run;
}
function builder() {
  const inp = $('#b-prog'), gs = $('#b-grp'), names = () => uniq(S.te.filter(x => /educ/i.test(x.programme)), 'programme').concat(uniq(S.te.filter(x => !/educ/i.test(x.programme)), 'programme'));
  const cur = () => { const v = inp.value.trim().toLowerCase(); return names().find(n => n.toLowerCase() == v) || '' };
  const all = () => { const p = cur(); return p ? S.te.filter(x => x.programme.trim() === p) : [] };
  const rows = () => all().filter(x => !gs.value || !x.bg || x.bg === gs.value);
  let last = '';
  const groups = () => {
    const g = [...new Set(all().map(x => x.bg).filter(Boolean))].sort(cmp); gs.parentElement.hidden = !g.length;
    gs.innerHTML = g.map(x => `<option value="${esc(x)}">Group ${esc(x)}</option>`).join(''); chips()
  };
  const chips = () => {
    $('#b-chips').innerHTML = uniq(rows(), 'sub').map(s => `<label><input type="checkbox" value="${esc(s)}">${esc(s)}</label>`).join('');
    $$('#b-chips input').forEach(i => i.onchange = draw); draw()
  };
  /* exams for the same units: match on unit code (EDU 2301A/B/C -> EDU 2301), the same programme spelling-family and the same year */
  const ucode = c => String(c || '').toUpperCase().replace(/\s+/g, '').split('/').map(s => s.replace(/(\d{3,4})[A-E]$/, '$1')).filter(Boolean);
  const examsFor = (p, r) => {
    const codes = new Set(r.flatMap(x => ucode(x.unitCode))), yr = nameYear(p),
    base = p.replace(/\b(year|y)\s*\d.*$/i, '').replace(/\b(first|second|third|fourth|fifth)\s+year.*$/i, '').trim(), ok = new Set(pfind(uniq(S.ex, 'programme'), base));
    return S.ex.filter(x => ok.has(x.programme.trim()) && (!yr || !recYear(x) || recYear(x) == yr) && ucode(x.unitCode).some(c => codes.has(c))).sort((a, b) => cmp(a.date, b.date) || a.start - b.start)
  };
  const mode = () => (document.querySelector('input[name=bm]:checked') || {}).value || 'cls';
  const draw = () => {
    if (!cur()) { $('#b-out').innerHTML = ''; $('#b-count').textContent = inp.value.trim() ? 'Pick a programme from the suggestions' : ''; return }
    const on = $$('#b-chips input:checked').map(i => i.value), r = rows().filter(x => !x.sub || on.includes(x.sub)).sort((a, b) => a.dayNo - b.dayNo || a.start - b.start);
    if (mode() == 'ex') {
      const x = examsFor(cur(), r), k = e => e.date + '|' + e.timeSlot, g = {};
      x.forEach(e => (g[k(e)] = g[k(e)] || new Set()).add(e.unitCode)); const bad = new Set(Object.keys(g).filter(q => g[q].size > 1));
      $('#b-count').innerHTML = `${x.length} exam${x.length == 1 ? '' : 's'}${bad.size ? ` · <span class="warn">${bad.size} clash${bad.size > 1 ? 'es' : ''}</span>` : ''}${on.length ? '' : ' · core units only, tick your subjects above'}`;
      $('#b-out').innerHTML = x.length ? `<div class="cards">${x.map(e => card(e, bad.has(k(e)), true, true)).join('')}</div>` : '<p class="empty">No exams found for these units yet. The exam timetable may not be published, or the units are listed under another programme.</p>'; return
    }
    let clashes = 0; const bad = new Set(); r.forEach((a, i) => r.forEach((b, j) => { if (i < j && a.day == b.day && a.start < b.end && b.start < a.end) { bad.add(a); bad.add(b); clashes++ } }));
    $('#b-count').innerHTML = `${r.length} sessions${clashes ? ` · <span class="warn">${clashes} clash${clashes > 1 ? 'es' : ''}</span>` : ''}${on.length ? '' : ' · core units only, tick your subjects above'}`;
    const ft = s => { const t = /(\d+:\d+)\s*(AM|PM)\s*[-–]\s*(\d+:\d+)\s*(AM|PM)/i.exec(s || ''); return t ? (t[2].toUpperCase() == t[4].toUpperCase() ? `${t[1]} – ${t[3]} ${t[4].toUpperCase()}` : `${t[1]} ${t[2].toUpperCase()} – ${t[3]} ${t[4].toUpperCase()}`) : s };
    const bc = y => {
      const m = [y.lecturer ? `<div class="p">${esc(y.lecturer)}</div>` : '', y.sub ? `<div>${esc(y.sub)}</div>` : ''].join('');
      return `<article class="ec${bad.has(y) ? ' bad' : ''}"><div><b>${esc(ft(y.time))}</b>${y.venue ? `<div class="v">${esc(y.venue)}</div>` : ''}</div><div><div class="c">${esc(y.unitCode)}</div><div class="n">${esc(y.unitName)}</div></div>${m ? `<div class="m">${m}</div>` : ''}</article>`
    };
    $('#b-out').innerHTML = DAYS.map(d => { const x = r.filter(y => y.day == d); return x.length ? `<h2>${d}</h2><div class="cards">${x.map(bc).join('')}</div>` : '' }).join('');
  };
  const sync = () => { const c = cur(); if (c !== last) { last = c; groups() } else draw() };
  suggest(inp, names);
  inp.addEventListener('input', sync);
  inp.addEventListener('change', () => { if (!cur()) { const m = pfind(names(), inp.value); if (m.length) inp.value = m[0] } sync() });
  gs.onchange = chips;
  $$('input[name=bm]').forEach(i => i.onchange = draw);
}
$$('nav button').forEach(b => b.onclick = () => { $$('nav button').forEach(x => x.setAttribute('aria-selected', x == b));['ex', 'te', 'b'].forEach(t => $('#p-' + t).hidden = t != b.dataset.t); location.hash = b.dataset.t });
Promise.all([load('exams_data.json'), load('teaching_data.json')]).then(([ex, te]) => {
  const seen = new Set(); S.ex = ex.filter(x => { const k = [x.day, x.timeSlot, x.programme, x.unitCode, x.venue].join('|').toLowerCase(); return seen.has(k) ? 0 : seen.add(k) }); S.te = te;[...S.ex, ...S.te].forEach(x => x.level = x.level || lvlOf(x.programme));
  S.te.forEach(x => { const m = /\d([A-E])$/i.exec(String(x.unitCode || '').trim()); x.bg = x.group || (m ? m[1].toUpperCase() : '') });
  ['ex', 'te'].forEach(id => fill($(`#${id}-lvl`), ['Undergraduate', 'Postgraduate'], 'All'));
  S.te.forEach(x => { x.when = `${x.day.slice(0, 3)}\n${x.time}`; x.unit = unitTxt(x, false) });
  fill($('#ex-year'), uniq(S.ex, 'yearSemester'), 'All');
  fill($('#ex-day'), [...new Map(S.ex.sort((a, b) => cmp(a.date, b.date)).map(x => [x.day, x.day])).keys()], 'All');
  fill($('#te-day'), DAYS, 'All'); fill($('#te-grp'), uniq(S.te, 'group'), 'All');
  suggest($('#ex-prog'), () => uniq(pool('ex'), 'programme')); suggest($('#te-prog'), () => uniq(pool('te'), 'programme'));
  view('ex', [['day', 'Day', 'date'], ['timeSlot', 'Time', 'start'], ['programme', 'Programme'], ['yearSemester', 'Year'], ['unitCode', 'Code'], ['unitName', 'Unit'], ['venue', 'Venue']],
    x => `${x.unitName} ${x.unitCode} ${x.venue}`.toLowerCase(), ['date', 'start', 'programme', 'yearSemester'])();
  view('te', [['when', 'When', 'dayNo'], ['programme', 'Programme'], ['unit', 'Unit', 'unitCode'], ['venue', 'Venue'], ['lecturer', 'Lecturer']],
    x => `${x.unitName} ${x.unitCode} ${x.venue} ${x.lecturer} ${x.sub} group ${x.group}`.toLowerCase(), ['dayNo', 'start'])();
  builder();
  $(`nav button[data-t="${['ex', 'te', 'b'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'ex'}"]`).click();
});
