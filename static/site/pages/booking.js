import {
  api, buttonOf, byF, busy, fail, formatPhone, fullPhone, humanDate, money, onClick, request,
  requireLogin, session, setPhoto, toInput, toast,
} from "../data.js";

const businessId = window.location.pathname.split("/")[2];
const query = new URLSearchParams(window.location.search);
const params = {
  room: query.get("room"),
  date: query.get("date"),
  start: query.get("start"),
  end: query.get("end"),
  guests: parseInt(query.get("guests") || "2", 10) || 2,
};

function commonAncestor(a, b) {
  if (!a || !b) return null;
  let node = a.parentElement;
  while (node && !node.contains(b)) node = node.parentElement;
  return node;
}

function hide(node) {
  if (node) node.style.display = "none";
}

const CHIP_ON = byF("18:719")?.getAttribute("style") || "";
const CHIP_OFF = byF("18:721")?.getAttribute("style") || "";

function wireChips() {
  const chips = ["18:720", "18:722", "18:724", "18:726", "18:728"].map((id) => byF(id)).filter(Boolean);
  const picked = new Set();
  chips.forEach((label) => {
    const box = label.parentElement;
    box.setAttribute("style", CHIP_OFF);
    onClick(box, () => {
      const text = label.textContent.trim();
      if (picked.has(text)) picked.delete(text);
      else picked.add(text);
      box.setAttribute("style", picked.has(text) ? CHIP_ON : CHIP_OFF);
      box.style.cursor = "pointer";
    });
  });
  return picked;
}

function simplify() {
  hide(commonAncestor(byF("18:736"), byF("18:755")));
  hide(commonAncestor(byF("18:761"), byF("18:782")));
  hide(byF("18:810"));
  hide(byF("18:813"));
  const page = document.querySelector(".fpage");
  if (page) page.style.minHeight = "0";
}

async function load() {
  if (!requireLogin()) return;
  if (!params.room || !params.date || !params.start || !params.end) {
    toast("Bron ma'lumotlari to'liq emas. Joy sahifasidan vaqtni qayta tanlang.", "error");
    setTimeout(() => (window.location.href = `/biznes/${businessId}/`), 1500);
    return;
  }
  simplify();
  const picked = wireChips();

  const back = byF("18:692");
  if (back) onClick(back, () => (window.location.href = `/biznes/${businessId}/?sana=${params.date}&vaqt=${params.start}`));

  let user = session.user();
  try {
    user = await request("/auth/me/");
    session.setUser(user);
  } catch (error) {
    fail(error);
    return;
  }
  const [first = "", ...rest] = (user.full_name || "").split(" ");
  const firstInput = toInput(byF("18:703"), { value: first, placeholder: "Ismingiz", name: "given-name" });
  firstInput.autocomplete = "given-name";
  const lastInput = toInput(byF("18:707"), { value: rest.join(" "), placeholder: "Familiyangiz", name: "family-name" });
  lastInput.autocomplete = "family-name";
  const phoneInput = toInput(byF("18:711"), { value: user.phone_number ? "+998 " + formatPhone(user.phone_number) : "+998 ", placeholder: "+998 90 123 45 67", type: "tel", name: "tel", inputmode: "tel" });
  phoneInput.autocomplete = "tel";
  phoneInput.addEventListener("input", () => {
    const formatted = formatPhone(phoneInput.value);
    phoneInput.value = "+998 " + formatted;
  });
  const hint = byF("18:712");
  if (hint) hint.textContent = "Joy egasi bronni tasdiqlash uchun shu raqamga qo'ng'iroq qiladi.";
  const note = toInput(byF("18:732"), { placeholder: "Masalan: tort uchun sham kerak", multiline: true, maxlength: 800, name: "note" });

  let business;
  try {
    business = await api(`/businesses/${businessId}/`);
  } catch {
    toast("Joy topilmadi.", "error");
    return;
  }
  const room = (business.rooms || []).find((r) => r.id === params.room);
  const back2 = byF("18:692");
  if (back2) back2.textContent = `←  ${business.name} sahifasiga qaytish`;
  const set = (id, value) => {
    const node = byF(id);
    if (node) node.textContent = value;
  };
  setPhoto(byF("18:786"), business.cover_photo);
  set("18:788", business.name);
  set("18:792", `${Number(business.rating_avg || 0).toFixed(1)} · ${business.district || ""}`);
  set("18:796", humanDate(params.date));
  set("18:799", `${params.start} – ${params.end}`);
  set("18:802", `${params.guests} kishi`);
  set("18:804", "Xona");
  set("18:805", room ? room.name : "—");
  const deposit = room ? Number(room.deposit_amount || 0) : 0;
  set("18:808", "Depozit");
  set("18:809", deposit ? money(deposit) : "Talab qilinmaydi");
  set("18:818", "Depozit");
  set("18:819", money(deposit));
  set("18:831", deposit
    ? "Bron \"kutilmoqda\" holatida yaratiladi. Joy egasi siz bilan bog'lanib tasdiqlaydi va depozitni qanday to'lashni aytadi."
    : "Bron \"kutilmoqda\" holatida yaratiladi. Joy egasi siz bilan bog'lanib tasdiqlaydi.");
  document.title = `${business.name} — bronni tasdiqlash · Joyband`;

  const submitLabel = byF("I18:820;2:229");
  if (submitLabel) submitLabel.textContent = "Bronni tasdiqlash";
  const submit = buttonOf(byF("18:820")) || byF("18:820");
  onClick(submit, () => busy(submit, async () => {
    const fullName = [firstInput.value.trim(), lastInput.value.trim()].filter(Boolean).join(" ");
    const phone = fullPhone(phoneInput.value);
    if (!firstInput.value.trim()) {
      toast("Ismingizni kiriting.", "error");
      firstInput.focus();
      return;
    }
    if (!phone) {
      toast("Telefon raqamini to'liq kiriting: +998 XX XXX XX XX", "error");
      phoneInput.focus();
      return;
    }
    try {
      if (fullName !== user.full_name || phone !== user.phone_number) {
        user = await request("/auth/me/", { method: "PATCH", body: { full_name: fullName, phone_number: phone } });
        session.setUser(user);
      }
      const special = [...picked, note.value.trim()].filter(Boolean).join(". ");
      const reservation = await request("/reservations/", {
        method: "POST",
        body: {
          room: params.room,
          date: params.date,
          start_time: params.start,
          end_time: params.end,
          guests_count: params.guests,
          special_request: special,
        },
      });
      window.location.href = `/bron/${reservation.id}/?yangi=1`;
    } catch (error) {
      fail(error);
    }
  }));
}

load();
