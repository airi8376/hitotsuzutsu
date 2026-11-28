// データはこの端末のブラウザ(localStorage)だけに保存。外部には送りません。
const KEY = 'hitotsuzutsu:v1';

export const pad = (n) => String(n).padStart(2, '0');
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const defaults = () => ({
  createdAt: Date.now(),
  tasks: [],
  focus: null,
  settings: { bigText: false, dark: false, calm: false, gentle: true, onlyOne: true },
});

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && Array.isArray(raw.tasks)) return { ...defaults(), ...raw, settings: { ...defaults().settings, ...raw.settings } };
  } catch { /* 壊れていたら初期状態に戻す */ }
  const s = defaults();
  const today = dateKey();
  s.tasks = [
    { id: uid(), title: '洗濯ものを たたむ', minutes: 15, date: today, status: 'todo' },
    { id: uid(), title: '資源ごみを 出す', minutes: 5, date: today, status: 'todo' },
    { id: uid(), title: 'メールに 1通だけ返信', minutes: 10, date: today, status: 'todo' },
  ];
  return s;
}

export const state = load();
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 保存できなくても動作は続ける */ } };

export const todayTasks = () => state.tasks.filter((t) => t.status === 'todo' && t.date && t.date <= dateKey());
export const doneToday = () => state.tasks.filter((t) => t.status === 'done' && t.doneAt && dateKey(new Date(t.doneAt)) === dateKey());
export const currentTask = () => todayTasks()[0] || null;
