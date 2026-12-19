(() => {
  const $ = s => document.querySelector(s), E = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const J = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } }, P = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const b64 = f => new Promise(r => { const x = new FileReader(); x.onload = () => r(x.result.split(',')[1]); x.readAsDataURL(f) });
  const ini = n => (n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase(), TY = ['exams', 'teaching'];
  const TITLES = { dashboard: 'Dashboard', exams: 'Exam timetables', teaching: 'Teaching timetables', profile: 'Settings' };
  let cfg = J('us_cfg', { repo: '', br: 'main', tok: '' }), acct = J('us_acct', null), view = 'dashboard', remote = {}, counts = {}, run = null;
  const stage = { exams: [], teaching: [], wipe: { exams: false, teaching: false }, del: new Set() };
  const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2600) };
  const api = async (p, o = {}) => {
    if (!cfg.repo || !cfg.tok) throw new Error('Add your repository and token in Settings first.');
    const r = await fetch(`https://api.github.com/repos/${cfg.repo}/${p}`, { ...o, headers: { Authorization: 'Bearer ' + cfg.tok, Accept: 'application/vnd.github+json' } });
    const j = await r.json().catch(() => ({})); if (r.status == 404) return null; if (!r.ok) throw new Error(r.status + ' ' + (j.message || '')); return j
  };
  const lvOf = n => /postgrad/i.test(n) ? 'Postgraduate' : 'Undergraduate';
  const upName = (t, f) => { const n = f.name.replace(/[^\w.\-]+/g, '_'); return t == 'exams' && !/^(under|post)graduate_/i.test(n) ? (f.lv || 'Undergraduate').toLowerCase() + '_' + n : n };
  const hit = (t, f) => stage.wipe[t] && stage[t].some(s => t != 'exams' || s.lv == lvOf(f.name));
  const pending = () => stage.exams.length + stage.teaching.length + stage.del.size;
  const size = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.round(n / 1e3) + ' KB';
  async function refresh() {
    for (const t of TY) { try { remote[t] = ((await api(`contents/uploads/${t}?ref=${cfg.br}`)) || []).filter(f => f.name.endsWith('.pdf')) } catch (e) { remote[t] = null } }
    for (const t of TY) { counts[t] = await fetch(t + '_data.json', { cache: 'no-cache' }).then(r => r.json()).then(d => d.length).catch(() => null) }
    try { run = ((await api('actions/runs?per_page=1'))?.workflow_runs || [])[0] || null } catch (e) { run = null }
    render()
  }
  const runTxt = () => !run ? 'No conversion has run yet.' : run.status != 'completed' ? 'Converting the PDFs now…' : run.conclusion == 'success' ? 'Last conversion succeeded (' + new Date(run.updated_at).toLocaleString() + ').' : 'Last conversion FAILED. Open the Actions tab on GitHub.';
  const V = {
    dashboard() {
      const st = [['Exam PDFs', remote.exams?.length, 'exams'], ['Teaching PDFs', remote.teaching?.length, 'teaching'], ['Exam sessions live', counts.exams, 'exams'], ['Teaching sessions live', counts.teaching, 'teaching']];
      return `<section class="card hello"><div><h2>Welcome back, ${E(acct.name)}</h2><p class="mute">${E(runTxt())}</p></div><div class="acts"><button class="btn g s" data-a="refresh">Refresh</button><a class="btn s" href="index.html" target="_blank">View site</a></div></section>
 <div class="stats">${st.map(s => `<button class="card stat" data-v="${s[2]}"><b>${s[1] ?? '–'}</b><span class="mute">${s[0]}</span></button>`).join('')}</div>
 <section class="card"><h3>Quick actions</h3><div class="acts"><button class="btn s" data-v="exams">Upload exam timetable</button><button class="btn s" data-v="teaching">Upload teaching timetable</button><button class="btn s g" data-v="profile">GitHub settings</button></div>
 ${cfg.repo && cfg.tok ? '' : '<p class="err">Add your repository and token in Settings to connect.</p>'}</section>`
    },
    exams() { return tl('exams') }, teaching() { return tl('teaching') },
    profile() {
      return `<div class="three"><form class="card fm" data-f="p"><h3>My profile</h3><label>Name<input name="n" value="${E(acct.name)}" required></label><label>Username<input name="u" value="${E(acct.user)}" required></label><label>New password<input name="p" type="password" placeholder="Leave blank to keep"></label><button class="btn">Save profile</button></form>
 <form class="card fm" data-f="g"><h3>GitHub publishing</h3><p class="mute">Use a fine-grained token for this repository with Contents: Read and write, plus Actions: Read. It is stored only in this browser.</p>
 <label>Repository (owner/name)<input name="r" value="${E(cfg.repo)}" placeholder="yourname/unisort"></label><div class="c2"><label>Branch<input name="b" value="${E(cfg.br)}"></label><label>Token<input name="t" type="password" value="${E(cfg.tok)}"></label></div>
 <div class="acts"><button class="btn">Save</button><button type="button" class="btn g" data-a="test">Test connection</button></div></form></div>`}
  };
  function tl(t) {
    const nm = t == 'exams' ? 'exam' : 'teaching', R = remote[t];
    return `<div class="three"><form class="card fm" data-f="up" data-t="${t}"><h3>Upload ${nm} timetable</h3>${t == 'exams' ? '<label>Level<select name="l"><option>Undergraduate</option><option>Postgraduate</option></select></label>' : ''}<label>PDF file(s)<input name="f" type="file" accept=".pdf" multiple required></label>
 <label class="ck"><input name="w" type="checkbox" ${stage.wipe[t] ? 'checked' : ''}>${t == 'exams' ? 'Replace the existing PDFs of this level' : 'Replace the whole timetable'} (old PDFs are removed when you publish)</label>
 <p class="mute">${t == 'exams' ? 'Upload the undergraduate and postgraduate PDFs one level at a time: choose the level, add the file, then repeat for the other level. Replacing only removes PDFs of the level you choose.' : 'Upload the teaching timetable PDF.'}</p><button class="btn">Add to changes</button></form>
 <section class="card"><h3>Files for ${nm} timetables</h3>${stage[t].map((f, i) => `<div class="row"><div class="g1"><b>${E(f.name)}</b><p>${size(f.size)}</p></div>${t == 'exams' ? `<span class="tag">${E(f.lv)}</span>` : ''}<span class="tag p">New</span><button class="btn d s" data-a="unstage" data-t="${t}" data-i="${i}">Remove</button></div>`).join('')}
 ${R === null ? '<p class="empty">Could not read the repository. Check Settings.</p>' : R === undefined ? '<p class="empty">Loading…</p>' : R.map(f => { const d = stage.del.has(f.path) || hit(t, f); return `<div class="row"><div class="g1"><b>${E(f.name)}</b><p>${size(f.size)}</p></div>${t == 'exams' ? `<span class="tag">${lvOf(f.name)}</span>` : ''}<span class="tag ${d ? 'r' : ''}">${d ? 'Will be removed' : 'Live'}</span><button class="btn d s" data-a="del" data-p="${E(f.path)}">${stage.del.has(f.path) ? 'Undo' : 'Delete'}</button></div>` }).join('') || (stage[t].length ? '' : '<p class="empty">No PDFs uploaded yet.</p>')}</section></div>`
  }
  function render() {
    $('#av').textContent = ini(acct.name); $('#an').textContent = acct.name;
    document.querySelectorAll('#side [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v == view));
    $('#title').textContent = TITLES[view]; $('#view').innerHTML = V[view](); const n = pending(); $('#pub').hidden = !n; $('#pubt').textContent = n + ' change' + (n > 1 ? 's are' : ' is') + ' not on the website yet.'
  }
  function enter() { const on = sessionStorage.getItem('us_ses') == '1'; $('#login').hidden = on; $('#app').hidden = !on; $('#nmw').hidden = !!acct; $('#lt').textContent = acct ? 'Admin sign in' : 'Create your admin account'; if (on) { render(); refresh() } }
  async function publish() {
    const b = $('#pubbtn'); b.disabled = true; b.textContent = 'Publishing…';
    try {
      const all = [...remote.exams || [], ...remote.teaching || []];
      for (const t of TY) if (stage[t].length) (remote[t] || []).filter(f => hit(t, f)).forEach(f => stage.del.add(f.path));
      for (const p of stage.del) { const f = all.find(x => x.path == p); if (f) await api('contents/' + p, { method: 'DELETE', body: JSON.stringify({ message: 'Remove ' + f.name, sha: f.sha, branch: cfg.br }) }) }
      for (const t of TY) for (const f of stage[t]) {
        const p = `uploads/${t}/${upName(t, f)}`, ex = await api(`contents/${p}?ref=${cfg.br}`);
        await api('contents/' + p, { method: 'PUT', body: JSON.stringify({ message: 'Add ' + f.name, content: await b64(f), branch: cfg.br, sha: ex?.sha }) })
      }
      stage.exams = []; stage.teaching = []; stage.del.clear(); stage.wipe = { exams: false, teaching: false }; toast('Published. The site updates in about a minute.'); await refresh(); poll(0)
    } catch (e) { alert('Publish failed: ' + e.message + '\nNothing more was changed after the failure. Fix the problem and press Publish again.') }
    b.disabled = false; b.textContent = 'Publish to website'
  }
  async function poll(n) {
    await new Promise(r => setTimeout(r, 10000)); try { run = ((await api('actions/runs?per_page=1'))?.workflow_runs || [])[0] || run } catch (e) { } render();
    if (run && run.status != 'completed' && n < 12) return poll(n + 1); if (run?.conclusion == 'success') { await refresh(); toast('Website data updated') }
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-v],[data-a]'); if (!t) return;
    if (t.dataset.v) { view = t.dataset.v; $('#side').classList.remove('open'); return render() }
    const a = t.dataset.a;
    if (a == 'burger') return $('#side').classList.toggle('open'); if (a == 'out') { sessionStorage.removeItem('us_ses'); return enter() }
    if (a == 'refresh') { toast('Refreshing…'); return refresh() }
    if (a == 'test') { try { const f = t.closest('form'); cfg = { repo: f.r.value.trim(), br: f.b.value.trim() || 'main', tok: f.t.value.trim() }; const j = await api('branches/' + cfg.br); toast(j ? 'Connected to ' + cfg.repo : 'Repository or branch not found') } catch (x) { toast('Failed: ' + x.message) } return }
    if (a == 'del') { const p = t.dataset.p; stage.del.has(p) ? stage.del.delete(p) : stage.del.add(p); return render() }
    if (a == 'unstage') { stage[t.dataset.t].splice(+t.dataset.i, 1); return render() }
  });
  document.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target;
    if (f.id == 'lf') {
      const h = await sha(f.p.value);
      if (!acct) { acct = { name: f.n.value.trim() || f.u.value, user: f.u.value.trim(), hash: h }; P('us_acct', acct) }
      else if (f.u.value.trim().toLowerCase() != acct.user.toLowerCase() || h != acct.hash) { $('#le').textContent = 'Wrong username or password.'; return }
      sessionStorage.setItem('us_ses', '1'); f.reset(); $('#le').textContent = ''; return enter()
    }
    const k = f.dataset.f;
    if (k == 'up') { const t = f.dataset.t; for (const x of f.f.files) { x.lv = f.l ? f.l.value : ''; stage[t].push(x) } stage.wipe[t] = f.w.checked; toast('Added. Press Publish to put it on the website.') }
    if (k == 'p') { acct = { ...acct, name: f.n.value.trim(), user: f.u.value.trim() }; if (f.p.value) acct.hash = await sha(f.p.value); P('us_acct', acct); toast('Profile saved') }
    if (k == 'g') { cfg = { repo: f.r.value.trim(), br: f.b.value.trim() || 'main', tok: f.t.value.trim() }; P('us_cfg', cfg); toast('Saved on this device only'); render(); return refresh() }
    render()
  });
  $('#pubbtn').onclick = publish; enter();
})();
