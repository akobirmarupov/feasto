import {
  CUISINES, DISTRICTS, REGIONS, regionName, api, asLink, byF, choose, dayOptions, guestOptions, hhmm, humanDate, isoDate,
  money, onClick, setPhoto, styleOf, timeOptions, toInput, today, slotTimes,
} from "../data.js";

const isVenue = window.location.pathname.startsWith("/toyxonalar");
const type = isVenue ? "venue" : "restaurant";
const query = new URLSearchParams(window.location.search);
const page = Math.max(1, parseInt(query.get("page") || "1", 10));
const PAGE_SIZE = 5;
const KIND = { choyxona: "Choyxonalar", kafe: "Kafe va qahvaxonalar" };
const kind = KIND[query.get("tur")] ? query.get("tur") : "";

const ON = "background:#EEF3F0;border-radius:8.0px;border:1.0px solid #9DBBAF;display:flex;flex-direction:row;gap:6.0px;justify-content:flex-start;align-items:center;padding:9.0px 12.0px 9.0px 12.0px;overflow:hidden;box-sizing:border-box;cursor:pointer";
const OFF = "background:#FFFFFF;border-radius:8.0px;border:1.0px solid #D1C8BA;display:flex;flex-direction:row;gap:6.0px;justify-content:flex-start;align-items:center;padding:9.0px 12.0px 9.0px 12.0px;overflow:hidden;box-sizing:border-box;cursor:pointer";

const bind = (root, name) => root.querySelector(`[data-bind="${name}"]`);
const setBind = (root, name, value) => {
  const node = bind(root, name);
  if (node) node.textContent = value;
  return node;
};

function go(changes) {
  const url = new URL(window.location.href);
  Object.entries(changes).forEach(([k, v]) => {
    if (v === "" || v === null || v === undefined) url.searchParams.delete(k);
    else url.searchParams.set(k, v);
  });
  url.searchParams.delete("page");
  window.location.href = url.pathname + url.search;
}

function chip(textId, active, label) {
  const text = byF(textId);
  if (!text) return null;
  const box = text.parentElement;
  if (label) text.textContent = label;
  box.setAttribute("style", active ? ON : OFF);
  const chev = box.querySelector('[data-n="icon/chev"] path');
  if (chev) chev.setAttribute("stroke", active ? "#0B3B2E" : "#8A8177");
  text.style.color = active ? "#0B3B2E" : "#1A1714";
  return box;
}

function wireFilters() {
  const searchText = byF("17:1550");
  if (searchText) {
    const input = toInput(searchText, { placeholder: "Joy nomi yoki taom", value: query.get("q") || "", name: "q" });
    input.type = "search";
    input.addEventListener("keydown", (e) => e.key === "Enter" && go({ q: input.value.trim() }));
    input.addEventListener("search", () => !input.value && go({ q: "" }));
  }

  const date = query.get("sana") || "";
  const time = query.get("vaqt") || "";
  const whenLabel = date ? `${humanDate(date)}${time ? ", " + time : ""}` : "Istalgan kun";
  const when = chip("17:1552", Boolean(date), whenLabel);
  onClick(when, () => choose(when, [["", "Istalgan kun"], ...dayOptions(30)], (d) => {
    if (!d) return go({ sana: "", vaqt: "" });
    choose(when, [["", "Istalgan vaqt"], ...timeOptions()], (t) => go({ sana: d, vaqt: t }));
  }, { selected: date }));

  const guests = query.get("kishi") || "";
  const guestsBox = chip("17:1556", Boolean(guests), guests ? `${guests} kishi` : "Mehmonlar");
  onClick(guestsBox, () => choose(guestsBox, [["", "Istalgan"], ...guestOptions(isVenue ? 1000 : 30).filter(([n]) => !isVenue || n % 50 === 0 || n < 10)], (v) => go({ kishi: v }), { selected: guests }));

  const district = query.get("tuman") || "";
  const region = query.get("viloyat") || "";
  const districtBox = chip("17:1560", Boolean(district || region), district || regionName(region) || "Hudud");
  onClick(districtBox, () => choose(districtBox, [["", "Butun O'zbekiston"], ...REGIONS], (v) => {
    if (v !== "toshkent_sh") return go({ viloyat: v, tuman: "" });
    choose(districtBox, [["", "Butun Toshkent shahri"], ...DISTRICTS.map((d) => [d, d])], (t) => go({ viloyat: v, tuman: t }), { selected: district });
  }, { selected: region }));

  const sort = query.get("tartib") || "";
  const SORT_LABELS = { "": "Tavsiya etilgan", reyting: "Reyting bo'yicha", sharh: "Sharhlar soni", yangi: "Yangi joylar", narx: "Arzonroq" };
  const priceBox = chip("17:1564", sort === "narx", "Narx");
  onClick(priceBox, () => go({ tartib: sort === "narx" ? "" : "narx" }));

  const cuisine = query.get("oshxona") || "";
  const cuisineBox = chip("17:1568", Boolean(cuisine), cuisine ? CUISINES.find(([k]) => k === cuisine)?.[1] || "Oshxona" : "Oshxona");
  if (isVenue && cuisineBox) cuisineBox.style.display = "none";
  onClick(cuisineBox, () => choose(cuisineBox, [["", "Barchasi"], ...CUISINES], (v) => go({ oshxona: v }), { selected: cuisine }));

  const extras = byF("17:1572")?.parentElement;
  if (extras) extras.style.display = "none";

  const freeOnly = query.get("bosh") === "1";
  const toggle = byF("17:1576");
  if (toggle) {
    toggle.style.background = freeOnly ? "#2F6B5A" : "#D1C8BA";
    toggle.style.justifyContent = freeOnly ? "flex-end" : "flex-start";
    onClick(toggle.parentElement, () => go({ bosh: freeOnly ? "" : "1" }));
  }

  const sortText = byF("17:1582");
  if (sortText) {
    sortText.textContent = SORT_LABELS[sort] || SORT_LABELS[""];
    const box = sortText.parentElement;
    onClick(box, () => choose(box, Object.entries(SORT_LABELS), (v) => go({ tartib: v }), { selected: sort }));
  }

  const map = bind(document, "map");
  if (map) {
    map.title = "Xaritada ko'rish";
    onClick(map, () => window.open(`https://www.google.com/maps/search/${encodeURIComponent((isVenue ? "to'yxona " : "restoran ") + (district || regionName(query.get("viloyat")) || "O'zbekiston"))}`, "_blank", "noopener"));
  }
}

async function fillSlots(card, business, link) {
  const labels = Array.from(card.querySelectorAll('[data-bind="slot"]'));
  const row = bind(card, "slots");
  if (isVenue) {
    if (row) row.style.visibility = "hidden";
    return;
  }
  const day = query.get("sana") || today();
  const dayLabel = row?.querySelector("[data-f]:first-child");
  if (dayLabel && !dayLabel.firstElementChild && day !== today()) dayLabel.textContent = humanDate(day, { weekday: false }) + ":";
  try {
    const data = await api(`/businesses/${business.id}/availability/`, { date: day, page_size: 50 });
    const free = slotTimes(data.results || [], day, labels.length);
    labels.forEach((label, i) => {
      const box = label.parentElement;
      if (!free[i]) {
        box.style.display = "none";
        return;
      }
      const start = hhmm(free[i].start_time);
      label.textContent = start;
      box.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        window.location.href = `/biznes/${business.id}/?sana=${day}&vaqt=${start}`;
      });
    });
    if (!free.length && row) {
      labels.forEach((label) => (label.parentElement.style.display = "none"));
      const other = Array.from(row.querySelectorAll("[data-f]")).find((n) => n.textContent.trim() === "Boshqa vaqt");
      if (other) other.textContent = "Bu kunga bo'sh vaqt yo'q — boshqa kunni tanlang";
    }
  } catch {
    if (row) row.style.visibility = "hidden";
  }
}

function renderCard(card, business) {
  setBind(card, "title", business.name);
  setBind(card, "rating", Number(business.rating_avg || 0).toFixed(1));
  setBind(card, "reviews", `(${business.reviews_count || 0})`);
  const meta = [business.cuisine_display || business.business_type_display, business.district];
  if (business.min_day_price) meta.push("~" + money(business.min_day_price));
  setBind(card, "meta", meta.filter(Boolean).join(" · "));
  setBind(card, "desc", business.description || "");
  const tags = [];
  if (business.rooms_count) tags.push(`${business.rooms_count} ta xona`);
  if (business.halls_count) tags.push(`${business.halls_count} ta zal`);
  if (business.max_capacity) tags.push(`${business.max_capacity} kishigacha`);
  if (business.open_time && business.close_time) tags.push(`${hhmm(business.open_time)} – ${hhmm(business.close_time)}`);
  setBind(card, "tags", tags.join(" · "));
  setPhoto(bind(card, "photo"), business.cover_photo);
}

function shortPrice(value) {
  const v = Number(value) || 0;
  if (v >= 1e6) return `${(v / 1e6).toFixed(v % 1e6 ? 1 : 0).replace(".", ",")} mln so'm`;
  return `${Math.round(v / 1000)}k so'm`;
}

function fillPins(items) {
  const map = bind(document, "map");
  if (!map) return;
  const pins = Array.from(map.querySelectorAll("[data-f]")).filter((n) => !n.firstElementChild && /so'm$/.test(n.textContent.trim()));
  const priced = items.filter((b) => Number(b.min_day_price) > 0);
  pins.forEach((label, i) => {
    const pill = label.parentElement;
    const business = priced[i];
    if (!business) {
      pill.style.display = "none";
      return;
    }
    label.textContent = shortPrice(business.min_day_price);
    pill.title = business.name;
    pill.style.cursor = "pointer";
    pill.addEventListener("click", (event) => {
      event.stopPropagation();
      window.location.href = `/biznes/${business.id}/`;
    });
  });
}

const SORT_API = { reyting: "rating", sharh: "reviews", yangi: "new", narx: "price" };

async function load() {
  const title = kind ? KIND[kind] : isVenue ? "To'yxonalar" : "Restoranlar";
  const place = regionName(query.get("viloyat"));
  setBind(document, "heading", place ? `${place}: ${title.toLowerCase()}` : `O'zbekistondagi ${title.toLowerCase()}`);
  setBind(document, "crumb", `Bosh sahifa  /  ${title}`);
  document.title = `${title} · Joyband`;
  const crumb = bind(document, "crumb");
  if (crumb) {
    crumb.style.cursor = "pointer";
    crumb.addEventListener("click", () => (window.location.href = "/"));
  }
  const free = query.get("bosh") === "1";
  const params = {
    type,
    page,
    page_size: PAGE_SIZE,
    search: [query.get("q"), kind].filter(Boolean).join(" "),
    district: query.get("tuman"),
    region: query.get("viloyat"),
    cuisine: query.get("oshxona"),
    guests: query.get("kishi"),
    date: free ? query.get("sana") || today() : query.get("sana"),
    ordering: SORT_API[query.get("tartib")] || "",
  };
  let data;
  try {
    data = await api("/businesses/", params);
  } catch {
    setBind(document, "subheading", "Ma'lumotlarni yuklab bo'lmadi. Sahifani yangilang.");
    return;
  }
  const items = data.results || [];
  fillPins(items);
  setBind(document, "subheading", `${data.count} ta joy${query.get("sana") ? ` · ${humanDate(query.get("sana"))}` : ""}`);
  const cards = Array.from(document.querySelectorAll('[data-bind="card"]'));
  if (!cards.length) return;
  const parent = cards[0].parentElement;
  const template = cards[0].cloneNode(true);
  const anchor = cards[cards.length - 1].nextSibling;
  cards.forEach((card) => card.remove());
  items.forEach((business) => {
    const card = template.cloneNode(true);
    parent.insertBefore(card, anchor);
    renderCard(card, business);
    const link = asLink(card, `/biznes/${business.id}/${query.get("sana") ? `?sana=${query.get("sana")}` : ""}`);
    fillSlots(link, business, link);
  });
  const from = data.count ? (page - 1) * PAGE_SIZE + 1 : 0;
  const to = (page - 1) * PAGE_SIZE + items.length;
  setBind(document, "summary", data.count ? `${data.count} tadan ${from}–${to}` : "");
  const pager = bind(document, "pager");
  if (pager) {
    const totalPages = data.total_pages || Math.ceil(data.count / PAGE_SIZE) || 1;
    if (totalPages <= 1) {
      pager.style.visibility = "hidden";
    } else {
      const buttons = Array.from(pager.querySelectorAll(":scope > *"));
      const numbered = buttons.filter((b) => /^\d+$/.test(b.textContent.trim()));
      const first = Math.max(1, Math.min(page - 1, totalPages - numbered.length + 1));
      const active = styleOf(numbered[0]);
      const idle = styleOf(numbered[1] || numbered[0]);
      numbered.forEach((button, i) => {
        const n = first + i;
        if (n > totalPages) {
          button.style.display = "none";
          return;
        }
        const look = n === page ? active : idle;
        button.setAttribute("style", look.box);
        const label = button.querySelector("[data-f]");
        if (label) {
          label.setAttribute("style", look.text);
          label.textContent = String(n);
        } else button.textContent = String(n);
      });
      buttons.forEach((button) => {
        const label = button.textContent.trim();
        const target = label === "Keyingi" ? page + 1 : parseInt(label, 10);
        if (!target || target > totalPages) {
          if (label === "Keyingi") button.style.visibility = "hidden";
          return;
        }
        const url = new URL(window.location.href);
        url.searchParams.set("page", target);
        asLink(button, url.pathname + url.search);
      });
    }
  }
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "joy-empty";
    empty.textContent = "Bu shartlarga mos joy topilmadi. Filtrlarni o'zgartirib ko'ring.";
    parent.insertBefore(empty, anchor);
  }
}

wireFilters();
load();
