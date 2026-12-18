// No Strings Tools: day/night button. Load in <head> right after theme.css, so a saved
// choice applies before the first paint. Adds its own button; apps need no markup.
// Without a saved choice the page follows the device setting.
(() => {
  "use strict";
  const KEY = "nst-theme";
  const root = document.documentElement;
  const device = matchMedia("(prefers-color-scheme: dark)");
  const button = document.createElement("button");
  let choice = null; // "light", "dark" or null (follow the device)

  const isDark = () => (choice ? choice === "dark" : device.matches);

  function render() {
    if (choice) root.dataset.theme = choice;
    else delete root.dataset.theme;
    const label = isDark() ? "Switch to day theme" : "Switch to night theme";
    button.textContent = isDark() ? "☀\uFE0E" : "☾\uFE0E";
    button.title = label;
    button.setAttribute("aria-label", label);
  }

  function load() {
    try {
      const saved = localStorage.getItem(KEY);
      choice = saved === "light" || saved === "dark" ? saved : null;
    } catch { /* storage blocked: keep the choice for this page only */ }
    render();
  }

  button.type = "button";
  button.id = "nst-theme-btn";
  button.addEventListener("click", (e) => {
    e.stopPropagation(); // some apps react to a tap anywhere
    const next = isDark() ? "light" : "dark";
    // Picking what the device already uses means "follow the device" again.
    choice = (next === "dark") === device.matches ? null : next;
    try {
      if (choice) localStorage.setItem(KEY, choice);
      else localStorage.removeItem(KEY);
    } catch { /* storage blocked */ }
    render();
    if (e.detail) button.blur(); // after a mouse click, Space belongs to the app again
  });

  load();
  device.addEventListener("change", render);
  addEventListener("storage", load);  // changed in another tab
  addEventListener("pageshow", load); // returned with the Back button
  document.addEventListener("DOMContentLoaded", () => {
    const back = document.querySelector('body a[href="../"]');
    if (!back) (document.querySelector(".masthead, [role=main], main") || document.body).prepend(button);
    else if (getComputedStyle(back.parentElement).display.includes("flex")) back.parentElement.append(button);
    else back.after(button);
  });
})();
