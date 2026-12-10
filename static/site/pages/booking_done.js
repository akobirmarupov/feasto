import {
  buttonOf, byF, fail, humanDate, isoDate, hhmm, mapLink, onClick, request, requireLogin, setPhoto, toast,
} from "../data.js";
import { bookingCode, cancelReservation } from "../reservations.js";

const id = window.location.pathname.split("/")[2];

function set(fid, value) {
  const node = byF(fid);
  if (node) node.textContent = value;
}

function ics(r) {
  const date = String(r.date).replace(/-/g, "");
  const start = hhmm(r.start_time).replace(":", "") + "00";
  const end = hhmm(r.end_time || r.start_time).replace(":", "") + "00";
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Joyband//UZ", "BEGIN:VEVENT",
    `UID:${r.id}@joyband.uz`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;TZID=Asia/Tashkent:${date}T${start}`,
    `DTEND;TZID=Asia/Tashkent:${date}T${end}`,
    `SUMMARY:${r.business_name} — bron`,
    `LOCATION:${[r.business_address, r.business_district].filter(Boolean).join(", ")}`,
    `DESCRIPTION:Bron raqami ${bookingCode(r)}. ${r.guests_count} kishi${r.room_name ? ", " + r.room_name : ""}.`,
    "END:VEVENT", "END:VCALENDAR",
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `joyband-${bookingCode(r)}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

async function load() {
  if (!requireLogin()) return;
  let r;
  try {
    r = await request(`/reservations/${id}/`);
  } catch (error) {
    fail(error);
    set("18:903", "Bron topilmadi");
    return;
  }
  const fresh = new URLSearchParams(window.location.search).get("yangi") === "1";
  const title = r.status === "confirmed" ? "Bron tasdiqlandi" : r.status === "pending" ? "Bron so'rovi yuborildi" : r.status_display;
  set("18:903", title);
  const contact = r.business_telegram ? `@${r.business_telegram.replace(/^@/, "")}` : "joy egasi";
  set("18:904", r.status === "pending"
    ? `So'rovingiz ${r.business_name} ga yuborildi. ${contact} tez orada ${r.user_phone || "raqamingiz"} orqali bog'lanib, bronni tasdiqlaydi.`
    : r.status === "confirmed"
      ? `Bron tasdiqlangan. ${r.business_name} sizni kutmoqda.`
      : `Bu bron holati: ${r.status_display}.`);
  if (fresh) toast("Bron so'rovi muvaffaqiyatli yuborildi!");
  set("18:909", r.business_name);
  set("18:910", [r.business_district, r.business_address].filter(Boolean).join(", ") || "Manzil bron tasdiqlangach ko'rinadi");
  set("18:913", humanDate(r.date));
  set("18:916", `${hhmm(r.start_time)}${r.end_time ? " – " + hhmm(r.end_time) : ""}`);
  set("18:919", `${r.guests_count} kishi`);
  set("18:921", r.hall_name ? "Zal" : "Xona");
  set("18:922", r.room_name || r.hall_name || "—");
  set("18:925", bookingCode(r));
  try {
    const b = await request(`/businesses/${r.business}/`);
    setPhoto(byF("18:906"), b.cover_photo);
    setPhoto(byF("22:831"), b.cover_photo);
  } catch {}

  const calendar = buttonOf(byF("18:1089")) || byF("18:1089");
  onClick(calendar, () => ics(r));
  [byF("18:1096"), byF("22:998")].forEach((node) => {
    const button = buttonOf(node) || node;
    onClick(button, () => window.open(mapLink(r), "_blank", "noopener"));
  });

  const deadline = r.cancel_deadline ? new Date(r.cancel_deadline) : null;
  const policy = byF("18:1110");
  if (policy) {
    if (r.can_cancel && deadline) {
      policy.textContent = `Rejalar o'zgardimi? Bronni ${humanDate(isoDate(deadline), { weekday: false })}, ${String(deadline.getHours()).padStart(2, "0")}:${String(deadline.getMinutes()).padStart(2, "0")} gacha bekor qilishingiz mumkin — shu yerni bosing.`;
      onClick(policy, async () => {
        if (await cancelReservation(r, policy)) window.location.reload();
      });
    } else {
      policy.textContent = r.cancel_blocked_reason || "";
    }
  }

  set("22:835", r.status_display);
  set("22:836", r.business_name);
  set("22:839", humanDate(r.date));
  set("22:842", hhmm(r.start_time));
  set("22:844", r.hall_name ? "Mehmonlar · zal" : "Mehmonlar · xona");
  set("22:845", `${r.guests_count} kishi · ${r.room_name || r.hall_name || ""}`);
  set("22:996", `${bookingCode(r)} · kirishda ko'rsating`);
  const mobileCancel = buttonOf(byF("22:1005")) || byF("22:1005");
  onClick(mobileCancel, async () => {
    if (await cancelReservation(r, mobileCancel)) window.location.reload();
  });
  [["22:824", "kelgusi"], ["22:826", "otgan"], ["22:828", "bekor"]].forEach(([fid, tab]) => {
    const node = byF(fid);
    if (node) onClick(node, () => (window.location.href = `/bronlarim/?bolim=${tab}`));
  });
}

load();
