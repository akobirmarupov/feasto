import os, shutil, sys

sys.argv = [sys.argv[0], "noop"]
import f2h

PROJECT = "/home/hp/projects/uvent/feasto"
TPL = os.path.join(PROJECT, "templates", "site", "frames")
IMG = os.path.join(PROJECT, "static", "images", "site")
os.makedirs(TPL, exist_ok=True)
os.makedirs(IMG, exist_ok=True)

for f in os.listdir(os.path.join(f2h.S, "img")):
    if f.endswith(".jpg"):
        shutil.copy(os.path.join(f2h.S, "img", f), os.path.join(IMG, f))

PAGES = {
    "home": "17:1134",
    "catalog": "17:1514",
    "restaurant": "18:258",
    "booking": "18:663",
    "booking_done": "18:873",
    "venue": "20:459",
    "my_bookings": "20:903",
    "business": "20:1089",
    "login": "20:1333",
    "m_home": "22:662",
    "m_detail": "22:760",
    "m_ticket": "22:817",
}

TEXT_LINKS = {
    "Restoranlar": "/restoranlar/",
    "To'yxonalar": "/toyxonalar/",
    "Kafe va choyxona": "/restoranlar/?tur=kafe",
    "Aksiyalar": "/restoranlar/?tartib=reyting",
    "Biznes uchun": "/biznes-uchun/",
    "Kirish": "/kirish/",
    "Tariflar": "/biznes-uchun/",
    "Biznes ochish": "/biznes-uchun/",
    "Hamkorlar paneli": "/panel/",
    "Barchasini ko'rish": "/restoranlar/",
    "To'yxonalarni ko'rish": "/toyxonalar/",
    "Mening bronlarim": "/bronlarim/",
    "Bepul boshlash": "/biznes-uchun/#ariza",
    "Pro'ni tanlash": "/biznes-uchun/#ariza",
    "Ariza yuborish": "/biznes-uchun/#ariza",
    "Qidirish": "/restoranlar/",
    "Asosiy": "/",
    "Qidiruv": "/restoranlar/",
    "Bronlar": "/bronlarim/",
    "Saqlangan": "/bronlarim/?bolim=saqlangan",
    "Profil": "/bronlarim/",
    "Barchasi": "/restoranlar/",
    "Choyxona": "/restoranlar/?tur=choyxona",
    "Kafe va qahvaxona": "/restoranlar/?tur=kafe",
    "Choyxonalar": "/restoranlar/?tur=choyxona",
}

TAB_TEXTS = {"Asosiy", "Qidiruv", "Bronlar", "Saqlangan", "Profil", "Restoranlar", "To'yxonalar", "Choyxona", "Barchasi"}

PAGE_LINKS = {
    "login": {"20:1379": "/api/auth/google/start/"},
    "home": {"17:1216": "/restoranlar/", "17:1219": "/toyxonalar/", "17:1222": "/restoranlar/?tur=choyxona", "17:1225": "/restoranlar/?tur=kafe"},
}

GOOGLE_SVG = ('<svg style="display:block;width:100%;height:100%" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">'
              '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>'
              '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>'
              '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>'
              '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>')

TEXT_OVER = {
    "login": {"20:1382": "Google orqali kirish"},
}

SVG_OVER = {
    "login": {"20:1380": GOOGLE_SVG},
}

def binds(mapping):
    return {k: f' data-bind="{v}"' for k, v in mapping.items()}


PAGE_EXTRA = {
    "restaurant": binds({
        "18:288": "crumb", "18:291": "title", "18:295": "rating", "18:296": "subline",
        "18:307": "photo", "18:310": "photo", "18:311": "photo", "18:313": "photo", "18:314": "photo",
        "18:321": "photos-count", "18:347": "about", "18:562": "address", "18:563": "landmark",
        "18:567": "hours", "18:570": "hours",
        "18:578": "date", "18:581": "guests", "18:584": "zone", "18:606": "table", "18:607": "book",
        "18:588": "slot", "18:590": "slot", "18:592": "slot", "18:594": "slot",
        "18:597": "slot", "18:599": "slot", "18:601": "slot", "18:603": "slot",
        "18:449": "menu-count", "18:456": "menu-item", "18:462": "menu-item", "18:468": "menu-item",
        "18:457": "menu-photo", "18:459": "menu-name", "18:460": "menu-desc", "18:461": "menu-price",
        "18:478": "reviews-line", "18:501": "review", "18:509": "review", "18:517": "review", "18:525": "review",
        "18:504": "review-initials", "18:506": "review-name", "18:507": "review-date", "18:508": "review-text",
        "I18:534;2:278": "reviews-all", "18:621": "booked-today",
    }),
    "catalog": binds({
        "17:1541": "crumb", "17:1542": "heading", "17:1543": "subheading",
        "17:1585": "card", "17:1609": "card", "17:1633": "card", "17:1657": "card", "17:1681": "card",
        "17:1586": "photo", "17:1589": "title", "17:1593": "rating", "17:1594": "reviews", "17:1595": "meta",
        "17:1596": "desc", "17:1597": "tags", "17:1598": "slots",
        "17:1601": "slot", "17:1603": "slot", "17:1605": "slot", "17:1607": "slot",
        "17:1706": "summary", "17:1707": "pager", "17:1720": "map",
    }),
    "login": {"20:1379": ' data-bind="google"', "I20:1368;2:229": ' data-bind="phone-continue"', "20:1353": ' data-bind="phone"'},
    "home": {"17:1165": ' hidden', "17:1218": ' data-bind="count-restaurant"', "17:1221": ' data-bind="count-venue"', "17:1224": ' data-bind="count-choyxona"', "17:1227": ' data-bind="count-kafe"'},
    "m_home": {"22:663": ' data-statusbar', "22:736": ' data-tabbar'},
    "m_ticket": {"22:818": ' data-statusbar', "22:1012": ' data-tabbar'},
    "m_detail": binds({
        "22:776": "title", "22:780": "subline", "22:785": "date", "22:788": "guests",
        "22:792": "slot", "22:794": "slot", "22:796": "slot", "22:798": "slot", "22:800": "slot", "22:802": "slot",
        "22:805": "table", "22:808": "summary", "22:809": "deposit", "22:810": "book", "22:761": "photo", "22:774": "photos-count",
    }),
}


def walk(n):
    yield n
    for c in n.get("children", []):
        yield from walk(c)


def links_for(root):
    out = {}
    for n in walk(root):
        if n["type"] == "INSTANCE" and n["name"] == "Logo":
            out[n["id"]] = "/"
        if n["type"] != "TEXT":
            continue
        href = TEXT_LINKS.get(n.get("characters", "").strip())
        if not href:
            continue
        target = n
        if n["characters"].strip() in TAB_TEXTS and n["_parent"]["type"] == "FRAME" and n["_parent"]["name"] == "Frame" and root["absoluteBoundingBox"]["width"] < 500:
            target = n["_parent"]
        p = n["_parent"]
        for _ in range(3):
            if p and p["type"] == "INSTANCE" and p["name"] in ("Button", "Link"):
                target = p
                break
            p = p["_parent"] if p else None
        out[target["id"]] = href
    return out


def build(name, fid):
    root = f2h.NODES[fid]
    links = links_for(root)
    links.update(PAGE_LINKS.get(name, {}))
    for nid in list(links):
        p = f2h.NODES[nid]["_parent"]
        while p is not None:
            if p["id"] in links:
                links.pop(nid, None)
                break
            p = p["_parent"]
    ctx = f2h.Ctx(lambda ref: "/static/images/site/" + ref[:16] + ".jpg", f2h.svg_inline, links, PAGE_EXTRA.get(name, {}), TEXT_OVER.get(name, {}), SVG_OVER.get(name, {}))
    body = f2h.render(root, None, ctx)
    body = body.replace('style="width:1440.0px;min-height:', 'class="fpage" style="width:1440.0px;min-height:', 1)
    body = body.replace('style="width:390.0px;min-height:', 'class="fpage fpage-m" style="width:390.0px;min-height:', 1)
    out = "{% verbatim %}" + body + "{% endverbatim %}\n"
    open(os.path.join(TPL, name + ".html"), "w").write(out)
    return len(out)


if __name__ == "__main__":
    for name, fid in PAGES.items():
        print(name, build(name, fid))
