/** Panel — biznes sozlamalari va galereya. */
import { api } from "../../core/api.js";
import { CUISINES, REGIONS } from "../../core/config.js";
import { initOwnerPage } from "./shell.js";
import { $, render, delegate, esc, busy, formValues } from "../../ui/dom.js";
import { skeletonRows, skeletonCards, emptyState, errorState } from "../../ui/state.js";
import { confirmDialog } from "../../ui/modal.js";
import { toast } from "../../ui/toast.js";
import { icon } from "../../ui/icons.js";

const session = await initOwnerPage();
let isVenue = false;

if (session) {
  isVenue = session.businessType === "venue";
  init();
}

function formHtml(business) {
  return `
    <div class="form-alert" id="form-error" hidden></div>

    <div class="field-row">
      <div class="field">
        <label for="name">Nomi</label>
        <input class="input" id="name" name="name" required value="${esc(business.name || "")}">
      </div>
      <div class="field">
        <label for="region">Viloyat</label>
        <select class="select" id="region" name="region">${REGIONS.map(([v, l]) => `<option value="${v}" ${(business.region || "toshkent_sh") === v ? "selected" : ""}>${l}</option>`).join("")}</select>
      </div>
      <div class="field">
        <label for="district">Tuman / shahar</label>
        <input class="input" id="district" name="district" value="${esc(business.district || "")}"
               placeholder="Masalan: Yunusobod">
        <span class="field-hint">Qidiruvda nom bilan birga ishlatiladi</span>
      </div>
    </div>

    <div class="field">
      <label for="address">Manzil</label>
      <input class="input" id="address" name="address" value="${esc(business.address || "")}"
             placeholder="Ko'cha, uy raqami">
    </div>

    <div class="field">
      <label for="description">Tavsif</label>
      <textarea class="textarea" id="description" name="description" rows="4"
        placeholder="Mijozlarga joyingiz haqida qisqacha ayting">${esc(business.description || "")}</textarea>
    </div>

    ${isVenue ? "" : `
    <div class="field-row">
      <div class="field">
        <label for="cuisine">Oshxona turi</label>
        <select class="select" id="cuisine" name="cuisine">
          <option value="">Tanlanmagan</option>
          ${CUISINES.map((c) => `<option value="${c.value}"
            ${business.cuisine === c.value ? "selected" : ""}>${esc(c.label)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="open_time">Ish boshlanishi</label>
        <input class="input" id="open_time" name="open_time" type="time"
               value="${(business.open_time || "").slice(0, 5)}">
      </div>
      <div class="field">
        <label for="close_time">Ish tugashi</label>
        <input class="input" id="close_time" name="close_time" type="time"
               value="${(business.close_time || "").slice(0, 5)}">
      </div>
    </div>`}

    <div class="field-row">
      <div class="field">
        <label for="telegram_username">Telegram username</label>
        <input class="input" id="telegram_username" name="telegram_username"
               value="${esc(business.telegram_username || "")}" placeholder="@ belgisiz">
        <span class="field-hint">Mijoz depozit to'lovi uchun shu manzilga yozadi</span>
      </div>
      <div class="field">
        <label for="phone_number">Aloqa raqami</label>
        <input class="input" id="phone_number" name="phone_number" type="tel"
               value="${esc(business.phone_number || "")}" placeholder="+998901234567">
        <span class="field-hint">Mijozlar shu raqamga qo'ng'iroq qiladi</span>
      </div>
      <div class="field">
        <label for="cover">Asosiy rasm</label>
        <input class="input" id="cover" name="cover_photo" type="file" accept="image/*">
        ${business.cover_photo ? `
          <img class="field-preview" src="${esc(business.cover_photo)}" alt="Asosiy rasm">
        ` : `<span class="field-hint">Hali yuklanmagan — qidiruvda joyingiz shu rasm bilan chiqadi</span>`}
      </div>
    </div>

    <p class="small muted" style="margin-top:calc(var(--sp-2) * -1)">
      ${icon("lock")} Telegram va telefon raqamingiz faqat <b>ro'yxatdan o'tgan</b>
      foydalanuvchilarga ko'rinadi — ochiq turgan raqam spam-botlar
      ro'yxatiga tushib qolmasligi uchun.
    </p>

    <div class="field">
      <label for="map_link">Xaritadagi havola</label>
      <input class="input" id="map_link" name="map_link" type="url"
             value="${esc(business.map_link || "")}"
             placeholder="https://maps.google.com/... yoki https://yandex.uz/maps/...">
      <span class="field-hint">
        Telefoningizda Google Maps yoki Yandex Xaritani oching, joyingizni toping,
        <b>«Ulashish»</b> tugmasini bosing va havolani shu yerga qo'ying.
        Koordinatalar undan avtomatik olinadi — pastdagi maydonlarni qo'lda
        to'ldirish shart emas.
      </span>
      ${business.map_links?.google ? `
        <a class="map-btn" style="align-self:flex-start;margin-top:var(--sp-2)"
           href="${esc(business.map_links.google)}" target="_blank" rel="noopener noreferrer">
          ${icon("map")} Mijoz ko'radigan joyni tekshirish
        </a>` : ""}
    </div>

    <div class="field-row">
      <div class="field">
        <label for="latitude">Kenglik (latitude)</label>
        <input class="input" id="latitude" name="latitude" type="number" step="0.000001"
               value="${business.latitude || ""}" placeholder="41.311081">
      </div>
      <div class="field">
        <label for="longitude">Uzunlik (longitude)</label>
        <input class="input" id="longitude" name="longitude" type="number" step="0.000001"
               value="${business.longitude || ""}" placeholder="69.240562">
        <span class="field-hint">Havola qo'ysangiz bular o'zi to'ladi</span>
      </div>
      <div class="field" style="justify-content:flex-end">
        <button class="btn btn-outline" type="button" id="detect-location">${icon("mapPin")} Joriy joylashuvni olish</button>
      </div>
    </div>

    <button class="btn btn-primary" style="align-self:flex-start" type="submit" id="save">Saqlash</button>`;
}

async function loadBusiness() {
  const form = $("#business-form");
  form.innerHTML = skeletonRows(3);
  try {
    const business = await api.owner.business();
    form.innerHTML = formHtml(business);
  } catch (error) {
    form.innerHTML = errorState(error.message);
  }
}

async function loadGallery() {
  const gallery = $("#gallery");
  gallery.innerHTML = skeletonCards(3);
  try {
    const photos = await api.owner.photos();
    gallery.innerHTML = photos.length
      ? photos.map((photo, index) => `
        <div class="card">
          <img class="card-media card-media-sm" src="${esc(photo.image)}" alt="" loading="lazy">
          <div class="card-body">
            <span class="xs faint">Karuselda ${index + 1}-o'rin</span>
            <button class="btn btn-sm btn-danger btn-block" data-delete-photo="${esc(photo.id)}">${icon("trash")} O'chirish</button>
          </div>
        </div>`).join("")
      : emptyState("Galereya bo'sh", "Rasm qo'shsangiz detal sahifasida karusel paydo bo'ladi.", icon("image"));
  } catch (error) {
    gallery.innerHTML = errorState(error.message);
  }
}

function init() {
  loadBusiness();
  loadGallery();

  $("#business-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const errorBox = $("#form-error");
    errorBox.hidden = true;
    const done = busy($("#save"));

    try {
      const file = form.cover_photo.files[0];
      const values = formValues(form);
      delete values.cover_photo;
      Object.keys(values).forEach((key) => {
        if (values[key] === "") delete values[key];
      });

      await api.owner.updateBusiness(values);

      if (file) {
        // Rasm ALOHIDA so'rovda: matn maydonlari JSON bilan ketadi,
        // fayl esa multipart bilan. Ikkalasini aralashtirsak, har
        // saqlashda butun forma multipart bo'lib ketardi.
        const formData = new FormData();
        formData.append("cover_photo", file);
        await api.owner.updateBusiness(formData);
        // Formani qayta o'qiymiz — egasi yuklangan rasmni DARHOL
        // ko'rsin. Aks holda "saqlandi" yozuvidan boshqa dalil
        // qolmaydi va odam rasm tushdimi-yo'qmi bilmaydi.
        await loadBusiness();
      }
      toast.ok("Sozlamalar saqlandi.");
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.hidden = false;
    } finally {
      done();
    }
  });

  delegate("#business-form", "#detect-location", () => {
    if (!navigator.geolocation) {
      toast.error("Brauzeringiz joylashuvni qo'llab-quvvatlamaydi.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        $("#latitude").value = coords.latitude.toFixed(6);
        $("#longitude").value = coords.longitude.toFixed(6);
        toast.ok("Joylashuv olindi. Saqlashni unutmang.");
      },
      () => toast.error("Joylashuvga ruxsat berilmadi.")
    );
  });

  // Bir nechta surat birdaniga: fayllar KETMA-KET yuboriladi.
  // Barchasini bir vaqtda yuborish serverni va foydalanuvchi
  // internetini bo'g'ib qo'yardi; ketma-ket yuborishda esa qaysi
  // fayl xato bo'lganini aniq aytish mumkin.
  $("#photo-input").addEventListener("change", async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    const label = document.querySelector('label[for="photo-input"]');
    const done = label ? busy(label) : () => {};
    let uploaded = 0;
    const failed = [];

    for (const file of files) {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("order", "0");
      try {
        await api.owner.addPhoto(formData);
        uploaded += 1;
      } catch (error) {
        failed.push(`${file.name}: ${error.message}`);
      }
    }

    done();
    event.target.value = "";

    if (uploaded) toast.ok(`${uploaded} ta rasm qo'shildi.`);
    if (failed.length) toast.error(failed[0]);
    loadGallery();
  });

  delegate("#gallery", "[data-delete-photo]", async (button) => {
    const ok = await confirmDialog({
      title: "Rasmni o'chirasizmi?",
      message: "Rasm galereyadan butunlay olib tashlanadi.",
      confirmText: "O'chirish",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.owner.deletePhoto(button.dataset.deletePhoto);
      toast.ok("Rasm o'chirildi.");
      loadGallery();
    } catch (error) {
      toast.fromError(error);
    }
  });
}
