import { logout, onClick, session, toast } from "./data.js";

const CONTACTS = [
  [/^Telegram:\s*@(\w+)/, (m) => `https://t.me/${m[1]}`],
  [/^@(\w+)$/, (m) => `https://t.me/${m[1]}`],
  [/^[\w.+-]+@[\w-]+\.[\w.]+$/, (m) => `mailto:${m[0]}`],
  [/^\+998[\d ]+$/, (m) => `tel:${m[0].replace(/\s/g, "")}`],
];

function leaves(root) {
  return Array.from(root.querySelectorAll("[data-f]")).filter((node) => !node.firstElementChild && node.textContent.trim());
}

function linkify(node, href, external) {
  if (node.closest("a")) {
    node.closest("a").href = href;
    return;
  }
  const link = document.createElement("a");
  link.href = href;
  if (external) {
    link.target = "_blank";
    link.rel = "noopener";
  }
  link.setAttribute("style", node.getAttribute("style") || "");
  link.dataset.f = node.dataset.f;
  link.textContent = node.textContent;
  node.replaceWith(link);
}

function wireContacts() {
  document.querySelectorAll('[data-n="Footer"], [data-n="Header"]').forEach((block) => {
    leaves(block).forEach((node) => {
      const text = node.textContent.trim();
      for (const [pattern, build] of CONTACTS) {
        const match = text.match(pattern);
        if (match) {
          linkify(node, build(match), pattern.source.includes("Telegram") || text.startsWith("@"));
          return;
        }
      }
      if (/Maxfiylik siyosati/.test(text) && /Foydalanish shartlari/.test(text)) {
        const style = node.getAttribute("style") || "";
        const wrap = document.createElement("div");
        wrap.setAttribute("style", style);
        wrap.style.whiteSpace = "pre";
        wrap.dataset.f = node.dataset.f;
        const a = document.createElement("a");
        a.href = "/maxfiylik/";
        a.textContent = "Maxfiylik siyosati";
        const b = document.createElement("a");
        b.href = "/shartlar/";
        b.textContent = "Foydalanish shartlari";
        wrap.append(a, document.createTextNode("    "), b);
        node.replaceWith(wrap);
      }
    });
  });
  document.querySelectorAll("[data-f]").forEach((node) => {
    if (node.firstElementChild || node.closest("a")) return;
    const text = node.textContent.trim();
    if (/^[\w.+-]+@gmail\.com$/.test(text)) linkify(node, `mailto:${text}`);
    else if (/^@\w+$/.test(text) && !node.closest('[data-n="Footer"]')) linkify(node, `https://t.me/${text.slice(1)}`, true);
  });
}

function wireLanguage() {
  document.querySelectorAll('[data-n="Header"] [data-f]').forEach((node) => {
    if (node.firstElementChild || node.textContent.trim() !== "O'zbekcha") return;
    const box = node.parentElement?.dataset.n === "lang" ? node.parentElement : node;
    onClick(box, () => toast("Hozircha sayt o'zbek tilida. Rus va ingliz tillari tez orada qo'shiladi."));
  });
}

function wireUser() {
  const user = session.user();
  if (!user || !session.isAuthenticated()) return;
  const name = (user.full_name || user.username || "").split(" ")[0] || "Profil";
  document.querySelectorAll('[data-n="Header"] a[href="/kirish/"]').forEach((link) => {
    link.href = user.is_staff ? "/boshqaruv/" : user.business && user.business.is_approved !== false ? "/panel/" : "/bronlarim/";
    const label = link.querySelector('[data-n="label"]') || link;
    label.textContent = name;
    link.title = "Mening sahifam";
  });
  document.querySelectorAll('a[href="/kirish/"]:not([data-n="Button"])').forEach((link) => (link.href = "/bronlarim/"));
}

function wireLogout() {
  document.querySelectorAll("[data-f]").forEach((node) => {
    if (node.firstElementChild || node.textContent.trim() !== "Chiqish") return;
    const row = node.parentElement || node;
    onClick(row, () => logout());
  });
}

function wireMobileNav() {
  document.querySelectorAll(".frame-m [data-n]").forEach((node) => {
    const name = (node.dataset.n || "").toLowerCase();
    if (!/menu|burger|hamburger/.test(name) || node.closest("a")) return;
    onClick(node, () => {
      window.location.href = session.isAuthenticated() ? "/bronlarim/" : "/kirish/";
    });
  });
}

const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';

function themeButton(extraClass) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "joy-theme" + (extraClass ? " " + extraClass : "");
  const paint = () => {
    const dark = document.documentElement.classList.contains("joy-dark");
    button.innerHTML = dark ? SUN : MOON;
    button.title = dark ? "Kunduzgi ko'rinish" : "Tungi ko'rinish";
    button.setAttribute("aria-label", button.title);
  };
  button.addEventListener("click", () => {
    const dark = document.documentElement.classList.toggle("joy-dark");
    try {
      localStorage.setItem("joyband.theme", dark ? "dark" : "light");
    } catch {}
    document.querySelectorAll(".joy-theme").forEach((b) => b.dispatchEvent(new Event("joy-paint")));
  });
  button.addEventListener("joy-paint", paint);
  paint();
  return button;
}

function wireTheme() {
  let placed = false;
  document.querySelectorAll('.frame-d [data-n="Header"] [data-f]').forEach((node) => {
    if (placed || node.firstElementChild || node.textContent.trim() !== "O'zbekcha") return;
    const box = node.parentElement?.dataset.n === "lang" ? node.parentElement : node;
    box.parentElement.insertBefore(themeButton(), box);
    placed = true;
  });
  const mobileOnly = document.body.classList.contains("has-mobile");
  if (!placed || mobileOnly) {
    const floating = themeButton("joy-theme-float");
    if (placed) floating.classList.add("joy-theme-mobile");
    document.body.appendChild(floating);
  }
}

function activeNav() {
  const path = window.location.pathname;
  const q = new URLSearchParams(window.location.search);
  if (path.startsWith("/toyxonalar")) return "To'yxonalar";
  if (!path.startsWith("/restoranlar")) return null;
  if (["choyxona", "kafe"].includes(q.get("tur"))) return "Kafe va choyxona";
  if (q.get("tartib") === "reyting") return "Aksiyalar";
  return "Restoranlar";
}

function wireNav() {
  const want = activeNav();
  if (!want) return;
  document.querySelectorAll('[data-n="Header"]').forEach((header) => {
    const links = Array.from(header.querySelectorAll('[data-n^="nav/"]'));
    const on = links.find((a) => /font-weight:\s*700/.test(a.getAttribute("style") || ""));
    const off = links.find((a) => a !== on);
    if (!on || !off) return;
    const onStyle = on.getAttribute("style");
    const offStyle = off.getAttribute("style");
    links.forEach((a) => a.setAttribute("style", a.dataset.n === "nav/" + want ? onStyle : offStyle));
  });
}

wireTheme();
wireNav();
wireContacts();
wireLanguage();
wireUser();
wireLogout();
wireMobileNav();
