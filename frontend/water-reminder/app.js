function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

let s = { goal: 8, date: '', count: 0, start: 8, end: 22, ...JSON.parse(localStorage.getItem('water-reminder')) };

function newDay() {
  if (s.date !== todayStr()) { s.date = todayStr(); s.count = 0; s.mark = 0; save(); }
}
newDay();

function save() {
  localStorage.setItem('water-reminder', JSON.stringify(s));
}

function statusMsg() {
  const { count, goal } = s;
  if (count === 0) return 'Time to start hydrating!';
  if (count >= goal) return '🎉 Goal reached! Stay hydrated.';
  const rem = goal - count;
  if (rem === 1) return 'Just one more glass!';
  if (count >= goal * 0.5) return `Almost there — ${rem} more to go.`;
  return `Good start — ${rem} more to go.`;
}

function render() {
  const { count, goal } = s;

  document.getElementById('count').textContent = count;
  document.getElementById('goal-disp').textContent = goal;
  document.getElementById('goal-val').textContent = goal;
  document.getElementById('status').textContent = statusMsg();
  document.getElementById('undo-btn').hidden = count === 0;

  const bar = document.getElementById('bar');
  bar.value = Math.min(count, goal);
  bar.max = goal;

  const dropsEl = document.getElementById('drops');
  if (goal <= 20) {
    dropsEl.hidden = false;
    dropsEl.innerHTML = Array.from({ length: goal }, (_, i) =>
      `<div class="drop${i < count ? ' filled' : ''}"></div>`
    ).join('');
  } else {
    dropsEl.hidden = true;
  }
  renderRemind();
}

document.getElementById('drink-btn').addEventListener('click', () => {
  s.count++;
  s.mark = Date.now();
  save();
  render();
});

document.getElementById('undo-btn').addEventListener('click', () => {
  if (s.count > 0) { s.count--; save(); render(); }
});

document.getElementById('goal-minus').addEventListener('click', () => {
  if (s.goal > 1) { s.goal--; save(); render(); }
});

document.getElementById('goal-plus').addEventListener('click', () => {
  if (s.goal < 30) { s.goal++; save(); render(); }
});

// --- Reminders: spread remaining glasses evenly until the end hour, only while tab is open ---
const MIN_GAP = 20 * 60e3;
const baseTitle = document.title;
let audio, flashTimer;

function nextDue() {
  if (!s.remind || s.count >= s.goal) return null;
  const now = new Date();
  const start = new Date(now).setHours(s.start, 0, 0, 0);
  const end = new Date(now).setHours(s.end, 0, 0, 0);
  const base = Math.max(s.mark || 0, start);
  const due = base + Math.max(MIN_GAP, (end - base) / (s.goal - s.count));
  return due < end ? due : null;
}

function beep() {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = 880;
  g.gain.setValueAtTime(0.2, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.6);
  o.connect(g).connect(audio.destination);
  o.start(); o.stop(audio.currentTime + 0.6);
}

function alertUser() {
  const left = s.goal - s.count;
  if (window.Notification && Notification.permission === 'granted') {
    new Notification('💧 Time for a glass of water', { body: `${left} to go today.` });
  } else beep();
  clearInterval(flashTimer);
  flashTimer = setInterval(() => {
    document.title = document.title === baseTitle ? '💧 Drink water!' : baseTitle;
  }, 1000);
}

function stopFlash() { clearInterval(flashTimer); document.title = baseTitle; }
addEventListener('focus', stopFlash);
document.addEventListener('visibilitychange', () => { if (!document.hidden) stopFlash(); });

function renderRemind() {
  document.getElementById('start-h').value = s.start;
  document.getElementById('end-h').value = s.end;
  const btn = document.getElementById('remind-btn');
  btn.setAttribute('aria-pressed', !!s.remind);
  btn.textContent = s.remind ? '🔔 Reminders on' : '🔕 Remind me';
  btn.classList.toggle('w3-blue', !!s.remind);
  const due = nextDue();
  document.getElementById('remind-info').textContent = !s.remind
    ? `Reminders work while this tab stays open (${s.start}:00–${s.end}:00).`
    : due ? `Next reminder ~${new Date(due).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · keep this tab open`
    : s.count >= s.goal ? 'Goal reached — no more reminders today.' : 'No more reminders today.';
}

function tick() {
  newDay();
  const due = nextDue();
  if (due && Date.now() >= due && new Date().getHours() >= s.start) {
    s.mark = Date.now(); save(); alertUser();
  }
  render();
}

document.getElementById('remind-btn').addEventListener('click', async () => {
  s.remind = !s.remind;
  if (s.remind) {
    s.mark = Math.max(s.mark || 0, Date.now() - 60e3);
    audio = audio || new AudioContext();
    if (window.Notification && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch {}
    }
  }
  save(); render();
});

['start-h', 'end-h'].forEach(id => document.getElementById(id).addEventListener('change', () => {
  const a = Math.round(+document.getElementById('start-h').value), b = Math.round(+document.getElementById('end-h').value);
  if (a >= 0 && b <= 24 && a < b) { s.start = a; s.end = b; save(); }
  render();
}));

// Audio needs a user gesture; after a reload, unlock on the first tap anywhere.
addEventListener('pointerdown', () => { audio = audio || new AudioContext(); }, { once: true });
render();
setInterval(tick, 30e3);
