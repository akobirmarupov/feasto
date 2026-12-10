import json, math, os, re, sys, html, urllib.request

S = os.path.dirname(os.path.abspath(__file__))
FILE = json.load(open(os.path.join(S, "file.json")))
SVG_DIR = os.path.join(S, "svg")
os.makedirs(SVG_DIR, exist_ok=True)

NODES = {}


def index(n, parent=None):
    n["_parent"] = parent
    NODES[n["id"]] = n
    for c in n.get("children", []):
        index(c, n)


index(FILE["document"])

VECTOR_TYPES = {"VECTOR", "BOOLEAN_OPERATION", "LINE", "STAR", "REGULAR_POLYGON", "ELLIPSE_VECTOR"}


def visible(n):
    return n.get("visible", True)


def is_icon(n):
    if n["type"] in VECTOR_TYPES:
        return True
    if n["type"] in ("FRAME", "GROUP", "INSTANCE", "COMPONENT") and n.get("children"):
        kids = [c for c in n["children"] if visible(c)]
        if not kids:
            return False
        b = n.get("absoluteBoundingBox") or {}
        if (b.get("width") or 999) > 64 or (b.get("height") or 999) > 64:
            return False
        return all(is_icon(c) or (c["type"] in ("ELLIPSE", "RECTANGLE") and not any(f.get("type") == "IMAGE" for f in c.get("fills", []))) for c in kids) and any(is_icon(c) for c in kids)
    return False


def rgba(c, o=1.0):
    a = c.get("a", 1) * o
    r, g, b = round(c["r"] * 255), round(c["g"] * 255), round(c["b"] * 255)
    if a >= 0.999:
        return "#%02X%02X%02X" % (r, g, b)
    return "rgba(%d,%d,%d,%.3g)" % (r, g, b, a)


def gradient(f):
    stops = ", ".join(f"{rgba(s['color'], f.get('opacity', 1))} {s['position'] * 100:.1f}%" for s in f["gradientStops"])
    h = f.get("gradientHandlePositions")
    if f["type"] == "GRADIENT_LINEAR" and h:
        dx, dy = h[1]["x"] - h[0]["x"], h[1]["y"] - h[0]["y"]
        ang = math.degrees(math.atan2(dy, dx)) + 90
        return f"linear-gradient({ang:.1f}deg, {stops})"
    if f["type"] == "GRADIENT_RADIAL":
        return f"radial-gradient({stops})"
    return f"linear-gradient({stops})"


def paint_bg(n, img_url):
    layers = []
    color = None
    for f in reversed([f for f in n.get("fills", []) or [] if f.get("visible", True)]):
        t = f["type"]
        if t == "SOLID":
            col = rgba(f["color"], f.get("opacity", 1))
            if not layers and color is None:
                color = col
            else:
                layers.append(f"linear-gradient({col},{col})")
        elif t.startswith("GRADIENT"):
            layers.append(gradient(f))
        elif t == "IMAGE":
            mode = {"FILL": "cover", "FIT": "contain", "TILE": "auto", "STRETCH": "100% 100%"}.get(f.get("scaleMode"), "cover")
            layers.append(f"url('{img_url(f['imageRef'])}') center/{mode} no-repeat")
    out = []
    if layers:
        out.append("background:" + ", ".join(layers) + (f", {color}" if color else ""))
    elif color:
        out.append(f"background:{color}")
    return out


def radius(n):
    r = n.get("rectangleCornerRadii")
    if r and len(set(r)) > 1:
        return [f"border-radius:{'px '.join(str(round(x, 2)) for x in r)}px"]
    cr = n.get("cornerRadius")
    if cr:
        return [f"border-radius:{round(cr, 2)}px"]
    return []


def strokes(n):
    st = [s for s in n.get("strokes", []) or [] if s.get("visible", True) and s["type"] == "SOLID"]
    if not st:
        return []
    col = rgba(st[0]["color"], st[0].get("opacity", 1))
    w = n.get("strokeWeight", 1)
    ind = n.get("individualStrokeWeights")
    dash = "dashed" if n.get("strokeDashes") else "solid"
    align = n.get("strokeAlign", "INSIDE")
    if ind:
        t, r, b, l = ind.get("top", 0), ind.get("right", 0), ind.get("bottom", 0), ind.get("left", 0)
        return [f"border-style:{dash}", f"border-color:{col}", f"border-width:{t}px {r}px {b}px {l}px"]
    if align == "OUTSIDE":
        return [f"box-shadow:0 0 0 {w}px {col}"]
    if align == "CENTER":
        return [f"outline:{w}px {dash} {col}", f"outline-offset:-{w / 2}px"]
    return [f"border:{w}px {dash} {col}"]


def effects(n):
    sh, out = [], []
    for e in n.get("effects", []) or []:
        if not e.get("visible", True):
            continue
        if e["type"] in ("DROP_SHADOW", "INNER_SHADOW"):
            o = e.get("offset", {"x": 0, "y": 0})
            sh.append(("inset " if e["type"] == "INNER_SHADOW" else "") + f"{o['x']}px {o['y']}px {e.get('radius', 0)}px {e.get('spread', 0)}px {rgba(e['color'])}")
        elif e["type"] == "LAYER_BLUR":
            out.append(f"filter:blur({e['radius'] / 2}px)")
        elif e["type"] == "BACKGROUND_BLUR":
            out.append(f"backdrop-filter:blur({e['radius'] / 2}px)")
    if sh:
        out.append("box-shadow:" + ", ".join(sh))
    return out


def bbox(n):
    return n.get("absoluteBoundingBox") or {"x": 0, "y": 0, "width": 0, "height": 0}


def sizing(n, parent):
    css = []
    b = bbox(n)
    pl = parent.get("layoutMode", "NONE") if parent else "NONE"
    abs_child = parent is not None and (pl == "NONE" or n.get("layoutPositioning") == "ABSOLUTE")
    sh = n.get("layoutSizingHorizontal", "FIXED")
    sv = n.get("layoutSizingVertical", "FIXED")
    if n["type"] == "TEXT":
        ar = n.get("style", {}).get("textAutoResize", "NONE")
        if ar == "WIDTH_AND_HEIGHT":
            sh, sv = ("HUG" if sh != "FILL" else sh), ("HUG" if sv != "FILL" else sv)
        elif ar == "HEIGHT":
            sv = "HUG" if sv != "FILL" else sv
    if abs_child:
        pb = bbox(parent)
        rt = n.get("relativeTransform")
        if rt and abs(rt[0][1]) > 0.001 and n.get("size"):
            w, h = n["size"]["x"], n["size"]["y"]
            cx = b["x"] + b["width"] / 2 - pb["x"]
            cy = b["y"] + b["height"] / 2 - pb["y"]
            return ["position:absolute", f"left:{round(cx - w / 2, 2)}px", f"top:{round(cy - h / 2, 2)}px",
                    f"width:{round(w, 2)}px", f"height:{round(h, 2)}px",
                    f"transform:matrix({rt[0][0]:.5f},{rt[1][0]:.5f},{rt[0][1]:.5f},{rt[1][1]:.5f},0,0)"]
        css += ["position:absolute", f"left:{round(b['x'] - pb['x'], 2)}px", f"top:{round(b['y'] - pb['y'], 2)}px"]
        if sh != "HUG":
            css.append(f"width:{round(b['width'], 2)}px")
        if sv != "HUG":
            css.append(f"height:{round(b['height'], 2)}px")
        return css
    if parent is None:
        return [f"width:{round(b['width'], 2)}px", f"min-height:{round(b['height'], 2)}px", "position:relative"]
    horiz = pl == "HORIZONTAL"
    if sh == "FIXED":
        css.append(f"width:{round(b['width'], 2)}px")
    elif sh == "FILL":
        css.append("flex:1 1 0" if horiz else "align-self:stretch")
        if horiz:
            css.append("min-width:0")
    if sv == "FIXED":
        css.append(f"height:{round(b['height'], 2)}px")
    elif sv == "FILL":
        css.append("align-self:stretch" if horiz else "flex:1 1 0")
        if not horiz:
            css.append("min-height:0")
    if sh == "FIXED" or sv == "FIXED":
        css.append("flex-shrink:0")
    return css


JUST = {"MIN": "flex-start", "CENTER": "center", "MAX": "flex-end", "SPACE_BETWEEN": "space-between"}
ALIGN = {"MIN": "flex-start", "CENTER": "center", "MAX": "flex-end", "BASELINE": "baseline"}


def layout(n):
    lm = n.get("layoutMode", "NONE")
    css = []
    if lm in ("HORIZONTAL", "VERTICAL"):
        css += ["display:flex", f"flex-direction:{'row' if lm == 'HORIZONTAL' else 'column'}"]
        if n.get("itemSpacing") and n.get("primaryAxisAlignItems") != "SPACE_BETWEEN":
            css.append(f"gap:{n['itemSpacing']}px")
        if n.get("layoutWrap") == "WRAP":
            css.append("flex-wrap:wrap")
            if n.get("counterAxisSpacing"):
                css.append(f"row-gap:{n['counterAxisSpacing']}px")
        css.append(f"justify-content:{JUST.get(n.get('primaryAxisAlignItems', 'MIN'))}")
        css.append(f"align-items:{ALIGN.get(n.get('counterAxisAlignItems', 'MIN'))}")
        p = [n.get(k, 0) for k in ("paddingTop", "paddingRight", "paddingBottom", "paddingLeft")]
        if any(p):
            css.append("padding:" + " ".join(f"{round(x, 2)}px" for x in p))
    else:
        css.append("position:relative" if n.get("_parent") is not None else "")
    if n.get("clipsContent"):
        css.append("overflow:hidden")
    return [c for c in css if c]


def text_css(st, fills):
    css = ["font-family:var(--font)", f"font-weight:{st.get('fontWeight', 400)}", f"font-size:{st.get('fontSize')}px"]
    if st.get("lineHeightPx"):
        css.append(f"line-height:{round(st['lineHeightPx'], 2)}px")
    if st.get("letterSpacing"):
        css.append(f"letter-spacing:{round(st['letterSpacing'], 3)}px")
    if st.get("italic"):
        css.append("font-style:italic")
    tc = st.get("textCase")
    if tc == "UPPER":
        css.append("text-transform:uppercase")
    elif tc == "LOWER":
        css.append("text-transform:lowercase")
    td = st.get("textDecoration")
    if td == "UNDERLINE":
        css.append("text-decoration:underline")
    elif td == "STRIKETHROUGH":
        css.append("text-decoration:line-through")
    fl = [f for f in fills or [] if f.get("visible", True)]
    if fl and fl[0]["type"] == "SOLID":
        css.append(f"color:{rgba(fl[0]['color'], fl[0].get('opacity', 1))}")
    return css


COPY = (
    ("Toshkentning eng yaxshi joylari", "O'zbekistonning eng yaxshi joylari"),
    ("Toshkentdagi restoran va to'yxonalarni toping", "O'zbekiston bo'ylab restoran va to'yxonalarni toping"),
    ("Toshkent, O'zbekiston", "O'zbekiston"),
    ("Toshkentdagi restoranlar", "O'zbekistondagi restoranlar"),
    ("Butun Toshkent", "Butun O'zbekiston"),
    ("akobir_marupov", "upnur_soft"),
)


def brand(t):
    for old, new in COPY:
        t = t.replace(old, new)
    return t.replace("Feasto", "Joyband").replace("feasto", "joyband").replace("FEASTO", "JOYBAND")


def esc(t):
    return html.escape(brand(t)).replace("\n", "<br>")


def render_text(n):
    st = n.get("style", {})
    chars = n.get("characters", "")
    ov = n.get("characterStyleOverrides") or []
    table = n.get("styleOverrideTable") or {}
    if not ov or not any(ov):
        return esc(chars)
    out, i = [], 0
    while i < len(chars):
        k = ov[i] if i < len(ov) else 0
        j = i
        while j < len(chars) and (ov[j] if j < len(ov) else 0) == k:
            j += 1
        seg = esc(chars[i:j])
        if k and str(k) in table:
            o = table[str(k)]
            merged = dict(st)
            merged.update(o)
            css = text_css(merged, o.get("fills", n.get("fills")))
            out.append(f'<span style="{";".join(css)}">{seg}</span>')
        else:
            out.append(seg)
        i = j
    return "".join(out)


class Ctx:
    def __init__(self, img_url, svg_for, links=None, extra=None, text_over=None, svg_over=None):
        self.text_over = text_over or {}
        self.svg_over = svg_over or {}
        self.img_url = img_url
        self.svg_for = svg_for
        self.links = links or {}
        self.extra = extra or {}


def render(n, parent, ctx, depth=0):
    if not visible(n):
        return ""
    css = sizing(n, parent)
    attrs = f' data-f="{n["id"]}" data-n="{html.escape(brand(n["name"]))}"' + ctx.extra.get(n["id"], "")
    tag = "div"
    if n["id"] in ctx.links:
        tag = "a"
        attrs = f' href="{ctx.links[n["id"]]}"' + attrs
    if n.get("opacity", 1) < 1:
        css.append(f"opacity:{round(n['opacity'], 3)}")
    if n.get("rotation") and abs(n["rotation"]) > 0.01 and n["type"] != "TEXT":
        pass
    if is_icon(n) and parent is not None:
        svg = ctx.svg_over.get(n["id"]) or (logo_mark(n) if n["name"] == "mark" and parent.get("name") == "Logo" else ctx.svg_for(n["id"]))
        b = bbox(n)
        css += [f"width:{round(b['width'], 2)}px", f"height:{round(b['height'], 2)}px", "flex-shrink:0", "display:block"]
        return f'<{tag}{attrs} style="{";".join(dict.fromkeys(css))}">{svg}</{tag}>'
    if n["type"] == "TEXT":
        st = n.get("style", {})
        css += text_css(st, n.get("fills"))
        ha = st.get("textAlignHorizontal", "LEFT")
        if ha != "LEFT":
            css.append(f"text-align:{ {'CENTER': 'center', 'RIGHT': 'right', 'JUSTIFIED': 'justify'}[ha]}")
        ar = st.get("textAutoResize", "NONE")
        css.append("white-space:pre" if ar == "WIDTH_AND_HEIGHT" else "white-space:pre-wrap")
        va = st.get("textAlignVertical", "TOP")
        if ar == "NONE" and va != "TOP":
            css += ["display:flex", "flex-direction:column", f"justify-content:{'center' if va == 'CENTER' else 'flex-end'}"]
            return f'<{tag}{attrs} style="{";".join(css)}"><span>{ctx.text_over.get(n["id"]) or render_text(n)}</span></{tag}>'
        return f'<{tag}{attrs} style="{";".join(css)}">{ctx.text_over.get(n["id"]) or render_text(n)}</{tag}>'
    css += paint_bg(n, ctx.img_url) + radius(n) + strokes(n) + effects(n)
    if n["type"] == "ELLIPSE":
        css.append("border-radius:50%")
    if n["type"] in ("FRAME", "GROUP", "INSTANCE", "COMPONENT", "COMPONENT_SET", "SECTION"):
        if n["type"] == "GROUP":
            css.append("position:relative" if not any(c.startswith("position:absolute") for c in css) else "")
        css += layout(n)
        css.append("box-sizing:border-box")
        kids = "".join(render(c, n, ctx, depth + 1) for c in n.get("children", []))
        return f'<{tag}{attrs} style="{";".join(c for c in dict.fromkeys(css) if c)}">{kids}</{tag}>'
    css.append("box-sizing:border-box")
    return f'<{tag}{attrs} style="{";".join(c for c in dict.fromkeys(css) if c)}"></{tag}>'


JOYBAND_MARK = ("M26 0H234C252 0 260 8 260 26V312C260 321 254 325 246 321L134 266.5C131.5 265.3 128.5 265.3 126 266.5"
                "L14 321C6 325 0 321 0 312V26C0 8 8 0 26 0ZM130 38C122 50 108 60 92 70C70 84 52 97 52 128V278L126 243.5"
                "C128.5 242.3 131.5 242.3 134 243.5L208 278V128C208 97 190 84 168 70C152 60 138 50 130 38Z")


def logo_mark(n):
    col = "#0B3B2E"
    for c in n.get("children", []):
        f = [x for x in c.get("fills", []) if x.get("type") == "SOLID"]
        if f:
            col = rgba(f[0]["color"])
            break
    return ('<svg style="display:block;width:100%;height:100%" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">'
            f'<rect width="36" height="36" rx="11" fill="{col}"/>'
            f'<path fill="#FFFFFF" fill-rule="evenodd" transform="translate(10.2 8.3) scale(0.06)" d="{JOYBAND_MARK}"/></svg>')


def collect_icons(n, out):
    if not visible(n):
        return
    if is_icon(n) and n.get("_parent") is not None and n["_parent"]["type"] != "CANVAS":
        out.append(n["id"])
        return
    for c in n.get("children", []):
        collect_icons(c, out)


def fetch_svgs(ids, token):
    need = [i for i in ids if not os.path.exists(os.path.join(SVG_DIR, i.replace(":", "-").replace(";", "_") + ".svg"))]
    for k in range(0, len(need), 150):
        chunk = need[k:k + 150]
        url = "https://api.figma.com/v1/images/k1PNCkmb3Cikz6JQbhlKDb?format=svg&svg_include_id=false&svg_simplify_stroke=true&ids=" + ",".join(chunk)
        req = urllib.request.Request(url, headers={"X-Figma-Token": token})
        data = json.load(urllib.request.urlopen(req, timeout=300))
        for i, u in (data.get("images") or {}).items():
            if u:
                body = urllib.request.urlopen(u, timeout=120).read().decode()
                open(os.path.join(SVG_DIR, i.replace(":", "-").replace(";", "_") + ".svg"), "w").write(body)


def svg_inline(i):
    p = os.path.join(SVG_DIR, i.replace(":", "-").replace(";", "_") + ".svg")
    if not os.path.exists(p):
        return ""
    s = open(p).read()
    s = re.sub(r"<\?xml.*?\?>", "", s)
    s = re.sub(r'<svg ', '<svg style="display:block;width:100%;height:100%" ', s, count=1)
    return s.strip()


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "icons":
        token = sys.argv[2]
        ids = []
        for fid in sys.argv[3].split(","):
            collect_icons(NODES[fid], ids)
        print("icons", len(ids))
        fetch_svgs(ids, token)
    elif cmd == "page":
        fid, out = sys.argv[2], sys.argv[3]
        prefix = sys.argv[4] if len(sys.argv) > 4 else "img/"
        ctx = Ctx(lambda ref: prefix + ref[:16] + ".jpg", svg_inline)
        body = render(NODES[fid], None, ctx)
        open(out, "w").write(body)
        print("ok", len(body))
