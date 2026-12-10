import {
  buttonOf, byF, confirmBox, escapeHtml, fail, formatPhone, fullPhone, hhmm, humanDate, initials, isoDate, logout,
  mapLink, modal, money, onClick, request, requireLogin, session, setPhoto, toast,
} from "../data.js";
import { bookingCode, cancelReservation } from "../reservations.js";

const query = new URLSearchParams(window.location.search);
const state = { tab: ["kelgusi", "otgan", "bekor"].includes(query.get("bolim")) ? query.get("bolim") : "kelgusi", items: [], reviewed: new Set() };

const inCard = (card, id) => card.querySelector(`[data-f="${id}"]`);
const setIn = (card, id, value) => {
  const node = inCard(card, id);
  if (node) node.textContent = value;
  return node;
};

const TEMPLATES = {};

function capture() {
  const confirmed = byF("20:939");
  const pending = byF("20:976");
  const past = byF("20:1007");
  TEMPLATES.card = confirmed?.cloneNode(true);
  TEMPLATES.pendingBadge = pending ? { dot: inCard(pending, "20:980")?.getAttribute("style"), text: inCard(pending, "20:981")?.getAttribute("style"), box: inCard(pending, "20:981")?.parentElement?.getAttribute("style") } : null;
  TEMPLATES.past = past?.cloneNode(true);
  TEMPLATES.cardParent = confirmed?.parentElement;
  TEMPLATES.cardAnchor = pending?.nextSibling;
  TEMPLATES.pastParent = past?.parentElement;
  [confirmed, pending].forEach((n) => n?.remove());
  ["20:1007", "20:1020", "20:1033"].forEach((id) => byF(id)?.remove());
}

function upcoming(r) {
  if (!["pending", "confirmed"].includes(r.status)) return false;
  const end = new Date(`${r.date}T${hhmm(r.end_time || r.start_time) || "23:59"}`);
  return !r.date || end >= new Date();
}

function groups() {
  const items = state.items;
  return {
    kelgusi: items.filter(upcoming).sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`)),
    otgan: items.filter((r) => r.status === "completed" || (["pending", "confirmed"].includes(r.status) && !upcoming(r))),
    bekor: items.filter((r) => r.status === "cancelled"),
  };
}

function line(r) {
  return [humanDate(r.date), hhmm(r.start_time), `${r.guests_count} kishi`, r.room_name || r.hall_name].filter(Boolean).join(" · ");
}

async function cover(node, businessId) {
  cover.cache ||= {};
  cover.cache[businessId] ||= request(`/businesses/${businessId}/`).then((b) => b.cover_photo).catch(() => null);
  const url = await cover.cache[businessId];
  setPhoto(node, url);
}

function renderCard(r) {
  const card = TEMPLATES.card.cloneNode(true);
  cover(inCard(card, "20:940"), r.business);
  setIn(card, "20:944", r.status === "pending" ? "Tasdiq kutilmoqda" : r.status_display);
  if (r.status !== "confirmed" && TEMPLATES.pendingBadge) {
    const dot = inCard(card, "20:943");
    const text = inCard(card, "20:944");
    if (dot) dot.setAttribute("style", TEMPLATES.pendingBadge.dot);
    if (text) text.setAttribute("style", TEMPLATES.pendingBadge.text);
    if (text?.parentElement && TEMPLATES.pendingBadge.box) text.parentElement.setAttribute("style", TEMPLATES.pendingBadge.box);
  }
  if (r.status === "cancelled") {
    const text = inCard(card, "20:944");
    if (text) text.style.color = "#A8453D";
    const dot = inCard(card, "20:943");
    if (dot) dot.style.background = "#A8453D";
  }
  setIn(card, "20:945", r.business_name);
  setIn(card, "20:946", `${line(r)} · ${bookingCode(r)}`);
  const button = (id) => buttonOf(inCard(card, id)) || inCard(card, id);
  onClick(button("20:948"), () => (window.location.href = `/bron/${r.id}/`));
  onClick(button("20:955"), () => window.open(mapLink(r), "_blank", "noopener"));
  const change = button("20:962");
  if (r.status === "cancelled") {
    setIn(card, "I20:962;2:278", "Qayta bron");
    onClick(change, () => (window.location.href = `/biznes/${r.business}/`));
  } else {
    onClick(change, () => {
      toast("Vaqtni o'zgartirish uchun yangi vaqtni tanlang, keyin eski bronni bekor qiling.");
      setTimeout(() => (window.location.href = `/biznes/${r.business}/?sana=${r.date}&kishi=${r.guests_count}`), 1200);
    });
  }
  const cancel = button("20:969");
  if (r.status === "cancelled" || r.status === "completed" || !r.can_cancel) {
    if (cancel) cancel.style.display = "none";
  } else {
    onClick(cancel, async () => {
      if (await cancelReservation(r, cancel)) await reload();
    });
  }
  return card;
}

function renderPast(r) {
  const row = TEMPLATES.past.cloneNode(true);
  cover(inCard(row, "20:1008"), r.business);
  setIn(row, "20:1010", r.business_name);
  setIn(row, "20:1011", `${humanDate(r.date, { weekday: false })} · ${r.guests_count} kishi`);
  const reviewNode = inCard(row, "20:1012");
  if (state.reviewed.has(r.id)) {
    reviewNode.textContent = "Sharh qoldirildi";
    reviewNode.style.color = "#8A8177";
  } else if (r.status === "completed") {
    onClick(reviewNode, () => reviewModal(r));
  } else {
    reviewNode.textContent = "Joy egasi tasdig'i kutilmoqda";
    reviewNode.style.color = "#8A8177";
  }
  onClick(buttonOf(inCard(row, "20:1013")) || inCard(row, "20:1013"), () => (window.location.href = `/biznes/${r.business}/`));
  return row;
}

function empty(parent, anchor, text, action) {
  const box = document.createElement("div");
  box.className = "joy-empty";
  box.innerHTML = `${escapeHtml(text)}${action ? ` <a href="${action[1]}" style="color:#0B3B2E;text-decoration:underline">${escapeHtml(action[0])}</a>` : ""}`;
  box.dataset.dyn = "1";
  parent.insertBefore(box, anchor);
}

function render() {
  const g = groups();
  const labels = { kelgusi: ["20:934", "Kelgusi"], otgan: ["20:936", "O'tgan"], bekor: ["20:938", "Bekor qilingan"] };
  Object.entries(labels).forEach(([key, [id, label]]) => {
    const node = byF(id);
    if (!node) return;
    node.textContent = `${label} (${g[key].length})`;
    const tab = node.parentElement;
    tab.style.borderStyle = "solid";
    tab.style.borderColor = "#0B3B2E";
    tab.style.borderWidth = key === state.tab ? "0 0 2px 0" : "0";
    node.style.color = key === state.tab ? "#1A1714" : "#8A8177";
    tab.onclick = () => {
      state.tab = key;
      history.replaceState({}, "", `/bronlarim/?bolim=${key}`);
      render();
    };
    tab.style.cursor = "pointer";
  });
  document.querySelectorAll("[data-dyn]").forEach((n) => n.remove());
  const parent = TEMPLATES.cardParent;
  const anchor = TEMPLATES.cardAnchor && TEMPLATES.cardAnchor.parentElement === parent ? TEMPLATES.cardAnchor : null;
  const list = g[state.tab];
  list.forEach((r) => {
    const card = renderCard(r);
    card.dataset.dyn = "1";
    parent.insertBefore(card, anchor);
  });
  if (!list.length) {
    const text = { kelgusi: "Sizda kelgusi bronlar yo'q.", otgan: "Hali o'tgan tashriflar yo'q.", bekor: "Bekor qilingan bronlar yo'q." }[state.tab];
    empty(parent, anchor, text, state.tab === "kelgusi" ? ["Joy topish →", "/restoranlar/"] : null);
  }
  const pastHeading = byF("20:1006");
  const past = g.otgan.slice(0, 10);
  if (pastHeading) pastHeading.style.display = state.tab === "kelgusi" ? "" : "none";
  if (state.tab === "kelgusi" && TEMPLATES.past) {
    past.forEach((r) => {
      const row = renderPast(r);
      row.dataset.dyn = "1";
      TEMPLATES.pastParent.appendChild(row);
    });
    if (!past.length) empty(TEMPLATES.pastParent, null, "O'tgan tashriflar shu yerda ko'rinadi.");
  }
}

function reviewModal(r) {
  const node = document.createElement("div");
  node.innerHTML = `<p style="margin:0 0 6px;color:#665E55">${escapeHtml(r.business_name)} · ${escapeHtml(humanDate(r.date, { weekday: false }))}</p>
    <div class="joy-stars">${[1, 2, 3, 4, 5].map((n) => `<span data-v="${n}" class="on">★</span>`).join("")}</div>
    <label>Fikringiz<textarea rows="4" maxlength="2000" placeholder="Nima yoqdi, nimani yaxshilash kerak?"></textarea></label>
    <div class="joy-modal-actions"><button class="joy-btn">Yuborish</button></div>`;
  let rating = 5;
  const stars = node.querySelectorAll(".joy-stars span");
  stars.forEach((s) => s.addEventListener("click", () => {
    rating = Number(s.dataset.v);
    stars.forEach((x) => x.classList.toggle("on", Number(x.dataset.v) <= rating));
  }));
  const { close } = modal("Sharh qoldirish", { node });
  node.querySelector("button").addEventListener("click", async () => {
    try {
      await request("/reviews/", { method: "POST", body: { reservation: r.id, rating, comment: node.querySelector("textarea").value.trim() } });
      state.reviewed.add(r.id);
      close();
      toast("Rahmat! Sharhingiz qabul qilindi.");
      render();
    } catch (error) {
      fail(error);
    }
  });
}

async function favoritesModal() {
  try {
    const data = await request("/favorites/", { params: { page_size: 50 } });
    const items = data.results || [];
    modal("Saqlanganlar", {
      html: items.length
        ? items.map((b) => `<a class="joy-modal-row" href="/biznes/${b.id}/"><div>${escapeHtml(b.name)}<small>${escapeHtml([b.business_type_display, b.district].filter(Boolean).join(" · "))}</small></div><div>★ ${Number(b.rating_avg || 0).toFixed(1)}</div></a>`).join("")
        : `<p class="joy-empty">Hali hech narsa saqlamagansiz. Joy sahifasidagi "Saqlash" tugmasini bosing.</p>`,
    });
  } catch (error) {
    fail(error);
  }
}

async function reviewsModal() {
  try {
    const data = await request("/reviews/my/", { params: { page_size: 50 } });
    const items = data.results || [];
    modal("Sharhlarim", {
      html: items.length
        ? items.map((r) => `<div class="joy-modal-row"><div>${escapeHtml(r.business_name)}<small>${escapeHtml(r.comment || "")}</small></div><div>${"★".repeat(r.rating)}</div></div>`).join("")
        : `<p class="joy-empty">Siz hali sharh qoldirmagansiz.</p>`,
    });
  } catch (error) {
    fail(error);
  }
}

function trustModal(user) {
  const trust = user.trust || {};
  modal("Ishonch bali", {
    html: `<p style="font-size:40px;margin:0">${user.trust_bits ?? "—"}</p>
      <p>${escapeHtml(trust.level_display || "")}</p>
      <p style="color:#665E55">Bronlarga vaqtida kelsangiz ball ortadi, bekor qilingan bronlar uni kamaytiradi. Yuqori ball — joy egalari bronni tezroq tasdiqlaydi.</p>
      <p style="color:#665E55">Bekor qilingan bronlar: ${user.cancelled_reservations_count ?? 0}</p>`,
  });
}

async function notificationsModal() {
  try {
    const data = await request("/notifications/", { params: { page_size: 30 } });
    const items = data.results || [];
    modal("Bildirishnomalar", {
      html: items.length
        ? items.map((n) => `<${n.link_url ? `a href="${escapeHtml(n.link_url)}"` : "div"} class="joy-modal-row" style="${n.is_read ? "" : "font-weight:700"}"><div>${escapeHtml(n.title)}<small>${escapeHtml(n.body || "")}</small></div><div style="white-space:nowrap;color:#665E55;font-weight:400">${escapeHtml(humanDate(isoDate(new Date(n.created_at)), { weekday: false }))}</div></${n.link_url ? "a" : "div"}>`).join("")
        : `<p class="joy-empty">Bildirishnomalar yo'q.</p>`,
    });
    if (items.some((n) => !n.is_read)) request("/notifications/read-all/", { method: "POST" }).catch(() => {});
  } catch (error) {
    fail(error);
  }
}

function settingsModal(user) {
  const node = document.createElement("div");
  node.innerHTML = `<label>Ism familiya<input name="name" maxlength="150" autocomplete="name"></label>
    <label>Telefon<input name="phone" type="tel" inputmode="tel" placeholder="+998 90 123 45 67" autocomplete="tel"></label>
    <label>Email<input name="email" disabled></label>
    <div class="joy-modal-actions"><button class="joy-btn joy-btn-ghost" data-act="delete" style="margin-right:auto;color:#A8453D;border-color:#A8453D">Hisobni o'chirish</button><button class="joy-btn" data-act="save">Saqlash</button></div>`;
  node.querySelector("[name=name]").value = user.full_name || "";
  node.querySelector("[name=phone]").value = user.phone_number ? "+998 " + formatPhone(user.phone_number) : "+998 ";
  node.querySelector("[name=email]").value = user.email || "";
  const { close } = modal("Sozlamalar", { node });
  node.querySelector("[data-act=save]").addEventListener("click", async () => {
    const phoneRaw = node.querySelector("[name=phone]").value;
    const phone = fullPhone(phoneRaw);
    if (phoneRaw.replace(/\D/g, "").length > 3 && !phone) {
      toast("Telefon raqamini to'liq kiriting: +998 XX XXX XX XX", "error");
      return;
    }
    try {
      const updated = await request("/auth/me/", { method: "PATCH", body: { full_name: node.querySelector("[name=name]").value, phone_number: phone || null } });
      session.setUser(updated);
      fillProfile(updated);
      close();
      toast("Saqlandi.");
    } catch (error) {
      fail(error);
    }
  });
  node.querySelector("[data-act=delete]").addEventListener("click", async () => {
    if (!(await confirmBox("Akkauntni o'chirish", "Hisobingiz butunlay o'chiriladi va bronlar tarixi tiklanmaydi. Davom etasizmi?", { ok: "Ha, o'chirish", cancel: "Bekor qilish", danger: true }))) return;
    try {
      await request("/auth/me/", { method: "DELETE" });
      toast("Hisob o'chirildi.");
      setTimeout(() => logout(), 800);
    } catch (error) {
      fail(error);
    }
  });
}

function fillProfile(user) {
  const set = (id, v) => {
    const n = byF(id);
    if (n) n.textContent = v;
  };
  set("20:1049", user.initials || initials(user.full_name));
  set("20:1050", user.full_name || user.username);
  set("20:1051", user.phone_number ? "+998 " + formatPhone(user.phone_number) : user.email || "Telefon kiritilmagan");
  set("20:1054", "Ishonch bali");
  set("20:1055", String(user.trust_bits ?? "—"));
}

function wireMenu(user) {
  const item = (id, handler) => {
    const n = byF(id);
    if (n) onClick(n.parentElement || n, handler);
  };
  item("20:1061", () => {
    state.tab = "kelgusi";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  item("20:1065", favoritesModal);
  item("20:1069", reviewsModal);
  const points = byF("20:1074");
  if (points) points.textContent = "Ishonch bali";
  item("20:1074", () => trustModal(user));
  item("20:1079", notificationsModal);
  item("20:1084", () => settingsModal(user));
  request("/notifications/unread-count/").then((d) => {
    const n = byF("20:1079");
    if (n && d?.count) n.textContent = `Bildirishnomalar (${d.count})`;
  }).catch(() => {});
}

async function reload() {
  const [mine, reviews] = await Promise.all([
    request("/reservations/my/", { params: { page_size: 100 } }),
    request("/reviews/my/", { params: { page_size: 100 } }).catch(() => ({ results: [] })),
  ]);
  state.items = mine.results || [];
  state.reviewed = new Set((reviews.results || []).map((r) => r.reservation));
  render();
}

async function load() {
  if (!requireLogin()) return;
  capture();
  const page = document.querySelector(".fpage");
  if (page) page.style.minHeight = "0";
  let user;
  try {
    user = await request("/auth/me/");
    session.setUser(user);
  } catch (error) {
    fail(error);
    return;
  }
  fillProfile(user);
  wireMenu(user);
  try {
    await reload();
  } catch (error) {
    fail(error);
  }
  if (query.get("bolim") === "saqlangan") favoritesModal();
}

load();
