import {
  api, byF, choose, shareLink, dayOptions, escapeHtml, fail, guestOptions, hhmm, humanDate, initials, isoDate,
  modal, money, onClick, parseDate, request, requireLogin, session, setPhoto, styleOf, toast,
} from "../data.js";

const businessId = window.location.pathname.split("/")[2];
const query = new URLSearchParams(window.location.search);
const FRAMES = Array.from(document.querySelectorAll(".frame-d, .frame-m"));
const DESKTOP = document.querySelector(".frame-d");
const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const TABLE_IDS = ["18:406", "18:409", "18:412", "18:415", "18:418", "18:421", "18:424", "18:427", "18:430", "18:433"];
const ZONES = [["18:398", "standard"], ["18:400", "outdoor"], ["18:402", "vip"]];

const all = (name, scope) => (scope ? Array.from(scope.querySelectorAll(`[data-bind="${name}"]`)) : FRAMES.flatMap((f) => Array.from(f.querySelectorAll(`[data-bind="${name}"]`))));
const set = (name, value, scope) => all(name, scope).forEach((node) => (node.textContent = value));

const state = {
  business: null,
  rooms: [],
  roomIndex: 0,
  date: isoDate(new Date()),
  guests: Math.max(1, parseInt(query.get("kishi") || "2", 10) || 2),
  slot: null,
  preferred: query.get("vaqt") || "",
  favorite: false,
  busy: {},
};

if (query.get("sana") && query.get("sana") >= isoDate(new Date())) state.date = query.get("sana");

function toMinutes(t) {
  const [h, m] = (t || "0:0").split(":").map(Number);
  return h * 60 + m;
}

function fromMinutes(m) {
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

function control(name) {
  return all(name).map((node) => node.parentElement?.dataset.bind ? node : node.parentElement || node);
}

const SLOT_LOOK = new Map();
FRAMES.forEach((frame) => {
  const boxes = all("slot", frame).map((label) => label.parentElement);
  const selected = boxes.find((box) => (box.getAttribute("style") || "").includes("#0B3B2E"));
  const normal = boxes.find((box) => box !== selected && !/line-through|#F0EBE2/.test(box.outerHTML));
  SLOT_LOOK.set(frame, { on: styleOf(selected || boxes[0]), off: styleOf(normal || boxes[0]) });
});

async function busyFor(room, date) {
  const key = `${room.id}:${date}`;
  if (!state.busy[key]) {
    state.busy[key] = api(`/rooms/${room.id}/busy-hours/`, { date }).catch(() => null);
  }
  return state.busy[key];
}

function freeStarts(data, date, count) {
  if (!data || !data.is_open || !data.open_time) return [];
  const open = toMinutes(data.open_time);
  let close = toMinutes(data.close_time);
  if (close <= open) close += 24 * 60;
  const now = new Date();
  const minStart = date === isoDate(now) ? now.getHours() * 60 + now.getMinutes() + 30 : 0;
  const busy = (data.busy_ranges || []).map((r) => [toMinutes(r.start_time), toMinutes(r.end_time)]);
  const out = [];
  for (let m = Math.max(open, Math.ceil(minStart / 30) * 30); m + 60 <= close; m += 30) {
    if (busy.some(([a, b]) => m < b && m + 60 > a)) continue;
    out.push({ start: m, close });
  }
  if (out.length <= count) return out;
  const pref = state.preferred ? toMinutes(state.preferred) : 19 * 60;
  let index = out.findIndex((s) => s.start >= pref);
  if (index < 0) index = out.length - count;
  index = Math.max(0, Math.min(index - 1, out.length - count));
  return out.slice(index, index + count);
}

async function renderSlots() {
  const room = state.rooms[state.roomIndex];
  state.slot = null;
  all("slot").forEach((label) => (label.parentElement.style.visibility = "hidden"));
  if (!room) {
    set("table", "Bu joyda hozircha xona yo'q");
    return;
  }
  const data = await busyFor(room, state.date);
  if (room !== state.rooms[state.roomIndex]) return;
  if (!data || !data.is_open) {
    set("table", "Bu kuni ish jadvali ochilmagan");
    updateSummary();
    renderTables();
    return;
  }
  FRAMES.forEach((frame) => {
    const labels = all("slot", frame);
    const free = freeStarts(data, state.date, labels.length);
    labels.forEach((label, i) => {
      const box = label.parentElement;
      if (!free[i]) return;
      box.style.visibility = "visible";
      label.textContent = fromMinutes(free[i].start);
      box.dataset.minute = free[i].start;
      box.dataset.close = free[i].close;
    });
  });
  const firstFrame = FRAMES[0];
  const boxes = all("slot", firstFrame).map((l) => l.parentElement).filter((b) => b.style.visibility === "visible");
  const preferred = boxes.find((b) => fromMinutes(Number(b.dataset.minute)) === state.preferred);
  selectSlot(preferred || boxes[0]);
  if (!boxes.length) set("table", `${room.name} · bu kunga bo'sh vaqt qolmagan`);
}

function selectSlot(box) {
  const minute = box ? Number(box.dataset.minute) : null;
  FRAMES.forEach((frame) => {
    const look = SLOT_LOOK.get(frame);
    all("slot", frame).forEach((label) => {
      const b = label.parentElement;
      const visibility = b.style.visibility;
      const target = minute !== null && Number(b.dataset.minute) === minute ? look.on : look.off;
      if (target?.box) {
        b.setAttribute("style", target.box);
        label.setAttribute("style", target.text);
      }
      b.style.visibility = visibility;
      b.style.cursor = "pointer";
    });
  });
  if (!box) {
    state.slot = null;
    updateSummary();
    return;
  }
  state.slot = { start: minute, close: Number(box.dataset.close) };
  state.preferred = fromMinutes(minute);
  updateSummary();
  renderTables();
}

function updateSummary() {
  const room = state.rooms[state.roomIndex];
  set("date", humanDate(state.date));
  set("guests", `${state.guests} kishi`);
  set("zone", room ? `${room.name} (${room.capacity} kishigacha)` : "Xona yo'q");
  if (room) set("table", state.slot ? `${room.name} · ${fromMinutes(state.slot.start)}` : room.name);
  const time = state.slot ? fromMinutes(state.slot.start) : "—";
  set("summary", `${time} · ${state.guests} kishi`);
  if (room) set("deposit", Number(room.deposit_amount) > 0 ? `Depozit ${money(room.deposit_amount)}` : "Depozitsiz");
  const plan = byF("18:395");
  if (plan) plan.textContent = `${humanDate(state.date, { weekday: false })}, ${time} · ${state.guests} kishi`;
}

const TABLE_LOOK = {};

async function renderTables() {
  const boxes = TABLE_IDS.map((id) => byF(id)).filter(Boolean);
  if (!boxes.length) return;
  if (!TABLE_LOOK.free) {
    TABLE_LOOK.free = styleOf(byF("18:406"));
    TABLE_LOOK.busy = styleOf(byF("18:409"));
    TABLE_LOOK.on = styleOf(byF("18:424"));
    const capFree = byF("18:408")?.getAttribute("style");
    const capOn = byF("18:426")?.getAttribute("style");
    TABLE_LOOK.cap = { free: capFree, on: capOn };
  }
  const visibleRooms = state.rooms.slice(0, boxes.length);
  const statuses = await Promise.all(visibleRooms.map(async (room) => {
    if (!state.slot) return "free";
    const data = await busyFor(room, state.date);
    if (!data || !data.is_open) return "busy";
    const start = state.slot.start;
    const end = start + 60;
    const busy = (data.busy_ranges || []).some((r) => start < toMinutes(r.end_time) && end > toMinutes(r.start_time));
    return busy ? "busy" : "free";
  }));
  boxes.forEach((box, i) => {
    const room = visibleRooms[i];
    if (!room) {
      box.style.display = "none";
      return;
    }
    const kind = i === state.roomIndex ? "on" : statuses[i];
    const look = TABLE_LOOK[kind];
    const geometry = (box.getAttribute("style") || "").match(/position:absolute;left:[^;]+;top:[^;]+;width:[^;]+;height:[^;]+;/)?.[0] || "";
    box.setAttribute("style", geometry + look.box.replace(/position:absolute;left:[^;]+;top:[^;]+;width:[^;]+;height:[^;]+;/, ""));
    const [name, cap] = box.querySelectorAll("[data-f]");
    if (name) {
      name.setAttribute("style", look.text);
      name.textContent = room.name.length > 9 ? room.name.slice(0, 8) + "…" : room.name;
    }
    if (cap) {
      cap.setAttribute("style", kind === "on" ? TABLE_LOOK.cap.on : TABLE_LOOK.cap.free);
      cap.textContent = `${room.capacity} kishi`;
    }
    box.title = `${room.name} — ${room.capacity} kishigacha${statuses[i] === "busy" ? " (band)" : ""}`;
    box.style.cursor = statuses[i] === "busy" ? "not-allowed" : "pointer";
    box.onclick = () => {
      if (statuses[i] === "busy" && i !== state.roomIndex) {
        toast("Bu xona tanlangan vaqtda band. Boshqa vaqt yoki xonani tanlang.", "error");
        return;
      }
      pickRoom(i);
    };
  });
  ZONES.forEach(([id, type]) => {
    const label = byF(id);
    const tab = label?.parentElement;
    if (!tab) return;
    const has = state.rooms.some((r) => r.room_type === type);
    tab.style.display = has ? "" : "none";
    const active = state.rooms[state.roomIndex]?.room_type === type;
    tab.style.borderStyle = "solid";
    tab.style.borderColor = "#0B3B2E";
    tab.style.borderWidth = active ? "0 0 2px 0" : "0";
    label.style.color = active ? "#1A1714" : "#8A8177";
    tab.style.cursor = "pointer";
    tab.onclick = () => {
      const index = state.rooms.findIndex((r) => r.room_type === type);
      if (index >= 0) pickRoom(index);
    };
  });
}

function pickRoom(index) {
  state.roomIndex = index;
  const room = state.rooms[index];
  if (room && state.guests > room.capacity) state.guests = room.capacity;
  updateSummary();
  renderSlots();
}

function wireBooking() {
  control("date").forEach((box) => onClick(box, () => choose(box, dayOptions(60), (value) => {
    state.date = value;
    updateSummary();
    renderSlots();
  }, { selected: state.date })));
  control("guests").forEach((box) => onClick(box, () => {
    const max = Math.max(...state.rooms.map((r) => r.capacity), 1);
    choose(box, guestOptions(Math.min(max, 100)), (value) => {
      state.guests = Number(value);
      const room = state.rooms[state.roomIndex];
      if (room && room.capacity < state.guests) {
        const fit = state.rooms.findIndex((r) => r.capacity >= state.guests);
        if (fit >= 0) return pickRoom(fit);
      }
      updateSummary();
    }, { selected: state.guests });
  }));
  control("zone").forEach((box) => onClick(box, () => {
    if (!state.rooms.length) return;
    choose(box, state.rooms.map((r, i) => [i, `${r.name} · ${r.capacity} kishigacha`]), (value) => pickRoom(Number(value)), { selected: state.roomIndex });
  }));
  all("slot").forEach((label) => label.parentElement.addEventListener("click", (e) => selectSlot(e.currentTarget)));
  all("book").forEach((node) => onClick(node, () => {
    const room = state.rooms[state.roomIndex];
    if (!room || !state.slot) {
      toast("Avval bo'sh vaqtni tanlang.", "error");
      return;
    }
    if (state.guests > room.capacity) {
      toast(`${room.name} eng ko'pi bilan ${room.capacity} kishilik. Boshqa xonani tanlang.`, "error");
      return;
    }
    const end = Math.min(state.slot.start + 120, state.slot.close);
    const params = new URLSearchParams({
      room: room.id,
      date: state.date,
      start: fromMinutes(state.slot.start),
      end: fromMinutes(end),
      guests: state.guests,
    });
    window.location.href = `/biznes/${businessId}/bron/?${params}`;
  }));
}

function fillHeader(b) {
  const type = b.business_type === "venue" ? "To'yxonalar" : "Restoranlar";
  set("crumb", `Bosh sahifa  /  ${type}  /  ${b.name}`);
  all("crumb").forEach((node) => onClick(node, () => (window.location.href = b.business_type === "venue" ? "/toyxonalar/" : "/restoranlar/")));
  set("title", b.name);
  set("rating", Number(b.rating_avg || 0).toFixed(1));
  const parts = [`· ${b.reviews_count || 0} ta sharh`, b.cuisine_display || b.business_type_display, b.district].filter(Boolean);
  set("subline", parts.join("  ·  "));
  const mobileSub = all("subline", document.querySelector(".frame-m") || undefined);
  if (document.querySelector(".frame-m")) mobileSub.forEach((n) => (n.textContent = `${Number(b.rating_avg || 0).toFixed(1)} · ${b.reviews_count || 0} sharh · ${b.district || ""}`));
  set("about", b.description || "Joy haqida ma'lumot tez orada qo'shiladi.");
  set("address", b.address || (b.district ? `${b.district} tumani` : "Manzil ko'rsatilmagan"));
  set("landmark", b.location_locked ? "Aniq manzil bron tasdiqlangandan keyin ko'rinadi." : "");
  if (b.open_time && b.close_time) set("hours", `${hhmm(b.open_time)} – ${hhmm(b.close_time)}`);
  document.title = `${b.name} · Joyband`;
  const meta = document.querySelector('meta[name="description"]');
  if (meta && b.description) meta.content = b.description.slice(0, 160);

  const highlights = [
    ["18:329", "18:330", `${(b.rooms || []).length} ta xona`, `${Math.max(0, ...(b.rooms || []).map((r) => r.capacity))} kishigacha sig'adi`],
    ["18:337", "18:338", "Ish vaqti", b.open_time ? `Har kuni ${hhmm(b.open_time)} dan ${hhmm(b.close_time)} gacha` : "Jadval joy sahifasida"],
    ["18:343", "18:344", "Bepul bekor qilish", "Bron va tashrif orasidagi vaqtning yarmigacha"],
  ];
  highlights.forEach(([t, d, title, desc]) => {
    const a = byF(t);
    const z = byF(d);
    if (a) a.textContent = title;
    if (z) z.textContent = desc;
  });
  const features = byF("18:349");
  if (features) features.style.display = "none";
  const breakdown = byF("18:479");
  if (breakdown) breakdown.style.display = "none";

  const more = byF("18:348");
  if (more) {
    const about = all("about", DESKTOP)[0];
    if (!b.description || b.description.length < 220) more.style.display = "none";
    onClick(more, () => {
      if (!about) return;
      const open = about.dataset.open === "1";
      about.dataset.open = open ? "0" : "1";
      about.style.webkitLineClamp = open ? "" : "unset";
      about.style.maxHeight = open ? "" : "none";
      about.style.overflow = open ? "" : "visible";
      more.textContent = open ? "Batafsil" : "Yopish";
    });
  }
}

async function fillPhotos(b) {
  let photos = [];
  try {
    const data = await api(`/businesses/${businessId}/photos/`);
    photos = (Array.isArray(data) ? data : data.results || []).map((p) => p.image);
  } catch {}
  if (b.cover_photo) photos.unshift(b.cover_photo);
  photos = [...new Set(photos)];
  FRAMES.forEach((frame) => {
    const slots = all("photo", frame);
    slots.forEach((slot, i) => setPhoto(slot, photos[i]));
  });
  const desktopCount = all("photos-count", DESKTOP);
  desktopCount.forEach((n) => (n.textContent = photos.length ? `Barcha ${photos.length} rasm` : "Rasmlar"));
  const mobile = document.querySelector(".frame-m");
  if (mobile) all("photos-count", mobile).forEach((n) => (n.textContent = photos.length ? `1 / ${photos.length}` : "0 / 0"));
  const open = () => {
    if (!photos.length) {
      toast("Bu joy hali rasm yuklamagan.");
      return;
    }
    modal(`${b.name} — rasmlar`, { html: `<div class="joy-modal-grid">${photos.map((u) => `<a href="${escapeHtml(u)}" target="_blank" rel="noopener"><img loading="lazy" src="${escapeHtml(u)}" alt=""></a>`).join("")}</div>` });
  };
  all("photos-count").forEach((n) => onClick(n.parentElement || n, open));
  all("photo", DESKTOP).forEach((n) => onClick(n, open));
}

let MENU = [];

function renderMenuCards(items) {
  const cards = all("menu-item", DESKTOP);
  if (!cards.length) return;
  const parent = cards[0].parentElement;
  if (!renderMenuCards.template) renderMenuCards.template = cards[0].cloneNode(true);
  const anchor = cards[cards.length - 1].nextSibling;
  cards.forEach((c) => c.remove());
  const empty = parent.querySelector(".joy-empty");
  if (empty) empty.remove();
  if (!items.length) {
    const e = document.createElement("div");
    e.className = "joy-empty";
    e.textContent = "Menyu hali qo'shilmagan.";
    e.dataset.bind = "menu-item";
    parent.insertBefore(e, anchor);
    return;
  }
  items.slice(0, 3).forEach((item) => {
    const card = renderMenuCards.template.cloneNode(true);
    set("menu-name", item.name, card);
    set("menu-desc", item.description || item.category_display || "", card);
    set("menu-price", money(item.price), card);
    setPhoto(all("menu-photo", card)[0], item.photo);
    parent.insertBefore(card, anchor);
  });
}

function menuModal() {
  if (!MENU.length) {
    toast("Menyu hali qo'shilmagan.");
    return;
  }
  const groups = {};
  MENU.forEach((i) => (groups[i.category_display || "Taomlar"] ||= []).push(i));
  const html = Object.entries(groups).map(([name, items]) => `<h4 style="margin:18px 0 4px;font-size:19px">${escapeHtml(name)}</h4>` + items.map((i) => `<div class="joy-modal-row"><div>${escapeHtml(i.name)}<small>${escapeHtml(i.description || "")}</small></div><div style="white-space:nowrap">${money(i.price)}</div></div>`).join("")).join("");
  modal("To'liq menyu", { html });
}

async function fillMenu() {
  let data;
  try {
    data = await api(`/businesses/${businessId}/menu/`, { page_size: 100 });
  } catch {
    return;
  }
  MENU = (data.results || []).filter((i) => i.is_available !== false);
  set("menu-count", `To'liq menyu (${data.count || MENU.length})`);
  all("menu-count").forEach((n) => onClick(n, menuModal));
  renderMenuCards(MENU);
  const tabs = ["18:451", "18:452", "18:453", "18:454", "18:455"].map((id) => byF(id)).filter(Boolean);
  const categories = [...new Set(MENU.map((i) => i.category_display).filter(Boolean))];
  const labels = ["Barchasi", ...categories].slice(0, tabs.length);
  const activeStyle = tabs[0]?.getAttribute("style");
  const idleStyle = tabs[1]?.getAttribute("style") || activeStyle;
  tabs.forEach((tab, i) => {
    if (!labels[i]) {
      tab.style.display = "none";
      return;
    }
    tab.textContent = labels[i];
    onClick(tab, () => {
      tabs.forEach((t, j) => labels[j] && t.setAttribute("style", j === i ? activeStyle : idleStyle));
      tabs.forEach((t) => (t.style.cursor = "pointer"));
      renderMenuCards(i === 0 ? MENU : MENU.filter((m) => m.category_display === labels[i]));
    });
  });
}

async function fillReviews(b) {
  set("reviews-line", `${Number(b.rating_avg || 0).toFixed(1)} · ${b.reviews_count || 0} ta sharh`);
  set("reviews-all", b.reviews_count ? `Barcha ${b.reviews_count} ta sharh` : "Hali sharh yo'q");
  let data;
  try {
    data = await api(`/businesses/${businessId}/reviews/`, { page_size: 50 });
  } catch {
    return;
  }
  const items = data.results || [];
  const cards = all("review", DESKTOP);
  const describe = (review) => {
    const d = new Date(review.created_at);
    const month = MONTHS[d.getMonth()];
    return `${month[0].toUpperCase()}${month.slice(1)} ${d.getFullYear()}`;
  };
  if (cards.length) {
    const template = cards[0].cloneNode(true);
    cards.forEach((card, i) => {
      const review = items[i];
      if (!review) {
        card.style.display = i === 0 && !items.length ? "" : "none";
        if (i === 0 && !items.length) {
          card.textContent = "Bu joy haqida hali sharh qoldirilmagan. Birinchi bo'lib bron qiling va fikringizni yozing.";
          card.className = "joy-empty";
          card.removeAttribute("style");
        }
        return;
      }
      const fresh = template.cloneNode(true);
      const name = review.user_name || review.user_username || "Mehmon";
      set("review-initials", initials(name), fresh);
      set("review-name", name, fresh);
      set("review-date", describe(review), fresh);
      set("review-text", review.comment || "★".repeat(review.rating || 5), fresh);
      card.replaceWith(fresh);
    });
  }
  all("reviews-all").forEach((n) => onClick(n.closest('[data-n="Button"]') || n, () => {
    if (!items.length) {
      toast("Hali sharh yo'q.");
      return;
    }
    modal("Sharhlar", { html: items.map((r) => `<div class="joy-modal-row"><div><b>${escapeHtml(r.user_name || "Mehmon")}</b> · ${"★".repeat(r.rating)}<small>${escapeHtml(r.comment || "")}</small></div><div style="white-space:nowrap;color:#665E55">${describe(r)}</div></div>`).join("") });
  }));
}

async function fillToday() {
  const node = all("booked-today", DESKTOP)[0];
  if (!node) return;
  try {
    const data = await api(`/businesses/${businessId}/availability/`, { date: isoDate(new Date()), page_size: 100 });
    const booked = (data.results || []).filter((s) => s.is_booked).length;
    if (booked > 0) node.textContent = `Bugun bu yerda ${booked} ta bron bor`;
    else node.parentElement.style.display = "none";
  } catch {
    node.parentElement.style.display = "none";
  }
}

async function wireShareSave(b) {
  const share = byF("18:301")?.parentElement;
  const save = byF("18:305")?.parentElement;
  onClick(share, async () => {
    const data = { title: `${b.name} · Joyband`, text: `${b.name} — Joyband orqali bron qiling`, url: window.location.origin + window.location.pathname };
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    shareLink(data.url, data.text);
  });
  if (!save) return;
  const label = byF("18:305");
  const heart = save.querySelector("path");
  const paint = () => {
    label.textContent = state.favorite ? "Saqlangan" : "Saqlash";
    if (heart) heart.setAttribute("fill", state.favorite ? "#A8453D" : "none");
  };
  if (session.isAuthenticated()) {
    try {
      const data = await request("/favorites/", { params: { page_size: 1 } });
      state.favorite = (data.ids || []).includes(b.id);
      paint();
    } catch {}
  }
  onClick(save, async () => {
    if (!requireLogin()) return;
    try {
      if (state.favorite) await request(`/favorites/${b.id}/`, { method: "DELETE" });
      else await request(`/favorites/${b.id}/`, { method: "POST" });
      state.favorite = !state.favorite;
      paint();
      toast(state.favorite ? "Saqlanganlarga qo'shildi." : "Saqlanganlardan olib tashlandi.");
    } catch (error) {
      fail(error);
    }
  });
}

async function load() {
  let b;
  try {
    b = await api(`/businesses/${businessId}/`);
  } catch {
    set("title", "Joy topilmadi");
    return;
  }
  state.business = b;
  fillHeader(b);
  fillPhotos(b);
  fillMenu();
  fillReviews(b);
  fillToday();
  wireShareSave(b);
  state.rooms = (b.rooms || []).slice().sort((a, z) => a.capacity - z.capacity);
  if (!state.rooms.length) {
    try {
      const rooms = await api(`/businesses/${businessId}/rooms/`);
      state.rooms = (rooms.results || rooms || []).sort((a, z) => a.capacity - z.capacity);
    } catch {}
  }
  const fit = state.rooms.findIndex((r) => r.capacity >= state.guests);
  state.roomIndex = fit >= 0 ? fit : 0;
  updateSummary();
  wireBooking();
  renderSlots();
}

load();
