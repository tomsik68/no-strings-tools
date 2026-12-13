const KEY = 'bookmarks-home';
const $ = id => document.getElementById(id);
let items = JSON.parse(localStorage.getItem(KEY) || '[]'); // [{url, title, folder}]

const save = () => localStorage.setItem(KEY, JSON.stringify(items));
const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
const hue = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

function render() {
  const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean);
  const match = b => words.every(w => `${b.title} ${b.url} ${b.folder}`.toLowerCase().includes(w));
  const groups = new Map();
  items.forEach((b, i) => {
    if (!match(b)) return;
    const f = b.folder || 'Unsorted';
    if (!groups.has(f)) groups.set(f, []);
    groups.get(f).push(i);
  });

  const cols = $('cols');
  cols.replaceChildren();
  for (const [folder, idx] of groups) {
    const sec = document.createElement('section');
    sec.className = 'folder';
    const h = document.createElement('h2');
    h.textContent = `${folder} (${idx.length})`;
    const ul = document.createElement('ul');
    for (const i of idx) {
      const b = items[i], li = document.createElement('li');
      const ico = document.createElement('span');
      const name = host(b.url);
      ico.className = 'ico';
      ico.setAttribute('aria-hidden', 'true');
      ico.textContent = (name[0] || '?').toUpperCase();
      ico.style.background = `hsl(${hue(name)} 55% 38%)`;
      const a = document.createElement('a');
      a.href = b.url;
      a.textContent = b.title || name;
      a.title = b.url;
      const del = document.createElement('button');
      del.className = 'del';
      del.textContent = '✕';
      del.setAttribute('aria-label', `Delete ${a.textContent}`);
      del.onclick = () => { items.splice(i, 1); save(); render(); };
      li.append(ico, a, del);
      ul.append(li);
    }
    sec.append(h, ul);
    cols.append(sec);
  }

  $('msg').textContent = !items.length
    ? 'No bookmarks yet. Import your browser’s bookmarks file or add one.'
    : !groups.size ? 'No bookmarks match your search.' : '';
  $('folders').replaceChildren(...[...new Set(items.map(b => b.folder).filter(Boolean))]
    .map(f => Object.assign(document.createElement('option'), { value: f })));
}

// Parse the Netscape bookmark HTML format every browser exports.
function parseExport(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = [];
  const walk = (dl, path) => {
    for (const dt of dl.children) {
      if (dt.tagName !== 'DT') continue;
      const a = dt.querySelector(':scope > a');
      const h3 = dt.querySelector(':scope > h3');
      if (a && /^(https?|ftp|file):/i.test(a.href)) {
        out.push({ url: a.getAttribute('href'), title: a.textContent.trim(), folder: path.join(' / ') });
      } else if (h3) {
        const sub = dt.querySelector(':scope > dl') || (dt.nextElementSibling?.tagName === 'DL' ? dt.nextElementSibling : null);
        if (sub) walk(sub, [...path, h3.textContent.trim()]);
      }
    }
  };
  doc.querySelectorAll('body > dl, body > dl > p + dl').forEach(dl => walk(dl, []));
  if (!out.length) doc.querySelectorAll('dl').forEach(dl => { if (!dl.parentElement.closest('dl')) walk(dl, []); });
  return out;
}

$('imp').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  const list = parseExport(await file.text());
  e.target.value = '';
  if (!list.length) { $('msg').textContent = 'That file has no bookmarks — export them as HTML from your browser.'; return; }
  if (items.length && !confirm(`Replace your ${items.length} bookmarks with ${list.length} imported ones?`)) return;
  items = list;
  save();
  render();
};

$('add-btn').onclick = () => {
  const f = $('add-form');
  f.hidden = !f.hidden;
  $('add-btn').setAttribute('aria-expanded', String(!f.hidden));
  if (!f.hidden) $('f-url').focus();
};

$('add-form').onsubmit = e => {
  e.preventDefault();
  let url = $('f-url').value.trim();
  if (!/^[a-z]+:/i.test(url)) url = 'https://' + url;
  items.push({ url, title: $('f-title').value.trim(), folder: $('f-folder').value.trim() });
  save();
  e.target.reset();
  $('f-url').focus();
  render();
};

$('q').oninput = render;
$('q').onkeydown = e => {
  if (e.key === 'Enter') $('cols').querySelector('a')?.click();
  if (e.key === 'Escape') { $('q').value = ''; render(); }
};
document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); $('q').focus(); }
});

render();
