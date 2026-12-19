const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const S = { ex: [], te: [] }, DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cmp = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true });
const uniq = (a, k) => [...new Set(a.map(x => (x[k] || '').trim()).filter(Boolean))].sort(cmp);
const fill = (el, v, all) => el.innerHTML = `<option value="">${all}</option>` + v.map(x => `<option>${esc(x)}</option>`).join('');
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/* 4 = whole words (cs = "BSc CS"), 2 = same abbreviation (cs = "Computer Science", not "Computer Systems Engineering"), 3 = word starts (cs -> CSE), 1 = anywhere (searches over 3 letters) */
const DEG = /^(of|and|in|the|bsc|btech|bed|bachelor|masters?|msc|phd)$/, YR = /^(first|second|third|fourth|year|semester|stage|sem|y\d.*)$/;
const ini = s => { const w = []; for (const t of norm(s).split(' ')) { if (YR.test(t)) break; if (!DEG.test(t)) w.push(t[0]) } return w.join('') };
const pscore = (name, q) => {
  q = norm(q); if (!q) return 1; const n = norm(name), w = n.split(' '), qs = q.split(' ');
  if (qs.every(t => w.includes(t))) return 4;
  const qi = qs.filter(t => !DEG.test(t)).join(''); if (qi && ini(name) == qi) return 2;
  if (qs.every(t => w.some(x => x.startsWith(t)))) return 3;
  return q.length > 3 && qs.every(t => n.includes(t)) ? 1 : 0
};
/* when something matches the typed word exactly (cs), do not also return longer look-alikes (cse); otherwise fall back to partial matches */
function pfind(names, q) {
  const sc = names.map(n => [n, pscore(n, q)]).filter(x => x[1]), strong = sc.filter(x => x[1] == 4 || x[1] == 2);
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
    const ok = p ? new Set(pfind(uniq(pool(id), 'programme'), p)) : null;
    const r = pool(id).filter(x => (!ok || ok.has(x.programme.trim())) && (!y || x.yearSemester === y) && (!g || x.group === g) && (!d || x.day === d) && (!q || text(x).includes(q)));
    const keys = id == 'ex' ? def : st.key ? [st.key] : p ? ['programme', ...def] : def;
    r.sort((a, b) => { for (const k of keys) { const c = cmp(a[k], b[k]); if (c) return c * st.dir } return 0 });
    const shown = st.all ? r : r.slice(0, 150);
    if (id == 'ex') {
      const g = {}, ky = x => [x.programme, x.yearSemester, x.date, x.timeSlot].join('|');
      r.forEach(x => (g[ky(x)] = g[ky(x)] || new Set()).add(x.unitCode)); const bad = new Set(Object.keys(g).filter(k => g[k].size > 1)), nb = bad.size;
      E('count').innerHTML = `${r.length} result${r.length == 1 ? '' : 's'}${nb ? ` · <span class="warn">${nb} clash${nb > 1 ? 'es' : ''}</span>` : ''}`;
      E('tbl').innerHTML = shown.map(x => card(x, bad.has(ky(x)), !!p, !!y)).join('') || '<p class="empty">Nothing matches. Try a shorter search or press Reset.</p>'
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
  const sel = $('#b-prog'), gs = $('#b-grp'), all = () => S.te.filter(x => x.programme === sel.value), rows = () => all().filter(x => !gs.value || x.group === gs.value);
  fill(sel, uniq(S.te.filter(x => /educ/i.test(x.programme)), 'programme').concat(uniq(S.te.filter(x => !/educ/i.test(x.programme)), 'programme')), 'Choose programme and year');
  const groups = () => { const g = uniq(all(), 'group'); gs.parentElement.hidden = !g.length; fill(gs, g, g.length ? 'Choose group' : ''); if (g.length) gs.value = g[0]; chips() };
  const chips = () => {
    $('#b-chips').innerHTML = uniq(rows(), 'sub').map(s => `<label><input type="checkbox" value="${esc(s)}">${esc(s)}</label>`).join('');
    $$('#b-chips input').forEach(i => i.onchange = draw); draw()
  };
  const draw = () => {
    if (!sel.value) { $('#b-out').innerHTML = ''; $('#b-count').textContent = ''; return }
    const on = $$('#b-chips input:checked').map(i => i.value), r = rows().filter(x => !x.sub || on.includes(x.sub)).sort((a, b) => a.dayNo - b.dayNo || a.start - b.start);
    const bad = new Set(); r.forEach((a, i) => r.forEach((b, j) => { if (i < j && a.day == b.day && a.start < b.end && b.start < a.end) { bad.add(a); bad.add(b) } }));
    $('#b-count').innerHTML = `${r.length} sessions${bad.size ? ` · <span class="warn">${bad.size / 2 | 0 || 1} clash(es)</span>` : ''}${on.length ? '' : ' · core units only, tick your subjects above'}`;
    $('#b-out').innerHTML = DAYS.map(d => { const x = r.filter(y => y.day == d); return x.length ? `<h2>${d}</h2><div class="wrap"><table><tbody>${x.map(y => `<tr class="${bad.has(y) ? 'bad' : ''}"><td data-l="Time">${esc(y.time)}</td><td data-l="Unit">${esc(y.unitCode)} ${esc(y.unitName)}${y.sub ? ` <i>(${esc(y.sub)})</i>` : ''}</td><td data-l="Venue">${esc(y.venue)}</td><td data-l="Lecturer">${esc(y.lecturer)}</td></tr>`).join('')}</tbody></table></div>` : '' }).join('');
  };
  sel.onchange = groups; gs.onchange = chips;
}
$$('nav button').forEach(b => b.onclick = () => { $$('nav button').forEach(x => x.setAttribute('aria-selected', x == b));['ex', 'te', 'b'].forEach(t => $('#p-' + t).hidden = t != b.dataset.t); location.hash = b.dataset.t });
Promise.all([load('exams_data.json'), load('teaching_data.json')]).then(([ex, te]) => {
  const seen = new Set(); S.ex = ex.filter(x => { const k = [x.day, x.timeSlot, x.programme, x.unitCode, x.venue].join('|').toLowerCase(); return seen.has(k) ? 0 : seen.add(k) }); S.te = te;[...S.ex, ...S.te].forEach(x => x.level = x.level || lvlOf(x.programme));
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
