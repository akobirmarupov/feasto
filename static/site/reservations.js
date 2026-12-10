import { busy, confirmBox, fail, request, toast } from "./data.js";

export function bookingCode(reservation) {
  return "JB-" + String(reservation.id).replace(/-/g, "").slice(0, 6).toUpperCase();
}

export async function cancelReservation(r, button) {
  if (!r.can_cancel) {
    toast(r.cancel_blocked_reason || "Bu bronni endi bekor qilib bo'lmaydi.", "error");
    return false;
  }
  if (!(await confirmBox("Bronni bekor qilish", `${r.business_name} dagi bronni bekor qilasizmi?`, { ok: "Ha, bekor qilish", cancel: "Yo'q", danger: true }))) return false;
  return busy(button, async () => {
    try {
      await request(`/reservations/${r.id}/cancel/`, { method: "PATCH" });
      toast("Bron bekor qilindi.");
      return true;
    } catch (error) {
      fail(error);
      return false;
    }
  });
}

