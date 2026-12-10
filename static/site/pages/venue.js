import {
  api, ask, buttonOf, byF, confirmBox, shareLink, busy, choose, escapeHtml, fail, humanDate, isoDate, mapLink, modal, money,
  monthTitle, onClick, parseDate, request, requireLogin, session, setPhoto, styleOf, toast,
} from "../data.js";

const businessId = window.location.pathname.split("/")[2];
const query = new URLSearchParams(window.location.search);

const state = {
  business: null,
  halls: [],
  hallIndex: 0,
  month: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  date: null,
  guests: 0,
  packages: [],
  packageIndex: -1,
  busyDates: new Set(),
  openDates: new Set(),
  favorite: false,
  menu: [],
};

const set = (id, value) => {
  const node = byF(id);
  if (node) node.textContent = value;
  return node;
};

function commonAncestor(a, b) {
  if (!a || !b) return null;
  let node = a.parentElement;
  while (node && !node.contains(b)) node = node.parentElement;
  return node;
}

function short(value) {
  const n = Number(value) || 0;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)} mln`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} ming`;
  return String(n);
}

const CAL = {};

function captureCalendar() {
  const grid = byF("20:576");
  if (!grid) return;
  CAL.grid = grid;
  CAL.row = byF("20:592")?.cloneNode(false);
  const look = (cellId) => {
    const cell = byF(cellId);
    const [num, label] = cell ? cell.querySelectorAll("[data-f]") : [];
    return { box: cell?.getAttribute("style") || "", num: num?.getAttribute("style") || "", label: label?.getAttribute("style") || "" };
  };
  CAL.empty = byF("20:593")?.getAttribute("style") || "";
  CAL.free = look("20:594");
  CAL.busy = look("20:603");
  CAL.few = look("20:647");
  CAL.selected = look("20:650");
  CAL.firstBorder = CAL.empty;
}

function cell(kind, day, label) {
  const box = document.createElement("div");
  if (!kind) {
    box.setAttribute("style", CAL.empty);
    return box;
  }
  const look = CAL[kind] || CAL.free;
  box.setAttribute("style", look.box);
  const num = document.createElement("div");
  num.setAttribute("style", look.num);
  num.textContent = String(day);
  const text = document.createElement("div");
  text.setAttribute("style", look.label);
  text.textContent = label;
  box.append(num, text);
  return box;
}

async function loadMonth() {
  const hall = state.halls[state.hallIndex];
  const first = state.month;
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  state.busyDates = new Set();
  state.openDates = new Set();
  if (hall) {
    const [busyData, avail] = await Promise.all([
      api(`/halls/${hall.id}/busy-dates/`, { date_from: isoDate(first), date_to: isoDate(last) }).catch(() => null),
      api(`/businesses/${businessId}/availability/`, { date_from: isoDate(first), date_to: isoDate(last), page_size: 100 }).catch(() => null),
    ]);
    (busyData?.busy_dates || []).forEach((d) => state.busyDates.add(d));
    (avail?.results || []).filter((a) => !a.room).forEach((a) => {
      if (a.is_booked) state.busyDates.add(a.date);
      else state.openDates.add(a.date);
    });
  }
  renderCalendar();
}

function renderCalendar() {
  if (!CAL.grid) return;
  set("20:570", monthTitle(state.month));
  set("20:568", state.halls[state.hallIndex]?.name || "Zal");
  Array.from(CAL.grid.children).slice(1).forEach((row) => row.remove());
  const first = state.month;
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const todayIso = isoDate(new Date());
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(cell(null));
  for (let d = 1; d <= days; d++) {
    const iso = isoDate(new Date(first.getFullYear(), first.getMonth(), d));
    let kind;
    let label;
    if (iso < todayIso) {
      kind = "busy";
      label = "—";
    } else if (state.busyDates.has(iso)) {
      kind = "busy";
      label = "Band";
    } else if (state.openDates.has(iso)) {
      kind = "free";
      label = "Bo'sh";
    } else {
      kind = "few";
      label = "So'rov";
    }
    if (iso === state.date) {
      kind = "selected";
      label = "Tanlandi";
    }
    const node = cell(kind, d, label);
    if (iso >= todayIso && !state.busyDates.has(iso)) {
      node.style.cursor = "pointer";
      node.title = state.openDates.has(iso) ? "Bo'sh sana" : "Jadval hali ochilmagan — joy egasi bilan kelishiladi";
      node.addEventListener("click", () => {
        state.date = iso;
        renderCalendar();
        renderCalc();
      });
    }
    cells.push(node);
  }
  while (cells.length % 7) cells.push(cell(null));
  for (let i = 0; i < cells.length; i += 7) {
    const row = CAL.row.cloneNode(false);
    cells.slice(i, i + 7).forEach((c, j) => {
      if (j === 0) c.style.borderLeftWidth = "0px";
      else if (!c.style.borderLeftWidth || c.style.borderLeftWidth === "0px") c.style.borderLeftWidth = "1px";
      row.appendChild(c);
    });
    CAL.grid.appendChild(row);
  }
  const legend = byF("20:690")?.textContent;
  void legend;
}

function wireCalendarNav() {
  const prev = byF("20:573")?.parentElement;
  const next = byF("20:575")?.parentElement;
  const min = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  onClick(prev, () => {
    const target = new Date(state.month.getFullYear(), state.month.getMonth() - 1, 1);
    if (target < min) return toast("O'tgan oylarga bron qilib bo'lmaydi.");
    state.month = target;
    loadMonth();
  });
  onClick(next, () => {
    const target = new Date(state.month.getFullYear(), state.month.getMonth() + 1, 1);
    const limit = new Date();
    limit.setDate(limit.getDate() + 365);
    if (target > limit) return toast("Eng ko'pi bilan bir yil oldin bron qilish mumkin.");
    state.month = target;
    loadMonth();
  });
}

const HALL = {};

function renderHalls() {
  const first = commonAncestor(byF("20:554"), byF("20:557"));
  const second = commonAncestor(byF("20:560"), byF("20:563"));
  if (!first) return;
  if (!HALL.template) {
    HALL.template = first.cloneNode(true);
    HALL.on = first.getAttribute("style");
    HALL.off = second?.getAttribute("style") || HALL.on;
    HALL.parent = first.parentElement;
    HALL.anchor = second?.nextSibling || first.nextSibling;
    first.remove();
    second?.remove();
  }
  HALL.parent.querySelectorAll("[data-hall]").forEach((n) => n.remove());
  if (!state.halls.length) {
    const empty = document.createElement("div");
    empty.className = "joy-empty";
    empty.dataset.hall = "1";
    empty.textContent = "Bu to'yxona hali zal qo'shmagan.";
    HALL.parent.insertBefore(empty, HALL.anchor?.parentElement === HALL.parent ? HALL.anchor : null);
    return;
  }
  state.halls.forEach((hall, i) => {
    const row = HALL.template.cloneNode(true);
    row.dataset.hall = hall.id;
    row.setAttribute("style", i === state.hallIndex ? HALL.on : HALL.off);
    const [photo] = row.querySelectorAll('[data-n="photo"]');
    setPhoto(photo, hall.photo || state.business.cover_photo);
    const texts = Array.from(row.querySelectorAll("[data-f]")).filter((n) => !n.firstElementChild && n.textContent.trim());
    if (texts[0]) texts[0].textContent = hall.name;
    if (texts[1]) texts[1].textContent = [`${hall.people} kishigacha`, hall.package, hall.all_price ? `ijara ${money(hall.all_price)}` : ""].filter(Boolean).join(" · ");
    onClick(row, () => {
      state.hallIndex = i;
      if (state.guests > hall.people) state.guests = hall.people;
      renderHalls();
      loadMonth();
      renderCalc();
    });
    HALL.parent.insertBefore(row, HALL.anchor?.parentElement === HALL.parent ? HALL.anchor : null);
  });
}

function renderFacts(b) {
  const people = state.halls.map((h) => h.people);
  set("20:530", people.length ? `${Math.min(...people) === Math.max(...people) ? "" : Math.min(...people) + " – "}${Math.max(...people)} kishi` : "—");
  set("20:536", `${state.halls.length} ta zal`);
  const prices = state.packages.map((p) => Number(p.price_per_person));
  set("20:542", prices.length ? `${short(Math.min(...prices))}${prices.length > 1 ? "–" + short(Math.max(...prices)) : ""}/kishi` : state.halls.some((h) => h.all_price) ? `ijara ${short(Math.min(...state.halls.filter((h) => h.all_price).map((h) => Number(h.all_price))))}` : "Kelishiladi");
  const deposits = state.halls.map((h) => Number(h.deposit_amount || 0)).filter(Boolean);
  set("20:548", "Depozit");
  set("20:549", deposits.length ? money(Math.min(...deposits)) : "Talab qilinmaydi");
  void b;
}

function renderPackages() {
  const cards = [["20:701", "20:703", ["20:709", "20:713", "20:717"]], ["20:720", "20:723", ["20:729", "20:733", "20:737", "20:741"]], ["20:744", "20:746", ["20:752", "20:756", "20:760", "20:764", "20:768"]]];
  const section = byF("20:696");
  if (!state.packages.length) {
    const wrap = commonAncestor(byF("20:696"), byF("20:768"));
    if (wrap) wrap.style.display = "none";
    return;
  }
  if (section) section.textContent = "Menyu paketlari";
  const popular = Math.min(1, state.packages.length - 1);
  cards.forEach(([nameId, priceId, features], i) => {
    const pack = state.packages[i];
    const card = commonAncestor(byF(nameId), byF(features[features.length - 1]));
    if (!pack) {
      if (card) card.style.display = "none";
      return;
    }
    set(nameId, `${pack.dish_count} xil taom`);
    set(priceId, Number(pack.price_per_person).toLocaleString("ru-RU").replace(/,/g, " "));
    const lines = [
      `Menyudan ${pack.dish_count} xil taom tanlaysiz`,
      "Narx bir kishi uchun",
      state.halls[state.hallIndex]?.all_price ? "Zal ijarasi alohida" : "Zal ijarasi narxga kiritilgan",
    ];
    features.forEach((id, j) => {
      const node = byF(id);
      const row = node?.parentElement;
      if (!lines[j]) {
        if (row) row.style.display = "none";
        return;
      }
      node.textContent = lines[j];
    });
    if (i !== popular) {
      const badge = byF("20:721");
      if (i === 1 && badge) badge.parentElement.style.display = "none";
    }
    if (card) onClick(card, () => {
      state.packageIndex = i;
      renderCalc();
      byF("20:784")?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });
}

function renderMenuSection() {
  const wrap = commonAncestor(byF("20:771"), byF("20:783"));
  if (!wrap) return;
  const rows = [["20:773", "20:774"], ["20:776", "20:777"], ["20:779", "20:780"], ["20:782", "20:783"]];
  set("20:771", "To'yxona menyusi");
  if (!state.menu.length) {
    wrap.style.display = "none";
    return;
  }
  const groups = {};
  state.menu.forEach((m) => (groups[m.category_display || "Taomlar"] ||= []).push(m.name));
  const entries = Object.entries(groups);
  rows.forEach(([a, b], i) => {
    const entry = entries[i];
    const row = byF(a)?.parentElement;
    if (!entry) {
      if (row) row.style.display = "none";
      return;
    }
    set(a, entry[0]);
    set(b, `${entry[1].length} xil`);
    if (row) onClick(row, () => modal(entry[0], { html: entry[1].map((n) => `<div class="joy-modal-row">${escapeHtml(n)}</div>`).join("") }));
  });
}

function totals() {
  const hall = state.halls[state.hallIndex];
  const pack = state.packages[state.packageIndex];
  const food = pack ? Number(pack.price_per_person) * state.guests : 0;
  const rent = hall?.all_price ? Number(hall.all_price) : 0;
  return { hall, pack, food, rent, total: food + rent, deposit: Number(hall?.deposit_amount || 0) };
}

function renderCalc() {
  const { hall, pack, food, rent, total, deposit } = totals();
  set("20:787", "Tadbir turi");
  set("20:795", state.date ? humanDate(state.date) : "Kalendardan sanani tanlang");
  set("20:801", String(state.guests));
  set("20:812", pack ? `${pack.dish_count} xil taom — ${money(pack.price_per_person)}` : state.packages.length ? "Faqat zal ijarasi" : "Paketlar yo'q");
  set("20:835", pack ? `Menyu (${state.guests} × ${Number(pack.price_per_person).toLocaleString("ru-RU").replace(/,/g, " ")})` : "Menyu");
  set("20:836", pack ? money(food).replace(" so'm", "") : "—");
  set("20:841", "Zal ijarasi");
  set("20:842", hall?.all_price ? money(rent).replace(" so'm", "") : "Bepul");
  set("20:846", total ? money(total) : "Kelishiladi");
  set("20:847", deposit ? `Band qilish uchun depozit: ${money(deposit)}` : "Depozit talab qilinmaydi");
}

const EVENTS = ["To'y", "Nikoh", "Fotiha", "Tug'ilgan kun", "Yubiley", "Korporativ", "Boshqa"];
let eventType = EVENTS[0];

function wireCalc() {
  const hide = (node) => node && (node.style.display = "none");
  hide(byF("20:815"));
  hide(byF("20:838")?.parentElement);
  const eventBox = byF("20:789")?.parentElement;
  onClick(eventBox, () => choose(eventBox, EVENTS.map((e) => [e, e]), (v) => {
    eventType = v;
    set("20:789", v);
  }, { selected: eventType }));
  const dateBox = byF("20:795")?.parentElement;
  onClick(dateBox, () => byF("20:576")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  const stepper = byF("20:802");
  if (stepper) {
    stepper.style.cursor = "pointer";
    stepper.addEventListener("click", (event) => {
      const rect = stepper.getBoundingClientRect();
      const plus = event.clientX > rect.left + rect.width / 2;
      const max = state.halls[state.hallIndex]?.people || 5000;
      const step = state.guests >= 100 ? 10 : 5;
      state.guests = Math.max(1, Math.min(max, state.guests + (plus ? step : -step)));
      if (plus && state.guests === max) toast(`Bu zal ${max} kishilik.`);
      renderCalc();
    });
  }
  const guestsText = byF("20:801");
  if (guestsText) {
    guestsText.style.cursor = "text";
    guestsText.title = "Sonini yozish uchun bosing";
    onClick(guestsText, async () => {
      const value = parseInt((await ask("Mehmonlar soni", { value: String(state.guests), type: "number", inputmode: "numeric", ok: "Tayyor" })) || "", 10);
      if (!value) return;
      const max = state.halls[state.hallIndex]?.people || 5000;
      state.guests = Math.max(1, Math.min(max, value));
      if (value > max) toast(`Bu zal eng ko'pi bilan ${max} kishilik.`, "error");
      renderCalc();
    });
  }
  const packBox = byF("20:812")?.parentElement;
  onClick(packBox, () => {
    if (!state.packages.length) return toast("Bu to'yxona hali menyu paketlarini kiritmagan.");
    choose(packBox, [[-1, "Faqat zal ijarasi"], ...state.packages.map((p, i) => [i, `${p.dish_count} xil taom — ${money(p.price_per_person)}`])], (v) => {
      state.packageIndex = Number(v);
      renderCalc();
    }, { selected: state.packageIndex });
  });
  const book = buttonOf(byF("20:848")) || byF("20:848");
  onClick(book, () => startBooking(book));
  const visit = buttonOf(byF("20:855")) || byF("20:855");
  onClick(visit, () => contactModal("Ko'rikka yozilish"));
}

async function contactModal(title) {
  let b = state.business;
  if (session.isAuthenticated()) {
    try {
      b = await request(`/businesses/${businessId}/`);
    } catch {}
  }
  const tg = b.telegram_username ? b.telegram_username.replace(/^@/, "") : "";
  const phone = b.phone_number || "";
  const html = b.contacts_locked && !session.isAuthenticated()
    ? `<p>Joy egasining aloqa ma'lumotlarini ko'rish uchun tizimga kiring.</p><div class="joy-modal-actions"><a class="joy-btn" href="/kirish/?next=${encodeURIComponent(location.pathname)}">Kirish</a></div>`
    : `<p>Zalni oldindan borib ko'rish uchun joy egasi bilan bog'laning:</p>
       ${phone ? `<a class="joy-modal-row" href="tel:${escapeHtml(phone)}"><div>Telefon</div><div>${escapeHtml(phone)}</div></a>` : ""}
       ${tg ? `<a class="joy-modal-row" href="https://t.me/${escapeHtml(tg)}" target="_blank" rel="noopener"><div>Telegram</div><div>@${escapeHtml(tg)}</div></a>` : ""}
       <a class="joy-modal-row" href="${escapeHtml(mapLink(b))}" target="_blank" rel="noopener"><div>Manzil</div><div>${escapeHtml(b.address || b.district || "Xaritada")}</div></a>`;
  modal(title, { html });
}

function pickDishes(pack) {
  return new Promise((resolve) => {
    const node = document.createElement("div");
    const items = state.menu;
    if (items.length < pack.dish_count) {
      toast("To'yxona menyusida yetarli taom yo'q. Paketsiz bron qiling yoki joy egasi bilan bog'laning.", "error");
      resolve(null);
      return;
    }
    node.innerHTML = `<p style="margin:0 0 10px;color:#665E55">Aynan ${pack.dish_count} xil taom belgilang.</p>` +
      items.map((m) => `<label class="joy-modal-row" style="cursor:pointer"><span>${escapeHtml(m.name)}<small>${escapeHtml(m.category_display || "")}</small></span><input type="checkbox" value="${m.id}" style="width:auto;margin:0"></label>`).join("") +
      `<div class="joy-modal-actions" style="margin-top:16px"><button class="joy-btn">Davom etish</button></div>`;
    const { close } = modal("Taomlarni tanlang", { node });
    node.querySelector("button").addEventListener("click", () => {
      const picked = Array.from(node.querySelectorAll("input:checked")).map((i) => i.value);
      if (picked.length !== pack.dish_count) {
        toast(`${pack.dish_count} ta taom tanlang (hozir ${picked.length} ta).`, "error");
        return;
      }
      close();
      resolve(picked);
    });
  });
}

async function startBooking(button) {
  const { hall, pack } = totals();
  if (!hall) return toast("Bu to'yxonada zal yo'q.", "error");
  if (!state.date) {
    toast("Avval kalendardan bo'sh sanani tanlang.", "error");
    byF("20:576")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (!state.openDates.has(state.date)) {
    toast("Bu sana uchun to'yxona jadvali hali ochilmagan. Joy egasi bilan bog'laning.", "error");
    contactModal("Sana bo'yicha kelishish");
    return;
  }
  if (!requireLogin()) return;
  let me = session.user();
  try {
    me = await request("/auth/me/");
    session.setUser(me);
  } catch (error) {
    return fail(error);
  }
  if (!me.phone_number) {
    const phone = await ask("Telefon raqamingiz", { value: "+998 ", type: "tel", inputmode: "tel", hint: "To'yxona siz bilan shu raqam orqali bog'lanadi.", ok: "Davom etish" });
    if (phone === null) return;
    const digits = (phone || "").replace(/\D/g, "").replace(/^998/, "");
    if (digits.length !== 9) return toast("Telefon raqami noto'g'ri.", "error");
    try {
      me = await request("/auth/me/", { method: "PATCH", body: { phone_number: "+998" + digits } });
      session.setUser(me);
    } catch (error) {
      return fail(error);
    }
  }
  let menuItems = [];
  if (pack) {
    menuItems = await pickDishes(pack);
    if (!menuItems) return;
  }
  const lines = [
    `${state.business.name} · ${hall.name}`,
    `${humanDate(state.date)} · ${state.guests} kishi · ${eventType}`,
    `Taxminiy jami: ${totals().total ? money(totals().total) : "kelishiladi"}`,
  ];
  if (!(await confirmBox("Bronni tasdiqlang", lines.join("\n"), { ok: "Bronni yuborish", cancel: "Orqaga" }))) return;
  await busy(button, async () => {
    try {
      const reservation = await request("/reservations/", {
        method: "POST",
        body: {
          hall: hall.id,
          date: state.date,
          guests_count: state.guests,
          dish_count: pack ? pack.dish_count : null,
          menu_items: menuItems,
          special_request: `Tadbir: ${eventType}`,
        },
      });
      window.location.href = `/bron/${reservation.id}/?yangi=1`;
    } catch (error) {
      fail(error);
    }
  });
}

async function fillPhotos(b) {
  let photos = [];
  try {
    const data = await api(`/businesses/${businessId}/photos/`);
    photos = (Array.isArray(data) ? data : data.results || []).map((p) => p.image);
  } catch {}
  if (b.cover_photo) photos.unshift(b.cover_photo);
  photos = [...new Set(photos)];
  ["20:508", "20:510", "20:512", "20:513"].forEach((id, i) => setPhoto(byF(id), photos[i]));
  set("20:520", photos.length ? `${photos.length} rasm` : "Rasmlar");
  const open = () => photos.length
    ? modal(`${b.name} — rasmlar`, { html: `<div class="joy-modal-grid">${photos.map((u) => `<a href="${escapeHtml(u)}" target="_blank" rel="noopener"><img loading="lazy" src="${escapeHtml(u)}" alt=""></a>`).join("")}</div>` })
    : toast("Bu joy hali rasm yuklamagan.");
  onClick(byF("20:520")?.parentElement, open);
  ["20:508", "20:510", "20:512", "20:513"].forEach((id) => onClick(byF(id), open));
}

async function wireShareSave(b) {
  const share = byF("20:502")?.parentElement;
  const save = byF("20:506")?.parentElement;
  onClick(share, async () => {
    const url = window.location.origin + window.location.pathname;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: `${b.name} · Joyband`, url });
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }
    shareLink(url, `${b.name} — Joyband orqali bron qiling`);
  });
  const label = byF("20:506");
  const heart = save?.querySelector("path");
  const paint = () => {
    if (label) label.textContent = state.favorite ? "Saqlangan" : "Saqlash";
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
      await request(`/favorites/${b.id}/`, { method: state.favorite ? "DELETE" : "POST" });
      state.favorite = !state.favorite;
      paint();
      toast(state.favorite ? "Saqlanganlarga qo'shildi." : "Saqlanganlardan olib tashlandi.");
    } catch (error) {
      fail(error);
    }
  });
}

async function load() {
  captureCalendar();
  let b;
  try {
    b = await api(`/businesses/${businessId}/`);
  } catch {
    set("20:492", "Joy topilmadi");
    return;
  }
  state.business = b;
  state.halls = (b.halls || []).slice().sort((x, y) => y.people - x.people);
  state.packages = (b.dish_pricing || []).slice().sort((x, y) => x.dish_count - y.dish_count);
  state.packageIndex = state.packages.length ? Math.min(1, state.packages.length - 1) : -1;
  state.guests = Math.min(300, state.halls[0]?.people || 300);
  if (query.get("sana") && query.get("sana") >= isoDate(new Date())) {
    state.date = query.get("sana");
    const d = parseDate(state.date);
    state.month = new Date(d.getFullYear(), d.getMonth(), 1);
  }
  document.title = `${b.name} · Joyband`;
  set("20:489", `Bosh sahifa  /  To'yxonalar  /  ${b.name}`);
  onClick(byF("20:489"), () => (window.location.href = "/toyxonalar/"));
  set("20:492", b.name);
  set("20:496", Number(b.rating_avg || 0).toFixed(1));
  const maxPeople = Math.max(0, ...state.halls.map((h) => h.people));
  set("20:497", [`· ${b.reviews_count || 0} ta sharh`, b.district, maxPeople ? `${maxPeople.toLocaleString("ru-RU").replace(/,/g, " ")} mehmongacha` : ""].filter(Boolean).join("  ·  "));
  try {
    const data = await api(`/businesses/${businessId}/venue-menu/`, { page_size: 100 });
    state.menu = data.results || [];
  } catch {}
  fillPhotos(b);
  wireShareSave(b);
  renderFacts(b);
  renderHalls();
  renderPackages();
  renderMenuSection();
  wireCalendarNav();
  wireCalc();
  renderCalc();
  await loadMonth();
  const page = document.querySelector(".fpage");
  if (page) page.style.minHeight = "0";
}

load();
