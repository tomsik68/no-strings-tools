let moods = nst.store('mood-tracker', {}).get();

function save() { nst.store('mood-tracker').set(moods); }
function escAttr(t) {
  return String(t ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const MOODS = [
  { emoji: '😢', label: 'Rough', color: '#ef5350' },
  { emoji: '😕', label: 'Low',   color: '#ffa726' },
  { emoji: '😐', label: 'Okay',  color: '#fdd835' },
  { emoji: '🙂', label: 'Good',  color: '#66bb6a' },
  { emoji: '😄', label: 'Great', color: '#43a047' },
];

const moodBtns = [...document.querySelectorAll('.mood-btn')];

function render() {
  const today = nst.today();
  const entry = moods[today];
  const selected = entry ? entry.mood : null;

  document.getElementById('date-label').textContent =
    new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  moodBtns.forEach((btn, i) => {
    const active = i + 1 === selected;
    btn.classList.toggle('selected', active);
    btn.style.borderColor = active ? MOODS[i].color : 'light-dark(#eee, var(--rule))';
    btn.style.background = active ? MOODS[i].color + '22' : '';
  });

  const noteWrap = document.getElementById('note-wrap');
  const noteEl = document.getElementById('mood-note');
  noteWrap.hidden = selected === null;
  if (entry && document.activeElement !== noteEl) noteEl.value = entry.note || '';

  const history = document.getElementById('mood-history');
  const days = Array.from({ length: 30 }, (_, i) => {
    return nst.addDays(nst.today(), -(29 - i));
  });
  history.innerHTML = days.map(date => {
    const m = moods[date];
    const bg = m ? MOODS[m.mood - 1].color : 'light-dark(#e8e8e8, var(--soft))';
    const tip = m ? `${date}: ${MOODS[m.mood - 1].label}${m.note ? ' — ' + m.note : ''}` : date;
    const cls = date === today ? ' today' : '';
    return `<div class="mood-dot${cls}" style="background:${bg}" title="${escAttr(tip)}"></div>`;
  }).join('');
}

moodBtns.forEach((btn, i) => {
  btn.addEventListener('click', () => {
    const today = nst.today();
    const note = moods[today]?.note || '';
    moods[today] = { mood: i + 1, note };
    save(); render();
  });
});

document.getElementById('mood-note').addEventListener('input', e => {
  const today = nst.today();
  if (moods[today]) { moods[today].note = e.target.value; save(); }
});

render();
