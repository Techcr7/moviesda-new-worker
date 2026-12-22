/* Moviesda casual content-copy deterrents.
   These are browser-side deterrents, not DRM; content can still be captured. */
(() => {
  "use strict";
  const editable = (el) => !!(el && el.closest && el.closest(
    'input, textarea, select, [contenteditable="true"], [data-allow-copy]'
  ));
  const block = (e) => {
    if (editable(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    return false;
  };
  document.addEventListener("contextmenu", block, true);
  document.addEventListener("copy", block, true);
  document.addEventListener("cut", block, true);
  document.addEventListener("dragstart", block, true);
  document.addEventListener("selectstart", block, true);
  document.addEventListener("keydown", (e) => {
    if (editable(e.target)) return;
    const key = (e.key || "").toLowerCase();
    if ((e.ctrlKey || e.metaKey) && ["c", "x", "insert"].includes(key)) block(e);
    if (e.shiftKey && key === "insert") block(e);
  }, true);
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("img").forEach(img => {
      img.setAttribute("draggable", "false");
      img.addEventListener("dragstart", block, true);
    });
  });
})();
