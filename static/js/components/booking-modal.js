/**
 * Bron qilish oynasi — restoran va to'yxona uchun ikki xil oqim.
 *
 * Restoran: sana → vaqt oralig'i (XOHLAGANCHA davomiylik) → mehmonlar → taom
 * To'yxona: sana → mehmonlar → (agar bo'lsa) taom paketi va taomlar
 *
 * To'yxonada summa IKKI QISMDAN yig'iladi va ikkinchisi IXTIYORIY:
 *
 *   1. BIR KUNLIK IJARA (`hall.all_price`) — zalning o'zi uchun,
 *      masalan 15 000 000 so'm. Mehmonlar soniga bog'liq emas.
 *   2. TAOM (`dish_pricing`) — xohlasa. To'y egasi 1, 2 yoki 3 xil
 *      taomni to'yxonadan buyurtma qiladi va bu qism kishi boshiga
 *      hisoblanadi. Xohlamasa — oshpazni o'zi olib keladi.
 *
 * Ya'ni odam zalni tanlaydi, sanani belgilaydi va boshqa hech narsaga
 * tegmasdan "Zalni band qilish" tugmasini bosa oladi. Taom kerak bo'lsa
 * — paketni tanlaydi va menyudan AYNAN shuncha xil taom belgilaydi.
 *
 * YAGONA QAT'IY QOIDA: taom soni tanlangan bo'lsa, menyudan aynan
 * shuncha taom belgilanmaguncha bron ketmaydi — server ham shuni
 * tekshiradi.
 *
 * `pricing_mode` shu ikki qismning qaysi biri mavjudligini aytadi:
 * `combined` (ikkalasi), `per_person`, `fixed`, `unset`.
 *
 * Menyu bu yerda MATN QATORI ko'rinishida: chapda nomi va narxi, o'ngda
 * kichik rasm. Detal sahifasidagi katta kartochkali to'r tanlash uchun
 * noqulay edi — narx rasm ostida qolib ketardi.
 */
import { api } from "../core/api.js";
import { auth } from "../core/auth.js";
import { ROUTES } from "../core/config.js";
import { t } from "../core/i18n.js";
import { openModal, modal } from "../ui/modal.js";
import { toast } from "../ui/toast.js";
import { esc, busy } from "../ui/dom.js";
import { icon } from "../ui/icons.js";
import { ensurePhone } from "./phone-gate.js";
import { money, timeLabel, todayISO, dateLabel, imageUrl } from "../ui/format.js";

/** Vaqt tanlash qadami (daqiqa). 30 daqiqa — 1 soatlik ham, 5 soatlik ham bo'ladi. */
const STEP_MIN = 30;

/** Bitta bronga tirkash mumkin bo'lgan taomlar soni (server ham shuni tekshiradi). */
const MAX_MENU_ITEMS = 20;

const state = {
  type: null,       // "restaurant" | "venue"
  business: null,
  room: null,
  hall: null,
  date: "",
  startMin: null,   // yarim tundan boshlab daqiqa
  endMin: null,
  busyRanges: [],
  openHour: 8,
  closeHour: 23,
  isOpen: false,
  guests: 2,
  dishCount: null,
  pricingMode: "unset",   // "combined" | "per_person" | "fixed" | "unset"
  pricing: [],
  busyDates: [],
  menuIds: [],
  menu: [],
  note: "",
  step: "form",
};

/* ---------- vaqt yordamchilari ---------- */
function toMin(value) {
  const [h, m] = String(value).split(":");
  return Number(h) * 60 + Number(m || 0);
}
function fromMin(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function rangeIsBusy(startMin, endMin) {
  return state.busyRanges.some((range) => {
    const busyStart = toMin(range.start_time);
    const busyEnd = toMin(range.end_time);
    return startMin < busyEnd && endMin > busyStart;
  });
}

/**
 * Bron qilishdan oldingi tekshiruvlar.
 *
 * Ilgari bu yerda SMS tasdig'i talab qilinardi va odam `/tasdiqlash/`
 * sahifasiga QUVIB CHIQARILARDI — tanlagan sanasi, xonasi, hammasi
 * yo'qolardi va qaytib kelgach boshidan boshlashi kerak edi.
 *
 * Endi SMS yo'q: raqam shu yerda, kichik oynada bir marta so'raladi
 * va foydalanuvchi o'z joyida qoladi.
 */
async function ensureCanBook() {
  if (!auth.isAuthenticated()) {
    window.location.href = `${ROUTES.login}?next=${encodeURIComponent(window.location.pathname)}`;
    return false;
  }
  const user = auth.user();

  // Platforma egasi bron QILMAYDI — u bronlarni boshqaradi.
  // Server ham rad etadi (`IsCustomer`); bu yerda sababni oldindan
  // aytamiz, aks holda odam formani to'ldirib, oxirida xato ko'rardi.
  if (user?.is_staff) {
    toast.error(t("booking.staffCannot"));
    return false;
  }
  // Aloqa raqami — joy egasi mehmonga qo'ng'iroq qilishi uchun.
  // Bor bo'lsa oyna umuman ochilmaydi.
  return ensurePhone();
}

// ===================================================================
// Restoran
// ===================================================================
export async function openRoomBooking(business, room) {
  if (!(await ensureCanBook())) return;

  Object.assign(state, {
    type: "restaurant", business, room, hall: null,
    date: todayISO(1), startMin: null, endMin: null,
    guests: Math.min(2, room.capacity), menuIds: [], note: "", step: "form",
    // To'yxona oqimidan qolgan qiymatlarni tozalaymiz — oyna bitta
    // umumiy `state` ustida ishlaydi va ikkinchi marta ochilganda eski
    // paket "yopishib" qolmasligi kerak.
    dishCount: null, pricingMode: "unset", pricing: [], busyDates: [],
  });

  openModal("<div id='booking-body'></div>", { wide: true });
  await loadBusyHours();
  renderBody();
}

async function loadBusyHours() {
  try {
    const data = await api.rooms.busyHours(state.room.id, state.date);
    state.busyRanges = data.busy_ranges || [];
    state.openHour = data.open_time ? parseInt(data.open_time, 10) : 8;
    state.closeHour = data.close_time ? parseInt(data.close_time, 10) : 23;
    state.isOpen = data.is_open;
  } catch {
    state.busyRanges = [];
    state.isOpen = false;
  }
}

function hourIsBusy(hour) {
  return rangeIsBusy(hour * 60, (hour + 1) * 60);
}

/** Gridda soat bosilishi: birinchi bosish — boshlanish, ikkinchisi — tugash. */
function clickHour(hour) {
  const clicked = hour * 60;
  if (state.startMin === null || state.endMin !== null || clicked <= state.startMin) {
    state.startMin = clicked;
    state.endMin = null;
  } else {
    const end = clicked + 60;
    if (rangeIsBusy(state.startMin, end)) {
      toast.error(t("booking.rangeBusy"));
      return;
    }
    state.endMin = end;
  }
  renderBody();
}

function hourGridHtml() {
  if (!state.isOpen) {
    return `<p class="form-alert">${esc(t("booking.closedDay"))}</p>`;
  }
  let cells = "";
  for (let hour = state.openHour; hour < state.closeHour; hour += 1) {
    const busyCell = hourIsBusy(hour);
    const selected =
      state.startMin !== null &&
      hour * 60 >= state.startMin &&
      hour * 60 < (state.endMin ?? state.startMin + 60);
    const cls = busyCell ? "busy" : selected ? "sel" : "free";
    cells += `<button type="button" class="hour-cell ${cls}" ${busyCell ? "disabled" : ""}
                data-hour="${hour}">${String(hour).padStart(2, "0")}:00</button>`;
  }
  return `
    <div class="hour-grid">${cells}</div>
    <div class="hour-legend">
      <span><i class="l-free"></i>${esc(t("booking.free"))}</span>
      <span><i class="l-sel"></i>${esc(t("booking.selected"))}</span>
      <span><i class="l-busy"></i>${esc(t("booking.busy"))}</span>
    </div>`;
}

/**
 * Aniq vaqt tanlagichi.
 *
 * Grid faqat soatma-soat ko'rsatadi; bu yerda esa yarim soatlik qadam
 * bilan XOHLAGANCHA davomiylikni tanlash mumkin — 1 soatdan tortib
 * kechgacha. Ilgari oraliq amalda ikki soatga qotib qolgandek edi.
 */
function timePickerHtml() {
  if (!state.isOpen) return "";

  const openMin = state.openHour * 60;
  const closeMin = state.closeHour * 60;

  const options = (selected, from, to) => {
    let html = "";
    for (let m = from; m <= to; m += STEP_MIN) {
      html += `<option value="${m}" ${selected === m ? "selected" : ""}>${fromMin(m)}</option>`;
    }
    return html;
  };

  const start = state.startMin ?? openMin;
  const duration = state.startMin !== null && state.endMin !== null
    ? state.endMin - state.startMin
    : null;

  return `
    <div class="field-row" style="margin-top:var(--sp-3)">
      <div class="field">
        <label for="bk-start">${esc(t("booking.start"))}</label>
        <select class="select" id="bk-start">${options(state.startMin, openMin, closeMin - STEP_MIN)}</select>
      </div>
      <div class="field">
        <label for="bk-end">${esc(t("booking.end"))}</label>
        <select class="select" id="bk-end">${options(state.endMin, start + STEP_MIN, closeMin)}</select>
      </div>
    </div>
    <p class="small muted">
      ${duration
        ? `${esc(t("booking.selected"))}: <b>${fromMin(state.startMin)} – ${fromMin(state.endMin)}</b>
           (${(duration / 60).toFixed(duration % 60 ? 1 : 0)} ${esc(t("booking.hours"))}) ·
           <button type="button" class="link-btn" data-reset-hours>${esc(t("booking.clear"))}</button>`
        : esc(t("booking.durationHint"))}
    </p>`;
}

// ===================================================================
// To'yxona
// ===================================================================
export async function openHallBooking(business, hall, pricing) {
  if (!(await ensureCanBook())) return;

  const packages = (pricing || []).slice().sort((a, b) => a.dish_count - b.dish_count);
  const hasDayRent = hall.all_price != null;

  // Rejimni MA'LUMOTNING O'ZIDAN chiqaramiz, `pricing_mode` ni esa
  // faqat zaxira sifatida ishlatamiz.
  //
  // Sabab: `pricing_mode` butun BIZNES darajasida hisoblanadi, ijara
  // narxi esa har bir ZALDA alohida. Bitta to'yxonada ijarasi bor zal
  // ham, bo'lmagani ham bo'lishi mumkin — mijoz esa aynan bittasini
  // tanlab turibdi. Shu tanlangan zal bo'yicha hukm qilish to'g'riroq.
  const mode = packages.length && hasDayRent
    ? "combined"
    : packages.length ? "per_person"
    : hasDayRent ? "fixed"
    : "unset";

  Object.assign(state, {
    type: "venue", business, hall, room: null,
    date: todayISO(14), guests: Math.min(100, hall.people),
    // TAOM SONI BOSHIDA TANLANMAGAN bo'ladi — agar ijara bo'lsa.
    //
    // Chunki asosiy oqim shu: odam zalni bir kunga oladi, ovqatni esa
    // o'zi tashkil qiladi. Paketni oldindan tanlab qo'yish unga
    // "taom majburiy" degan taassurot berardi va u tanlamagan narsasi
    // uchun summani ko'rib turardi.
    //
    // Ijara yo'q bo'lsa (faqat kishi boshiga narx) — birinchi paket
    // tanlanadi, aks holda ekranda umuman narx ko'rinmasdi.
    dishCount: mode === "per_person" ? packages[0].dish_count : null,
    pricingMode: mode,
    menuIds: [], note: "", step: "form",
    pricing: packages, busyDates: [],
  });

  openModal("<div id='booking-body'></div>", { wide: true });

  try {
    const data = await api.halls.busyDates(hall.id, { date_from: todayISO() });
    state.busyDates = data.busy_dates || [];
  } catch {
    state.busyDates = [];
  }
  renderBody();
}

/**
 * Tanlangan paketning kishi boshiga narxi, yoki `null` — paket
 * tanlanmagan (ovqatni to'y egasi o'zi tashkil qiladi).
 */
function pricePerPerson() {
  if (!state.dishCount) return null;
  const row = (state.pricing || []).find((p) => p.dish_count === state.dishCount);
  return row ? Number(row.price_per_person) : null;
}

/** Zalning bir kunlik ijarasi, yoki `null` — egasi kiritmagan. */
function dayRentPrice() {
  return state.hall?.all_price != null ? Number(state.hall.all_price) : null;
}

/** Taom qismi: kishi boshiga narx × mehmonlar. Paket tanlanmasa `null`. */
function foodTotal() {
  const perPerson = pricePerPerson();
  return perPerson === null ? null : perPerson * (Number(state.guests) || 0);
}

/**
 * Bronning umumiy summasi, yoki `null` — narx hali ma'lum emas.
 *
 * `null` bilan `0` ni ATAYLAB ajratamiz: nol summa mijozga "bepul" deb
 * ko'rinadi va bu yolg'on va'da bo'lardi.
 */
function totalPrice() {
  const rent = dayRentPrice();
  const food = foodTotal();
  if (rent === null && food === null) return null;
  return (rent || 0) + (food || 0);
}

/** Narx bor bo'lsa pul ko'rinishida, bo'lmasa chiziqcha. */
function priceLabel(value) {
  return value === null || value === undefined ? "—" : money(value);
}

function depositAmount() {
  return state.type === "restaurant"
    ? Number(state.room?.deposit_amount || 0)
    : Number(state.hall?.deposit_amount || 0);
}

// ===================================================================
// Chizish
// ===================================================================
/**
 * Menyu ro'yxati — chapda nomi va narxi, o'ngda kichik rasm.
 * Bron oynasida faqat SHU ko'rinish ishlatiladi; detal sahifasidagi
 * to'liq menyu kartochkali holida qoladi.
 */
function menuPickHtml(items, { max }) {
  if (!items?.length) return "";

  // Sarlavha oqimning HOZIRGI holatini aytadi.
  //
  // Paket tanlangan bo'lsa taom tanlash MAJBURIY bo'lib qoladi va buni
  // yashirish mumkin emas: odam tugmani bosib, xatoni oxirida ko'rardi.
  // Paket tanlanmagan bo'lsa — menyu shunchaki istak ro'yxati.
  const required = state.type === "venue" && Boolean(state.dishCount);
  const title = required
    ? t("booking.pickDishesRequired", {
        count: state.dishCount, picked: state.menuIds.length, max,
      })
    : t("booking.pickDishesOptional", { picked: state.menuIds.length });

  return `
    <label class="small strong" style="display:block;margin:var(--sp-5) 0 var(--sp-2)">${esc(title)}</label>
    <div class="pick-list">
      ${items.map((item) => `
        <button type="button" class="pick-row ${state.menuIds.includes(item.id) ? "checked" : ""}"
                data-menu="${esc(item.id)}">
          <span class="tick">${icon("check")}</span>
          <span class="info">
            <b>${esc(item.name)}</b>
            <span>${esc(item.category_display || state.business.name)}</span>
          </span>
          <span class="price">${item.price ? money(item.price) : "—"}</span>
          <img class="thumb" src="${esc(imageUrl(item.photo))}" alt="" loading="lazy">
        </button>`).join("")}
    </div>`;
}

function renderBody() {
  const container = document.getElementById("booking-body");
  if (!container) return;

  if (state.step === "confirm") {
    container.innerHTML = confirmHtml();
  } else if (state.step === "done") {
    container.innerHTML = doneHtml();
  } else {
    container.innerHTML = state.type === "restaurant" ? restaurantFormHtml() : venueFormHtml();
  }
  bindEvents(container);
}

function restaurantFormHtml() {
  return `
    <h2>${esc(state.room.name)}</h2>
    <p class="muted small">${esc(state.business.name)} · ${icon("clock")} ${timeLabel(state.business.open_time) || "—"}–${timeLabel(state.business.close_time) || "—"}</p>

    <div class="field" style="margin-top:var(--sp-5)">
      <label for="bk-date">${esc(t("booking.date"))}</label>
      <input class="input" id="bk-date" type="date" value="${state.date}" min="${todayISO()}">
    </div>

    <label class="small strong" style="display:block;margin:var(--sp-4) 0 var(--sp-2)">${esc(t("booking.selectTime"))}</label>
    ${hourGridHtml()}
    ${timePickerHtml()}

    <div class="field" style="margin-top:var(--sp-4)">
      <label for="bk-guests">${esc(t("booking.guests"))} (${esc(t("booking.upToPeople", { count: state.room.capacity }))})</label>
      <input class="input" id="bk-guests" type="number" inputmode="numeric"
             min="1" max="${state.room.capacity}" value="${state.guests}">
    </div>

    ${menuPickHtml(state.menu, { max: menuLimit() })}

    <div class="field" style="margin-top:var(--sp-4)">
      <label for="bk-note">${esc(t("booking.note"))}</label>
      <textarea class="textarea" id="bk-note" rows="2"
        placeholder="${esc(t("booking.notePlaceholder"))}">${esc(state.note)}</textarea>
    </div>

    <button class="btn btn-primary btn-block btn-lg" style="margin-top:var(--sp-5)"
            data-next ${state.endMin === null ? "disabled" : ""}>${esc(t("booking.bookRoom"))}</button>`;
}

/**
 * Taom paketi tanlagichi.
 *
 * Egasi kishi boshiga narx kiritgan bo'lsa chiziladi — ijara bor-yo'qligidan
 * qat'i nazar. Aynan shu joyda to'y egasi hal qiladi: ovqatni to'yxonadan
 * buyurtma qilamanmi yoki o'zim tashkil qilamanmi.
 *
 * "Taom kerak emas" kataki BIRINCHI turadi va ijara mavjud bo'lganda u
 * boshlang'ich holat. Sababi: tanlangan paketni QAYTARIB OLISH yo'li
 * bo'lishi kerak. Ilgari bir marta bosilgan katakni bekor qilib
 * bo'lmasdi — odam faqat oynani yopib, qaytadan ochishi mumkin edi.
 */
function dishPickerHtml() {
  if (!state.pricing?.length) return "";

  const canSkip = dayRentPrice() !== null;

  const skipChip = canSkip ? `
    <button type="button" class="dish-chip ${state.dishCount === null ? "active" : ""}"
            data-dish="0">
      <b class="small">${esc(t("booking.noFood"))}</b>
      <div class="p">${esc(t("booking.noFoodHint"))}</div>
    </button>` : "";

  const chips = state.pricing.map((row) => `
    <button type="button" class="dish-chip ${state.dishCount === row.dish_count ? "active" : ""}"
            data-dish="${row.dish_count}">
      <b class="small">${esc(t("booking.dishKinds", { count: row.dish_count }))}</b>
      <div class="p">${esc(t("booking.perPersonPrice", { price: money(row.price_per_person) }))}</div>
    </button>`).join("");

  return `
    <label class="small strong" style="display:block;margin:var(--sp-4) 0 var(--sp-2)">
      ${esc(t("booking.foodFromVenue"))} ${canSkip ? `<span class="muted">${esc(t("booking.optional"))}</span>` : ""}
    </label>
    <div class="dish-row">${skipChip}${chips}</div>`;
}

/**
 * Narx qutisi — ikki qism qatorma-qator, ostida yig'indi.
 *
 * Nima uchun yig'indini bir qatorda ko'rsatmaymiz: 51 000 000 degan
 * raqamni ko'rgan odam "nega bunchalik?" deb so'raydi. Ijara va ovqat
 * alohida turgan qutida esa savol tug'ilmaydi — u qaysi qismdan voz
 * kechishi mumkinligini ham darhol ko'radi.
 */
function venueTotalHtml() {
  const rent = dayRentPrice();
  const perPerson = pricePerPerson();
  const food = foodTotal();

  if (rent === null && food === null) {
    return `
      <p class="small muted" style="margin-top:var(--sp-5)">
        ${esc(t("booking.noPriceHint"))}
      </p>`;
  }

  const rows = [
    rent !== null
      ? `<div class="row"><span>${esc(t("booking.dayRent"))} <span class="muted">${esc(t("booking.wholeHall"))}</span></span>
           <b>${money(rent)}</b></div>` : "",
    food !== null
      ? `<div class="row"><span>${esc(t("booking.dishKinds", { count: state.dishCount }))} —
           ${money(perPerson)} × ${esc(t("booking.peopleCount", { count: state.guests || 0 }))}</span><b>${money(food)}</b></div>` : "",
  ].join("");

  // Yig'indi qatori faqat IKKALA qism ham bo'lganda ma'noga ega —
  // bitta qatorni o'ziga o'zini qo'shib ko'rsatish ortiqcha shovqin.
  const grand = rent !== null && food !== null
    ? `<div class="row grand"><span>${esc(t("booking.total"))}</span><b>${money(totalPrice())}</b></div>`
    : `<div class="row grand"><span>${esc(t("booking.total"))}</span><b>${priceLabel(totalPrice())}</b></div>`;

  const hint = food === null && rent !== null
    ? `<p class="small muted" style="margin-top:var(--sp-2)">
         ${esc(t("booking.rentHint"))}
       </p>`
    : "";

  return `
    <div class="total-box" style="margin-top:var(--sp-5)">
      ${rows}
      ${grand}
      ${hint}
    </div>`;
}

function venueFormHtml() {
  const dateBusy = state.busyDates.includes(state.date);

  return `
    <h2>${esc(state.hall.name)}</h2>
    <p class="muted small">${esc(state.business.name)} · ${esc(t("booking.upToPeople", { count: state.hall.people }))}</p>

    <div class="field" style="margin-top:var(--sp-5)">
      <label for="bk-date">${esc(t("booking.dateHall"))}</label>
      <input class="input" id="bk-date" type="date" value="${state.date}" min="${todayISO()}">
    </div>
    ${dateBusy ? `<p class="form-alert">${icon("ban")} ${esc(t("booking.dateBusy"))}</p>` : ""}

    ${dishPickerHtml()}

    <div class="field" style="margin-top:var(--sp-4)">
      <label for="bk-guests">${esc(t("booking.guests"))}</label>
      <input class="input" id="bk-guests" type="number" inputmode="numeric"
             min="1" max="${state.hall.people}" value="${state.guests}">
    </div>

    ${menuPickHtml(state.menu, { max: menuLimit() })}

    <div id="bk-total">${venueTotalHtml()}</div>

    ${state.dishCount && state.menuIds.length !== state.dishCount ? `
      <p class="form-alert" style="margin-top:var(--sp-4)">
        ${esc(t("booking.dishesAlert", { count: state.dishCount, picked: state.menuIds.length }))}
      </p>` : ""}

    <button class="btn btn-primary btn-block btn-lg" style="margin-top:var(--sp-5)"
            data-next ${dateBusy ? "disabled" : ""}>${esc(t("booking.bookHall"))}</button>`;
}

/**
 * Nechta taom tanlash mumkin.
 *
 * To'yxonada paket tanlangan bo'lsa — aynan shuncha, ko'p ham, kam ham
 * emas: mijoz to'lagan narx bilan tanlagan taomlari mos kelishi kerak.
 * Paket tanlanmagan bo'lsa menyu shunchaki istak ro'yxati va cheklov
 * yo'q (serverdagi 20 ta chegarasidan boshqa).
 */
function menuLimit() {
  if (state.type === "restaurant") return MAX_MENU_ITEMS;
  return state.dishCount || MAX_MENU_ITEMS;
}

function confirmHtml() {
  const isRestaurant = state.type === "restaurant";
  return `
    <h2>${esc(t("booking.confirm"))}</h2>
    <div class="notice">
      <p>${icon("wave")} ${esc(t(isRestaurant ? "booking.confirmHintRoom" : "booking.confirmHintHall"))}</p>
      <p>${t(isRestaurant ? "booking.depositHintRoom" : "booking.depositHint", {
           amount: `<b>${money(depositAmount())}</b>`,
         })}</p>
    </div>

    <div class="total-box" style="margin-top:var(--sp-4)">
      <div class="row"><span>${esc(t("booking.date"))}</span><b>${dateLabel(state.date)}</b></div>
      ${isRestaurant
        ? `<div class="row"><span>${esc(t("booking.time"))}</span><b>${fromMin(state.startMin)} – ${fromMin(state.endMin)}</b></div>`
        : state.dishCount
          ? `<div class="row"><span>${esc(t("booking.dishCount"))}</span><b>${esc(t("booking.dishKindsShort", { count: state.dishCount }))}</b></div>`
          : ""}
      <div class="row"><span>${esc(t("booking.guestsShort"))}</span><b>${esc(t("booking.peopleCount", { count: state.guests }))}</b></div>
      ${confirmPriceRowHtml(isRestaurant)}
      <div class="row"><span>${esc(t("booking.deposit"))}</span><b>${money(depositAmount())}</b></div>
    </div>

    <div class="row row-2" style="margin-top:var(--sp-5)">
      <button class="btn btn-outline" style="flex:1" data-back>${icon("chevronLeft")} ${esc(t("booking.back"))}</button>
      <button class="btn btn-primary" style="flex:2" data-submit>${esc(t("booking.submit"))}</button>
    </div>`;
}

/**
 * Tasdiqlash ekranidagi narx qatori.
 *
 * Narx noma'lum bo'lsa qator UMUMAN chizilmaydi — "Umumiy summa: 0 so'm"
 * degan yozuv mijozga bepul deb tuyulardi.
 */
function confirmPriceRowHtml(isRestaurant) {
  if (isRestaurant) return "";

  const total = totalPrice();
  if (total === null) {
    return `<div class="row"><span>${esc(t("booking.total"))}</span><b>${esc(t("booking.priceOnRequest"))}</b></div>`;
  }

  const rent = dayRentPrice();
  const food = foodTotal();
  return [
    rent !== null ? `<div class="row"><span>${esc(t("booking.dayRent"))}</span><b>${money(rent)}</b></div>` : "",
    food !== null ? `<div class="row"><span>${esc(t("booking.foodFor", { count: state.guests }))}</span><b>${money(food)}</b></div>` : "",
    `<div class="row grand"><span>${esc(t("booking.total"))}</span><b>${money(total)}</b></div>`,
  ].join("");
}

function doneHtml() {
  const telegram = state.business.telegram_username
    ? `@${state.business.telegram_username}`
    : "@upnur_soft";
  const handle = telegram.replace("@", "");
  return `
    <h2>${icon("checkCircle")} ${esc(t("booking.sent"))}</h2>
    <div class="notice">
      <p>${t("booking.doneStatus", { status: `<b>«${esc(t("booking.statusPending"))}»</b>` })}</p>
      <p>${t("booking.doneTelegram", {
           handle: `<b>${esc(telegram)}</b>`,
           amount: `<b>${money(depositAmount())}</b>`,
         })}</p>
    </div>
    <a class="tg-line" style="margin-top:var(--sp-4)" href="https://t.me/${esc(handle)}"
       target="_blank" rel="noopener">
      <span class="ic">${icon("send")}</span>
      <span>${esc(t("booking.telegramLine", { handle: telegram }))}</span>
    </a>
    <a class="btn btn-primary btn-block btn-lg" style="margin-top:var(--sp-5)"
       href="${ROUTES.myBookings}">${esc(t("booking.myBookings"))}</a>`;
}

function bindEvents(container) {
  container.querySelector("#bk-date")?.addEventListener("change", async (event) => {
    state.date = event.target.value;
    state.startMin = null;
    state.endMin = null;
    if (state.type === "restaurant") await loadBusyHours();
    renderBody();
  });

  /* MEHMONLAR SONI.

     Ilgari har bir bosilgan raqamda `renderBody()` chaqirilardi —
     butun oyna qaytadan chizilar, maydon esa yo'q qilinib, o'rniga
     yangisi yasalardi. Natijada fokus yo'qolardi va yozilayotgan son
     `state.guests` dagi qiymatga qaytib ketardi: odam "500" yozmoqchi
     bo'lsa, "5" dan keyin maydon qaytadan tug'ilib, kursor uchib
     ketardi. Shuning uchun sonni faqat strelkachalar bilan bittalab
     oshirish mumkin edi.

     Endi maydonga TEGILMAYDI. Sondan bog'liq yagona narsa — yig'indi
     qatori, u esa o'z o'rami ichida alohida yangilanadi.

     `|| 0` — `|| 1` emas: maydonni tozalab, yangi son yozmoqchi
     bo'lgan odamda bo'sh maydon darhol "1" ga aylanmasligi kerak. */
  const guestsInput = container.querySelector("#bk-guests");

  const refreshTotal = () => {
    const totalBox = container.querySelector("#bk-total");
    if (totalBox) totalBox.innerHTML = venueTotalHtml();
  };

  guestsInput?.addEventListener("input", (event) => {
    state.guests = Number(event.target.value) || 0;
    refreshTotal();
  });

  /* Yozib bo'lgach (maydondan chiqqanda) son chegaraga solinadi:
     bo'sh yoki noldan kichik bo'lsa — 1, zal sig'imidan ko'p bo'lsa —
     sig'imning o'zi. Ilgari cheklov faqat serverda edi va odam
     "Band qilish" ni bosgandan keyin xato ko'rardi. */
  guestsInput?.addEventListener("change", (event) => {
    const max = Number(event.target.max) || Infinity;
    const clamped = Math.min(max, Math.max(1, Number(event.target.value) || 1));
    state.guests = clamped;
    event.target.value = String(clamped);
    refreshTotal();
  });

  container.querySelector("#bk-note")?.addEventListener("input", (event) => {
    state.note = event.target.value;
  });

  container.querySelectorAll("[data-hour]").forEach((button) => {
    button.addEventListener("click", () => clickHour(Number(button.dataset.hour)));
  });

  container.querySelector("#bk-start")?.addEventListener("change", (event) => {
    state.startMin = Number(event.target.value);
    if (state.endMin !== null && state.endMin <= state.startMin) state.endMin = null;
    renderBody();
  });

  container.querySelector("#bk-end")?.addEventListener("change", (event) => {
    const end = Number(event.target.value);
    const start = state.startMin ?? state.openHour * 60;
    if (rangeIsBusy(start, end)) {
      toast.error(t("booking.rangeBusy"));
      return;
    }
    state.startMin = start;
    state.endMin = end;
    renderBody();
  });

  container.querySelector("[data-reset-hours]")?.addEventListener("click", () => {
    state.startMin = null;
    state.endMin = null;
    renderBody();
  });

  container.querySelectorAll("[data-dish]").forEach((button) => {
    button.addEventListener("click", () => {
      // "0" — "Taom kerak emas" kataki. Paket bekor qilinganda tanlangan
      // taomlar ham tozalanadi: aks holda ular bronga yashirincha
      // qo'shilib ketardi va mijoz ko'rmagan buyurtma paydo bo'lardi.
      const value = Number(button.dataset.dish);
      state.dishCount = value || null;
      if (!state.dishCount) {
        state.menuIds = [];
      } else if (state.menuIds.length > state.dishCount) {
        state.menuIds = state.menuIds.slice(0, state.dishCount);
      }
      renderBody();
    });
  });

  container.querySelectorAll("[data-menu]").forEach((node) => {
    node.addEventListener("click", () => {
      const id = node.dataset.menu;
      const index = state.menuIds.indexOf(id);
      if (index >= 0) {
        state.menuIds.splice(index, 1);
      } else {
        const max = menuLimit();
        if (state.menuIds.length >= max) {
          toast.error(t("booking.maxDishes", { max }));
          return;
        }
        state.menuIds.push(id);
      }
      renderBody();
    });
  });

  container.querySelector("[data-next]")?.addEventListener("click", () => {
    // Taom paketi tanlangan bo'lsa, menyudan AYNAN shuncha taom
    // belgilanishi shart — server ham xuddi shuni tekshiradi. Bu yerda
    // oldindan aytamiz, aks holda odam tasdiqlash ekraniga o'tib,
    // xatoni oxirgi bosishda ko'rardi.
    if (state.type === "venue" && state.dishCount && state.menuIds.length !== state.dishCount) {
      toast.error(
        t("booking.dishesToast", {
          count: state.dishCount, picked: state.menuIds.length,
        })
      );
      return;
    }
    state.step = "confirm";
    renderBody();
  });

  container.querySelector("[data-back]")?.addEventListener("click", () => {
    state.step = "form";
    renderBody();
  });

  container.querySelector("[data-submit]")?.addEventListener("click", async (event) => {
    const done = busy(event.currentTarget);
    try {
      const payload = state.type === "restaurant"
        ? {
            room: state.room.id,
            date: state.date,
            start_time: fromMin(state.startMin),
            end_time: fromMin(state.endMin),
            guests_count: state.guests,
            menu_items: state.menuIds,
            special_request: state.note,
          }
        : {
            hall: state.hall.id,
            date: state.date,
            guests_count: state.guests,
            // Qishloq oqimida taom soni degan tushuncha yo'q — maydonni
            // umuman yubormaymiz, `null` yuborishning ham hojati yo'q.
            ...(state.dishCount ? { dish_count: state.dishCount } : {}),
            menu_items: state.menuIds,
            special_request: state.note,
          };

      await api.reservations.create(payload);
      state.step = "done";
      renderBody();
    } catch (error) {
      toast.fromError(error);
      if (error.status === 409) {
        state.step = "form";
        if (state.type === "restaurant") await loadBusyHours();
        renderBody();
      }
    } finally {
      done();
    }
  });
}

/** Menyu ro'yxatini oynaga uzatish (detal sahifasi allaqachon yuklab olgan). */
export function setBookingMenu(items) {
  state.menu = items || [];
}
