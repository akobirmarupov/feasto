import {
  REGIONS, slotTimes, allByName, api, buttonOf, byF, busy, choose, dayOptions, fail, fillList, fillVenueCard,
  guestOptions, isoDate, onClick, request, session, timeOptions, toInput, toast,
} from "../data.js";

const search = { type: "restaurant", region: "", date: isoDate(new Date()), time: "19:30", guests: 2 };

function field(valueId) {
  const value = byF(valueId);
  return { value, box: value?.parentElement?.parentElement };
}

function wireSearch() {
  const type = field("17:1172");
  const where = field("17:1179");
  const date = field("17:1186");
  const time = field("17:1193");
  const guests = field("17:1200");
  if (!type.box) return;
  date.value.textContent = dayOptions(1)[0][1];
  onClick(type.box, () => choose(type.box, [["restaurant", "Restoran"], ["venue", "To'yxona"]], (v, l) => {
    search.type = v;
    type.value.textContent = l;
  }, { selected: search.type }));
  where.value.textContent = "Butun O'zbekiston";
  onClick(where.box, () => choose(where.box, [["", "Butun O'zbekiston"], ...REGIONS], (v, l) => {
    search.region = v;
    where.value.textContent = l;
  }, { selected: search.region }));
  onClick(date.box, () => choose(date.box, dayOptions(30), (v, l) => {
    search.date = v;
    date.value.textContent = l;
  }, { selected: search.date }));
  onClick(time.box, () => choose(time.box, timeOptions(), (v) => {
    search.time = v;
    time.value.textContent = v;
  }, { selected: search.time }));
  onClick(guests.box, () => choose(guests.box, guestOptions(30), (v, l) => {
    search.guests = v;
    guests.value.textContent = l;
  }, { selected: search.guests }));
  const go = buttonOf(byF("17:1203")) || byF("17:1203");
  onClick(go, () => {
    const params = new URLSearchParams();
    if (search.region) params.set("viloyat", search.region);
    params.set("sana", search.date);
    params.set("vaqt", search.time);
    params.set("kishi", search.guests);
    window.location.href = `${search.type === "venue" ? "/toyxonalar/" : "/restoranlar/"}?${params}`;
  });
}

function wirePopular() {
  const node = byF("17:1210");
  if (!node) return;
  const text = node.textContent;
  const [head, rest] = text.split(/:\s+/, 2);
  if (!rest) return;
  node.textContent = "";
  node.append(document.createTextNode(head + ":  "));
  rest.split(/\s+·\s+/).forEach((word, i, arr) => {
    const link = document.createElement("a");
    link.href = `/restoranlar/?q=${encodeURIComponent(word.trim())}`;
    link.textContent = word.trim();
    link.style.textDecoration = "underline";
    link.style.textUnderlineOffset = "3px";
    node.append(link);
    if (i < arr.length - 1) node.append(document.createTextNode("  ·  "));
  });
}

function wireFeedback() {
  const placeholder = byF("17:1465");
  if (!placeholder) return;
  const input = toInput(placeholder, { placeholder: "Taklifingizni yozing…", maxlength: 2000, name: "feedback" });
  const send = buttonOf(byF("17:1466")) || byF("17:1466");
  const submit = () => busy(send, async () => {
    const message = input.value.trim();
    if (message.length < 10) {
      toast("Fikringizni biroz to'liqroq yozing — kamida 10 ta belgi.", "error");
      input.focus();
      return;
    }
    const user = session.user();
    try {
      await request("/feedback/", { method: "POST", body: { kind: "idea", message, contact: user?.phone_number || user?.email || "" } });
      input.value = "";
      input.placeholder = "✓ Rahmat! Taklifingiz yuborildi. Yana yozishingiz mumkin…";
      input.blur();
      toast("Rahmat! Taklifingiz jamoamizga yetkazildi.");
    } catch (error) {
      fail(error);
    }
  });
  onClick(send, submit);
  input.addEventListener("keydown", (e) => e.key === "Enter" && submit());
}

async function loadTonight() {
  let data;
  try {
    data = await api("/businesses/", { type: "restaurant", page_size: 4 });
  } catch {
    return;
  }
  const items = (data.results || []).slice(0, 4);
  document.querySelectorAll(".frame-d, .frame-m").forEach((frame) => {
    const cards = allByName(frame, "VenueCard");
    if (cards.length) fillList(cards, items, (card, business) => fillVenueCard(card, business));
    if (!cards.length) fillMobile(frame, items);
  });
}

function fillMobile(frame, items) {
  const titles = ["22:707", "22:723"];
  titles.forEach((id, i) => {
    const business = items[i];
    const title = byF(id, frame);
    if (!title) return;
    const card = title.closest('[data-f="22:704"], [data-f="22:720"]') || title.parentElement?.parentElement;
    if (!business) {
      if (card) card.style.visibility = "hidden";
      return;
    }
    title.textContent = business.name;
    const rating = byF(i ? "22:727" : "22:711", frame);
    if (rating) rating.textContent = Number(business.rating_avg || 0).toFixed(1);
    const meta = byF(i ? "22:728" : "22:712", frame);
    if (meta) meta.textContent = [business.cuisine_display || business.business_type_display, business.district].filter(Boolean).join(" · ");
    const photo = byF(i ? "22:721" : "22:705", frame);
    if (photo && business.cover_photo) photo.style.background = `url('${business.cover_photo}') center/cover no-repeat`;
    if (card) onClick(card, () => (window.location.href = `/biznes/${business.id}/`));
    if (card) fillMobileSlots(card, business);
  });
  const row = byF("22:703", frame);
  if (row) {
    row.style.overflowX = "auto";
    row.style.scrollSnapType = "x mandatory";
    row.style.scrollbarWidth = "none";
  }
}

async function fillMobileSlots(card, business) {
  const labels = Array.from(card.querySelectorAll("[data-f]")).filter((n) => !n.firstElementChild && /^\d\d:\d\d$/.test(n.textContent.trim()));
  try {
    const data = await api(`/businesses/${business.id}/availability/`, { date: isoDate(new Date()), page_size: 50 });
    const free = slotTimes(data.results || [], isoDate(new Date()), labels.length);
    labels.forEach((label, i) => {
      if (free[i]) label.textContent = free[i].start_time.slice(0, 5);
      else label.parentElement.style.display = "none";
    });
  } catch {
    labels.forEach((label) => (label.parentElement.style.display = "none"));
  }
}

function wireBell() {
  const frame = document.querySelector(".frame-m");
  const bell = frame && Array.from(frame.querySelectorAll('[data-n="icon/bell"]'))[0];
  const box = bell?.parentElement;
  if (box) onClick(box, () => (window.location.href = session.isAuthenticated() ? "/bronlarim/" : "/kirish/"));
}

async function loadCounts() {
  const pairs = [
    ["count-restaurant", { type: "restaurant" }, "ta joy"],
    ["count-venue", { type: "venue" }, "ta zal"],
    ["count-choyxona", { type: "restaurant", search: "choyxona" }, "ta joy"],
    ["count-kafe", { type: "restaurant", search: "kafe" }, "ta joy"],
  ];
  await Promise.all(pairs.map(async ([bind, params, unit]) => {
    try {
      const data = await api("/businesses/", { ...params, page_size: 1 });
      document.querySelectorAll(`[data-bind="${bind}"]`).forEach((node) => (node.textContent = `${data.count} ${unit}`));
    } catch {}
  }));
}

function wireMobileSearch() {
  const frame = document.querySelector(".frame-m");
  if (!frame) return;
  const box = byF("22:688", frame);
  const text = byF("22:692", frame);
  if (text && box) {
    const input = toInput(text, { placeholder: "Restoran, taom yoki tuman", name: "q" });
    input.type = "search";
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && input.value.trim()) window.location.href = `/restoranlar/?q=${encodeURIComponent(input.value.trim())}`;
    });
  }
  const place = byF("22:685", frame);
  const placeBox = place?.parentElement;
  if (placeBox) {
    place.textContent = "O'zbekiston";
    onClick(placeBox, () => choose(placeBox, REGIONS, (v) => (window.location.href = `/restoranlar/?viloyat=${encodeURIComponent(v)}`)));
  }
}

function wireBudget() {
  const btn = byF("17:1365");
  if (btn && !btn.closest("a")) onClick(btn, () => (window.location.href = "/toyxonalar/"));
}

wireSearch();
wirePopular();
wireFeedback();
wireMobileSearch();
wireBudget();
wireBell();
loadTonight();
loadCounts();
