const ACCESS = "joyband.access";
const REFRESH = "joyband.refresh";
const USER = "joyband.user";

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function write(key, value) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || body?.detail || `Xatolik (${status})`);
    this.status = status;
    this.code = body?.error?.code || "";
    this.details = body?.error?.details || null;
  }
}

let refreshing = null;

async function refreshAccess() {
  const refresh = read(REFRESH);
  if (!refresh) return false;
  if (!refreshing) {
    refreshing = fetch("/api/auth/refresh/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    })
      .then(async (r) => {
        if (!r.ok) return false;
        const data = await r.json();
        write(ACCESS, data.access);
        if (data.refresh) write(REFRESH, data.refresh);
        return true;
      })
      .catch(() => false)
      .finally(() => setTimeout(() => (refreshing = null), 0));
  }
  return refreshing;
}

export async function request(path, { method = "GET", params, body, retry = true } = {}) {
  const url = new URL("/api" + path, window.location.origin);
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
  });
  const headers = { Accept: "application/json" };
  const token = read(ACCESS);
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, { error: { message: "Internet aloqasi yo'q. Qaytadan urinib ko'ring." } });
  }
  if (response.status === 401 && token && retry) {
    if (await refreshAccess()) return request(path, { method, params, body, retry: false });
    logoutLocal();
  }
  if (response.status === 204) return null;
  let data = null;
  try { data = await response.json(); } catch {}
  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}

export function api(path, params = {}) {
  return request(path, { params });
}

export const session = {
  user() {
    try { return JSON.parse(read(USER) || "null"); } catch { return null; }
  },
  isAuthenticated: () => Boolean(read(ACCESS)),
  setUser: (user) => write(USER, user ? JSON.stringify(user) : null),
  refresh: () => read(REFRESH),
};

export function logoutLocal() {
  [ACCESS, REFRESH, USER].forEach((k) => write(k, null));
}

export async function logout() {
  const refresh = read(REFRESH);
  if (refresh) {
    try { await request("/auth/logout/", { method: "POST", body: { refresh } }); } catch {}
  }
  logoutLocal();
  window.location.href = "/";
}

export function requireLogin() {
  if (session.isAuthenticated()) return true;
  const next = window.location.pathname + window.location.search;
  window.location.href = "/kirish/?next=" + encodeURIComponent(next);
  return false;
}

export function toast(text, kind) {
  if (window.joyToast) window.joyToast(text, kind);
}

export function fail(error) {
  if (error?.status === 401) {
    requireLogin();
    return;
  }
  toast(error?.message || "Xatolik yuz berdi.", "error");
}

export const byF = (id, root = document) => root.querySelector(`[data-f="${id}"]`);
export const allF = (id, root = document) => Array.from(root.querySelectorAll(`[data-f="${id}"]`));

export function setF(id, value, root = document) {
  allF(id, root).forEach((node) => (node.textContent = value ?? ""));
}

export function onClick(node, handler) {
  if (!node) return node;
  node.style.cursor = "pointer";
  node.setAttribute("role", "button");
  node.tabIndex = 0;
  node.addEventListener("click", (event) => {
    event.preventDefault();
    handler(event);
  });
  node.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handler(event);
    }
  });
  return node;
}

export function buttonOf(node) {
  return node?.closest('[data-n="Button"]') || node;
}

export function toInput(node, { value = "", placeholder, type = "text", multiline = false, name, maxlength, inputmode } = {}) {
  if (!node) return null;
  const style = node.getAttribute("style") || "";
  const input = document.createElement(multiline ? "textarea" : "input");
  if (!multiline) input.type = type;
  input.setAttribute("style", style);
  input.dataset.f = node.dataset.f || "";
  input.placeholder = placeholder ?? node.textContent;
  input.value = value;
  if (name) input.name = name;
  if (maxlength) input.maxLength = maxlength;
  if (inputmode) input.inputMode = inputmode;
  Object.assign(input.style, {
    border: "0", outline: "0", background: "transparent", padding: "0", margin: "0",
    width: "100%", minWidth: "0", flex: "1 1 auto", whiteSpace: "normal", resize: "none",
  });
  if (multiline) input.rows = 3;
  input.classList.add("joy-input");
  node.replaceWith(input);
  return input;
}

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const WEEKDAYS = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];

export function parseDate(value) {
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function isoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function humanDate(value, { weekday = true } = {}) {
  const d = value instanceof Date ? value : parseDate(value);
  const text = `${d.getDate()}-${MONTHS[d.getMonth()]}`;
  if (!weekday) return text;
  const now = new Date();
  const diff = Math.round((parseDate(isoDate(d)) - parseDate(isoDate(now))) / 86400000);
  if (diff === 0) return `Bugun, ${text}`;
  if (diff === 1) return `Ertaga, ${text}`;
  return `${WEEKDAYS[d.getDay()]}, ${text}`;
}

export function monthTitle(date) {
  const name = MONTHS[date.getMonth()];
  return `${name[0].toUpperCase()}${name.slice(1)} ${date.getFullYear()}`;
}

export function initials(name) {
  return (name || "?").split(" ").filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
}

export function mapLink(business) {
  const links = business?.business_map_links || business?.map_links || {};
  if (links.custom) return links.custom;
  if (links.google) return links.google;
  if (links.yandex) return links.yandex;
  const q = [business?.business_address || business?.address, business?.business_district || business?.district, business?.region_display || "O'zbekiston"].filter(Boolean).join(", ");
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
}

export function formatPhone(value) {
  const digits = String(value || "").replace(/\D/g, "").replace(/^998/, "").slice(0, 9);
  const parts = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)].filter(Boolean);
  return parts.join(" ");
}

export function fullPhone(value) {
  const digits = String(value || "").replace(/\D/g, "").replace(/^998/, "");
  return digits.length === 9 ? "+998" + digits : "";
}

export function byName(root, name) {
  return root.querySelector(`[data-n="${name}"]`);
}

export function allByName(root, name) {
  return Array.from(root.querySelectorAll(`[data-n="${name}"]`));
}

export function setText(root, name, value) {
  const node = byName(root, name);
  if (node) node.textContent = value ?? "";
  return node;
}

export function setPhoto(node, url) {
  if (!node) return;
  if (!url) {
    node.style.background = "#EDE6DA url('/static/images/joyband-app-icon.svg') center/56px no-repeat";
    return;
  }
  node.style.background = `url('${url}') center/cover no-repeat`;
}

export function money(value) {
  const number = Math.round(Number(value) || 0);
  return number.toLocaleString("ru-RU").replace(/,/g, " ") + " so'm";
}

export function slotTimes(slots, date, count = 4) {
  const now = new Date();
  const isToday = date === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const earliest = isToday ? now.getHours() * 60 + now.getMinutes() + 30 : 0;
  const toMin = (t) => {
    const [h, m] = String(t || "0:0").split(":").map(Number);
    return h * 60 + m;
  };
  const times = new Set();
  slots.filter((s) => !s.is_booked).forEach((s) => {
    const start = toMin(s.start_time);
    let end = toMin(s.end_time);
    if (end <= start) end = 24 * 60;
    const prime = Math.max(start, 18 * 60, Math.ceil(earliest / 30) * 30);
    const from = prime + 60 <= end ? prime : Math.max(start, Math.ceil(earliest / 30) * 30);
    for (let m = from; m + 60 <= end; m += 30) times.add(m);
  });
  return [...times].sort((a, b) => a - b).slice(0, count).map((m) => ({ start_time: `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}` }));
}

export function uniqueTimes(slots) {
  const seen = new Set();
  return slots.filter((slot) => {
    const key = (slot.start_time || "").slice(0, 5);
    if (slot.is_booked || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function hhmm(value) {
  return (value || "").slice(0, 5);
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function asLink(node, href) {
  if (!node) return node;
  const link = document.createElement("a");
  for (const attr of node.attributes) link.setAttribute(attr.name, attr.value);
  link.href = href;
  while (node.firstChild) link.appendChild(node.firstChild);
  node.replaceWith(link);
  return link;
}

export function fillList(prototypes, items, render) {
  if (!prototypes.length || !items.length) return;
  const parent = prototypes[0].parentElement;
  const template = prototypes[0].cloneNode(true);
  prototypes.forEach((node) => node.remove());
  items.forEach((item, index) => {
    const card = template.cloneNode(true);
    parent.appendChild(card);
    render(card, item, index);
  });
}

export async function fillVenueCard(card, business) {
  setText(card, "title", business.name);
  setText(card, "rating", Number(business.rating_avg || 0).toFixed(1));
  const parts = [business.cuisine_display || business.business_type_display, business.district];
  if (business.min_day_price) parts.push("~" + money(business.min_day_price));
  setText(card, "meta", parts.filter(Boolean).join(" · "));
  setPhoto(byName(card, "photo"), business.cover_photo);
  const link = asLink(card, `/biznes/${business.id}/`);
  const slots = allByName(link, "slot-label");
  const availRow = byName(link, "availRow");
  try {
    const data = await api(`/businesses/${business.id}/availability/`, { date: today(), page_size: 50 });
    const free = slotTimes(data.results || [], today(), slots.length);
    setText(link, "avail", free.length ? "Bugun bo'sh vaqtlar bor" : "Bugun bo'sh vaqt yo'q");
    slots.forEach((label, i) => {
      const box = label.parentElement;
      if (free[i]) label.textContent = hhmm(free[i].start_time);
      else box.style.visibility = "hidden";
    });
    if (!free.length && availRow) availRow.style.opacity = "0.6";
  } catch {
    slots.forEach((label) => (label.parentElement.style.visibility = "hidden"));
  }
  return link;
}

export function modal(title, { html = "", node = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "joy-modal";
  wrap.innerHTML = `<div class="joy-modal-box" role="dialog" aria-modal="true"><button class="joy-modal-close" aria-label="Yopish">×</button><h3></h3><div class="joy-modal-body"></div></div>`;
  wrap.querySelector("h3").textContent = title;
  const body = wrap.querySelector(".joy-modal-body");
  if (node) body.appendChild(node);
  else body.innerHTML = html;
  const close = () => {
    wrap.remove();
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (e) => e.key === "Escape" && close();
  wrap.addEventListener("click", (e) => e.target === wrap && close());
  wrap.querySelector(".joy-modal-close").addEventListener("click", close);
  document.addEventListener("keydown", onKey);
  document.body.appendChild(wrap);
  return { wrap, body, close };
}

export function ask(title, { value = "", placeholder = "", type = "text", inputmode, hint = "", ok = "Saqlash" } = {}) {
  return new Promise((resolve) => {
    const form = document.createElement("form");
    form.innerHTML = `${hint ? `<p style="margin:0 0 6px;color:#665E55">${escapeHtml(hint)}</p>` : ""}<input><div class="joy-modal-actions"><button type="button" class="joy-btn joy-btn-ghost">Bekor qilish</button><button type="submit" class="joy-btn"></button></div>`;
    const input = form.querySelector("input");
    input.type = type;
    input.value = value;
    input.placeholder = placeholder;
    if (inputmode) input.inputMode = inputmode;
    form.querySelector('[type="submit"]').textContent = ok;
    let result = null;
    const box = modal(title, { node: form });
    const finish = () => resolve(result);
    new MutationObserver((_, obs) => {
      if (!box.wrap.isConnected) {
        obs.disconnect();
        finish();
      }
    }).observe(document.body, { childList: true });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      result = input.value;
      box.close();
    });
    form.querySelector(".joy-btn-ghost").addEventListener("click", () => box.close());
    setTimeout(() => {
      input.focus();
      input.select();
    }, 30);
  });
}

export function confirmBox(title, text = "", { ok = "Ha", cancel = "Yo'q", danger = false } = {}) {
  return new Promise((resolve) => {
    const node = document.createElement("div");
    node.innerHTML = `<p style="margin:0 0 18px;white-space:pre-line;font-size:17px;line-height:24px"></p><div class="joy-modal-actions"><button type="button" class="joy-btn joy-btn-ghost"></button><button type="button" class="joy-btn"></button></div>`;
    node.querySelector("p").textContent = text;
    const [no, yes] = node.querySelectorAll("button");
    no.textContent = cancel;
    yes.textContent = ok;
    if (danger) Object.assign(yes.style, { background: "#A8453D", borderColor: "#A8453D" });
    let result = false;
    const box = modal(title, { node });
    new MutationObserver((_, obs) => {
      if (!box.wrap.isConnected) {
        obs.disconnect();
        resolve(result);
      }
    }).observe(document.body, { childList: true });
    no.addEventListener("click", () => box.close());
    yes.addEventListener("click", () => {
      result = true;
      box.close();
    });
    setTimeout(() => yes.focus(), 30);
  });
}

export function shareLink(url, title) {
  const node = document.createElement("div");
  node.innerHTML = `<input readonly><div class="joy-modal-actions"><a class="joy-btn joy-btn-ghost" target="_blank" rel="noopener">Telegram</a><button type="button" class="joy-btn">Nusxalash</button></div>`;
  const input = node.querySelector("input");
  input.value = url;
  node.querySelector("a").href = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title || "")}`;
  node.querySelector("button").addEventListener("click", async () => {
    input.select();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      document.execCommand("copy");
    }
    toast("Havola nusxalandi.");
  });
  modal("Ulashish", { node });
  setTimeout(() => input.select(), 30);
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export async function busy(node, task) {
  node?.classList.add("joy-busy");
  try {
    return await task();
  } finally {
    node?.classList.remove("joy-busy");
  }
}

export function pickStyle(node) {
  return node ? node.getAttribute("style") || "" : "";
}

export function swapStyles(selected, nodes, onStyle, offStyle) {
  nodes.forEach((node) => {
    const target = node === selected ? onStyle : offStyle;
    if (!target) return;
    node.setAttribute("style", target.box);
    const label = node.querySelector("[data-f]");
    if (label && target.text) label.setAttribute("style", target.text);
    node.style.cursor = "pointer";
  });
}

export function styleOf(box) {
  const label = box?.querySelector("[data-f]");
  return box ? { box: box.getAttribute("style") || "", text: label ? label.getAttribute("style") || "" : "" } : null;
}

export const REGIONS = [["toshkent_sh", "Toshkent shahri"], ["toshkent_v", "Toshkent viloyati"], ["andijon", "Andijon"], ["buxoro", "Buxoro"], ["fargona", "Farg'ona"], ["jizzax", "Jizzax"], ["xorazm", "Xorazm"], ["namangan", "Namangan"], ["navoiy", "Navoiy"], ["qashqadaryo", "Qashqadaryo"], ["qoraqalpogiston", "Qoraqalpog'iston"], ["samarqand", "Samarqand"], ["sirdaryo", "Sirdaryo"], ["surxondaryo", "Surxondaryo"]];
export const regionName = (code) => (REGIONS.find(([v]) => v === code) || [, ""])[1];
export const DISTRICTS = ["Bektemir", "Chilonzor", "Mirobod", "Mirzo Ulug'bek", "Olmazor", "Sergeli", "Shayxontohur", "Uchtepa", "Yakkasaroy", "Yangihayot", "Yashnobod", "Yunusobod"];
export const CUISINES = [["milliy", "Milliy taomlar"], ["yevropa", "Yevropa oshxonasi"], ["fusion", "Fusion"], ["sharqona", "Sharqona"], ["fastfood", "Fast food"], ["boshqa", "Boshqa"]];

let openMenu = null;

export function choose(anchor, options, onPick, { selected } = {}) {
  if (openMenu) openMenu.remove();
  const rect = anchor.getBoundingClientRect();
  const menu = document.createElement("div");
  menu.className = "joy-menu";
  menu.setAttribute("role", "listbox");
  options.forEach(([value, label]) => {
    const item = document.createElement("div");
    item.className = "joy-menu-item" + (String(value) === String(selected) ? " on" : "");
    item.textContent = label;
    item.setAttribute("role", "option");
    item.addEventListener("click", (event) => {
      event.stopPropagation();
      menu.remove();
      openMenu = null;
      onPick(value, label);
    });
    menu.appendChild(item);
  });
  document.body.appendChild(menu);
  const top = rect.bottom + window.scrollY + 6;
  const left = Math.min(rect.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - menu.offsetWidth - 8);
  menu.style.top = `${top}px`;
  menu.style.left = `${Math.max(8, left)}px`;
  menu.style.minWidth = `${Math.max(rect.width, 180)}px`;
  openMenu = menu;
  setTimeout(() => {
    const close = (event) => {
      if (menu.contains(event.target)) return;
      menu.remove();
      if (openMenu === menu) openMenu = null;
      document.removeEventListener("click", close, true);
    };
    document.addEventListener("click", close, true);
  });
  return menu;
}

export function dayOptions(count = 30) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    out.push([isoDate(d), humanDate(d)]);
  }
  return out;
}

export function timeOptions(from = 8, to = 23) {
  const out = [];
  for (let h = from; h <= to; h++) {
    for (const m of [0, 30]) out.push([`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`, `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`]);
  }
  return out;
}

export function guestOptions(max = 20) {
  return Array.from({ length: max }, (_, i) => [i + 1, `${i + 1} kishi`]);
}
