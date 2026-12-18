const ID_PREFIX = 'NOSTRINGS-TIMER-';

if (!p2p.available()) {
  document.body.insertAdjacentHTML('afterbegin',
    '<p class="w3-panel w3-pale-red w3-border w3-round" style="max-width:520px;margin:16px auto">PeerJS failed to load — this app needs a network connection to start.</p>');
}

let peer = null;
let isHost = false;
const guests = new Map();
let hostConn = null;

// Timer state (host is authoritative)
let totalSeconds = 15 * 60;
let remaining = totalSeconds;
let running = false;
let startedAt = null;
let ticker = null;

function fmtTime(s) {
  s = Math.max(0, s);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function getRemaining() {
  if (!running || !startedAt) return remaining;
  return Math.max(0, totalSeconds - Math.floor((Date.now() - startedAt) / 1000));
}

function playBeep() {
  try {
    const ctx = new AudioContext();
    [0, 0.35, 0.7].forEach(t => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 800;
      gain.gain.setValueAtTime(0, ctx.currentTime + t);
      gain.gain.linearRampToValueAtTime(0.35, ctx.currentTime + t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.28);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.28);
    });
  } catch {}
}

function renderTimer() {
  const r = getRemaining();
  const display = document.getElementById('timer-display');
  display.textContent = fmtTime(r);
  const ratio = totalSeconds > 0 ? r / totalSeconds : 1;
  display.style.color = r === 0 ? 'light-dark(#c62828, var(--red))' : ratio < 0.2 ? 'light-dark(#d32f2f, var(--red))' : ratio < 0.4 ? 'light-dark(#e65100, var(--amber))' : 'light-dark(#222, var(--ink))';

  if (isHost) {
    const startBtn = document.getElementById('start-btn');
    startBtn.textContent = running ? '⏸ Pause' : '▶ Start';
    startBtn.disabled = r === 0 && !running;
  }
}

function broadcastState(extra = {}) {
  const msg = { type: 'state', totalSeconds, remaining: getRemaining(), running, startedAt, ...extra };
  for (const [, conn] of guests) if (conn.open) conn.send(msg);
}

function onTimerDone() {
  clearInterval(ticker); ticker = null;
  running = false; startedAt = null; remaining = 0;
  renderTimer();
  document.getElementById('timer-done-msg').style.display = 'block';
  playBeep();
  if (isHost) broadcastState({ type: 'done' });
}

function tick() {
  remaining = getRemaining();
  renderTimer();
  broadcastState();
  if (remaining <= 0) onTimerDone();
}

// Host controls

function timerStart() {
  if (remaining <= 0) return;
  if (!running) {
    startedAt = Date.now() - (totalSeconds - remaining) * 1000;
    running = true;
    document.getElementById('timer-done-msg').style.display = 'none';
    clearInterval(ticker);
    ticker = setInterval(tick, 1000);
    broadcastState();
    renderTimer();
  } else {
    remaining = getRemaining();
    running = false; startedAt = null;
    clearInterval(ticker); ticker = null;
    broadcastState();
    renderTimer();
  }
}

function timerReset() {
  clearInterval(ticker); ticker = null;
  running = false; startedAt = null; remaining = totalSeconds;
  document.getElementById('timer-done-msg').style.display = 'none';
  broadcastState();
  renderTimer();
}

function setStatus(id, msg, type = 'info') {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.className = 'status ' + type;
  el.hidden = false;
}

// --- Host flow ---

function startHost() {
  document.getElementById('step-setup').hidden = true;
  document.getElementById('step-host').hidden = false;
  document.getElementById('step-timer').hidden = false;
  document.getElementById('timer-controls').hidden = false;
  isHost = true;
  renderTimer();

  peer = p2p.host(ID_PREFIX, {
    onCode: code => { document.getElementById('host-code').textContent = code; },
    onReady: () => setStatus('host-status', 'Waiting for guests…', 'info'),
    onError: msg => setStatus('host-status', msg, 'error'),
    onConnection: hostConnection,
  });
}

function hostConnection(conn) {
  guests.set(conn.peer, conn);

  conn.on('open', () => {
    conn.send({ type: 'state', totalSeconds, remaining: getRemaining(), running, startedAt });
    const n = guests.size;
    setStatus('host-status', `${n} guest${n > 1 ? 's' : ''} connected`, 'success');
  });

  conn.on('close', () => {
    guests.delete(conn.peer);
    const n = guests.size;
    setStatus('host-status', n ? `${n} guest${n > 1 ? 's' : ''} connected` : 'Waiting for guests…', n ? 'success' : 'info');
  });

  conn.on('error', () => guests.delete(conn.peer));
}

// --- Guest flow ---

function startGuest() {
  const code = p2p.normalize(document.getElementById('join-code').value);
  if (code.length < 4) { document.getElementById('join-code').focus(); return; }
  setStatus('guest-status', 'Connecting…', 'info');
  document.getElementById('connect-btn').disabled = true;

  peer = p2p.join(ID_PREFIX, code, {
    onError: msg => {
      setStatus('guest-status', msg, 'error');
      document.getElementById('connect-btn').disabled = false;
      peer = null;
    },
    onConnect: conn => {
      hostConn = conn;

      hostConn.on('data', msg => {
        if (msg.type === 'done') {
          remaining = 0; running = false; startedAt = null;
          renderTimer();
          document.getElementById('timer-done-msg').style.display = 'block';
          playBeep();
          return;
        }
        if (msg.type !== 'state') return;

        totalSeconds = msg.totalSeconds;
        remaining = msg.remaining;
        running = msg.running;
        startedAt = msg.startedAt;

        if (document.getElementById('step-join').hidden === false) {
          document.getElementById('step-join').hidden = true;
          document.getElementById('step-timer').hidden = false;
          document.getElementById('timer-guest-status').hidden = false;
        }
        renderTimer();
      });

      hostConn.on('close', () => {
        running = false; startedAt = null;
        const el = document.getElementById('timer-guest-status');
        el.textContent = 'Host disconnected — timer paused.';
        el.className = 'status error';
        el.hidden = false;
      });

      hostConn.on('error', err => {
        setStatus('guest-status', p2p.message(err), 'error');
        document.getElementById('connect-btn').disabled = false;
      });
    },
  });
}

// --- Duration selection ---

document.querySelectorAll('.preset-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    document.getElementById('custom-min').value = '';
    totalSeconds = parseInt(btn.dataset.min) * 60;
    remaining = totalSeconds;
  });
});

document.getElementById('custom-min').addEventListener('input', ev => {
  const v = parseInt(ev.target.value);
  if (v > 0) {
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('selected'));
    totalSeconds = v * 60;
    remaining = totalSeconds;
  }
});

// --- Events ---

document.getElementById('start-host-btn').addEventListener('click', startHost);
document.getElementById('start-guest-btn').addEventListener('click', () => {
  document.getElementById('step-setup').hidden = true;
  document.getElementById('step-join').hidden = false;
  document.getElementById('join-code').focus();
});

document.getElementById('connect-btn').addEventListener('click', startGuest);
document.getElementById('join-code').addEventListener('keydown', ev => {
  if (ev.key === 'Enter') startGuest();
  requestAnimationFrame(() => { ev.target.value = ev.target.value.toUpperCase(); });
});

document.getElementById('start-btn').addEventListener('click', timerStart);
document.getElementById('reset-btn').addEventListener('click', timerReset);

document.getElementById('copy-code-btn').addEventListener('click', async () => {
  if (!(await nst.copy(document.getElementById('host-code').textContent))) return;
  const btn = document.getElementById('copy-code-btn');
  btn.textContent = '✓ Copied';
  setTimeout(() => btn.textContent = '📋 Copy code', 1800);
});

document.getElementById('copy-url-btn').addEventListener('click', async () => {
  const code = document.getElementById('host-code').textContent;
  if (!(await nst.copy(p2p.inviteUrl(code)))) return;
  const btn = document.getElementById('copy-url-btn');
  btn.textContent = '✓ Copied';
  setTimeout(() => btn.textContent = '🔗 Copy link', 1800);
});

// Invite link: shared-timer/#ABC123 pre-fills and shows join panel
const linkCode = p2p.linkCode();
if (linkCode) {
  document.getElementById('join-code').value = linkCode;
  document.getElementById('step-setup').hidden = true;
  document.getElementById('step-join').hidden = false;
}
