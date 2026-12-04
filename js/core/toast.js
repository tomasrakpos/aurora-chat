/* ============================================================
   آرورا — سیستم اعلان (Toast)
   ============================================================ */
import { icon } from "./icons.js";

let root = null;

function ensureRoot() {
  if (!root) {
    root = document.createElement("div");
    root.className = "toast-root";
    root.setAttribute("role", "status");
    root.setAttribute("aria-live", "polite");
    document.body.appendChild(root);
  }
  return root;
}

const ICONS = { success: "check-circle", error: "x", info: "bell" };

/**
 * نمایش اعلان
 * @param {string} msg متن
 * @param {"success"|"error"|"info"} type
 * @param {number} ms مدت نمایش
 */
export function toast(msg, type = "success", ms = 2800) {
  const r = ensureRoot();
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `${icon(ICONS[type] || "bell")}<span>${msg}</span>`;
  r.appendChild(el);

  const kill = () => {
    el.classList.add("leaving");
    setTimeout(() => el.remove(), 260);
  };
  const timer = setTimeout(kill, ms);
  el.addEventListener("click", () => {
    clearTimeout(timer);
    kill();
  });

  // حداکثر ۳ توست همزمان
  while (r.children.length > 3) r.firstChild.remove();
}