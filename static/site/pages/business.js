import {
  api, buttonOf, byF, busy, choose, fail, formatPhone, fullPhone, money, onClick, request, session, toInput, toast,
} from "../data.js";

const DRAFT = "joyband.application";
const state = { yearly: false, plans: [], settings: null, type: "restaurant", plan: null };

const set = (id, value) => {
  const node = byF(id);
  if (node) node.textContent = value;
  return node;
};

function plansFor(type) {
  return state.plans.filter((p) => p.business_type === type).sort((a, b) => a.duration_months - b.duration_months);
}

function pick(type) {
  const list = plansFor(type);
  if (!list.length) return null;
  return state.yearly ? list[list.length - 1] : list[0];
}

function renderPrices() {
  const fmt = (n) => Math.round(Number(n)).toLocaleString("ru-RU").replace(/,/g, " ");
  const trial = state.settings?.trial_days || state.plans[0]?.trial_days || 7;
  set("20:1130", "0");
  set("20:1131", `${trial} kun`);
  set("20:1128", "Sinab ko'rish uchun");
  set("20:1143", `${trial} kunlik bepul sinov`);
  const biz = pick("restaurant");
  const pro = pick("venue");
  set("20:1154", "Restoran");
  set("20:1156", "Restoran va kafelar uchun");
  set("20:1158", biz ? fmt(biz.price_per_month) : "—");
  set("20:1159", biz && biz.duration_months > 1 ? `so'm / oy · ${biz.duration_label}` : "so'm / oy");
  set("20:1190", "To'yxona");
  set("20:1191", "To'yxona va banket zallari uchun");
  set("20:1193", pro ? fmt(pro.price_per_month) : "—");
  set("20:1194", pro && pro.duration_months > 1 ? `so'm / oy · ${pro.duration_label}` : "so'm / oy");
  const longest = [...plansFor("restaurant"), ...plansFor("venue")].reduce((m, p) => (p.duration_months > (m?.duration_months || 0) ? p : m), null);
  const firstMonthly = longest ? plansFor(longest.business_type)[0] : null;
  const discount = longest && firstMonthly ? Math.round((1 - Number(longest.price_per_month) / Number(firstMonthly.price_per_month)) * 100) : 0;
  set("20:1123", longest && longest.duration_months > 1 ? `${longest.duration_label}${discount > 0 ? ` (−${discount}%)` : ""}` : "Uzoq muddat");
  const monthly = byF("20:1121")?.parentElement;
  const long = byF("20:1123")?.parentElement;
  if (monthly && long) {
    if (!renderPrices.on) {
      renderPrices.on = { box: monthly.getAttribute("style"), text: byF("20:1121").getAttribute("style") };
      renderPrices.off = { box: long.getAttribute("style"), text: byF("20:1123").getAttribute("style") };
    }
    const [a, b] = state.yearly ? [renderPrices.off, renderPrices.on] : [renderPrices.on, renderPrices.off];
    monthly.setAttribute("style", a.box);
    byF("20:1121").setAttribute("style", a.text);
    long.setAttribute("style", b.box);
    byF("20:1123").setAttribute("style", b.text);
    monthly.style.cursor = long.style.cursor = "pointer";
  }
}

function wireToggle() {
  const monthly = byF("20:1121")?.parentElement;
  const long = byF("20:1123")?.parentElement;
  onClick(monthly, () => {
    state.yearly = false;
    renderPrices();
  });
  onClick(long, () => {
    state.yearly = true;
    renderPrices();
  });
}

function goForm(type, plan) {
  state.type = type;
  state.plan = plan;
  set("20:1275", type === "venue" ? "To'yxona" : "Restoran");
  byF("20:1256")?.scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => document.querySelector('input[name="business_name"]')?.focus(), 500);
  const label = plan ? `${type === "venue" ? "To'yxona" : "Restoran"} · ${plan.duration_label} — ${money(plan.price)}` : "Bepul sinov";
  set("20:1257", `Tanlangan tarif: ${label}. Menejerimiz siz bilan bog'lanib, joyingizni platformaga qo'shadi.`);
}

function wirePlans() {
  [["20:1132", null], ["20:1160", "restaurant"], ["20:1195", "venue"]].forEach(([id, type]) => {
    const button = buttonOf(byF(id)) || byF(id);
    if (!button) return;
    if (button.tagName === "A") button.removeAttribute("href");
    onClick(button, () => goForm(type || state.type, type ? pick(type) : null));
  });
  const contact = buttonOf(byF("20:1224")) || byF("20:1224");
  onClick(contact, () => {
    const tg = (state.settings?.admin_telegram || "@upnur_soft").replace(/^@/, "");
    window.open(`https://t.me/${tg}`, "_blank", "noopener");
  });
}

const FAQ = [
  ["20:1235", "20:1238", "Ariza qoldirganingizdan so'ng menejer bog'lanadi. Ma'lumotlar to'liq bo'lsa, joyingiz bir kun ichida platformada paydo bo'ladi."],
  ["20:1241", null, "Yo'q. Joyband bronlardan komissiya olmaydi — siz faqat tanlangan tarif bo'yicha obuna to'laysiz."],
  ["20:1246", null, "Depozitni mijoz to'g'ridan-to'g'ri sizning administratoringizga to'laydi. Joyband pulni o'zida ushlab qolmaydi."],
  ["20:1251", null, "Ha. Obuna muddati tugagach istalgan boshqa tarifni tanlashingiz mumkin — boshqaruv panelidagi \"Obuna\" bo'limi orqali."],
];

function wireFaq() {
  const answerStyle = byF("20:1238")?.getAttribute("style") || "";
  FAQ.forEach(([qid, aid, text]) => {
    const q = byF(qid);
    if (!q) return;
    const item = q.parentElement?.parentElement || q.parentElement;
    let answer = aid ? byF(aid) : null;
    if (!answer) {
      answer = document.createElement("div");
      answer.setAttribute("style", answerStyle);
      answer.style.display = "none";
      item.appendChild(answer);
    }
    answer.textContent = text;
    onClick(q.parentElement, () => {
      answer.style.display = answer.style.display === "none" ? "" : "none";
    });
  });
}

function wireForm() {
  const user = session.user();
  const draft = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(DRAFT) || "null");
    } catch {
      return null;
    }
  })();
  const name = toInput(byF("20:1271"), { placeholder: "Masalan: Zarafshon Terrace", name: "business_name", maxlength: 200, value: draft?.name || "" });
  const person = toInput(byF("20:1280"), { placeholder: "Ism familiya", name: "contact_name", maxlength: 150, value: draft?.person || user?.full_name || "" });
  const phone = toInput(byF("20:1284"), { placeholder: "+998 90 123 45 67", type: "tel", inputmode: "tel", name: "tel", value: draft?.phone || (user?.phone_number ? "+998 " + formatPhone(user.phone_number) : "+998 ") });
  phone.addEventListener("input", () => (phone.value = "+998 " + formatPhone(phone.value)));
  if (draft?.type) state.type = draft.type;
  set("20:1275", state.type === "venue" ? "To'yxona" : "Restoran");
  const typeBox = byF("20:1275")?.parentElement;
  onClick(typeBox, () => choose(typeBox, [["restaurant", "Restoran"], ["venue", "To'yxona"]], (v, l) => {
    state.type = v;
    if (state.plan && state.plan.business_type !== v) state.plan = pick(v);
    set("20:1275", l);
  }, { selected: state.type }));

  const submit = buttonOf(byF("20:1285")) || byF("20:1285");
  if (submit?.tagName === "A") submit.removeAttribute("href");
  onClick(submit, () => busy(submit, async () => {
    const values = { name: name.value.trim(), person: person.value.trim(), phone: phone.value, type: state.type };
    if (values.name.length < 3) {
      toast("Joy nomini kiriting (kamida 3 ta belgi).", "error");
      return name.focus();
    }
    if (!values.person) {
      toast("Mas'ul shaxsning ismini kiriting.", "error");
      return person.focus();
    }
    const tel = fullPhone(values.phone);
    if (!tel) {
      toast("Telefon raqamini to'liq kiriting: +998 XX XXX XX XX", "error");
      return phone.focus();
    }
    if (!session.isAuthenticated()) {
      sessionStorage.setItem(DRAFT, JSON.stringify(values));
      toast("Arizani yuborish uchun Google orqali kiring — ma'lumotlaringiz saqlandi.");
      setTimeout(() => (window.location.href = "/kirish/?next=" + encodeURIComponent("/biznes-uchun/#ariza")), 1000);
      return;
    }
    try {
      const me = await request("/auth/me/", { method: "PATCH", body: { full_name: values.person, phone_number: tel } });
      session.setUser(me);
      await request("/business-applications/", {
        method: "POST",
        body: { business_type: state.type, business_name: values.name, plan: state.plan?.business_type === state.type ? state.plan.id : null },
      });
      sessionStorage.removeItem(DRAFT);
      name.value = "";
      toast("Ariza qabul qilindi! Menejerimiz tez orada siz bilan bog'lanadi.");
      set("20:1257", "Arizangiz ko'rib chiqilmoqda. Tasdiqlangach boshqaruv paneli ochiladi.");
    } catch (error) {
      fail(error);
    }
  }));
  if (window.location.hash === "#ariza") setTimeout(() => byF("20:1256")?.scrollIntoView({ block: "start" }), 300);
}

async function showExisting() {
  if (!session.isAuthenticated()) return;
  try {
    const app = await request("/business-applications/my/");
    if (app && app.status) {
      const text = app.status === "approved"
        ? `"${app.business_name}" arizangiz tasdiqlangan — boshqaruv paneliga o'ting: /panel/`
        : app.status === "rejected"
          ? `"${app.business_name}" arizangiz rad etilgan. Yangi ariza yuborishingiz mumkin.`
          : `"${app.business_name}" arizangiz ko'rib chiqilmoqda.`;
      set("20:1257", text);
    }
  } catch {}
}

async function load() {
  wireToggle();
  wirePlans();
  wireFaq();
  wireForm();
  try {
    const [plans, settings] = await Promise.all([api("/subscription-plans/"), api("/settings/")]);
    state.plans = Array.isArray(plans) ? plans : plans.results || [];
    state.settings = settings;
  } catch {}
  renderPrices();
  showExisting();
}

load();
