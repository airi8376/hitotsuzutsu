import { state, save, dateKey, addDays, uid, todayTasks, doneToday, currentTask } from './store.js';

const $app = document.getElementById('app');
const $toast = document.getElementById('toast');
const ICON = (n) => `assets/icons/${n}.svg`; // CSS変数(url)は css/app.css 基準で解決されるため、マスク用は ../ を付ける
const ico = (name, size) => `<span class="ico" aria-hidden="true" style="--i:url(../${ICON(name)});${size ? `--s:${size}px` : ''}"></span>`;
const img = (name, w, h) => `<img src="${ICON(name)}" alt="" width="${w}" height="${h}">`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wide = window.matchMedia('(min-width:768px)');

const TABS = [
  { route: 'home', label: 'ホーム', icon: 'home' },
  { route: 'add', label: 'ついか', icon: 'plus' },
  { route: 'review', label: 'ふりかえり', icon: 'chart' },
  { route: 'settings', label: '設定', icon: 'sliders' },
];
const ROUTES = ['home', 'focus', 'add', 'review', 'settings'];
const DEFAULT_MIN = 15; // 「わからない」のときの集中タイマー
const DAYS = ['日', '月', '火', '水', '木', '金', '土'];

let draft = { title: '', minutes: 5, when: 'today' };
let toastTimer;

/* ---------- 共通 ---------- */
function toast(msg) {
  $toast.textContent = msg;
  $toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $toast.classList.remove('show'), 3200);
}
const route = () => { const r = location.hash.replace(/^#\/?/, ''); return ROUTES.includes(r) ? r : 'home'; };
const go = (r) => { if (route() === r) render(); else location.hash = `#/${r}`; };

function applySettings() {
  const r = document.documentElement, s = state.settings;
  r.dataset.theme = s.dark ? 'dark' : 'light';
  r.dataset.big = s.bigText ? '1' : '0';
  r.dataset.calm = s.calm ? '1' : '0';
}

/* ---------- 部品 ---------- */
function taskCard(t, variant) {
  const label = variant === 'now' ? 'いま やること' : variant === 'done' ? 'おわった' : 'このあと';
  const dot = variant === 'now' ? 'state-now' : variant === 'done' ? 'state-done' : 'state-later';
  const dur = t.minutes ? `${t.minutes >= 60 ? `${t.minutes / 60}時間` : `${t.minutes}分`}` : 'わからない';
  return `<article class="card ${variant}">
    <div class="meta t-caption">${img(dot, 10, 10)}<span>${label}</span><span class="gap"></span>
      <span class="dur">${ico('clock', 18)}<span>${dur}</span></span></div>
    <p class="name ${variant === 'now' ? '' : variant === 'done' ? 't-body' : 't-strong'}">${esc(t.title)}</p>
  </article>`;
}
const sectionHead = (a, b = '') => `<div class="section-head"><span class="t-label">${a}</span><span class="t-caption count">${b}</span></div>`;
function progressRow() {
  const n = doneToday().length;
  const dots = Array.from({ length: 6 }, (_, i) => img(i < n ? 'dot-done' : 'dot-todo', 16, 16)).join('');
  const msg = n === 0 ? 'きょうは ここから はじめよう' : `きょうは ${n}こ おわった`;
  return `<div class="progress"><p class="t-strong">${msg}</p><div class="dots" aria-hidden="true">${dots}</div></div>`;
}
const tabbar = (cur) => `<nav class="tabbar" aria-label="メニュー">${TABS.map((t) =>
  `<button class="tab" data-go="${t.route}" ${t.route === cur ? 'aria-current="page"' : ''}>${ico(t.icon, 26)}<span class="t-caption">${t.label}</span></button>`).join('')}</nav>`;
const sidebar = (cur) => `<aside class="sidebar"><div class="brand"><p class="name t-title">ひとつずつ</p><p class="tag t-caption">やることは いつも ひとつ</p></div>
  <nav aria-label="メニュー" style="display:contents">${TABS.map((t) =>
  `<button class="nav t-body" data-go="${t.route}" ${t.route === cur ? 'aria-current="page"' : ''}>${ico(t.icon, 24)}<span>${t.label}</span></button>`).join('')}</nav></aside>`;
const shell = (cur, body) => `<div class="app">${sidebar(cur)}<main class="main" id="main">${body}</main>${tabbar(cur)}</div>`;

/* ---------- 画面 ---------- */
function greetingText() {
  const h = new Date().getHours();
  return h < 11 ? 'おはようございます' : h < 18 ? 'こんにちは' : 'こんばんは';
}
function homeHTML() {
  const now = new Date();
  const queue = todayTasks();
  const cur = queue[0], rest = queue.slice(1);
  const limit = state.settings.onlyOne ? (wide.matches ? 2 : 1) : 4;
  const shown = rest.slice(0, limit), more = rest.length - shown.length;
  const finished = doneToday();
  const dateStr = `${now.getMonth() + 1}月${now.getDate()}日 ${DAYS[now.getDay()]}曜日`;

  const main = cur
    ? `${taskCard(cur, 'now')}
       <div class="${wide.matches ? 'row' : 'stack'}">
         <button class="btn primary" data-action="start">${img('play', 24, 24)}<span>はじめる</span></button>
         <button class="btn secondary ${wide.matches ? 'l' : ''}" data-action="later">あとでにする</button>
       </div>`
    : `<div class="card now"><p class="t-strong">いま やることは ありません</p><p class="t-body" style="color:var(--color-text-secondary)">${finished.length ? 'ひとやすみ しましょう。' : 'やりたいことを ひとつ ついか してみよう。'}</p></div>
       <button class="btn primary" data-go="add">ついか する</button>`;

  const after = shown.length
    ? `<section class="section" aria-label="このあと">${sectionHead('このあと', more > 0 ? `ほか${more}件` : '')}${shown.map((t) => taskCard(t, 'later')).join('')}</section>` : '';
  const doneSec = wide.matches && finished.length
    ? `<section class="section" aria-label="おわったこと">${sectionHead('きょう おわったこと', `${finished.length}件`)}${taskCard(finished[finished.length - 1], 'done')}</section>` : '';

  return `<div class="screen">
    <header class="greeting"><h1 class="t-heading">${greetingText()}</h1><p class="date t-caption">${dateStr}</p></header>
    ${main}${after}${doneSec}${wide.matches ? '<div class="spacer"></div>' : ''}${progressRow()}</div>`;
}

const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const R = 124 - 7.44, C = 2 * Math.PI * R;
function remainingSec() {
  const f = state.focus;
  if (!f) return 0;
  return f.endsAt ? Math.max(0, Math.ceil((f.endsAt - Date.now()) / 1000)) : f.remaining;
}
function focusHTML() {
  const f = state.focus, t = f && state.tasks.find((x) => x.id === f.taskId);
  if (!t) return null;
  const paused = !f.endsAt && f.remaining > 0;
  return `<main class="main"><div class="focus">
    <div class="now"><p class="lbl t-caption" id="focus-label">いま やっていること</p><h1 class="t-display">${esc(t.title)}</h1></div>
    <div class="ring" role="timer" aria-label="のこり時間">
      <svg viewBox="0 0 248 248" aria-hidden="true"><circle class="track" cx="124" cy="124" r="${R}"/>
      <circle class="elapsed" id="ring" cx="124" cy="124" r="${R}" stroke-dasharray="0 ${C}"/></svg>
      <p class="time t-timer" id="time">${fmt(remainingSec())}</p></div>
    <div class="ops">
      <button class="btn secondary l" data-action="pause" id="pause">${ico(paused ? 'play' : 'pause', 24)}<span>${paused ? 'さいかい' : '一時停止'}</span></button>
      <button class="btn primary" data-action="finish">${img('check', 24, 24)}<span>おわった</span></button></div>
    <div class="escape"><p class="t-caption">つかれたら、やめても だいじょうぶ</p>
      <button class="btn ghost" data-action="quit">きょうは ここまでにする</button></div></div></main>`;
}
function tickFocus() {
  const f = state.focus;
  if (route() !== 'focus' || !f) return;
  const rem = remainingSec(), total = f.total;
  const time = document.getElementById('time'), ring = document.getElementById('ring');
  if (!time || !ring) return;
  time.textContent = fmt(rem);
  ring.setAttribute('stroke-dasharray', `${(C * (1 - rem / total)).toFixed(2)} ${C}`);
  if (rem === 0 && f.endsAt) {
    f.endsAt = null; f.remaining = 0; save();
    document.getElementById('focus-label').textContent = 'じかんに なりました。おつかれさま';
    if (state.settings.gentle && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification('ひとつずつ', { body: 'じかんに なりました。おつかれさま。' }); } catch { /* 通知できなくても問題なし */ }
    }
  }
}
setInterval(tickFocus, 250);

function addHTML() {
  const mins = [[5, '5分'], [15, '15分'], [30, '30分'], [60, '1時間'], [null, 'わからない']];
  const whens = [['today', 'きょう'], ['tomorrow', 'あした'], ['someday', 'いつか']];
  const chip = (attr, val, label, on) => `<button class="chip" type="button" data-${attr}="${val}" aria-pressed="${on}">${label}</button>`;
  return `<form class="screen tight" id="add-form" novalidate>
    <div class="head"><h1 class="t-heading">ついか する</h1><button type="button" class="iconbtn" data-go="home" aria-label="とじる">${ico('x', 26)}</button></div>
    <div class="field"><label class="t-label" for="title">なにを する？</label>
      <input class="input" id="title" name="title" autocomplete="off" maxlength="60" placeholder="例: 資源ごみを 出す" value="${esc(draft.title)}"></div>
    <div class="group" role="group" aria-label="どれくらい かかりそう？"><p class="t-label">どれくらい かかりそう？</p>
      <div class="chips">${mins.map(([v, l]) => chip('min', v ?? 'null', l, draft.minutes === v)).join('')}</div></div>
    <div class="group" role="group" aria-label="いつ やる？"><p class="t-label">いつ やる？</p>
      <div class="chips">${whens.map(([v, l]) => chip('when', v, l, draft.when === v)).join('')}</div></div>
    <div class="suggest t-body" id="suggest" ${draft.minutes === 60 ? '' : 'hidden'}><p>3つに分けると はじめやすくなります</p>
      <button type="button" class="btn ghost" data-action="split">分けてみる</button></div>
    <div class="spacer"></div>
    <p class="hint t-caption" id="hint" aria-live="polite"></p>
    <button class="btn primary" type="submit" id="submit">ついか する</button></form>`;
}

function weekData() {
  const now = new Date(), mondayOffset = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const counts = days.map((d) => state.tasks.filter((t) => t.status === 'done' && t.doneAt && dateKey(new Date(t.doneAt)) === dateKey(d)).length);
  return { days, counts, todayIdx: mondayOffset };
}
function reviewHTML() {
  const { days, counts, todayIdx } = weekData();
  const total = counts.reduce((a, b) => a + b, 0);
  const startKey = dateKey(new Date(state.createdAt));
  const hadGap = days.some((d, i) => i < todayIdx && counts[i] === 0 && dateKey(d) > startKey);
  const done = state.tasks.filter((t) => t.status === 'done' && t.doneAt);
  const am = done.filter((t) => new Date(t.doneAt).getHours() < 12).length, pm = done.length - am;
  const insight = done.length >= 3 && am !== pm ? `${am > pm ? '午前中' : '午後'}のほうが、すすみやすいようです` : '';
  const order = ['月', '火', '水', '木', '金', '土', '日'];
  const dots = order.map((l, i) => {
    const c = counts[i], future = i > todayIdx;
    const style = c > 0 && !future ? `opacity:${Math.min(1, 0.35 + c * 0.16).toFixed(2)}` : '';
    return `<div class="day ${i === todayIdx ? 'today' : ''}"><div class="dot ${c > 0 && !future ? '' : 'none'}" style="${style}" role="img" aria-label="${l}曜日 ${c}こ"></div><span class="t-caption">${l}</span></div>`;
  }).join('');
  return `<div class="screen">
    <h1 class="t-heading">今週の ふりかえり</h1>
    <div class="big-number"><p class="n t-display">${total > 0 ? `${total}こ` : 'これから'}</p>
      <p class="d t-body">${total > 0 ? 'やりとげました' : 'はじめの ひとつを やってみよう'}</p></div>
    <div class="panel"><p class="l t-label">1週間の ようす</p><div class="week">${dots}</div></div>
    <div class="panel"><p class="t-strong">${hadGap ? 'できなかった日も ありました。' : 'ゆっくりで だいじょうぶ。'}</p>
      <p class="l t-body">休む日が あるほうが、つづきます。</p></div>
    ${insight ? `<div class="panel info"><p class="m t-caption">気づいたこと</p><p class="l t-body">${insight}</p></div>` : ''}</div>`;
}

function settingsHTML() {
  const s = state.settings;
  const row = (key, icon, label) => `<button class="setting t-body" role="switch" aria-checked="${s[key]}" data-setting="${key}">${ico(icon, 24)}<span class="txt">${label}</span><img class="sw" src="${ICON(s[key] ? 'toggle-on' : 'toggle-off')}" alt="" width="56" height="34"></button>`;
  const sec = (h, rows) => `<section class="section" aria-label="${h}">${sectionHead(h)}${rows}</section>`;
  return `<div class="screen"><h1 class="t-heading">設定</h1>
    ${sec('見やすさ', row('bigText', 'text-size', '文字を 大きく') + row('dark', 'moon', 'ダークモード') + row('calm', 'eye', '色を おさえる'))}
    ${sec('知らせかた', row('gentle', 'bell', 'そっと 知らせる'))}
    ${sec('見せかた', row('onlyOne', 'leaf', 'いちどに 1つだけ 見せる'))}</div>`;
}

/* ---------- 描画 ---------- */
function render() {
  applySettings();
  let r = route();
  let html;
  if (r === 'focus') {
    html = focusHTML();
    if (!html) { location.replace('#/home'); return; }
    document.body.classList.add('focus-bg');
    $app.innerHTML = `<div class="app">${html}</div>`;
    tickFocus();
    return;
  }
  document.body.classList.remove('focus-bg');
  const body = { home: homeHTML, add: addHTML, review: reviewHTML, settings: settingsHTML }[r]();
  $app.innerHTML = shell(r, body);
  if (r === 'add') document.getElementById('title')?.focus({ preventScroll: true });
}
window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });
wide.addEventListener('change', render);

/* ---------- 操作 ---------- */
function startFocus() {
  const t = currentTask();
  if (!t) return;
  const total = (t.minutes || DEFAULT_MIN) * 60;
  state.focus = { taskId: t.id, total, endsAt: Date.now() + total * 1000, remaining: total };
  save(); go('focus');
}
function finishTask() {
  const f = state.focus, t = f && state.tasks.find((x) => x.id === f.taskId);
  if (t) { t.status = 'done'; t.doneAt = Date.now(); }
  state.focus = null; save();
  const n = doneToday().length;
  location.hash = '#/home';
  toast(n === 1 ? 'ひとつ おわりました。おつかれさま' : `${n}こ おわりました。おつかれさま`);
}
function submitAdd() {
  const title = draft.title.trim();
  if (!title) { document.getElementById('hint').textContent = 'やることを ひとこと 書いてね'; document.getElementById('title').focus(); return; }
  const date = draft.when === 'today' ? dateKey() : draft.when === 'tomorrow' ? dateKey(addDays(new Date(), 1)) : null;
  state.tasks.push({ id: uid(), title, minutes: draft.minutes, date, status: date ? 'todo' : 'someday' });
  save();
  draft = { title: '', minutes: 5, when: 'today' };
  location.hash = '#/home';
  toast(date ? 'ついか しました' : 'いつかの リストに しまいました');
}
function splitTask() {
  const title = draft.title.trim();
  if (!title) { document.getElementById('hint').textContent = 'まず やることを 書いてね'; document.getElementById('title').focus(); return; }
  const date = draft.when === 'today' ? dateKey() : draft.when === 'tomorrow' ? dateKey(addDays(new Date(), 1)) : null;
  [1, 2, 3].forEach((i) => state.tasks.push({ id: uid(), title: `${title}（${i}/3）`, minutes: 20, date, status: date ? 'todo' : 'someday' }));
  save();
  draft = { title: '', minutes: 5, when: 'today' };
  location.hash = '#/home';
  toast('3つに 分けました。ひとつずつ いこう');
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-go],[data-action],[data-setting],[data-min],[data-when]');
  if (!el) return;
  if (el.dataset.go) return go(el.dataset.go);
  if (el.dataset.setting) {
    const k = el.dataset.setting; state.settings[k] = !state.settings[k]; save();
    if (k === 'gentle' && state.settings.gentle && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    const y = document.getElementById('main').scrollTop; render(); document.getElementById('main').scrollTop = y;
    return document.querySelector(`[data-setting="${k}"]`)?.focus();
  }
  if (el.dataset.min !== undefined) {
    draft.title = document.getElementById('title').value;
    draft.minutes = el.dataset.min === 'null' ? null : Number(el.dataset.min);
    render(); return document.querySelector(`[data-min="${el.dataset.min}"]`)?.focus();
  }
  if (el.dataset.when) {
    draft.title = document.getElementById('title').value; draft.when = el.dataset.when;
    render(); return document.querySelector(`[data-when="${el.dataset.when}"]`)?.focus();
  }
  switch (el.dataset.action) {
    case 'start': return startFocus();
    case 'later': {
      const cur = currentTask(), q = todayTasks();
      if (!cur || q.length < 2) return toast('ほかに ないので、このままで だいじょうぶ');
      state.tasks.splice(state.tasks.indexOf(cur), 1); state.tasks.push(cur); save(); render();
      return toast('あとに まわしました');
    }
    case 'pause': {
      const f = state.focus; if (!f) return;
      if (f.endsAt) { f.remaining = remainingSec(); f.endsAt = null; }
      else if (f.remaining > 0) f.endsAt = Date.now() + f.remaining * 1000;
      save(); render(); return;
    }
    case 'finish': return finishTask();
    case 'quit': state.focus = null; save(); location.hash = '#/home'; return toast('おつかれさま。また あした');
    case 'split': draft.title = document.getElementById('title').value; return splitTask();
  }
});
document.addEventListener('input', (e) => { if (e.target.id === 'title') { draft.title = e.target.value; const h = document.getElementById('hint'); if (h) h.textContent = ''; } });
document.addEventListener('submit', (e) => { e.preventDefault(); if (e.target.id === 'add-form') { draft.title = document.getElementById('title').value; submitAdd(); } });

render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
