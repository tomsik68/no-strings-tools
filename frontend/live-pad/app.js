const ID_PREFIX = 'NOSTRINGS-PAD-';

if (!p2p.available()) {
  document.body.insertAdjacentHTML('afterbegin',
    '<p class="w3-panel w3-pale-red w3-border w3-round" style="max-width:520px;margin:16px auto">PeerJS failed to load — this app needs a network connection to start.</p>');
}

let peer = null;
let isHost = false;
const guests = new Map();
let hostConn = null;

function setStatus(id, msg, type = 'info') {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.className = 'status ' + type;
  el.hidden = false;
}

const pad = document.getElementById('pad');

function setPad(content) {
  const start = pad.selectionStart;
  const end = pad.selectionEnd;
  pad.value = content;
  pad.setSelectionRange(start, end);
}

function broadcast(msg, exceptPeer = null) {
  for (const [id, conn] of guests) {
    if (id !== exceptPeer && conn.open) conn.send(msg);
  }
}

pad.addEventListener('input', () => {
  const msg = { type: 'text', content: pad.value };
  if (isHost) {
    broadcast(msg);
  } else if (hostConn?.open) {
    hostConn.send(msg);
  }
});

// --- Host ---

function startHost() {
  document.getElementById('step-init').hidden = true;
  document.getElementById('step-host').hidden = false;
  document.getElementById('pad-section').hidden = false;
  pad.focus();
  isHost = true;

  peer = p2p.host(ID_PREFIX, {
    onCode: code => { document.getElementById('host-code').textContent = code; },
    onReady: () => setStatus('host-status', 'Waiting for the other device…', 'info'),
    onError: msg => setStatus('host-status', msg, 'error'),
    onConnection: hostConnection,
  });
}

function hostConnection(conn) {
  guests.set(conn.peer, conn);

  conn.on('open', () => {
    conn.send({ type: 'state', content: pad.value });
    const n = guests.size;
    setStatus('host-status', `${n} device${n > 1 ? 's' : ''} connected`, 'success');
  });

  conn.on('data', msg => {
    if (msg.type !== 'text') return;
    setPad(msg.content);
    broadcast(msg, conn.peer);
  });

  conn.on('close', () => {
    guests.delete(conn.peer);
    const n = guests.size;
    setStatus('host-status', n ? `${n} device${n > 1 ? 's' : ''} connected` : 'Waiting for the other device…', n ? 'success' : 'info');
  });

  conn.on('error', () => guests.delete(conn.peer));
}

// --- Guest ---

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
        if (msg.type !== 'state' && msg.type !== 'text') return;
        setPad(msg.content);
        if (msg.type === 'state') {
          document.getElementById('step-join').hidden = true;
          document.getElementById('pad-section').hidden = false;
          setStatus('pad-status', 'Connected', 'success');
          pad.focus();
        }
      });

      hostConn.on('close', () => {
        setStatus('pad-status', 'Connection closed — host left. Your text is still here.', 'error');
        pad.readOnly = true;
      });

      hostConn.on('error', err => {
        setStatus('guest-status', p2p.message(err), 'error');
        document.getElementById('connect-btn').disabled = false;
      });
    },
  });
}

// --- Events ---

document.getElementById('start-host-btn').addEventListener('click', startHost);
document.getElementById('start-guest-btn').addEventListener('click', () => {
  document.getElementById('step-init').hidden = true;
  document.getElementById('step-join').hidden = false;
  document.getElementById('join-code').focus();
});

document.getElementById('connect-btn').addEventListener('click', startGuest);
document.getElementById('join-code').addEventListener('keydown', ev => {
  if (ev.key === 'Enter') startGuest();
  requestAnimationFrame(() => { ev.target.value = ev.target.value.toUpperCase(); });
});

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

// Invite link: live-pad/#ABC123 pre-fills and shows join panel
const linkCode = p2p.linkCode();
if (linkCode) {
  document.getElementById('join-code').value = linkCode;
  document.getElementById('step-init').hidden = true;
  document.getElementById('step-join').hidden = false;
}
