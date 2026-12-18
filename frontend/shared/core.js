// No Strings Tools: shared helpers. Plain script (not a module) so it works from file:///.
// Load before app.js:  <script src="../shared/core.js"></script>
// Everything lives on one global: window.nst.
(() => {
  "use strict";

  // Escape text for safe use inside HTML (element content or quoted attributes).
  // null/undefined become "".
  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Short random id for list items. Not for security.
  function id() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }

  // Date as "YYYY-MM-DD" in the user's LOCAL time zone (toISOString would give UTC).
  function isoDate(d = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function today() {
    return isoDate(new Date());
  }

  // Parse "YYYY-MM-DD" as local midnight.
  function parseDate(s) {
    return new Date(s + "T00:00:00");
  }

  // "YYYY-MM-DD" -> e.g. "Mar 4, 2026". Pass Intl options to change the format.
  function fmtDate(s, options = { month: "short", day: "numeric", year: "numeric" }) {
    if (!s) return "";
    const d = parseDate(s);
    return isNaN(d) ? "" : d.toLocaleDateString(undefined, options);
  }

  // Whole days from a to b ("YYYY-MM-DD"). Positive when b is later. DST-safe.
  function daysBetween(a, b) {
    return Math.round((parseDate(b) - parseDate(a)) / 86400000);
  }

  // Add n days to "YYYY-MM-DD".
  function addDays(s, n) {
    const d = parseDate(s);
    d.setDate(d.getDate() + n);
    return isoDate(d);
  }

  // Add n months to "YYYY-MM-DD". Clamps to the month's last day (Jan 31 + 1 -> Feb 28).
  function addMonths(s, n) {
    const d = parseDate(s);
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return isoDate(d);
  }

  // 1536 -> "1.5 kB"
  function fmtSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} kB`;
    if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(1)} MB`;
    return `${(bytes / 1073741824).toFixed(2)} GB`;
  }

  // localStorage-backed value.
  //   const notes = nst.store("notes", []);
  //   notes.get()       -> saved value, or a fresh copy of the fallback
  //   notes.set(value)  -> returns false if storage is full or blocked
  //   notes.clear()
  // Corrupt JSON, or a value whose type differs from the fallback's (array vs object vs
  // number...), returns the fallback instead of crashing the app.
  function store(key, fallback) {
    const kind = (v) => (Array.isArray(v) ? "array" : v === null ? "null" : typeof v);
    const fresh = () => (fallback === undefined ? undefined : structuredClone(fallback));
    return {
      get() {
        let raw;
        try {
          raw = localStorage.getItem(key);
        } catch {
          return fresh();
        }
        if (raw === null) return fresh();
        try {
          const value = JSON.parse(raw);
          if (fallback !== undefined && fallback !== null && kind(value) !== kind(fallback)) {
            return fresh();
          }
          return value;
        } catch {
          return fresh();
        }
      },
      set(value) {
        try {
          localStorage.setItem(key, JSON.stringify(value));
          return true;
        } catch {
          return false;
        }
      },
      clear() {
        try {
          localStorage.removeItem(key);
        } catch {
          /* storage blocked: nothing to clear */
        }
      },
    };
  }

  // One-line error at the bottom of the screen, for failures with no place of their own in the app.
  let toast, toastTimer;
  function showToast(message) {
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "nst-toast";
      toast.setAttribute("role", "alert");
      toast.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;" +
        "box-sizing:border-box;width:max-content;max-width:calc(100% - 32px);padding:10px 16px;" +
        "border-radius:8px;background:#a4161a;color:#fff;font-weight:700";
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 5000);
  }

  // Copy text to the clipboard. Resolves true on success, false otherwise (never throws).
  // On failure it tells the user itself, so apps only handle success.
  // Falls back to execCommand where the Clipboard API is unavailable (some file:/// cases).
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      if (toast) toast.hidden = true;
      return true;
    } catch {
      const focused = document.activeElement;
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      ta.remove();
      focused?.focus({ preventScroll: true });
      if (!ok) showToast("Couldn't copy — select the text and copy it yourself");
      return ok;
    }
  }

  // Save data as a file. data: string, Blob, or anything JSON-serialisable.
  function download(filename, data, type) {
    let blob;
    if (data instanceof Blob) blob = data;
    else if (typeof data === "string") blob = new Blob([data], { type: type || "text/plain" });
    else blob = new Blob([JSON.stringify(data, null, 2)], { type: type || "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Show a one-line message in an element. kind: "ok" | "error" | "info".
  // Clears itself after ms milliseconds (0 = keep).
  function status(el, message, kind = "info", ms = 0) {
    el.textContent = message;
    el.dataset.status = kind;
    el.setAttribute("role", kind === "error" ? "alert" : "status");
    el.hidden = !message;
    clearTimeout(el._nstTimer);
    if (ms) el._nstTimer = setTimeout(() => status(el, ""), ms);
  }

  window.nst = Object.freeze({
    esc, id, isoDate, today, parseDate, fmtDate, daysBetween, addDays, addMonths,
    fmtSize, store, copy, download, status,
  });
})();
