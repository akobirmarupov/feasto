import { storage } from "../../js/core/storage.js";
import { auth } from "../../js/core/auth.js";

const ERRORS = {
  cancelled: "Kirish bekor qilindi.",
  blocked: "Hisobingiz bloklangan. Administrator bilan bog'laning.",
  state: "Xavfsizlik tekshiruvi o'tmadi. Sahifani yangilab, qaytadan urining.",
  nocode: "Google javobi to'liq kelmadi. Qaytadan urinib ko'ring.",
  google: "Google bilan bog'lanib bo'lmadi. Qaytadan urinib ko'ring.",
};

const query = new URLSearchParams(window.location.search);
const hash = new URLSearchParams(window.location.hash.slice(1));

async function finishGoogle() {
  const access = hash.get("access");
  const refresh = hash.get("refresh");
  if (!access || !refresh) return false;
  history.replaceState({}, "", window.location.pathname);
  storage.setSession({ access, refresh, user: null });
  try {
    const user = await auth.refreshUser();
    const name = (user.full_name || "").split(" ")[0];
    window.joyToast(`Xush kelibsiz${name ? ", " + name : ""}!`);
    const next = hash.get("next");
    setTimeout(() => {
      window.location.href = next && next !== "/" ? next : "/";
    }, 700);
  } catch {
    storage.clear();
    window.joyToast("Kirish yakunlanmadi. Qaytadan urinib ko'ring.", "error");
  }
  return true;
}

function showGoogleError() {
  const code = query.get("google_error");
  if (!code) return;
  window.joyToast(ERRORS[code] || "Kirishda xatolik yuz berdi.", "error");
  query.delete("google_error");
  const rest = query.toString();
  history.replaceState({}, "", window.location.pathname + (rest ? "?" + rest : ""));
}

function wireButtons() {
  const next = query.get("next");
  document.querySelectorAll('[data-bind="google"]').forEach((link) => {
    link.href = "/api/auth/google/start/" + (next ? "?next=" + encodeURIComponent(next) : "");
  });
  document.querySelectorAll('[data-bind="phone-continue"]').forEach((label) => {
    const button = label.closest('[data-n="Button"]') || label;
    button.style.cursor = "pointer";
    button.addEventListener("click", () => {
      window.joyToast("SMS orqali kirish tez orada ishga tushadi. Hozircha Google orqali kiring.");
    });
  });
}

if (!(await finishGoogle())) {
  showGoogleError();
  wireButtons();
}
