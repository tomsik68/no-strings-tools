// Internally: speed in km/h, distance in km, time in hours. Select values are factors to km(/h).
const $ = (id) => document.getElementById(id);
const fields = { speed: $("speed"), distance: $("distance"), time: $("time") };
const speedUnit = $("speedUnit"), distanceUnit = $("distanceUnit");
const KEY = "speed-distance-time:system";

// Most recently user-edited fields, newest last. The field not among the last two gets calculated.
let order = [];
let target = null;

function num(s) {
  const v = Number(s.trim().replace(",", "."));
  return s.trim() && isFinite(v) && v > 0 ? v : null;
}

// "90" → minutes; "1:30" → h:mm; "1:30:15" → h:mm:ss; "1h 30m 15s". Returns hours.
function parseTime(s) {
  s = s.trim().toLowerCase().replace(",", ".");
  if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) return num(s) && Number(s) / 60;
  if (/^\d+:\d{1,2}(:\d{1,2}(\.\d+)?)?$/.test(s)) {
    const [h, m, sec = 0] = s.split(":").map(Number);
    const t = h + m / 60 + sec / 3600;
    return t > 0 ? t : null;
  }
  const m = s.match(/^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in)?)?\s*(?:(\d+(?:\.\d+)?)\s*s)?$/);
  if (!m || !(m[1] || m[2] || m[3])) return null;
  const t = (+m[1] || 0) + (+m[2] || 0) / 60 + (+m[3] || 0) / 3600;
  return t > 0 ? t : null;
}

function hms(hours) {
  const total = Math.round(hours * 3600);
  const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = total % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const round = (v) => String(+v.toPrecision(6));

function read(id) {
  const s = fields[id].value;
  if (id === "time") return parseTime(s);
  const v = num(s);
  return v && v * (id === "speed" ? +speedUnit.value : +distanceUnit.value);
}

function update() {
  $("msg").textContent = "";
  for (const f of Object.values(fields)) f.classList.remove("calc");
  const given = order.slice(-2);
  target = given.length === 2 ? Object.keys(fields).find((id) => !given.includes(id)) : null;

  const v = {};
  for (const id of given) {
    v[id] = read(id);
    if (v[id] == null) $("msg").textContent = `Please enter a positive ${id}${id === "time" ? " like 90, 1:30 or 1h 30m" : ""}.`;
  }
  if (target && given.every((id) => v[id] != null)) {
    if (target === "speed") v.speed = v.distance / v.time;
    if (target === "distance") v.distance = v.speed * v.time;
    if (target === "time") v.time = v.distance / v.speed;
    fields[target].value = target === "time" ? hms(v.time)
      : round(v[target] / (target === "speed" ? +speedUnit.value : +distanceUnit.value));
    fields[target].classList.add("calc");
  } else if (target) {
    fields[target].value = "";
  }

  const t = v.time ?? read("time");
  const d = v.distance ?? read("distance");
  const sp = v.speed ?? read("speed");
  $("minutes").textContent = t ? `Time: ${round(t * 60)} min (${hms(t)})` : "";
  const imperial = $("imperial").getAttribute("aria-pressed") === "true";
  const perUnit = imperial ? 1.609344 : 1;
  const paceH = sp ? perUnit / sp : d && t ? (t / d) * perUnit : null;
  $("pace").textContent = paceH ? `${hms(paceH).replace(/^0:/, "")} min/${imperial ? "mi" : "km"}` : "—";
}

for (const [id, el] of Object.entries(fields)) {
  el.addEventListener("input", () => {
    order = order.filter((x) => x !== id);
    if (el.value.trim()) order.push(id);
    update();
  });
}
speedUnit.addEventListener("change", update);
distanceUnit.addEventListener("change", update);

function setSystem(sys, save) {
  const imp = sys === "imperial";
  $("metric").setAttribute("aria-pressed", !imp);
  $("imperial").setAttribute("aria-pressed", imp);
  $("metric").classList.toggle("w3-blue", !imp);
  $("imperial").classList.toggle("w3-blue", imp);
  speedUnit.selectedIndex = imp ? 1 : 0;
  distanceUnit.selectedIndex = imp ? 2 : 0;
  if (save) localStorage.setItem(KEY, sys);
  update();
}
$("metric").addEventListener("click", () => setSystem("metric", true));
$("imperial").addEventListener("click", () => setSystem("imperial", true));

// Default from locale: countries that use miles on the road.
function localeSystem() {
  let region = "";
  try { region = new Intl.Locale(navigator.language).maximize().region || ""; } catch {}
  return ["US", "GB", "LR", "MM"].includes(region) ? "imperial" : "metric";
}

setSystem(localStorage.getItem(KEY) || localeSystem(), false);
fields.speed.focus();
