#!/usr/bin/env python3
"""
FlatDesigner / «Обмерка» — Universal Automatic Working Documentation Generator
Zero project-specific conditionals. Accepts ANY FlatDesigner JSON and outputs a unified
compact vector working documentation PDF (A3 landscape drawings + A4 portrait schedules)
with complete installer-ready electrical mounting dimensioning (ЭО-Р), canonical cross-view marks,
coordinate parity audit, and explicit incomplete-lighting status reporting.
"""
import sys, os, json, math, html, re
from functools import cmp_to_key
import weasyprint

EPS = 1e-5
STANDARD_POST_PITCH_MM = 71
CYR_AXES = list("АБВГДЕЖИКЛМНПРСТУФХЦШЩЭЮЯ")
TCOL = {
    "white": "#f4f2ee", "ivory": "#ece3d0", "beige": "#d8c7aa", "sand": "#c6ad88",
    "lgrey": "#d2d0cb", "grey": "#a9a7a2", "graph": "#57595c", "black": "#262729",
    "sage": "#9fae98", "blue": "#a7bccd", "terra": "#c0876a", "marble": "#efece6",
}
GCOL_RU = {
    "white": "Белая", "ivory": "Слоновая кость", "beige": "Бежевая", "lgrey": "Светло-серая",
    "grey": "Серая", "graph": "Графит", "black": "Чёрная", "brown": "Коричневая",
}
OPENING_TYPES = {"door", "entry", "window", "arch", "balcony", "glassgr", "elevator"}
LIGHT_TYPES = {"spot", "light", "lamp", "chandelier", "pendant", "sconce", "tubesc", "led", "track", "walltrackin269"}
WEAK_TYPES = {"weak", "intercom", "videointercom", "router", "tv", "sensor"}
PLUMB_TYPES = {"water", "sewer", "collector", "filt10", "flowh", "hygsh", "bath", "basin", "inst", "washcol", "sink", "dish"}
HVAC_TYPES = {"radv", "radiator", "ac", "inlet", "vent", "thermostat285", "towel"}
FURN_TYPES = {
    "chair", "sofa", "dtable", "bed2", "bed1", "nstand", "sliding", "wardrobe", "console", "wsys",
    "kmod", "kmodw", "kpen", "kpenfr", "kpenov", "kblind266", "sink", "hob", "dish", "robot",
    "mirrfull", "slpart", "bath", "basin", "inst", "washcol", "bathscr", "gkbox", "towel", "tv"
}
NAME_RU = {
    "chair": "Стул", "sofa": "Диван", "dtable": "Стол", "bed2": "Кровать", "bed1": "Кровать",
    "nstand": "Тумба", "sliding": "Шкаф-купе", "wardrobe": "Шкаф", "console": "Консоль",
    "wsys": "Хранение", "kmod": "Модуль кухни", "kmodw": "Верх. шкаф", "kpen": "Пенал",
    "kpenfr": "Холодильник", "kpenov": "Духовка/СВЧ", "kblind266": "Угл. модуль",
    "sink": "Мойка", "hob": "Варочная", "dish": "ПММ", "robot": "Робот-пылесос",
    "mirrfull": "Зеркало", "slpart": "Перегородка", "bath": "Ванна", "basin": "Раковина",
    "inst": "Инсталляция", "washcol": "Колонна СМ/СШМ", "bathscr": "Шторка", "gkbox": "Короб ГКЛ",
    "towel": "Полотенцесуш.", "tv": "ТВ", "radv": "Радиатор", "radiator": "Радиатор",
    "ac": "Кондиционер", "inlet": "Бризер", "vent": "Вентиляция", "collector": "Коллектор",
    "filt10": "Фильтр", "flowh": "Водонагреватель", "hygsh": "Гиг. душ",
    "water": "ХВС/ГВС", "sewer": "Канализация", "thermostat285": "Терморегулятор ТП",
    "spot": "Точечный светил.", "lamp": "Потолочный светил.", "chandelier": "Люстра",
    "sconce": "Бра", "light": "Светильник", "walltrackin269": "Трек настенный",
    "videointercom": "Видеодомофон", "intercom": "Домофон", "weak": "Слаботочка RJ-45",
    "panel": "Щит ЩР", "cable": "Вывод кабеля", "socket": "Розетка 230 В", "switch": "Выключатель",
}
LIGHT_W = {"spot": 8, "lamp": 18, "chandelier": 60, "sconce": 10, "light": 12, "walltrackin269": 20}
GROUP_COLS = ["#c92a2a", "#1864ab", "#2b8a3e", "#d9480f", "#7048e8", "#0b7285", "#a61e4d", "#5c940d", "#e67700", "#364fc7"]
COMMON_RE = re.compile(r"^(общий коридор|лифтовой холл|проход к сплит|сплит-шахта|подъезд|лестничн)", re.I)

def esc(s): return html.escape(str(s if s is not None else ""))
def tile_material_group_key(lay, source):
    """Keep distinct SKUs, formats, thicknesses, colours, pack sizes and batches separate."""
    def norm(v):
        return str(v if v is not None else "").strip().casefold()
    parts = (
        lay.get("name"), lay.get("brand"),
        source.get("article") or source.get("sku") or source.get("art") or source.get("productId"),
        lay.get("zw"), lay.get("zh"), lay.get("thick"), lay.get("col"),
        source.get("perBox"), source.get("areaBoxM2"), source.get("batch") or source.get("lot"),
    )
    return "tile:" + "|".join(norm(v) for v in parts)


def ax_let(i): return CYR_AXES[i] if i < len(CYR_AXES) else f"{CYR_AXES[i%len(CYR_AXES)]}{i//len(CYR_AXES)+1}"
def col_hex(c, fb="#e8e4de"):
    if not c: return fb
    s = str(c).strip()
    return s.lower() if s.startswith("#") and len(s) == 7 else TCOL.get(s, fb)
def rect(t1, h1, t2, h2): return {"t1": min(t1, t2), "h1": min(h1, h2), "t2": max(t1, t2), "h2": max(h1, h2)}
def rarea(q): return max(0.0, q["t2"] - q["t1"]) * max(0.0, q["h2"] - q["h1"])
def rhit(a, b, eps=EPS): return not (a["t2"] <= b["t1"] + eps or a["t1"] >= b["t2"] - eps or a["h2"] <= b["h1"] + eps or a["h1"] >= b["h2"] - eps)
def rinter(a, b):
    t1, h1, t2, h2 = max(a["t1"], b["t1"]), max(a["h1"], b["h1"]), min(a["t2"], b["t2"]), min(a["h2"], b["h2"])
    return {"t1": t1, "h1": h1, "t2": t2, "h2": h2} if (t2 > t1 + EPS and h2 > h1 + EPS) else None
def rsub1(a, c):
    if not rhit(a, c, 0): return [a]
    out, t1, t2 = [], max(a["t1"], c["t1"]), min(a["t2"], c["t2"])
    if c["t1"] > a["t1"] + EPS: out.append({"t1": a["t1"], "t2": c["t1"], "h1": a["h1"], "h2": a["h2"]})
    if c["t2"] < a["t2"] - EPS: out.append({"t1": c["t2"], "t2": a["t2"], "h1": a["h1"], "h2": a["h2"]})
    if c["h1"] > a["h1"] + EPS and t2 > t1 + EPS: out.append({"t1": t1, "t2": t2, "h1": a["h1"], "h2": c["h1"]})
    if c["h2"] < a["h2"] - EPS and t2 > t1 + EPS: out.append({"t1": t1, "t2": t2, "h1": c["h2"], "h2": a["h2"]})
    return out
def sub_rects(rs, cuts):
    cur = [q for q in rs if rarea(q) > 0.01]
    for c in cuts:
        if rarea(c) <= 0.01: continue
        cur = [x for q in cur for x in rsub1(q, c) if rarea(x) > 0.01]
    return cur
def poly_area(pts):
    return abs(sum(pts[i][0]*pts[(i+1)%len(pts)][1] - pts[(i+1)%len(pts)][0]*pts[i][1] for i in range(len(pts)))) / 2.0
def mod_pos(x, n): return ((x % n) + n) % n if n > 0 else 0.0

def is_tv_furniture(it):
    if it.get("type") != "tv": return False
    if it.get("wall") is not None: return False
    return bool(it.get("free") or float(it.get("w") or 0) >= 500 or it.get("tvDiagonal"))

def point_in_poly(pt, poly):
    inside = False; x, y = pt; j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]; xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside

def validate_floor_dimensions(room_name, floor_cfg):
    """Reject material labels whose stated tile size conflicts with JSON dimensions."""
    fw = float(floor_cfg.get("w") or 600)
    fh = float(floor_cfg.get("h") or 600)
    label_dims = re.search(r"(?<!\d)(\d{2,4})\s*[×xхXХ]\s*(\d{2,4})(?!\d)", str(floor_cfg.get("name") or ""))
    if label_dims and sorted((int(label_dims.group(1)), int(label_dims.group(2)))) != sorted((round(fw), round(fh))):
        raise ValueError(
            f"Размер покрытия не совпадает с JSON: {room_name} / {floor_cfg.get('name')}: "
            f"название {label_dims.group(1)}×{label_dims.group(2)} мм, поля w×h={fw:g}×{fh:g} мм. "
            "Исправьте карточку материала до формирования закупочной ведомости."
        )

def layout_floor_polygon(poly, floor_cfg, prefix, surf_label):
    """Mirror the browser's polygon-native floor layout for PDF takeoff.

    The old PDF path fed the room's axis-aligned bounding box to
    ``layout_surface_clean``. That counted tiles in concave/notched parts of
    the box that are outside the actual room polygon. Keep the same 5x5 edge
    sampling used by ``layoutFloorPolygon`` in the browser so purchase counts
    and cut sizes use the same floor boundary.
    """
    if not poly or len(poly) < 3:
        return None

    fw = max(10.0, float(floor_cfg.get("w") or 600))
    fh = max(10.0, float(floor_cfg.get("h") or 600))
    gap = max(0.0, float(floor_cfg.get("gap") or 0))
    ang = math.radians(float(floor_cfg.get("ang") or 0))
    u = (math.cos(ang), math.sin(ang))
    v = (-math.sin(ang), math.cos(ang))
    us = [q[0]*u[0] + q[1]*u[1] for q in poly]
    vs = [q[0]*v[0] + q[1]*v[1] for q in poly]
    u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs)
    pitch_u, pitch_v = fw + gap, fh + gap
    # Match the browser's zero-value fallback semantics for saved origins.
    ox,oy=floor_origin(poly,floor_cfg)
    ou, ov = ox*u[0] + oy*u[1], ox*v[0] + oy*v[1]
    shift, off = float(floor_cfg.get("shift") or 0), float(floor_cfg.get("off") or 0)
    pieces = []
    sample_n = 5

    min_row = math.floor((v0-ov)/pitch_v) - 1
    max_row = math.ceil((v1-ov)/pitch_v) + 1
    for row in range(min_row, max_row + 1):
        vv = ov + row*pitch_v
        sh = mod_pos(shift*fw*row + off, pitch_u)
        min_col = math.floor((u0-(ou-sh))/pitch_u) - 1
        max_col = math.ceil((u1-(ou-sh))/pitch_u) + 1
        for col in range(min_col, max_col + 1):
            if len(pieces) >= 4000:
                break
            uu = ou - sh + col*pitch_u
            corners_local = [(uu, vv), (uu+fw, vv), (uu+fw, vv+fh), (uu, vv+fh)]
            corners_world = [(x*u[0]+y*v[0], x*u[1]+y*v[1]) for x, y in corners_local]
            inside = sum(1 for q in corners_world if point_in_poly(q, poly))
            mid = ((corners_world[0][0]+corners_world[2][0])/2,
                   (corners_world[0][1]+corners_world[2][1])/2)
            if inside == 0 and not point_in_poly(mid, poly):
                continue

            is_whole = inside == 4
            pw, ph, frac = fw, fh, 1.0
            if not is_whole:
                min_iu, max_iu, min_iv, max_iv = 1.0, 0.0, 1.0, 0.0
                hits = 0
                for a in range(sample_n):
                    for b in range(sample_n):
                        su, sv = (a+0.5)/sample_n, (b+0.5)/sample_n
                        qx = (uu+su*fw)*u[0] + (vv+sv*fh)*v[0]
                        qy = (uu+su*fw)*u[1] + (vv+sv*fh)*v[1]
                        if point_in_poly((qx, qy), poly):
                            hits += 1
                            min_iu, max_iu = min(min_iu, a/sample_n), max(max_iu, (a+1)/sample_n)
                            min_iv, max_iv = min(min_iv, b/sample_n), max(max_iv, (b+1)/sample_n)
                if hits == 0:
                    continue
                pw, ph, frac = max(20.0, (max_iu-min_iu)*fw), max(20.0, (max_iv-min_iv)*fh), hits/(sample_n*sample_n)

            n = len(pieces) + 1
            pieces.append({
                "id": f"{prefix}-{n:02d}", "surf": surf_label,
                "w": round(pw, 1), "h": round(ph, 1),
                "blankW": round(pw, 1), "blankH": round(ph, 1),
                "area": fw*fh*frac, "whole": is_whole,
                "rectangular": True, "has_miter": False, "miter_sides": [], "world": corners_world,
            })

    # The browser reports exact polygon area even though its edge-piece sizes
    # are sampled. Scale piece area records to preserve the same exact net area
    # in the PDF material schedule; this does not change sheet nesting.
    exact_area = poly_area(poly)
    sampled_area = sum(p["area"] for p in pieces)
    if sampled_area > 0:
        scale = exact_area / sampled_area
        for p in pieces:
            p["area"] *= scale

    return {
        "Z": rect(min(q[0] for q in poly), min(q[1] for q in poly),
                  max(q[0] for q in poly), max(q[1] for q in poly)),
        "zw": fw, "zh": fh, "gap": gap, "area": exact_area,
        "pieces": pieces, "micro_slivers": [], "miter_m": 0.0,
        "miter_details": [], "col": col_hex(floor_cfg.get("col")),
        "gcol": floor_cfg.get("gcol") or "lgrey",
        "name": floor_cfg.get("name") or f"Плитка {fw:.0f}×{fh:.0f}",
        "brand": floor_cfg.get("brand") or floor_cfg.get("collection") or "Не указано",
        "thick": float(floor_cfg.get("thick") or 9),
        "glue": float(floor_cfg.get("glue") or 5.5),
    }

def dist_to_seg(pt, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; l2 = dx*dx + dy*dy
    if l2 < 1e-9: return math.hypot(pt[0]-a[0], pt[1]-a[1])
    t = max(0.0, min(1.0, ((pt[0]-a[0])*dx + (pt[1]-a[1])*dy) / l2))
    return math.hypot(pt[0]-(a[0]+t*dx), pt[1]-(a[1]+t*dy))

def visual_label_center(poly):
    xs = [p[0] for p in poly]; ys = [p[1] for p in poly]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    best, bd = ((x0+x1)/2, (y0+y1)/2), -1.0
    for gx in range(1, 12):
        for gy in range(1, 12):
            px, py = x0 + (x1-x0)*gx/12.0, y0 + (y1-y0)*gy/12.0
            if not point_in_poly((px, py), poly): continue
            d = min(dist_to_seg((px, py), poly[i], poly[(i+1)%len(poly)]) for i in range(len(poly)))
            if d > bd: bd, best = d, (px, py)
    return best

def pill_text(x, y, txt, fs=8.5, col="#1e293b", weight="600", anchor="middle", bg="#ffffff", op=0.90):
    w = max(fs * 1.8, len(txt) * fs * 0.60 + 6)
    h = fs + 4
    rx = x - w/2 if anchor == "middle" else (x - w if anchor == "end" else x - 2)
    ry = y - fs + 0.5
    return (
        f'<rect x="{rx:.1f}" y="{ry:.1f}" width="{w:.1f}" height="{h:.1f}" rx="2" fill="{bg}" fill-opacity="{op}"/>'
        f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" font-size="{fs}" font-weight="{weight}" fill="{col}">{esc(txt)}</text>'
    )

def pack_slots_1d(items, min_gap=5.0, max_tiers=4):
    ordered = sorted(items, key=lambda z: z["anchor"])
    tier_right = [-1e9] * (max_tiers + 1)
    out = []
    for it in ordered:
        w = float(it.get("width") or 40.0)
        chosen, cx, ok = 1, it["anchor"], False
        for t in range(1, max_tiers + 1):
            if it["anchor"] - w/2.0 >= tier_right[t] + min_gap:
                chosen, cx, ok = t, it["anchor"], True
                tier_right[t] = cx + w/2.0
                break
        if not ok:
            best = min(range(1, max_tiers + 1), key=lambda t: tier_right[t])
            chosen = best
            cx = tier_right[best] + min_gap + w/2.0
            tier_right[best] = cx + w/2.0
        out.append({**it, "tier": chosen, "cx": cx})
    return out

def build_merged_wall_room(r):
    P = r.get("points") or []
    n = len(P)
    if n < 3: return None
    wopen = lambda i: bool(r.get("wopen") and i < len(r["wopen"]) and r["wopen"][i])
    def sdir(i):
        a, b = P[i], P[(i+1)%n]; L = math.hypot(b[0]-a[0], b[1]-a[1]) or 1.0
        return ((b[0]-a[0])/L, (b[1]-a[1])/L)
    def same(j, i):
        if wopen(j) != wopen(i): return False
        a, b = sdir(j), sdir(i)
        return abs(a[0]*b[1] - a[1]*b[0]) < 0.035 and (a[0]*b[0] + a[1]*b[1]) > 0
    st = 0
    for i in range(n):
        if not same((i-1+n)%n, i): st = i; break
    sides = []
    for q in range(n):
        i = (st + q) % n
        if q and same((i-1+n)%n, i) and same(sides[-1][0], i): sides[-1].append(i)
        else: sides.append([i])
    side, off, seg_lens = [0]*n, [0.0]*n, [math.hypot(P[(i+1)%n][0]-P[i][0], P[(i+1)%n][1]-P[i][1]) for i in range(n)]
    for k, es in enumerate(sides):
        acc = 0.0
        for e in es:
            side[e] = k; off[e] = acc; acc += seg_lens[e]
    mpts = [P[es[0]] for es in sides]
    mlens = [sum(seg_lens[e] for e in es) for es in sides]
    return {"points": mpts, "edges": sides, "side": side, "off": off, "mlens": mlens, "wopen": [wopen(es[0]) for es in sides]}

def decompose_with_edges(parts):
    over = lambda a, b, c, d: min(b, d) - max(a, c) > EPS
    adj = lambda a, b: (((abs(a["t2"]-b["t1"])<EPS or abs(b["t2"]-a["t1"])<EPS) and over(a["h1"],a["h2"],b["h1"],b["h2"])) or ((abs(a["h2"]-b["h1"])<EPS or abs(b["h2"]-a["h1"])<EPS) and over(a["t1"],a["t2"],b["t1"],b["t2"])))
    left, out = [q for q in parts if rarea(q) > 0.01], []
    while left:
        grp = [left.pop()]; i = 0
        while i < len(grp):
            for j in range(len(left)-1, -1, -1):
                if adj(grp[i], left[j]): grp.append(left.pop(j))
            i += 1
        b = {"t1": min(q["t1"] for q in grp), "t2": max(q["t2"] for q in grp), "h1": min(q["h1"] for q in grp), "h2": max(q["h2"] for q in grp)}
        lines = {}
        def add(axis, fixed, a, b2, sign):
            k = f"{axis}:{fixed:.4f}"
            lines.setdefault(k, {"axis": axis, "fixed": fixed, "e": []})["e"].append((a, b2, sign))
        for q in grp:
            add("x", q["t1"], q["h1"], q["h2"], -1)
            add("x", q["t2"], q["h1"], q["h2"],  1)
            add("y", q["h1"], q["t1"], q["t2"], -1)
            add("y", q["h2"], q["t1"], q["t2"],  1)
        edges = []
        for ln in lines.values():
            pts = sorted({v for e in ln["e"] for v in (e[0], e[1])})
            for idx in range(1, len(pts)):
                a, b2 = pts[idx-1], pts[idx]
                if b2 - a < EPS: continue
                m = (a + b2) / 2.0
                net = sum(e[2] for e in ln["e"] if e[0] < m < e[1])
                if net != 0:
                    edges.append((ln["fixed"], a, ln["fixed"], b2) if ln["axis"] == "x" else (a, ln["fixed"], b2, ln["fixed"]))
        area = sum(rarea(q) for q in grp)
        out.append({"parts": grp, "edges": edges, "b": b, "w": b["t2"]-b["t1"], "h": b["h2"]-b["h1"], "area": area, "rectangular": abs(area - rarea(b)) < 0.5})
    return out

def box_corners(it):
    a = math.radians(float(it.get("ang") or 0))
    u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    hw, hd, cx, cy = float(it.get("w") or 600)/2, float(it.get("d") or 250)/2, float(it.get("x") or 0), float(it.get("y") or 0)
    return [(cx + u[0]*sx + v[0]*sy, cy + u[1]*sx + v[1]*sy) for sx, sy in [(-hw,-hd),(hw,-hd),(hw,hd),(-hw,hd)]]

def box_contact(pts, it, i):
    if it.get("x") is None or it.get("y") is None: return []
    a, b = pts[i], pts[(i+1)%len(pts)]; L = math.hypot(b[0]-a[0], b[1]-a[1])
    if not L: return []
    u = ((b[0]-a[0])/L, (b[1]-a[1])/L)
    cs = box_corners(it)
    dot = lambda p: ((p[0]-a[0])*u[0] + (p[1]-a[1])*u[1], (p[0]-a[0])*u[1] - (p[1]-a[1])*u[0])
    out = []
    for k in range(4):
        p, q = cs[k], cs[(k+1)%4]; A, D = dot(p), dot(q)
        if max(abs(A[1]), abs(D[1])) > 12: continue
        lo, hi = max(0.0, min(A[0], D[0])), min(L, max(A[0], D[0]))
        if 0 < lo <= 5.0: lo = 0.0
        if 0 < L - hi <= 5.0: hi = L
        if hi > lo: out.append({"k": k, "lo": lo, "hi": hi, "span": math.hypot(q[0]-p[0], q[1]-p[1])})
    return out

def furn_projection_on_wall(pts, it, i):
    if it.get("x") is None or it.get("y") is None: return None
    a, b = pts[i], pts[(i+1)%len(pts)]; L = math.hypot(b[0]-a[0], b[1]-a[1])
    if not L: return None
    u = ((b[0]-a[0])/L, (b[1]-a[1])/L)
    cs = box_corners(it)
    ds = [((p[0]-a[0])*u[0] + (p[1]-a[1])*u[1], abs((p[0]-a[0])*u[1] - (p[1]-a[1])*u[0])) for p in cs]
    if min(d[1] for d in ds) > 120: return None
    t_vals = [d[0] for d in ds]
    lo, hi = max(0.0, min(t_vals)), min(L, max(t_vals))
    return (lo, hi) if hi - lo >= 80 else None

def item_world_pos(r, it):
    if it.get("wall") is None:
        if it.get("x") is None or it.get("y") is None: return None
        return (float(it["x"]), float(it["y"]))
    pts = r["points"]; i = int(it["wall"]) % len(pts)
    a, b = pts[i], pts[(i+1)%len(pts)]; L = math.hypot(b[0]-a[0], b[1]-a[1]) or 1.0
    if it.get("t") is None: return None
    t = float(it["t"]) + (float(it.get("w") or 0)/2.0 if it.get("type") in OPENING_TYPES else 0.0)
    return (a[0] + (b[0]-a[0])*t/L, a[1] + (b[1]-a[1])*t/L)

def merged_wall_world_pos(r, merged, k, t_merged):
    raw_pts = r["points"]; rn = len(raw_pts)
    edges = merged["edges"][k]
    rem = float(t_merged)
    for idx, e in enumerate(edges):
        a, b = raw_pts[e], raw_pts[(e+1)%rn]
        seg_l = math.hypot(b[0]-a[0], b[1]-a[1]) or 1.0
        if rem <= seg_l + 1e-4 or idx == len(edges) - 1:
            return (a[0] + (b[0]-a[0])*rem/seg_l, a[1] + (b[1]-a[1])*rem/seg_l)
        rem -= seg_l
    pts = merged["points"]; a, b = pts[k], pts[(k+1)%len(pts)]
    L = math.hypot(b[0]-a[0], b[1]-a[1]) or 1.0
    return (a[0] + (b[0]-a[0])*t_merged/L, a[1] + (b[1]-a[1])*t_merged/L)

def arr_points(it):
    cx, cy = float(it.get("x") or 0), float(it.get("y") or 0)
    arr = it.get("arr")
    if not arr or not (arr.get("n", 0) > 0 and arr.get("m", 0) > 0): return [(cx, cy)]
    n, m = int(arr["n"]), int(arr["m"])
    sx, sy = float(arr.get("sx") or 800), float(arr.get("sy") or 800)
    ang = math.radians(float(arr.get("ang") or 0))
    offs = set(arr.get("off") or [])
    u, v = (math.cos(ang), math.sin(ang)), (-math.sin(ang), math.cos(ang))
    pts, idx = [], 0
    for j in range(m):
        for i in range(n):
            if idx not in offs:
                lx, ly = (i - (n-1)/2.0)*sx, (j - (m-1)/2.0)*sy
                pts.append((cx + u[0]*lx + v[0]*ly, cy + u[1]*lx + v[1]*ly))
            idx += 1
    return pts or [(cx, cy)]

def extract_purpose(it):
    use = str(it.get("use") or "").strip()
    lbl = re.sub(r"^[А-ЯA-Z]\d{1,3}\s*\|\s*", "", str(it.get("label") or "").strip())
    if use and lbl and use.lower() not in lbl.lower(): return f"{use} ({lbl.split('.')[0].strip()})"
    if use: return use
    if lbl: return lbl.split(".")[0].strip()
    return NAME_RU.get(it.get("type"), str(it.get("type") or ""))

def parse_sw_posts(it):
    posts = [{"post": 1, "t": "so" if it.get("pt0") == "so" else "sw", "k": max(1, int(it.get("keys") or 1)), "pass": bool(it.get("pass")), "kg": list(it.get("kg") or [])}]
    extra = it.get("pp") or []
    tot = max(1, int(it.get("n") or 1), 1 + len(extra))
    for i in range(1, tot):
        raw = extra[i-1] if i-1 < len(extra) else {}
        posts.append({"post": i+1, "t": "so" if raw.get("t") == "so" else "sw", "k": max(1, int(raw.get("k") or 1)), "pass": bool(raw.get("pass")), "kg": list(raw.get("kg") or [])})
    return posts

def compute_horizontal_anchor(t_merged, wall_len, openings, start_ax, end_ax):
    cands = [
        {"kind": "corner_left", "ref": f"ось {start_ax}", "rc": 0.0, "dist": t_merged, "dir": "→"},
        {"kind": "corner_right", "ref": f"ось {end_ax}", "rc": wall_len, "dist": wall_len - t_merged, "dir": "←"},
    ]
    for op in openings:
        nm = "окна" if op["type"] == "window" else "проёма"
        if t_merged <= op["t1"]:
            cands.append({"kind": "op_left", "ref": f"откоса {nm} (лев.)", "rc": op["t1"], "dist": op["t1"] - t_merged, "dir": "←"})
        if t_merged >= op["t2"]:
            cands.append({"kind": "op_right", "ref": f"откоса {nm} (прав.)", "rc": op["t2"], "dist": t_merged - op["t2"], "dir": "→"})
    def crosses(x1, x2):
        lo, hi = min(x1, x2), max(x1, x2)
        return any(op["t1"] > lo + 5 and op["t2"] < hi - 5 for op in openings)
    valid = [c for c in cands if c["dist"] >= -1.0 and not crosses(c["rc"], t_merged)]
    pool = valid or [c for c in cands if c["dist"] >= -1.0] or cands
    best = min(pool, key=lambda c: abs(c["dist"]))
    d_mm = max(0, round(best["dist"]))
    return {
        "kind": best["kind"], "ref": best["ref"], "rc": round(best["rc"]),
        "dist": d_mm, "from_start": round(t_merged), "from_end": round(wall_len - t_merged),
        "label": f"от {best['ref']}: {d_mm} мм",
        "short": f"{best['ref']} {best['dir']} {d_mm}",
    }

def detect_adjacent_elec_groups(wpts):
    links, by_id = [], {}
    for i in range(len(wpts)):
        for j in range(i+1, len(wpts)):
            a, b = wpts[i], wpts[j]
            if a["t_merged"] is None or b["t_merged"] is None or a["h"] is None or b["h"] is None: continue
            dt, dh = abs(a["t_merged"] - b["t_merged"]), abs(a["h"] - b["h"])
            if dh <= 15 and 35 <= dt <= 220:
                p = round(dt)
                links.append({"axis": "h", "a": a, "b": b, "pitch": p})
                by_id.setdefault(a["id"], []).append(f"{b['mark']} (Δ={p} мм гориз.)")
                by_id.setdefault(b["id"], []).append(f"{a['mark']} (Δ={p} мм гориз.)")
            elif dt <= 15 and 35 <= dh <= 220:
                p = round(dh)
                links.append({"axis": "v", "a": a, "b": b, "pitch": p})
                by_id.setdefault(a["id"], []).append(f"{b['mark']} (Δ={p} мм верт.)")
                by_id.setdefault(b["id"], []).append(f"{a['mark']} (Δ={p} мм верт.)")
    return links, by_id

def collect_wall_openings_with_adjacent(r, merged, all_rooms, max_wall_thick=320.0):
    """Collect openings on each merged wall of room `r`, including through-wall doors/arches
    defined on an adjacent room's opposite side of the shared partition (20..320 mm)."""
    wcnt = len(merged["points"])
    wall_ops = [[] for _ in range(wcnt)]
    # Own openings
    for it in r.get("items", []):
        if it.get("type") in OPENING_TYPES and it.get("wall") is not None:
            e = min(len(r["points"])-1, max(0, int(it["wall"])))
            k = merged["side"][e]
            t1 = float(it.get("t") or 0) + merged["off"][e]; w = float(it.get("w") or 0)
            h1 = 0.0 if it["type"] == "balcony" else float(it.get("h") or 0)
            h2 = max(float(it.get("oh") or 0), float(it.get("doh") or 2100)) if it["type"] == "balcony" else h1 + float(it.get("oh") or 0)
            if w > 0 and h2 > h1:
                wall_ops[k].append({"id": it["id"], "type": it["type"], "t1": t1, "t2": t1+w, "h1": h1, "h2": h2, "adjacent": False})
    # Adjacent rooms' doors/arches projected across shared partition
    for ro in all_rooms:
        if ro["id"] == r["id"]: continue
        rpts = ro.get("points") or []
        rn = len(rpts)
        if rn < 3: continue
        for it in ro.get("items", []):
            if it.get("type") not in ("door", "entry", "arch", "glassgr") or it.get("wall") is None: continue
            wi = int(it["wall"]) % rn
            pa, pb = rpts[wi], rpts[(wi+1)%rn]
            lo = math.hypot(pb[0]-pa[0], pb[1]-pa[1]) or 1.0
            ot1, ow = float(it.get("t") or 0), float(it.get("w") or 0)
            if ow <= 10: continue
            h1 = float(it.get("h") or 0); h2 = h1 + float(it.get("oh") or 2100)
            if h2 <= h1: continue
            p1 = (pa[0] + (pb[0]-pa[0])*ot1/lo, pa[1] + (pb[1]-pa[1])*ot1/lo)
            p2 = (pa[0] + (pb[0]-pa[0])*(ot1+ow)/lo, pa[1] + (pb[1]-pa[1])*(ot1+ow)/lo)
            ov = ((p2[0]-p1[0])/ow, (p2[1]-p1[1])/ow)
            for k in range(wcnt):
                a, b = merged["points"][k], merged["points"][(k+1)%wcnt]
                L = merged["mlens"][k]
                if L < 100: continue
                cl = math.hypot(b[0]-a[0], b[1]-a[1]) or 1.0
                ux, uy = (b[0]-a[0])/cl, (b[1]-a[1])/cl
                # Must be parallel to wall k
                if abs(ux*ov[0] + uy*ov[1]) < 0.992: continue
                # Perpendicular distance between partition faces
                d1 = abs((p1[0]-a[0])*uy - (p1[1]-a[1])*ux)
                d2 = abs((p2[0]-a[0])*uy - (p2[1]-a[1])*ux)
                if max(d1, d2) > max_wall_thick or min(d1, d2) < 1.0: continue
                s1 = (p1[0]-a[0])*ux + (p1[1]-a[1])*uy
                s2 = (p2[0]-a[0])*ux + (p2[1]-a[1])*uy
                lo_t, hi_t = max(0.0, min(s1, s2)), min(L, max(s1, s2))
                if hi_t - lo_t < min(300.0, ow * 0.6): continue
                # Skip if already overlapping an existing opening on this wall
                if any(min(hi_t, ex["t2"]) - max(lo_t, ex["t1"]) > 50.0 for ex in wall_ops[k]): continue
                wall_ops[k].append({"id": f"adj_{it['id']}", "type": it["type"], "t1": lo_t, "t2": hi_t, "h1": h1, "h2": h2, "adjacent": True})
    return wall_ops

def ray_dist_to_poly(pt, dx, dy, poly):
    """Exact ray-cast distance from pt=(x,y) along unit (dx,dy) to polygon edges."""
    px, py = pt
    best = None
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i+1)%n]
        ex, ey = x2 - x1, y2 - y1
        denom = dx * ey - dy * ex
        if abs(denom) < 1e-9: continue
        t = ((x1 - px) * ey - (y1 - py) * ex) / denom
        u = ((x1 - px) * dy - (y1 - py) * dx) / denom
        if t >= 1.0 and -1e-4 <= u <= 1.0 + 1e-4:
            if best is None or t < best:
                best = t
    return best

def compute_light_binding(r, pts_list):
    """Compute universal X/Y wall-to-center bindings and array spacing for a light group."""
    poly = r["points"]
    best_p, best_score, best_info = None, 1e18, None
    for p in pts_list:
        dl = ray_dist_to_poly(p, -1, 0, poly)
        dr = ray_dist_to_poly(p,  1, 0, poly)
        dt = ray_dist_to_poly(p,  0, -1, poly)
        db = ray_dist_to_poly(p,  0,  1, poly)
        hx = ("лев.", dl, (p[0]-dl, p[1])) if (dl is not None and (dr is None or dl <= dr)) else (("прав.", dr, (p[0]+dr, p[1])) if dr is not None else None)
        hy = ("верх.", dt, (p[0], p[1]-dt)) if (dt is not None and (db is None or dt <= db)) else (("нижн.", db, (p[0], p[1]+db)) if db is not None else None)
        if not hx and not hy: continue
        sc = (hx[1] if hx else 9999) + (hy[1] if hy else 9999)
        if sc < best_score:
            best_score, best_p, best_info = sc, p, (hx, hy)
    if best_p is None:
        return {"anchor_pt": pts_list[0], "hx": None, "hy": None, "step_x": None, "step_y": None, "step_segs": [], "short": "—", "full": "—"}
    hx, hy = best_info
    # Detect array/grid steps (X and Y) between adjacent fixtures
    step_x, step_y, step_segs = None, None, []
    if len(pts_list) >= 2:
        # Find nearest neighbor along X (dy < 40) and along Y (dx < 40), or general step
        min_dx, seg_x = None, None
        min_dy, seg_y = None, None
        for i in range(len(pts_list)):
            for j in range(i+1, len(pts_list)):
                a, b = pts_list[i], pts_list[j]
                adx, ady = abs(b[0]-a[0]), abs(b[1]-a[1])
                if ady <= 50 and adx >= 50:
                    if min_dx is None or adx < min_dx:
                        min_dx, seg_x = adx, (a, b, round(adx))
                elif adx <= 50 and ady >= 50:
                    if min_dy is None or ady < min_dy:
                        min_dy, seg_y = ady, (a, b, round(ady))
        if seg_x: step_x = seg_x[2]; step_segs.append(seg_x)
        if seg_y: step_y = seg_y[2]; step_segs.append(seg_y)
        if not step_segs:
            # Diagonal or rotated array: take distance between first two points
            d01 = math.hypot(pts_list[1][0]-pts_list[0][0], pts_list[1][1]-pts_list[0][1])
            if d01 >= 50:
                step_x = round(d01); step_segs.append((pts_list[0], pts_list[1], step_x))
    parts_s, parts_f = [], []
    if hx:
        parts_s.append(f"X={round(hx[1])}")
        parts_f.append(f"от {hx[0]} стены: {round(hx[1])} мм")
    if hy:
        parts_s.append(f"Y={round(hy[1])}")
        parts_f.append(f"от {hy[0]} стены: {round(hy[1])} мм")
    step_s = f"{step_x}×{step_y} мм" if (step_x and step_y) else (f"{step_x} мм" if step_x else (f"{step_y} мм" if step_y else "Одиночный"))
    return {
        "anchor_pt": best_p, "hx": hx, "hy": hy,
        "step_x": step_x, "step_y": step_y, "step_segs": step_segs,
        "step_label": step_s,
        "short": " · ".join(parts_s) + (f" · шаг {step_s}" if (step_x or step_y) else ""),
        "full": "; ".join(parts_f),
    }

def analyze_electrical(rooms, merged_by_room):
    """Single canonical source of truth for ALL electrical marks, bindings, validation & lighting status."""
    pts_by_id, wall_bundles_by_room = {}, {}
    sockets, switches, lights, weaks, panels = [], [], [], [], []
    anomalies, blocking_errors, incomplete_warns = [], [], []
    gmap = {}
    def gget(gid):
        if gid not in gmap:
            gmap[gid] = {"id": gid, "col": GROUP_COLS[len(gmap)%len(GROUP_COLS)], "lights": [], "switches": [], "cnt": 0, "watts": 0, "rooms": set()}
        return gmap[gid]
    seq = {"socket": 0, "switch": 0, "cable": 0, "weak": 0, "thermo": 0, "panel": 0, "light": 0}

    for r in rooms:
        merged = merged_by_room[r["id"]]
        wcnt = len(merged["points"])
        ceil = float(r.get("ceiling") or 2700)
        drop_c = float(r.get("dropC") or ceil)

        wall_ops = collect_wall_openings_with_adjacent(r, merged, rooms)
        wall_sils = [[] for _ in range(wcnt)]
        for it in r.get("items", []):
            if it.get("type") in ("bath", "basin", "inst", "washcol", "sink", "hob", "bed2", "sofa", "wardrobe", "tv"):
                if it.get("type") == "tv" and not is_tv_furniture(it): continue
                for k in range(wcnt):
                    pr = furn_projection_on_wall(merged["points"], it, k)
                    if pr:
                        mnt = float(it.get("mount") or 0); fh = float(it.get("h") or 800)
                        wall_sils[k].append({"t1": pr[0], "t2": pr[1], "h1": mnt, "h2": min(ceil, mnt+fh), "label": NAME_RU.get(it["type"], it["type"])})

        wbuckets = [[] for _ in range(wcnt)]
        for it in r.get("items", []):
            if is_tv_furniture(it): continue
            t = it.get("type")
            if t in LIGHT_TYPES or (t in {"cornice", "mirrfull"} and it.get("lg")):
                seq["light"] += 1
                aux = t in {"cornice", "mirrfull"}
                pos = item_world_pos(r, it) or (0.0, 0.0)
                pts = arr_points(it) if it.get("wall") is None else [pos]
                cnt = len(pts); w1 = int(it.get("pw") or (0 if aux else LIGHT_W.get(t, 10))); gid = it.get("lg")
                hm = round(float(it["h"])) if it.get("h") is not None else int(drop_c)
                lbind = compute_light_binding(r, pts)
                entry = {"mark": it.get("mark") or f"{gid or 'СВ'}.{seq['light']}", "gid": gid, "type": t, "name": {"cornice":"Подсветка карниза", "mirrfull":"Подсветка зеркала"}.get(t, NAME_RU.get(t,t)), "aux": aux, "room": r["name"], "cnt": cnt, "watts": w1*cnt, "h": hm, "pts": pts, "binding": lbind, "purp": extract_purpose(it)}
                lights.append(entry)
                if gid:
                    g = gget(gid); g["lights"].append(entry); g["cnt"] += cnt; g["watts"] += w1*cnt; g["rooms"].add(r["name"])
                else:
                    anomalies.append(f"Светильник {entry['name']} ({r['name']}) не привязан к группе освещения.")
                continue

            if t not in ("panel", "switch", "socket", "cable", "thermostat285") and t not in WEAK_TYPES:
                continue

            mk = it.get("mark") or it.get("designCode") or ""
            auto_mk = not bool(mk)
            if not mk:
                if t == "panel": seq["panel"] += 1; mk = "ЩР" if seq["panel"] == 1 else f"ЩР-{seq['panel']}"
                elif t == "switch": seq["switch"] += 1; mk = f"В-{seq['switch']}"
                elif t == "cable": seq["cable"] += 1; mk = f"ВП-{seq['cable']}"
                elif t == "thermostat285": seq["thermo"] += 1; mk = f"ТГ-{seq['thermo']}"
                elif t in WEAK_TYPES: seq["weak"] += 1; mk = f"СС-{seq['weak']}"
                else: seq["socket"] += 1; mk = f"Р-{seq['socket']}"

            mw_idx = start_ax = end_ax = axis_pair = wall_len = t_merged = anchor = world_from_merged = None
            if it.get("wall") is not None:
                e = min(len(r["points"])-1, max(0, int(it["wall"])))
                mw_idx = merged["side"][e]
                start_ax, end_ax = ax_let(mw_idx), ax_let((mw_idx+1)%wcnt)
                axis_pair = f"{start_ax}–{end_ax}"
                wall_len = merged["mlens"][mw_idx]
                if it.get("t") is not None:
                    t_merged = float(it["t"]) + merged["off"][e]
                    anchor = compute_horizontal_anchor(t_merged, wall_len, wall_ops[mw_idx], start_ax, end_ax)
                    world_from_merged = merged_wall_world_pos(r, merged, mw_idx, t_merged)

            posts_raw = parse_sw_posts(it) if t == "switch" else None
            posts_cnt = len(posts_raw) if t == "switch" else (max(1, int(it.get("n") or 1)) if t == "socket" else 1)
            dir_code = "v" if it.get("dir") == "v" else "h"
            dir_s = "верт." if dir_code == "v" else "гориз."
            frame_span = (posts_cnt - 1) * STANDARD_POST_PITCH_MM if posts_cnt > 1 else 0
            frame_spec = f"{posts_cnt}п {dir_s} · шаг {STANDARD_POST_PITCH_MM} мм (база {frame_span} мм)" if posts_cnt > 1 else "1п"
            pos = item_world_pos(r, it)
            hm = round(float(it["h"])) if it.get("h") is not None else None
            purp = extract_purpose(it)

            rec = {
                "id": it["id"], "mark": mk, "auto_mk": auto_mk, "type": t,
                "room_id": r["id"], "room": r["name"],
                "wall": int(it["wall"]) + 1 if it.get("wall") is not None else None,
                "t": round(float(it["t"])) if it.get("t") is not None else None,
                "mw_idx": mw_idx, "start_ax": start_ax, "end_ax": end_ax, "axis_pair": axis_pair,
                "wall_len": wall_len, "t_merged": t_merged, "anchor": anchor,
                "h": hm, "ceil": ceil, "pos": pos, "world_from_merged": world_from_merged,
                "posts": posts_cnt, "dir_code": dir_code, "dir": dir_s,
                "pitch": STANDARD_POST_PITCH_MM if posts_cnt > 1 else None,
                "frame_span": frame_span, "frame_spec": frame_spec, "adj_notes": [],
                "purp": purp,
            }
            pts_by_id[it["id"]] = rec
            if mw_idx is not None: wbuckets[mw_idx].append(rec)

            # Categorize into panels / switches / weaks / sockets using the SAME canonical rec
            if t == "panel":
                panels.append(rec)
            elif t == "switch":
                if auto_mk: anomalies.append(f"{mk} ({r['name']}, ось {axis_pair or '—'}): отсутствует маркировка в JSON (присвоена {mk}).")
                cgs, so_in = [], 0
                if it.get("n") is not None and int(it.get("n") or 1) != 1+len(it.get("pp") or []):
                    anomalies.append(f"{mk}: число постов n={it.get('n')} не совпадает с описанием рамки ({1+len(it.get('pp') or [])}); уточнить.")
                for p in posts_raw:
                    if p["t"] == "so":
                        so_in += 1
                        if any(p["kg"]): anomalies.append(f"{mk} ({r['name']}): пост {p['post']} задан как розетка, но содержит группу {','.join(str(g) for g in p['kg'] if g)}.")
                        continue
                    for ki, gid in enumerate(p["kg"][:p["k"]], 1):
                        if not gid: continue
                        cgs.append({"post": p["post"], "key": ki, "gid": gid, "pass": p["pass"]})
                        g = gget(gid); g["switches"].append({"sw_id": it["id"], "mark": mk, "room": r["name"], "post": p["post"], "key": ki, "pass": p["pass"], "pos": pos})
                lbl_g = set(re.findall(r"Л\d+", str(it.get("label") or "")))
                json_g = {x["gid"] for x in cgs}
                diff_g = sorted(lbl_g - json_g)
                extra_g = sorted(json_g - lbl_g)
                if diff_g:
                    anomalies.append(f"{mk} ({r['name']}): в описании упомянуты группы {', '.join(diff_g)}, не привязанные к клавишам в JSON.")
                if extra_g:
                    anomalies.append(f"{mk} ({r['name']}): в JSON назначены группы {', '.join(extra_g)}, но они отсутствуют в текстовом описании выключателя.")
                duplicate_g = sorted({x["gid"] for x in cgs if sum(1 for y in cgs if y["gid"] == x["gid"]) > 1})
                if duplicate_g:
                    anomalies.append(f"{mk} ({r['name']}): группы {', '.join(duplicate_g)} назначены нескольким клавишам одного блока; проверить, не является ли это ошибкой дублирования.")
                for post in posts_raw:
                    if post["t"] == "sw" and sum(bool(g) for g in post["kg"][:post["k"]]) < post["k"]:
                        missing_keys = post["k"] - sum(bool(g) for g in post["kg"][:post["k"]])
                        anomalies.append(f"{mk} ({r['name']}): пост {post['post']} — {missing_keys} клавиша(ы) не имеют назначения группы освещения.")
                sw_entry = {**rec, "cgs": cgs, "raw_posts": posts_raw}
                switches.append(sw_entry)
                if so_in:
                    sockets.append({**rec, "id": f"{it['id']}_so", "mark": f"{mk}(Р)", "posts": so_in, "frame_spec": f"{so_in}п в рамке {mk}", "cat": "В рамке выкл.", "purp": f"Розетка в рамке {mk}"})
            elif t in WEAK_TYPES or (t == "socket" and re.search(r"роутер|слаботоч|интернет|utp", f"{it.get('use','')} {it.get('label','')}", re.I)):
                weaks.append(rec)
                if t == "socket":
                    sockets.append({**rec, "cat": "Слаботоч. питание"})
            elif t in ("socket", "cable", "thermostat285"):
                cat = "Тёплый пол" if t=="thermostat285" else ("Отд. линия" if t=="cable" or re.search(r"вароч|дух|холод|стирал|пмм|водонагрев|вытяж|полотенц", purp, re.I) else "Бытовая 230 В")
                sockets.append({**rec, "cat": cat})

        # Build walls_with_elec bundles + adjacent pitch links
        wlist = []
        for k in range(wcnt):
            if not wbuckets[k]: continue
            wbuckets[k].sort(key=lambda p: (p["t_merged"] if p["t_merged"] is not None else 0, p["h"] or 0))
            links, by_id = detect_adjacent_elec_groups(wbuckets[k])
            for p in wbuckets[k]:
                p["adj_notes"] = by_id.get(p["id"], [])
            # Propagate adj_notes into sockets/switches/weaks copies
            for arr in (sockets, switches, weaks, panels):
                for item in arr:
                    if item["id"] in by_id: item["adj_notes"] = by_id[item["id"]]
            wlist.append({
                "room_id": r["id"], "room": r["name"], "k": k,
                "start_ax": ax_let(k), "end_ax": ax_let((k+1)%wcnt),
                "axis_pair": f"{ax_let(k)}–{ax_let((k+1)%wcnt)}",
                "len": merged["mlens"][k], "ceil": ceil, "drop_c": drop_c,
                "openings": wall_ops[k], "sils": wall_sils[k],
                "points": wbuckets[k], "adj_links": links,
            })
        if wlist:
            wall_bundles_by_room[r["id"]] = wlist

    # Lighting group topology
    groups = []
    for g in gmap.values():
        pts_n = len({s["sw_id"] for s in g["switches"]})
        any_p = any(s["pass"] for s in g["switches"])
        if pts_n == 0: g["scheme"], g["slabel"] = "none", "Нет выключателя"
        elif pts_n == 1:
            g["scheme"] = "pass_warn" if any_p else "1way"
            g["slabel"] = "1 точка (флаг проходного без пары!)" if any_p else "Обычная (1 точка)"
            if any_p: anomalies.append(f"Группа {g['id']}: на {g['switches'][0]['mark']} задан проходной, но пара не найдена.")
        elif pts_n == 2: g["scheme"], g["slabel"] = "pass2", "Проходная схема (2 точки)"
        else: g["scheme"], g["slabel"] = "cross3", f"Проходно-перекрёстная ({pts_n} точки)"
        if not g["lights"] and g["switches"]:
            anomalies.append(f"Группа {g['id']} назначена на {', '.join(s['mark'] for s in g['switches'])}, но светильники не размещены.")
        g["rooms"] = sorted(g["rooms"])
        groups.append(g)
    groups.sort(key=lambda x: (int(re.sub(r"\D","",x["id"]) or 999), x["id"]))

    # Cross-view coordinate verification & mounting readiness validation
    for pt in pts_by_id.values():
        if pt["pos"] is None:
            blocking_errors.append(f"{pt['mark']} ({pt['room']}): отсутствуют координаты привязки.")
        if pt["mw_idx"] is None:
            blocking_errors.append(f"{pt['mark']} ({pt['room']}): электроточка не привязана к стене (wall=null).")
        else:
            if pt["t_merged"] is None:
                blocking_errors.append(f"{pt['mark']} ({pt['room']}, ось {pt['axis_pair']}): отсутствует горизонтальная координата t.")
            elif pt["t_merged"] < -1.0 or pt["t_merged"] > pt["wall_len"] + 1.0:
                blocking_errors.append(f"{pt['mark']} ({pt['room']}, ось {pt['axis_pair']}): t={pt['t_merged']:.0f} мм выходит за пределы стены {pt['wall_len']:.0f} мм.")
            if pt["pos"] and pt["world_from_merged"]:
                d = math.hypot(pt["pos"][0]-pt["world_from_merged"][0], pt["pos"][1]-pt["world_from_merged"][1])
                if d > 1.5:
                    blocking_errors.append(f"{pt['mark']} ({pt['room']}): расхождение координат плана и развёртки ({d:.1f} мм).")
        if pt["h"] is None or pt["h"] < 0 or pt["h"] > pt["ceil"] + 10:
            blocking_errors.append(f"{pt['mark']} ({pt['room']}): некорректная высота h={pt['h']} мм.")

    for wlist in wall_bundles_by_room.values():
        for wb in wlist:
            for pt in wb["points"]:
                if pt["t_merged"] is None or pt["h"] is None: continue
                for op in wb["openings"]:
                    if op["t1"]+15 < pt["t_merged"] < op["t2"]-15 and op["h1"]+15 < pt["h"] < op["h2"]-15:
                        blocking_errors.append(f"{pt['mark']} ({wb['room']}, ось {wb['axis_pair']}): попадание точки внутрь проёма.")
            for i in range(len(wb["points"])):
                for j in range(i+1, len(wb["points"])):
                    a, b = wb["points"][i], wb["points"][j]
                    if a["t_merged"] is None or b["t_merged"] is None or a["h"] is None or b["h"] is None: continue
                    if math.hypot(a["t_merged"]-b["t_merged"], a["h"]-b["h"]) < 35:
                        blocking_errors.append(f"{a['mark']}/{b['mark']} ({wb['room']}, ось {wb['axis_pair']}): физическое наложение механизмов (< 35 мм).")

    # Switch-to-lighting-group completeness status
    unassigned_sw = [sw for sw in switches if not sw["cgs"]]
    if not switches and not lights:
        lighting_status, lighting_label = "no_lighting", "Освещение и выключатели не заданы"
    elif switches and not groups and not lights:
        lighting_status = "incomplete_unassigned"
        lighting_label = f"НЕ ЗАВЕРШЕНО: все выключатели ({len(switches)} шт.: {', '.join(s['mark'] for s in switches)}) не привязаны к группам освещения, светильники не размещены"
        incomplete_warns.append(f"Раздел освещения не завершён: {len(switches)} выключателей ({', '.join(s['mark'] for s in switches)}) без групп света; светильники отсутствуют.")
    elif unassigned_sw or anomalies:
        lighting_status = "partial_incomplete"
        lighting_label = f"ЧАСТИЧНО НЕ ЗАВЕРШЕНО: выключателей без групп — {len(unassigned_sw)}, замечаний схемы — {len(anomalies)}"
        for sw in unassigned_sw:
            incomplete_warns.append(f"Выключатель {sw['mark']} ({sw['room']}, ось {sw['axis_pair'] or '—'}): группы освещения не назначены.")
    else:
        lighting_status, lighting_label = "complete", "Схема управления освещением полностью согласована"

    return {
        "pts_by_id": pts_by_id,
        "wall_bundles": wall_bundles_by_room,
        "panels": panels, "sockets": sockets, "switches": switches, "lights": lights, "weaks": weaks, "groups": groups,
        "anomalies": anomalies,
        "blocking_errors": blocking_errors,
        "incomplete_warns": incomplete_warns,
        "lighting_status": lighting_status,
        "lighting_label": lighting_label,
        "unassigned_switches": unassigned_sw,
    }

def render_elec_wall_mounting_svg(wb, W_box=940, H_box=318):
    """Dedicated installer-grade electrical wall mounting elevation (ЭО-Р) with horizontal chains,
    vertical heights from 0.000, multi-post 71mm frame graphics & non-overlapping callouts."""
    L = max(100.0, wb["len"])
    ceil = max(1800.0, wb["ceil"])
    drop_c = wb["drop_c"]
    padL, padR, padT, padB = 64, 48, 66, 62
    s = min((W_box - padL - padR) / L, (H_box - padT - padB) / ceil)
    ox = padL + ((W_box - padL - padR) - L * s) / 2.0
    oy = padT + ((H_box - padT - padB) - ceil * s) / 2.0
    X = lambda t: ox + t * s
    Y = lambda h: oy + (ceil - h) * s

    out = [f'<rect width="{W_box}" height="{H_box}" fill="#ffffff"/>']
    out.append(f'<text x="10" y="13" font-size="9.2" font-weight="700" fill="#0f172a">{esc(wb["room"])} · Стена по оси {esc(wb["axis_pair"])} (L={L:.0f} мм, H={ceil:.0f} мм · электроточек: {len(wb["points"])})</text>')

    # Wall rect & +0.000 floor baseline
    out.append(f'<rect x="{X(0):.1f}" y="{Y(ceil):.1f}" width="{L*s:.1f}" height="{ceil*s:.1f}" fill="#f8fafc" stroke="#1e293b" stroke-width="1.3"/>')
    if drop_c < ceil - 5:
        out.append(f'<line x1="{X(0):.1f}" y1="{Y(drop_c):.1f}" x2="{X(L):.1f}" y2="{Y(drop_c):.1f}" stroke="#64748b" stroke-width="0.8" stroke-dasharray="5 3"/>')
    out.append(f'<line x1="{X(0)-18:.1f}" y1="{Y(0):.1f}" x2="{X(L)+18:.1f}" y2="{Y(0):.1f}" stroke="#0f172a" stroke-width="1.7"/>')
    out.append(f'<text x="{X(0)-21:.1f}" y="{Y(0)+2.5:.1f}" text-anchor="end" font-size="7.2" font-weight="700" fill="#0f172a">0.000</text>')

    # Corner axes circles
    for ax, ax_x in ((wb["start_ax"], X(0)), (wb["end_ax"], X(L))):
        out.append(f'<line x1="{ax_x:.1f}" y1="{oy-10:.1f}" x2="{ax_x:.1f}" y2="{Y(ceil):.1f}" stroke="#475569" stroke-width="0.7" stroke-dasharray="3 2"/>')
        out.append(f'<circle cx="{ax_x:.1f}" cy="{oy-18:.1f}" r="8" fill="#fff" stroke="#0f172a" stroke-width="1.1"/><text x="{ax_x:.1f}" y="{oy-15:.1f}" text-anchor="middle" font-size="8" font-weight="700" fill="#0f172a">{esc(ax)}</text>')

    # Overall wall height on left
    lx = ox - 32
    out.append(f'<line x1="{lx:.1f}" y1="{Y(0):.1f}" x2="{lx:.1f}" y2="{Y(ceil):.1f}" stroke="#1d4ed8" stroke-width="0.9"/>')
    ym = (Y(0) + Y(ceil)) / 2.0
    out.append(f'<text x="{lx-6:.1f}" y="{ym:.1f}" transform="rotate(-90 {lx-6:.1f} {ym:.1f})" text-anchor="middle" font-size="7.5" font-weight="700" fill="#1d4ed8">{ceil:.0f}</text>')

    # Equipment silhouettes (light translucent background so dims stay legible)
    for sil in wb["sils"]:
        x1, y1, sw, sh = X(sil["t1"]), Y(sil["h2"]), (sil["t2"]-sil["t1"])*s, (sil["h2"]-sil["h1"])*s
        out.append(f'<rect x="{x1:.1f}" y="{y1:.1f}" width="{sw:.1f}" height="{sh:.1f}" fill="#e2e8f0" fill-opacity="0.38" stroke="#94a3b8" stroke-width="0.7" stroke-dasharray="4 2"/>')
        if sw >= 34 and sh >= 14:
            out.append(f'<text x="{x1+sw/2:.1f}" y="{y1+10:.1f}" text-anchor="middle" font-size="6.2" fill="#64748b">{esc(sil["label"][:14])}</text>')

    # Openings
    for op in wb["openings"]:
        x1, y1, ow, oh = X(op["t1"]), Y(op["h2"]), (op["t2"]-op["t1"])*s, (op["h2"]-op["h1"])*s
        col = "#0284c7" if op["type"] == "window" else "#92400e"
        out.append(f'<rect x="{x1:.1f}" y="{y1:.1f}" width="{ow:.1f}" height="{oh:.1f}" fill="#ffffff" stroke="{col}" stroke-width="1.2"/>')
        if ow >= 26:
            out.append(f'<text x="{x1+ow/2:.1f}" y="{y1+oh/2+2.5:.1f}" text-anchor="middle" font-size="6.8" font-weight="700" fill="{col}">{op["t2"]-op["t1"]:.0f}×{op["h2"]-op["h1"]:.0f}</text>')

    # Group points into X-columns (within 8 mm)
    vpts = [p for p in wb["points"] if p["t_merged"] is not None and p["h"] is not None]
    cols = []
    for pt in vpts:
        hit = next((c for c in cols if abs(c["t"] - pt["t_merged"]) <= 8.0), None)
        if hit: hit["pts"].append(pt)
        else: cols.append({"t": pt["t_merged"], "pts": [pt]})
    cols.sort(key=lambda c: c["t"])

    callouts = []
    for ci, col in enumerate(cols):
        cx = X(col["t"])
        col["pts"].sort(key=lambda p: p["h"])
        # Vertical witness line down to horizontal dimension chain
        out.append(f'<line x1="{cx:.1f}" y1="{Y(col["pts"][0]["h"]):.1f}" x2="{cx:.1f}" y2="{Y(0)+22:.1f}" stroke="#64748b" stroke-width="0.65" stroke-dasharray="2.5 2"/>')

        # Choose vertical height rail side (smartly alternate, avoid wall border)
        side = 1 if ci % 2 == 0 else -1
        if cx > X(L) - 42: side = -1
        elif cx < X(0) + 42: side = 1
        vx = cx + side * 14.0
        top_py = Y(col["pts"][-1]["h"])
        out.append(f'<line x1="{vx:.1f}" y1="{Y(0):.1f}" x2="{vx:.1f}" y2="{top_py:.1f}" stroke="#475569" stroke-width="0.65"/>')

        prev_ly = Y(0) + 8.0
        for pt in col["pts"]:
            py = Y(pt["h"])
            pcol = "#d9480f" if pt["type"] == "switch" else ("#c92a2a" if pt["type"] in ("cable", "panel") else ("#7048e8" if pt["type"] in WEAK_TYPES else "#1864ab"))
            n_p = pt["posts"]
            step_px = max(5.5, min(11.0, STANDARD_POST_PITCH_MM * s))
            if n_p > 1:
                fw = step_px*(n_p-1)+7 if pt["dir_code"] == "h" else 7
                fh = step_px*(n_p-1)+7 if pt["dir_code"] == "v" else 7
                out.append(f'<rect x="{cx-fw/2:.1f}" y="{py-fh/2:.1f}" width="{fw:.1f}" height="{fh:.1f}" rx="1.5" fill="#fff" stroke="{pcol}" stroke-width="1.2"/>')
                for k in range(n_p):
                    off = (k - (n_p-1)/2.0)*step_px
                    px = cx + off if pt["dir_code"] == "h" else cx
                    ppy = py + off if pt["dir_code"] == "v" else py
                    out.append(f'<circle cx="{px:.1f}" cy="{ppy:.1f}" r="2.0" fill="{pcol}"/>')
            else:
                out.append(f'<rect x="{cx-3.4:.1f}" y="{py-3.4:.1f}" width="6.8" height="6.8" rx="1" fill="{pcol}" stroke="#fff" stroke-width="0.8"/>')

            # Height tick + non-overlapping vertical label
            out.append(f'<line x1="{cx:.1f}" y1="{py:.1f}" x2="{vx+side*2:.1f}" y2="{py:.1f}" stroke="{pcol}" stroke-width="0.65"/>')
            ly = py + 2.5
            if prev_ly - ly < 10.5: ly = prev_ly - 10.5
            prev_ly = ly
            tx_lbl = vx + side * 4.0
            anc = "start" if side > 0 else "end"
            htxt = f"h={pt['h']}"
            bw = len(htxt)*4.3 + 4
            bx = tx_lbl - 1 if side > 0 else tx_lbl - bw + 1
            out.append(f'<rect x="{bx:.1f}" y="{ly-7:.1f}" width="{bw:.1f}" height="9" rx="1.5" fill="#fff" fill-opacity="0.92"/>')
            out.append(f'<text x="{tx_lbl:.1f}" y="{ly:.1f}" text-anchor="{anc}" font-size="6.7" font-weight="700" fill="{pcol}">{htxt}</text>')

            mtag = f" {n_p}п{'В' if pt['dir_code']=='v' else 'Г'}(71)" if n_p > 1 else ""
            ctext = f"{pt['mark']}{mtag}"
            callouts.append({"anchor": cx, "px": cx, "py": py, "col": pcol, "text": ctext, "width": len(ctext)*4.4 + 10})

    # Adjacent group pitch badges (e.g. Δ71 between Р-4 and СС-1)
    for lnk in wb["adj_links"]:
        a, b = lnk["a"], lnk["b"]
        mx = (X(a["t_merged"]) + X(b["t_merged"])) / 2.0
        my = min(Y(a["h"]), Y(b["h"])) - 10.0
        out.append(f'<rect x="{mx-16:.1f}" y="{my-7:.1f}" width="32" height="9" rx="1.5" fill="#fef3c7" stroke="#d97706" stroke-width="0.65"/>')
        out.append(f'<text x="{mx:.1f}" y="{my:.1f}" text-anchor="middle" font-size="6.4" font-weight="700" fill="#92400e">Δ{lnk["pitch"]}</text>')

    # Top non-overlapping callout rail for marks & multi-post specs
    for lb in pack_slots_1d(callouts, min_gap=5.0, max_tiers=3):
        ly = oy - 24.0 - (lb["tier"] - 1) * 12.0
        out.append(f'<polyline points="{lb["px"]:.1f},{lb["py"]-4:.1f} {lb["px"]:.1f},{ly+4:.1f} {lb["cx"]:.1f},{ly+1:.1f}" fill="none" stroke="{lb["col"]}" stroke-width="0.65" opacity="0.72"/>')
        out.append(f'<rect x="{lb["cx"]-lb["width"]/2:.1f}" y="{ly-8.5:.1f}" width="{lb["width"]:.1f}" height="10" rx="2" fill="#fff" stroke="{lb["col"]}" stroke-width="0.75"/>')
        out.append(f'<text x="{lb["cx"]:.1f}" y="{ly-1.2:.1f}" text-anchor="middle" font-size="6.8" font-weight="700" fill="{lb["col"]}">{esc(lb["text"])}</text>')

    # Bottom Horizontal Dimension Chain: Tier 1 (corners + openings + electrical X-columns), Tier 2 (total wall L)
    xstops = {0, round(L)}
    for op in wb["openings"]:
        xstops.add(round(op["t1"])); xstops.add(round(op["t2"]))
    for c in cols:
        xstops.add(round(c["t"]))
    stops = sorted(v for v in xstops if 0 <= v <= round(L))

    dy1, dy2 = Y(0) + 20.0, Y(0) + 46.0
    out.append(f'<line x1="{X(0):.1f}" y1="{dy1:.1f}" x2="{X(L):.1f}" y2="{dy1:.1f}" stroke="#1d4ed8" stroke-width="0.9"/>')
    segs = []
    for i, st in enumerate(stops):
        sx = X(st)
        out.append(f'<line x1="{sx:.1f}" y1="{dy1-4:.1f}" x2="{sx:.1f}" y2="{dy1+4:.1f}" stroke="#1d4ed8" stroke-width="0.8"/>')
        if i > 0:
            sp = st - stops[i-1]
            if sp < 2: continue
            segs.append({"anchor": (X(stops[i-1]) + sx)/2.0, "text": str(sp), "width": len(str(sp))*4.5 + 6})
    for dl in pack_slots_1d(segs, min_gap=3.0, max_tiers=2):
        ty = dy1 + (10.0 if dl["tier"] == 1 else 19.0)
        out.append(f'<rect x="{dl["cx"]-dl["width"]/2:.1f}" y="{ty-7.2:.1f}" width="{dl["width"]:.1f}" height="8.8" fill="#fff" fill-opacity="0.93"/>')
        out.append(f'<text x="{dl["cx"]:.1f}" y="{ty:.1f}" text-anchor="middle" font-size="7.1" font-weight="700" fill="#1d4ed8">{dl["text"]}</text>')

    out.append(f'<line x1="{X(0):.1f}" y1="{Y(0)+2:.1f}" x2="{X(0):.1f}" y2="{dy2+4:.1f}" stroke="#0f172a" stroke-width="0.7"/>')
    out.append(f'<line x1="{X(L):.1f}" y1="{Y(0)+2:.1f}" x2="{X(L):.1f}" y2="{dy2+4:.1f}" stroke="#0f172a" stroke-width="0.7"/>')
    out.append(f'<line x1="{X(0):.1f}" y1="{dy2:.1f}" x2="{X(L):.1f}" y2="{dy2:.1f}" stroke="#0f172a" stroke-width="1.0"/>')
    out.append(f'<text x="{(X(0)+X(L))/2:.1f}" y="{dy2+9.5:.1f}" text-anchor="middle" font-size="7.6" font-weight="700" fill="#0f172a">{L:.0f} мм (ось {esc(wb["axis_pair"])})</text>')

    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W_box}" height="{H_box}" viewBox="0 0 {W_box} {H_box}" font-family="DejaVu Sans, Arial, sans-serif">{"".join(out)}</svg>'

def anchored_wall_columns(lo,hi,stock,gap,side,min_cut=30.0):
    """Fixed factory edge at physical start, with standard joint spacing.
    If the far-edge remainder is too narrow, balance only its adjacent
    stock column; never alter the first full module at the start edge.
    Return coordinates, not rounded pixel positions."""
    length=hi-lo
    if length<=0 or stock<=0 or gap<0:return [],False
    intervals=[]; x=0.0
    while x<length-1e-6:
        intervals.append((x,min(x+stock,length)))
        x+=stock+gap
    balanced=False
    # Room for two cut columns and at least one preserved whole start tile.
    if len(intervals)>=3 and intervals[-1][1]-intervals[-1][0]<min_cut:
        a=intervals[-2][0]; b=length; w=(b-a-gap)/2
        if min_cut<=w<=stock:
            intervals[-2:]=[(a,a+w),(a+w+gap,b)]
            balanced=True
    # If the total length ends inside a joint, any residual joint is intentional.
    if side=="right":
        intervals=[(hi-b,hi-a) for a,b in reversed(intervals)]
    else:
        intervals=[(lo+a,lo+b) for a,b in intervals]
    return intervals,balanced


def layout_surface_clean(z, eff_region, prefix, surf_label, is_box=False, face_id="", niche_rect=None, miter_allow=2.0, min_dim=10.0, anchor_side=None):
    wn, hn = float(z.get("w") or 600), float(z.get("h") or 600)
    d = "v" if z.get("dir") == "v" else "h"
    zw, zh = (min(wn, hn), max(wn, hn)) if d == "v" else (max(wn, hn), min(wn, hn))
    gap = float(z["gap"]) if z.get("gap") is not None else 2.0
    W, H = zw + gap, zh + gap
    Z = rect(z["t1"], z["h1"], z["t2"], z["h2"])
    nr, nc = math.ceil((Z["h2"]-Z["h1"])/H), math.ceil((Z["t2"]-Z["t1"])/W)
    y0 = Z["h2"] - nr*H if z.get("startY")=="ceil" else Z["h1"]
    x0 = Z["t2"] - nc*W if z.get("startX")=="right" else ((Z["t1"]+Z["t2"])/2 - nc*W/2 if z.get("startX")=="center" else Z["t1"])
    x0 += float(z.get("off") or 0); y0 += float(z.get("offY291") or 0)
    fixed_cols=None; balanced=False
    if anchor_side in ("left","right") and not float(z.get("shift") or 0):
        fixed_cols,balanced=anchored_wall_columns(Z["t1"],Z["t2"],zw,gap,anchor_side)
        x0=Z["t1"] if anchor_side=="left" else Z["t2"]-zw
    pieces, micro_slivers, miter_details, sliver_pieces = [], [], [], []
    seq = 0; miter_mm = 0.0
    area = sum(rarea(q) for q in eff_region)
    if area > 0.01:
        for row in range(math.floor((Z["h1"]-y0)/H)-1, math.ceil((Z["h2"]-y0)/H)+2):
            y = y0 + row*H
            if y + zh <= Z["h1"] + 0.5 or y >= Z["h2"] - 0.5: continue
            start = x0 - mod_pos(float(z.get("shift") or 0)*zw*row, W)
            if fixed_cols is not None:
                cols=fixed_cols
            else:
                lo=math.floor((Z["t1"]-start)/W)-1
                hi=math.ceil((Z["t2"]-start)/W)+1
                cols=((start+col*W,start+col*W+zw) for col in range(lo,hi))
            for x,x2 in cols:
                if x >= Z["t2"] - 0.5: break
                if x2 <= Z["t1"] + 0.5: continue
                c = {"t1": x, "t2": x2, "h1": y, "h2": y+zh}
                parts = [inter for q in eff_region if (inter := rinter(q, c)) and rarea(inter) > 0.01]
                a = sum(rarea(q) for q in parts)
                if a < 0.01: continue
                comps = decompose_with_edges(parts)
                whole = (abs(a - zw*zh) < 0.5) and (len(comps) == 1)
                for p in comps:
                    if min(p["w"], p["h"]) < min_dim:
                        micro_slivers.append((round(p["w"], 1), round(p["h"], 1), surf_label))
                        sliver_pieces.append({**p, "whole":False, "has_miter":False, "sliver":True, "id":f"{prefix}-МИКРО{len(sliver_pieces)+1}"})
                        continue
                    seq += 1; pid = f"{prefix}-{seq:02d}"
                    b = p["b"]; ms = []
                    ext_mode = z.get("cornerTreatment296") or "miter_45"
                    if is_box and ext_mode == "miter_45":
                        if face_id == "front" and abs(b["t1"] - Z["t1"]) < 2: ms.append("left")
                        if face_id == "left" and abs(b["t2"] - Z["t2"]) < 2: ms.append("right")
                        if face_id == "nleft" and abs(b["t2"] - Z["t2"]) < 2: ms.append("right")
                        if face_id == "nright" and abs(b["t1"] - Z["t1"]) < 2: ms.append("left")
                        if face_id in ("ntop", "nbot") and abs(b["h1"] - Z["h1"]) < 2: ms.append("bottom")
                        if face_id.startswith("s") and face_id.endswith(("t", "b")) and abs(b["h1"] - Z["h1"]) < 2: ms.append("bottom")
                        if face_id.startswith("s") and face_id.endswith("f"): ms.extend(["top", "bottom"])
                        if niche_rect:
                            tv = b["h2"] > niche_rect["h1"]+2 and b["h1"] < niche_rect["h2"]-2
                            th = b["t2"] > niche_rect["t1"]+2 and b["t1"] < niche_rect["t2"]-2
                            if tv and abs(b["t2"] - niche_rect["t1"]) < 2: ms.append("right")
                            if tv and abs(b["t1"] - niche_rect["t2"]) < 2: ms.append("left")
                            if th and abs(b["h2"] - niche_rect["h1"]) < 2: ms.append("top")
                            if th and abs(b["h1"] - niche_rect["h2"]) < 2: ms.append("bottom")
                    ms = sorted(set(ms))
                    ew = sum(miter_allow for s in ms if s in ("left", "right"))
                    eh = sum(miter_allow for s in ms if s in ("top", "bottom"))
                    max_l, min_l = max(zw, zh), min(zw, zh)
                    bw = min(max_l, p["w"] + ew) if (ms and not whole) else p["w"]
                    bh = min(max_l if p["h"] > min_l + 1 else min_l, p["h"] + eh) if (ms and not whole) else p["h"]
                    for s in ms:
                        ln = p["h"] if s in ("left", "right") else p["w"]
                        miter_mm += ln
                        miter_details.append({"pid": pid, "surf": surf_label, "side": s, "len": ln, "mat": z.get("name")})
                    pieces.append({**p, "id": pid, "surf": surf_label, "whole": whole and p["rectangular"], "blankW": bw, "blankH": bh, "miter_sides": ms, "has_miter": bool(ms)})
    return {
        "Z": Z, "zw": zw, "zh": zh, "gap": gap, "x0": x0, "y0": y0,
        "startX": anchor_side or z.get("startX") or "left", "startY": z.get("startY") or "floor",
        "anchor_side":anchor_side if fixed_cols is not None else None,"balanced_edge":balanced,
        "off": float(z.get("off") or 0), "area": area, "pieces": pieces,
        "micro_slivers": micro_slivers, "sliver_pieces": sliver_pieces, "miter_m": miter_mm/1000.0, "miter_details": miter_details,
        "col": col_hex(z.get("col")), "gcol": z.get("gcol") or "lgrey",
        "name": z.get("name") or f"Плитка {wn:.0f}×{hn:.0f}",
        "brand": z.get("brand") or z.get("collection") or "Не указано",
        "thick": float(z.get("thick") or 10), "glue": float(z.get("glue") or 6),
    }

def min_cut_dimension(lay):
    """Minimum built piece dimension, including narrow arms of notched pieces."""
    pcs=lay["pieces"]+lay["sliver_pieces"]
    ds=[min(p["w"],p["h"]) for p in pcs]
    ds += [min(q["t2"]-q["t1"],q["h2"]-q["h1"]) for p in pcs if not p["rectangular"] for q in p["parts"]]
    return min(ds,default=0.)

def box_anchor_side(z,box_contacts):
    """Detect a zone endpoint next to a full-height box face. Do not select
    ambiguous two-sided contacts or partial-height protrusions."""
    Z=rect(z["t1"],z["h1"],z["t2"],z["h2"])
    tol=max(4.,float(z.get("gap") or 2)+2.)
    sides=set()
    for c in box_contacts:
        if c["h1"]>Z["h1"]+tol or c["h2"]<Z["h2"]-tol:continue
        if abs(c["t1"]-Z["t2"])<=tol:sides.add("right")
        if abs(c["t2"]-Z["t1"])<=tol:sides.add("left")
    return next(iter(sides)) if len(sides)==1 else None


def propose_wall_phase(z,eff,prefix,name,baseline,box_contacts=()):
    """Optional universal cut optimization. A detected box start edge is
    fixed first; balance only the opposite edge if needed. Other surfaces
    use a phase search triggered by cuts under 30 mm. Never change stock,
    wall geometry, course heights, or saved project phase."""
    before=min_cut_dimension(baseline)
    if z.get("lockPhase") or z.get("gridLocked") or z.get("gridX291") is not None:
        return baseline
    # A user/geometry-constrained start edge is a hard constraint. A generic
    # phase search must never move that edge to resolve a cut elsewhere.
    side=box_anchor_side(z,box_contacts)
    if side and not float(z.get("shift") or 0):
        lay=layout_surface_clean(z,eff,prefix,name,anchor_side=side)
        lay["anchor_note"]={"surface":name,"side":side,"balanced":lay["balanced_edge"],
                            "remaining_slivers":len(lay["sliver_pieces"])}
        return lay
    if not 0<before<30 or baseline["Z"]["t2"]-baseline["Z"]["t1"]<100:
        return baseline
    pitch=baseline["zw"]+baseline["gap"]
    if pitch>2400:return baseline
    off=float(z.get("off") or 0)
    # Search a complete repeat; half-millimetre positions include fine grout widths.
    candidates=[]
    for j in range(-math.floor(pitch/2),math.ceil(pitch/2)+1):
        cand=layout_surface_clean(dict(z,off=off+j),eff,prefix,name)
        mn=min_cut_dimension(cand)
        key=(len(cand["sliver_pieces"]),-min(mn,100),len(cand["pieces"]),-mn,abs(j))
        candidates.append((key,j,cand,mn))
    _,delta,lay,after=min(candidates,key=lambda x:x[0])
    if after<=before or len(lay["sliver_pieces"])>len(baseline["sliver_pieces"]):return baseline
    lay["phase_proposal"]={"axis":"X","old":off,"new":off+delta,"delta":delta,"before":before,"after":after,"surface":name}
    return lay

def propose_niche_phase(z,eff,prefix,name,baseline,shelves,**kwargs):
    """Place a hidden horizontal joint inside a shelf band. Each interior face
    uses the same local height; preserve front facade and shelves unchanged."""
    if not baseline["sliver_pieces"] or not shelves or z.get("lockPhase"):return baseline
    before=min_cut_dimension(baseline)
    # Common candidate is centre of the first physical shelf. A grout line
    # inside this band is hidden on all three vertical faces.
    for sh in shelves:
        target=float(sh["y"])+float(sh["thick"])/2
        old=float(z.get("offY291") or 0)
        new=old+target-baseline["y0"]
        lay=layout_surface_clean(dict(z,offY291=new),eff,prefix,name,**kwargs)
        after=min_cut_dimension(lay)
        if not lay["sliver_pieces"] and after>before:
            lay["phase_proposal"]={"axis":"Y","old":old,"new":new,"delta":new-old,"before":before,"after":after,"surface":name}
            return lay
    return baseline

def nest_universal(sw, sh, pieces, mat_prefix, kerf=3.0, min_u=60.0, res_pct=7.0):
    wholes = [p for p in pieces if p["whole"]]
    cw = lambda p: p.get("blankW", p["w"]); ch = lambda p: p.get("blankH", p["h"])
    def cmpc(a, b):
        sa, sb = (1 if not a["rectangular"] else 0), (1 if not b["rectangular"] else 0)
        if sb != sa: return sb - sa
        ad = cw(b)*ch(b) - cw(a)*ch(a)
        if abs(ad) > 1: return 1 if ad > 0 else -1
        md = max(cw(b), ch(b)) - max(cw(a), ch(a))
        return 1 if md > 0 else (-1 if md < 0 else 0)
    cuts = sorted([p for p in pieces if not p["whole"]], key=cmp_to_key(cmpc))
    sheets, ledger, consumed = [], [], set()
    off_seq = 0; reused = 0
    def mk_edges(x, y, w, h):
        return {"left": "factory" if x <= 1 else "cut", "right": "factory" if x+w >= sw-1 else "cut", "bottom": "factory" if y <= 1 else "cut", "top": "factory" if y+h >= sh-1 else "cut"}
    def split_fr(fr, pw, ph, sid, pid, srf):
        nonlocal off_seq
        rw, rh = fr["w"]-pw-kerf, fr["h"]-ph-kerf; res = []
        def add_o(x, y, w, h):
            nonlocal off_seq
            off_seq += 1; oid = f"{mat_prefix}-ОСТ{off_seq:02d}"
            rec = {"oid": oid, "sid": sid, "src_pid": pid, "src_surf": srf, "x": x, "y": y, "w": w, "h": h, "edges": mk_edges(x, y, w, h), "status": "stored", "dst_pid": None, "dst_surf": None}
            ledger.append(rec); res.append(rec)
        if max(rw*fr["h"] if rw>0 else 0, pw*rh if rh>0 else 0) >= max(fr["w"]*rh if rh>0 else 0, rw*ph if rw>0 else 0):
            if rw >= min_u and fr["h"] >= min_u: add_o(fr["x"]+pw+kerf, fr["y"], rw, fr["h"])
            if pw >= min_u and rh >= min_u: add_o(fr["x"], fr["y"]+ph+kerf, pw, rh)
        else:
            if fr["w"] >= min_u and rh >= min_u: add_o(fr["x"], fr["y"]+ph+kerf, fr["w"], rh)
            if rw >= min_u and ph >= min_u: add_o(fr["x"]+pw+kerf, fr["y"], rw, ph)
        return res
    for p in cuts:
        pw, ph, rot = cw(p), ch(p), False
        if not (pw <= sw + 0.6 and ph <= sh + 0.6) and (ph <= sw + 0.6 and pw <= sh + 0.6):
            pw, ph, rot = ph, pw, True
        best = None
        for si, sh0 in enumerate(sheets):
            for fi, fr in enumerate(sh0["free"]):
                if pw <= fr["w"] + 0.6 and ph <= fr["h"] + 0.6:
                    sc = min(max(0, fr["w"]-pw), max(0, fr["h"]-ph))*10000 + max(max(0, fr["w"]-pw), max(0, fr["h"]-ph))
                    if best is None or sc < best[0]: best = (sc, si, fi)
        if best:
            _, si, fi = best; sh0 = sheets[si]; fr = sh0["free"].pop(fi)
            assert fr["oid"] not in consumed
            consumed.add(fr["oid"]); fr["status"] = "reused"; fr["dst_pid"] = p["id"]; fr["dst_surf"] = p["surf"]
            pw0, ph0 = min(pw, fr["w"]), min(ph, fr["h"])
            sh0["pls"].append({"id": p["id"], "surf": p["surf"], "x": fr["x"], "y": fr["y"], "w": pw0, "h": ph0, "origW": p["w"], "origH": p["h"], "rot": rot, "has_miter": p["has_miter"], "ms": p["miter_sides"], "from_oid": fr["oid"]})
            sh0["free"].extend(split_fr(fr, pw0, ph0, sh0["sid"], p["id"], p["surf"]))
            reused += 1
        else:
            sid = f"{mat_prefix}-З{len(sheets)+1:02d}"
            pw0, ph0 = min(pw, sw), min(ph, sh)
            fr0 = {"x": 0.0, "y": 0.0, "w": sw, "h": sh}
            sh0 = {"no": len(sheets)+1, "sid": sid, "sw": sw, "sh": sh, "pls": [{"id": p["id"], "surf": p["surf"], "x": 0.0, "y": 0.0, "w": pw0, "h": ph0, "origW": p["w"], "origH": p["h"], "rot": rot, "has_miter": p["has_miter"], "ms": p["miter_sides"], "from_oid": None}], "free": split_fr(fr0, pw0, ph0, sid, p["id"], p["surf"])}
            sheets.append(sh0)
    net_opt = len(wholes) + len(sheets); net_cons = len(wholes) + len(cuts)
    res_opt = math.ceil(net_opt*res_pct/100.0) if net_opt else 0
    res_cons = math.ceil(net_cons*res_pct/100.0) if net_cons else 0
    area_m2 = sum(p["area"] for p in pieces) / 1e6
    util = (area_m2 / (net_opt*sw*sh/1e6)*100.0) if net_opt else 0.0
    waste_m2 = max(0.0, net_opt*sw*sh/1e6 - area_m2)
    return {"prefix": mat_prefix, "wholes": len(wholes), "cuts": len(cuts), "sheets": sheets, "ledger": ledger, "reused": reused, "net_opt": net_opt, "res_opt": res_opt, "purch_opt": net_opt+res_opt, "net_cons": net_cons, "purch_cons": net_cons+res_cons, "area_m2": area_m2, "util": util, "waste_m2": waste_m2}

def render_plan_svg(rooms, overlay_fn=None, callouts=None, show_dims=False, show_furn=False, W=960, H=680, show_room_labels=True):
    all_pts = [p for r in rooms for p in r["points"]]
    x0, x1 = min(p[0] for p in all_pts), max(p[0] for p in all_pts)
    y0, y1 = min(p[1] for p in all_pts), max(p[1] for p in all_pts)
    has_co = bool(callouts)
    padL = 220 if has_co else 42
    padR = 220 if has_co else 42
    padT, padB = 34, 42
    s = min((W - padL - padR) / max(1, x1 - x0), (H - padT - padB) / max(1, y1 - y0))
    ox = padL + ((W - padL - padR) - (x1 - x0)*s)/2 - x0*s
    oy = padT + ((H - padT - padB) - (y1 - y0)*s)/2 - y0*s
    tx = lambda x: ox + x*s; ty = lambda y: oy + y*s
    bounds = {"l": tx(x0), "r": tx(x1), "t": ty(y0), "b": ty(y1)}
    out = [f'<rect width="{W}" height="{H}" fill="#ffffff"/>']

    for r_idx, r in enumerate(rooms, 1):
        pts = r["points"]
        poly_s = " ".join(f"{tx(p[0]):.1f},{ty(p[1]):.1f}" for p in pts)
        out.append(f'<polygon points="{poly_s}" fill="#fafbfc" stroke="#1e293b" stroke-width="2.0"/>')
        for it in r.get("items", []):
            if it.get("type") not in OPENING_TYPES or it.get("wall") is None: continue
            wi = int(it["wall"]) % len(pts)
            a, b = pts[wi], pts[(wi+1)%len(pts)]; L = math.hypot(b[0]-a[0], b[1]-a[1]) or 1.0
            t0, w = float(it.get("t") or 0), float(it.get("w") or 0)
            p1 = (a[0]+(b[0]-a[0])*t0/L, a[1]+(b[1]-a[1])*t0/L)
            p2 = (a[0]+(b[0]-a[0])*(t0+w)/L, a[1]+(b[1]-a[1])*(t0+w)/L)
            col = "#0284c7" if it["type"] == "window" else "#b45309"
            dash = ' stroke-dasharray="4 2"' if it["type"] == "arch" else ""
            out.append(f'<line x1="{tx(p1[0]):.1f}" y1="{ty(p1[1]):.1f}" x2="{tx(p2[0]):.1f}" y2="{ty(p2[1]):.1f}" stroke="#fff" stroke-width="4.0"/>')
            out.append(f'<line x1="{tx(p1[0]):.1f}" y1="{ty(p1[1]):.1f}" x2="{tx(p2[0]):.1f}" y2="{ty(p2[1]):.1f}" stroke="{col}" stroke-width="2.0"{dash}/>')
        if show_furn:
            for it in r.get("items", []):
                if it.get("type") not in FURN_TYPES or it.get("x") is None: continue
                cs = box_corners(it)
                fill = "#fde68a" if it["type"] == "gkbox" else "#e2e8f0"
                cs_s = " ".join(f"{tx(c[0]):.1f},{ty(c[1]):.1f}" for c in cs)
                out.append(f'<polygon points="{cs_s}" fill="{fill}" fill-opacity="0.65" stroke="#64748b" stroke-width="0.9"/>')
                fw, fd = float(it.get("w") or 0)*s, float(it.get("d") or 0)*s
                if fw >= 38 and fd >= 22:
                    nm = NAME_RU.get(it["type"], it["type"])[:12]
                    out.append(f'<text x="{tx(it["x"]):.1f}" y="{ty(it["y"])+2.5:.1f}" text-anchor="middle" font-size="6.8" fill="#334155">{esc(nm)}</text>')
        if show_dims:
            m_room = build_merged_wall_room(r)
            mpts = m_room["points"] if m_room else pts
            mlens = m_room["mlens"] if m_room else [math.hypot(pts[(wi+1)%len(pts)][0]-pts[wi][0], pts[(wi+1)%len(pts)][1]-pts[wi][1]) for wi in range(len(pts))]
            for wi in range(len(mpts)):
                a, b = mpts[wi], mpts[(wi+1)%len(mpts)]
                L = mlens[wi]
                if L < 380: continue
                cl = math.hypot(b[0]-a[0], b[1]-a[1]) or 1.0
                mx, my = (a[0]+b[0])/2, (a[1]+b[1])/2
                ux, uy = (b[0]-a[0])/cl, (b[1]-a[1])/cl; nx, ny = -uy, ux
                if not point_in_poly((mx+nx*40, my+ny*40), pts): nx, ny = -nx, -ny
                lx, ly = tx(mx+nx*180), ty(my+ny*180)
                out.append(pill_text(lx, ly+3, f"{L:.0f}", fs=7.5, col="#1d4ed8", weight="700"))
        if show_room_labels:
            cx, cy = visual_label_center(pts)
            ar = poly_area(pts) / 1e6
            out.append(pill_text(tx(cx), ty(cy)-2, f"{r_idx}. {r['name']}", fs=8.5, col="#0f172a", weight="700"))
            out.append(pill_text(tx(cx), ty(cy)+10, f"{ar:.2f} м²", fs=7.8, col="#475569", weight="600"))

    if overlay_fn:
        out.append(overlay_fn(tx, ty, s))

    if callouts:
        cx_mid = (bounds["l"] + bounds["r"]) / 2.0
        sides = [[], []]
        for co in callouts:
            if not co.get("pos"): continue
            px, py = tx(co["pos"][0]), ty(co["pos"][1])
            sides[0 if px < cx_mid else 1].append({**co, "px": px, "py": py})
        for side in (0, 1):
            items = sorted(sides[side], key=lambda z: (z["py"], z["px"]))
            if not items: continue
            boxW = 198
            rowH = min(30, max(16, int((H - 44) / max(1, len(items))) - 3))
            gap = 3
            totH = len(items)*(rowH+gap) - gap
            startY = max(14, (H - totH)/2.0)
            bx = 8 if side == 0 else W - 8 - boxW
            eb = bounds["l"] - 14 if side == 0 else bounds["r"] + 14
            for idx, it in enumerate(items):
                by = startY + idx*(rowH+gap)
                ex = bx + boxW if side == 0 else bx
                ex0 = eb - (idx % 4)*4 if side == 0 else eb + (idx % 4)*4
                col = it.get("col") or "#1864ab"
                out.append(f'<polyline points="{it["px"]:.1f},{it["py"]:.1f} {ex0:.1f},{it["py"]:.1f} {ex:.1f},{by+rowH/2:.1f}" fill="none" stroke="{col}" stroke-width="0.85" opacity="0.82"/>')
                out.append(f'<circle cx="{it["px"]:.1f}" cy="{it["py"]:.1f}" r="3.2" fill="{col}" stroke="#fff" stroke-width="0.9"/>')
                out.append(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{boxW}" height="{rowH}" rx="2.5" fill="#fff" stroke="{col}" stroke-width="0.8"/>')
                if rowH >= 24 and it.get("sub"):
                    out.append(f'<text x="{bx+5:.1f}" y="{by+10.5:.1f}" font-size="7.4" font-weight="700" fill="{col}">{esc(it["title"][:32])}</text>')
                    out.append(f'<text x="{bx+5:.1f}" y="{by+20:.1f}" font-size="6.6" fill="#334155">{esc(it["sub"][:36])}</text>')
                else:
                    out.append(f'<text x="{bx+5:.1f}" y="{by+rowH/2+2.5:.1f}" font-size="6.8" fill="#1e293b"><tspan font-weight="700" fill="{col}">{esc(it["title"])}</tspan> {esc(it.get("sub","")[:26])}</text>')

    sbx, sby, sbw = bounds["l"], H - 14, 1000*s
    out.append(f'<line x1="{sbx:.1f}" y1="{sby}" x2="{sbx+sbw:.1f}" y2="{sby}" stroke="#0f172a" stroke-width="2"/><line x1="{sbx:.1f}" y1="{sby-4}" x2="{sbx:.1f}" y2="{sby+4}" stroke="#0f172a" stroke-width="1.3"/><line x1="{sbx+sbw:.1f}" y1="{sby-4}" x2="{sbx+sbw:.1f}" y2="{sby+4}" stroke="#0f172a" stroke-width="1.3"/><text x="{sbx+sbw/2:.1f}" y="{sby-5}" text-anchor="middle" font-size="7.8" font-weight="700" fill="#0f172a">1 000 мм (1 м)</text>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="DejaVu Sans, Arial, sans-serif">{"".join(out)}</svg>'

def render_mini_plan_svg(r, merged, active_ks, W=280, H=250):
    pts = merged["points"]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    pad = 36
    s = min((W - 2*pad)/max(1, x1-x0), (H - 2*pad)/max(1, y1-y0))
    ox = (W - (x1-x0)*s)/2 - x0*s; oy = (H - (y1-y0)*s)/2 - y0*s
    tx = lambda x: ox + x*s; ty = lambda y: oy + y*s
    act = set(active_ks)
    out = [f'<rect width="{W}" height="{H}" fill="#fff"/>']
    poly_s = " ".join(f"{tx(p[0]):.1f},{ty(p[1]):.1f}" for p in pts)
    out.append(f'<polygon points="{poly_s}" fill="#f8fafc" stroke="#94a3b8" stroke-width="1"/>')
    for it in r.get("items", []):
        if it.get("type") not in FURN_TYPES or it.get("x") is None: continue
        cs = box_corners(it)
        fill = "#fde68a" if it["type"] == "gkbox" else "#e2e8f0"
        cs_s = " ".join(f"{tx(c[0]):.1f},{ty(c[1]):.1f}" for c in cs)
        out.append(f'<polygon points="{cs_s}" fill="{fill}" fill-opacity="0.7" stroke="#64748b" stroke-width="0.7"/>')
    for k in range(len(pts)):
        a, b = pts[k], pts[(k+1)%len(pts)]
        is_a = k in act
        st_col = "#0f766e" if is_a else "#334155"
        st_w = 2.8 if is_a else 1.2
        out.append(f'<line x1="{tx(a[0]):.1f}" y1="{ty(a[1]):.1f}" x2="{tx(b[0]):.1f}" y2="{ty(b[1]):.1f}" stroke="{st_col}" stroke-width="{st_w}"/>')
    rcx, rcy = visual_label_center(pts)
    placed_axes=[]
    for k, p in enumerate(pts):
        vx, vy = p[0]-rcx, p[1]-rcy; vl = math.hypot(vx, vy) or 1.0
        mx, my = tx(p[0]) + (vx/vl)*15, ty(p[1]) + (vy/vl)*15
        mx, my = max(12, min(W-12, mx)), max(12, min(H-12, my))
        # Offset colliding axis tags, keeping a leader back to the real corner.
        base=(mx,my)
        if any(math.hypot(mx-x,my-y)<20 for x,y in placed_axes):
            opts=[(max(12,min(W-12,mx+dx)), max(12,min(H-12,my+dy))) for dx,dy in ((0,-21),(0,21),(-21,0),(21,0),(-21,-21),(21,21))]
            mx,my=max(opts,key=lambda xy:min(math.dist(xy,q) for q in placed_axes))
            out.append(f'<line x1="{tx(p[0]):.1f}" y1="{ty(p[1]):.1f}" x2="{mx:.1f}" y2="{my:.1f}" stroke="#64748b" stroke-width=".7"/>')
        placed_axes.append((mx,my))
        out.append(f'<circle cx="{mx:.1f}" cy="{my:.1f}" r="9" fill="#fff" stroke="#0f172a" stroke-width="1.1"/><text x="{mx:.1f}" y="{my+3.2:.1f}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#0f172a">{esc(ax_let(k))}</text>')
    out.append(pill_text(tx(rcx), ty(rcy)-1, r["name"], fs=8.2, col="#0f172a", weight="700"))
    out.append(pill_text(tx(rcx), ty(rcy)+10, f"{poly_area(pts)/1e6:.2f} м²", fs=7.5, col="#475569", weight="600"))
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="DejaVu Sans, Arial, sans-serif">{"".join(out)}</svg>'

def add_face_projection(entries, pts, item, fid, lay, label, bath=False, h_offset=0, t_offset=0, width=None):
    """Project the already calculated visible face without adding purchase pieces.
    Wall axes run in polygon order; face coordinates follow the local face direction.
    The configured bath front is the exposed long side opposite the contacted wall.
    """
    cs = box_corners(item)
    face_edges = {"front":(3,2), "left":(0,3), "right":(2,1)}
    if fid not in face_edges: return
    aidx,bidx = face_edges[fid]
    opposite = {"front":0,"left":1,"right":3}[fid]
    for k,we in enumerate(entries):
        contacts=box_contact(pts,item,k)
        for c in contacts:
            # A bath may be rotated with either long edge against the wall.
            if bath and fid=="front":
                if c["k"] not in (0,2): continue
                aidx,bidx = (3,2) if c["k"]==0 else (1,0)
            elif c["k"]!=opposite: continue
            a,b=pts[k],pts[(k+1)%len(pts)]
            L=math.dist(a,b)
            if L<=0:continue
            u=((b[0]-a[0])/L,(b[1]-a[1])/L)
            dot=lambda q:(q[0]-a[0])*u[0]+(q[1]-a[1])*u[1]
            t0,t1=dot(cs[aidx]),dot(cs[bidx])
            sign=1 if t1>=t0 else -1
            base=max(0,min(L,t0))+sign*t_offset
            we.setdefault("face_projections",[]).append({"lay":lay,"base":base,"sign":sign,"h":h_offset,"label":label,"item_id":item["id"],"fid":fid})
            return

def surface_cut_label(p):
    # For L-shaped pieces display notch widths/heights from the actual decomposed geometry.
    base=f'{round(p["w"],1):g}×{round(p["h"],1):g}'
    if not p.get("rectangular",True):
        b=p["b"]
        holes=sub_rects([b],p["parts"])
        if holes:
            base+="; вырез "+", ".join(f'{q["t2"]-q["t1"]:.0f}×{q["h2"]-q["h1"]:.0f}' for q in holes)
    return base

def draw_tile_surface(out,labels,lay,X,Y,s,owner,compact=True):
    """Render physical pieces, including excluded slivers, and collect legible cut callouts."""
    Z=lay["Z"]
    all_pieces=lay["pieces"]+lay.get("sliver_pieces",[])
    for p in all_pieces:
        for q in p["parts"]:
            x1,x2=sorted((X(q["t1"]),X(q["t2"])))
            color="#fee2e2" if p.get("sliver") else lay["col"]
            out.append(f'<rect x="{x1:.2f}" y="{Y(q["h2"]):.2f}" width="{x2-x1:.2f}" height="{(q["h2"]-q["h1"])*s:.2f}" fill="{color}" stroke="none"/>')
        d_str="".join(f'M{X(a):.2f} {Y(b):.2f}L{X(c):.2f} {Y(d):.2f}' for a,b,c,d in p["edges"])
        out.append(f'<path d="{d_str}" fill="none" stroke="{("#dc2626" if p.get("sliver") else "#475569")}" stroke-width=".65"/>')
        if p["whole"]: continue
        b=p["b"]; pw,ph=p["w"]*s,p["h"]*s
        # Anchor in a real piece, not in the bounding-box void of a notched tile.
        q=max(p["parts"],key=rarea)
        px,py=X((q["t1"]+q["t2"])/2),Y((q["h1"]+q["h2"])/2)
        text=surface_cut_label(p)
        if p.get("sliver"):text="! "+text
        labels.append({"x":px,"y":py,"text":text,"pw":pw,"ph":ph,"owner":owner,"color":"#b91c1c" if p.get("sliver") else "#374151","p":p})
    return all_pieces

def place_drawing_label(out,occupied,x,y,txt,fs,col,weight,bounds,preferred=(),leaders=True):
    """Search nearby free label boxes including the margin; never silently suppress sizes."""
    w=max(fs*1.8,len(txt)*fs*.60+6); h=fs+4
    xlo,ylo,xhi,yhi=bounds
    deltas=list(preferred)+[(dx,dy) for dy in (0,-11,11,-22,22,-33,33,-44,44,-58,58,-72,72,-90,90) for dx in (0,-18,18,-36,36,-55,55,-78,78,-105,105)]
    def box(px,py):return (px-w/2,py-fs+.5,px+w/2,py-fs+.5+h)
    def overlaps(a,b):return not(a[2]+1<b[0] or a[0]-1>b[2] or a[3]+1<b[1] or a[1]-1>b[3])
    cand=[]
    for dx,dy in deltas:
        px=min(max(x+dx,xlo+w/2),xhi-w/2)
        py=min(max(y+dy,ylo+fs),yhi-4)
        b=box(px,py)
        if not any(overlaps(b,c) for c in occupied):
            cand.append((math.hypot(px-x,py-y),px,py,b))
    if not cand:return False
    _,px,py,b=min(cand)
    occupied.append(b)
    if leaders and (abs(px-x)>5 or abs(py-y)>fs):
        out.append(f'<path d="M{x:.1f} {y:.1f} L{px:.1f} {py-fs/2:.1f}" fill="none" stroke="{col}" stroke-width=".55"/>')
    out.append(pill_text(px,py,txt,fs=fs,col=col,weight=weight,op=.94))
    return True

def nearest_wall_corner(w,t):
    """Distance from the nearer endpoint, in the same orientation as the elevation."""
    L=float(w["len"]); t=max(0.,min(L,float(t)))
    return (w["start_ax"],t,0.) if t<=L-t else (w["end_ax"],L-t,L)

def render_clean_elevation(r,walls,W_box,H_box):
    """Working drawing: geometry stays free of tile-size labels. Horizontal
    mounting dimensions use actual witness lines to the nearest wall corner.
    The dimensions and tile width chain are in separate outside bands."""
    ceil=float(r.get("ceiling") or 2700); drop=float(r.get("dropC") or ceil)
    tiled=any(w.get("tile_lays") or w.get("face_projections") for w in walls)
    total=sum(w["len"] for w in walls)
    padL,padR=49,25
    scale=min((W_box-padL-padR)/max(total,1),(H_box-100)/ceil)
    # Pack true endpoint intervals into distinct dimension rails, including
    # their text extents. Equal plan positions use one rail and several marks.
    def assign(scale):
        ox=padL+(W_box-padL-padR-total*scale)/2
        dims=[]; run=0
        for w in walls:
            groups={}
            for ep in w.get("elec_pts",[]):
                if ep.get("t") is None or ep.get("h") is None:continue
                groups.setdefault(round(ep["t"],2),[]).append(ep)
            for t,eps in groups.items():
                axis,dist,base=nearest_wall_corner(w,t)
                a=ox+(run+base)*scale;b=ox+(run+t)*scale
                marks="/".join(ep["mark"] for ep in eps)
                lab=f"{axis} {dist:.0f} · {marks}"
                # On tight spans place text in the nearest free rail, using
                # same baseline and a leader from the actual measured span.
                cx=(a+b)/2; tw=len(lab)*4.3+5
                cx=max(9+tw/2,min(W_box-9-tw/2,cx))
                extent=(min(a,b,cx-tw/2)-1,max(a,b,cx+tw/2)+1)
                dims.append(dict(a=a,b=b,cx=cx,lab=lab,extent=extent,axis=axis,t=t,dist=dist,marks=marks,point_h=max(ep["h"] for ep in eps)))
            run+=w["len"]
        lanes=[]
        for d in sorted(dims,key=lambda q:(q["extent"][0],q["extent"][1])):
            for i,lane in enumerate(lanes):
                if all(d["extent"][1]+3<e[0] or d["extent"][0]>e[1]+3 for e in lane):break
            else:
                i=len(lanes);lanes.append([])
            lanes[i].append(d["extent"]);d["lane"]=i
        return ox,dims,len(lanes)
    for _ in range(3):
        ox,dims,nlanes=assign(scale)
        bottom=(22 if tiled else 9)+max(1,nlanes)*14+30
        scale=min((W_box-padL-padR)/max(total,1),(H_box-31-bottom)/ceil)
    ox,dims,nlanes=assign(scale)
    top=31
    Y=lambda h:top+(ceil-h)*scale
    floor_y=Y(0)
    railstart=floor_y+(23 if tiled else 9)
    wallrail=railstart+max(1,nlanes)*14+8
    out=[f'<rect width="{W_box}" height="{H_box}" fill="#fff"/>']
    lines=[];labels=[];pointlabels=[];corners=[];axislabels=[];dlabels=[];reserve_labels=[];run=0
    lx=ox-15
    out.append(f'<path d="M {lx} {Y(ceil)} V {floor_y} M {lx-3} {Y(ceil)} H {ox-2} M {lx-3} {floor_y} H {ox-2}" stroke="#1d4ed8" stroke-width=".75" fill="none"/>')
    ym=(Y(ceil)+floor_y)/2
    out.append(f'<text x="{lx-5}" y="{ym}" transform="rotate(-90 {lx-5} {ym})" text-anchor="middle" font-size="8" fill="#1d4ed8">{ceil:g}</text>')
    def surface(lay,X,FY):
        # Colour fill and real tile outlines, without text inside fields.
        draw_tile_surface(out,[],lay,X,FY,scale,"")
    def width_chain(lay,X,rail):
        # Top course is unobstructed by the doorway in typical layouts.
        # Show width of actual top-course tiles, not fictitious module widths.
        pcs=lay["pieces"]+lay.get("sliver_pieces",[])
        if not pcs:return
        h=max(p["b"]["h2"] for p in pcs)-.25
        row=[p for p in pcs if p["b"]["h1"]<h<p["b"]["h2"]]
        for p in row:
            b=p["b"];a,c=sorted([X(b["t1"]),X(b["t2"])])
            if c-a<.3:continue
            lines.append(f'<path d="M{a:.2f} {rail-2} V{rail+2} M{a:.2f} {rail} H{c:.2f} M{c:.2f} {rail-2} V{rail+2}" stroke="#64748b" stroke-width=".6" fill="none"/>')
            if c-a>=16:
                labels.append(f'<text x="{(a+c)/2:.2f}" y="{rail+8}" text-anchor="middle" font-size="6.8" fill="#374151">{round(p["w"],1):g}</text>')
    for idx,w in enumerate(walls):
        L=w["len"]; X=lambda t:ox+(run+t)*scale
        x1,x2=X(0),X(L); corners.append(x1)
        if idx==len(walls)-1:corners.append(x2)
        out.append(f'<rect x="{x1}" y="{top}" width="{x2-x1}" height="{ceil*scale}" fill="#f8fafc" stroke="#334155" stroke-width=".7"/>')
        if drop<ceil-2:out.append(f'<path d="M{x1} {Y(drop)} H{x2}" fill="none" stroke="#94a3b8" stroke-width=".65" stroke-dasharray="4 3"/>')
        for lay in w.get("tile_lays",[]):
            surface(lay,X,Y)
            Z=lay["Z"];cw=(Z["t2"]-Z["t1"])*scale
            if cw>19:labels.append(pill_text(X((Z["t1"]+Z["t2"])/2),Y(Z["h2"])+11,lay.get("mat_code") or "—",fs=7.8,col="#0f172a",weight="700",op=.90))
            width_chain(lay,X,floor_y+5)
            # Tile-start marker at the configured reference corner.
            a=Z["t2"] if lay["startX"]=="right" else (Z["t1"]+Z["t2"])/2 if lay["startX"]=="center" else Z["t1"]
            h=Z["h2"] if lay["startY"]=="ceil" else Z["h1"]
            dx=-9 if lay["startX"]=="right" else 9
            labels.append(f'<path d="M{X(a)} {Y(h)} l{dx} -9" stroke="#b91c1c" stroke-width="1.1"/><circle cx="{X(a)}" cy="{Y(h)}" r="1.8" fill="#b91c1c"/>')
        for op in w.get("openings",[]):
            xx=X(op["t1"]);ww=(op["t2"]-op["t1"])*scale;hh=(op["h2"]-op["h1"])*scale
            col="#0369a1" if op["type"]=="window" else "#92400e"
            out.append(f'<rect x="{xx}" y="{Y(op["h2"])}" width="{ww}" height="{hh}" fill="white" stroke="{col}" stroke-width="1.1"/>')
            if ww>=27:
                tx,ty=xx+ww/2,Y((op["h1"]+op["h2"])/2)
                txt=f'{op["t2"]-op["t1"]:.0f}×{op["h2"]-op["h1"]:.0f}'
                reserve_labels.append((tx-len(txt)*2.1-3,ty-8,tx+len(txt)*2.1+3,ty+3))
                out.append(f'<text x="{tx}" y="{ty}" text-anchor="middle" font-size="7.2" fill="{col}">{txt}</text>')
        projected={f["item_id"] for f in w.get("face_projections",[])}
        for sil in w.get("silhouettes",[]):
            if sil.get("item_id") in projected:continue
            xx=X(sil["t1"]);ww=(sil["t2"]-sil["t1"])*scale;hh=(sil["h2"]-sil["h1"])*scale
            out.append(f'<rect x="{xx}" y="{Y(sil["h2"])}" width="{ww}" height="{hh}" fill="{sil.get("fill","#e2e8f0")}" fill-opacity=".12" stroke="{sil.get("stroke","#64748b")}" stroke-width=".7" stroke-dasharray="3 2"/>')
            if ww>=32 and hh>=12:out.append(f'<text x="{xx+ww/2}" y="{Y((sil["h1"]+sil["h2"])/2)}" font-size="6.3" text-anchor="middle" fill="#475569">{esc(sil["label"][:16])}</text>')
        for f in w.get("face_projections",[]):
            l=f["lay"]; Z=l["Z"]; FX=lambda t:X(f["base"]+f["sign"]*t);FY=lambda h:Y(f["h"]+h)
            aa,bb=sorted([FX(Z["t1"]),FX(Z["t2"])]);ya,yb=FY(Z["h2"]),FY(Z["h1"])
            if f["label"].startswith(("Короб ","Экран ванны")) and f["fid"] in ("front","left","right"):
                out.append(f'<rect x="{aa}" y="{ya}" width="{bb-aa}" height="{yb-ya}" fill="#f4f3ef" stroke="#0f766e" stroke-width="1"/>')
            if f.get("recessed"):
                out.append(f'<rect x="{aa}" y="{ya}" width="{bb-aa}" height="{yb-ya}" fill="#cbd5e1" stroke="#64748b" stroke-width=".7" stroke-dasharray="3 2"/>')
            surface(l,FX,FY)
            if f.get("recessed"):
                out.append(f'<rect x="{aa}" y="{ya}" width="{bb-aa}" height="{yb-ya}" fill="#334155" fill-opacity=".12" stroke="#475569" stroke-width=".8" stroke-dasharray="3 2"/>')
            if f["label"].startswith(("Короб ","Экран ванны")) and f["fid"] in ("front","left","right") and not f.get("recessed"):
                out.append(f'<rect x="{aa}" y="{ya}" width="{bb-aa}" height="{yb-ya}" fill="none" stroke="#0f766e" stroke-width="1.05"/>')
                code=l.get("mat_code") or ""
                if bb-aa>=18:labels.append(pill_text((aa+bb)/2,ya+10,code,fs=7.4,col="#0f766e",weight="700",op=.93))
                if Z["h2"]+f["h"]>=ceil-8:width_chain(l,FX,floor_y+5)
        for ep in w.get("elec_pts",[]):
            if ep.get("t") is None or ep.get("h") is None:continue
            ex,ey=X(ep["t"]),Y(ep["h"])
            col="#d9480f" if ep["type"]=="switch" else "#c92a2a" if ep["type"] in ("cable","panel") else "#7048e8" if ep["type"] in WEAK_TYPES else "#1864ab"
            pointlabels.append((ex,ey,f'{ep["mark"]} / {ep["h"]:g}',col))
        # Wall-length dimension is always the outer rail.
        lines.append(f'<path d="M{x1} {floor_y+1} V{wallrail+3} M{x2} {floor_y+1} V{wallrail+3} M{x1} {wallrail} H{x2}" fill="none" stroke="#1d4ed8" stroke-width=".6"/>')
        text=f'{L:.0f}'
        labels.append(pill_text((x1+x2)/2,wallrail+10,text,fs=8,col="#1d4ed8",weight="700"))
        for xx,ax in [(x1,w["start_ax"])]+([(x2,w["end_ax"])] if idx==len(walls)-1 else []):
            yy=11 if not any(abs(xx-a)<15 and b==11 for a,b in axislabels) else 25
            axislabels.append((xx,yy))
            out.append(f'<path d="M{xx} {yy+7} V{top}" stroke="#64748b" stroke-width=".6" stroke-dasharray="2 2"/><circle cx="{xx}" cy="{yy}" r="7" fill="white" stroke="#0f172a" stroke-width="1"/><text x="{xx}" y="{yy+2.7}" font-size="7.5" text-anchor="middle" font-weight="700">{esc(ax)}</text>')
        run+=L
    # True dimension rails: a is the nearer corner, b is point projection.
    for d in dims:
        a,b,cx,y=d["a"],d["b"],d["cx"],railstart+d["lane"]*14
        lines.append(f'<path d="M{a:.2f} {floor_y+1} V{y+2}" fill="none" stroke="#94a3b8" stroke-width=".48"/>')
        # A continuous dashed witness reaches the actual symbol centre;
        # identical X positions share the rail up to the highest point.
        lines.append(f'<path data-mounting-witness="{esc(d["marks"])}" d="M{b:.2f} {Y(d["point_h"]):.2f} V{y+2:.2f}" fill="none" stroke="#2563eb" stroke-width=".72" stroke-dasharray="3.3 2.4" opacity=".82"/>')
        lines.append(f'<path d="M{min(a,b):.2f} {y} H{max(a,b):.2f} M{a-1.6:.2f} {y+1.6} l3.2 -3.2 M{b-1.6:.2f} {y+1.6} l3.2 -3.2" fill="none" stroke="#1d4ed8" stroke-width=".85"/>')
        # Text is associated to point ID; witness endpoints provide direction.
        dlabels.append(f'<text x="{cx:.2f}" y="{y-2.7:.2f}" font-size="7.1" font-weight="600" text-anchor="middle" fill="#1d4ed8">{esc(d["lab"])}</text>')
    for xx in corners:out.append(f'<path d="M{xx} {top} V{floor_y}" stroke="#0f172a" stroke-width="2.1"/>')
    out.extend(lines);out.extend(labels);out.extend(dlabels)
    # Labels in view contain just the mark and height. Reserve symbols AND
    # keep labels out of the three dimension bands.
    occ=reserve_labels+[(x-3.1,y-3.1,x+3.1,y+3.1) for x,y,_,_ in pointlabels]
    for x,y,t,c in pointlabels:
        out.append(f'<rect x="{x-2.6}" y="{y-2.6}" width="5.2" height="5.2" fill="{c}" stroke="white" stroke-width=".6"/>')
        if not place_drawing_label(out,occ,x,y,t,7.1,c,"700",(max(4,ox-21),top+1,min(W_box-4,ox+total*scale+21),floor_y),preferred=((0,-11),(0,14))):
            out.append(pill_text(x,y-6,t,fs=6.5,col=c,weight="700"))
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W_box}" height="{H_box}" viewBox="0 0 {W_box} {H_box}" font-family="DejaVu Sans, Arial, sans-serif">{"".join(out)}</svg>'

def render_diafilm_strip_svg(r, merged, wall_entries, W_box=940, H_box=305, compact=False):
    if compact:return render_clean_elevation(r,wall_entries,W_box,H_box)
    ceil = float(r.get("ceiling") or 2700)
    drop_c = float(r.get("dropC") or ceil)
    tot_len = sum(w["len"] for w in wall_entries)
    padL, padR, padT, padB = 54, 28, 34, 48
    s = min((W_box - padL - padR) / max(1.0, tot_len), (H_box - padT - padB) / max(1.0, ceil))
    ox = padL + ((W_box - padL - padR) - tot_len*s) / 2.0
    oy = padT + ((H_box - padT - padB) - ceil*s) / 2.0
    Y = lambda h: oy + (ceil - h)*s

    out = [f'<rect width="{W_box}" height="{H_box}" fill="#ffffff"/>']
    cur_x_world = 0.0
    occupied_labels=[]
    axis_labels=[]
    elec_overlay=[]
    cut_labels=[]
    corners=[]
    face_overlay=[]
    if compact:
        run=0
        for w in wall_entries:
            for op in w.get("openings",[]):
                cx=ox+(run+(op["t1"]+op["t2"])/2)*s
                cy=Y((op["h1"]+op["h2"])/2)
                occupied_labels.append((cx-28,cy-5,cx+28,cy+7))
            for ep in w.get("elec_pts",[]):
                if ep["t"] is not None and ep["h"] is not None:
                    ex,ey=ox+(run+ep["t"])*s,Y(ep["h"])
                    occupied_labels.append((ex-3.5,ey-3.5,ex+3.5,ey+3.5))
            run+=w["len"]

    lx = ox - 18
    out.append(f'<line x1="{lx:.1f}" y1="{Y(0):.1f}" x2="{lx:.1f}" y2="{Y(ceil):.1f}" stroke="#1d4ed8" stroke-width="1"/>')
    for elev in sorted({0.0, drop_c, ceil}):
        out.append(f'<line x1="{lx-4:.1f}" y1="{Y(elev):.1f}" x2="{ox-2:.1f}" y2="{Y(elev):.1f}" stroke="#1d4ed8" stroke-width="0.7"/>')
    ym = (Y(0) + Y(ceil)) / 2.0
    out.append(f'<text x="{lx-7:.1f}" y="{ym:.1f}" transform="rotate(-90 {lx-7:.1f} {ym:.1f})" text-anchor="middle" font-size="8" font-weight="700" fill="#1d4ed8">{ceil:.0f} мм</text>')
    if drop_c < ceil - 5:
        out.append(f'<text x="{ox + tot_len*s + 4:.1f}" y="{Y(drop_c)+3:.1f}" font-size="7" fill="#475569">-{ceil-drop_c:.0f}</text>')

    for idx_w, we in enumerate(wall_entries):
        x_start = ox + cur_x_world * s
        L = we["len"]
        X = lambda t: x_start + t * s

        out.append(f'<rect x="{X(0):.1f}" y="{Y(ceil):.1f}" width="{L*s:.1f}" height="{ceil*s:.1f}" fill="#f8fafc" stroke="#1e293b" stroke-width="1.2"/>')
        if drop_c < ceil - 5:
            out.append(f'<line x1="{X(0):.1f}" y1="{Y(drop_c):.1f}" x2="{X(L):.1f}" y2="{Y(drop_c):.1f}" stroke="#64748b" stroke-width="0.9" stroke-dasharray="5 3"/>')

        for lay in we.get("tile_lays") or []:
            Z = lay["Z"]
            out.append(f'<rect x="{X(Z["t1"]):.1f}" y="{Y(Z["h2"]):.1f}" width="{(Z["t2"]-Z["t1"])*s:.1f}" height="{(Z["h2"]-Z["h1"])*s:.1f}" fill="#cbd5e1" fill-opacity="0.4"/>')
            if compact:
                draw_tile_surface(out,cut_labels,lay,X,Y,s,we["start_ax"]+"–"+we["end_ax"])
            else:
                for p in lay["pieces"]:
                    for q in p["parts"]:
                        out.append(f'<rect x="{X(q["t1"]):.1f}" y="{Y(q["h2"]):.1f}" width="{(q["t2"]-q["t1"])*s:.1f}" height="{(q["h2"]-q["h1"])*s:.1f}" fill="{lay["col"]}" stroke="none"/>')
                    d_str = "".join(f'M{X(a):.1f} {Y(b):.1f}L{X(c):.1f} {Y(d):.1f}' for a, b, c, d in p["edges"])
                    out.append(f'<path d="{d_str}" fill="none" stroke="#334155" stroke-width="0.75"/>')
                    b = p["b"]; pw, ph = (b["t2"]-b["t1"])*s, (b["h2"]-b["h1"])*s
                    cx_p, cy_p = X((b["t1"]+b["t2"])/2), Y((b["h1"]+b["h2"])/2)
                    if compact and pw >= 34 and ph >= 15 and not p["whole"]:
                        out.append(pill_text(cx_p,cy_p+2,f'{round(p["w"],1):g}×{round(p["h"],1):g}',fs=7.8,col="#374151",weight="500",op=.75))
                    elif not compact and pw >= 26 and ph >= 14:
                        out.append(f'<text x="{cx_p:.1f}" y="{cy_p-1:.1f}" text-anchor="middle" font-size="6.4" font-weight="700" fill="#0f172a">{esc(p["id"])}</text>')
                        out.append(f'<text x="{cx_p:.1f}" y="{cy_p+6.5:.1f}" text-anchor="middle" font-size="5.8" fill="#513b2b">{p["w"]:.0f}×{p["h"]:.0f}</text>')
            if compact and (Z["t2"]-Z["t1"])*s >= 24 and (Z["h2"]-Z["h1"])*s >= 18:
                out.append(pill_text(X((Z["t1"]+Z["t2"])/2),Y(Z["h2"])+11,lay.get("mat_code") or "—",fs=8.5,col="#111827",weight="700"))
            sx_t = Z["t2"] if lay["startX"] == "right" else ((Z["t1"]+Z["t2"])/2 if lay["startX"] == "center" else Z["t1"])
            sy_t = Z["h2"] if lay.get("startY")=="ceil" else Z["h1"]
            dx_arr = -18 if lay["startX"] == "right" else 18
            out.append(f'<line x1="{X(sx_t):.1f}" y1="{Y(sy_t):.1f}" x2="{X(sx_t)+dx_arr:.1f}" y2="{Y(sy_t)-18:.1f}" stroke="#dc2626" stroke-width="1.3"/>')
            out.append(f'<circle cx="{X(sx_t):.1f}" cy="{Y(sy_t):.1f}" r="2.5" fill="#dc2626"/>')

        for op in we.get("openings") or []:
            x1, y1, ow, oh = X(op["t1"]), Y(op["h2"]), (op["t2"]-op["t1"])*s, (op["h2"]-op["h1"])*s
            col = "#0284c7" if op["type"] == "window" else "#92400e"
            out.append(f'<rect x="{x1:.1f}" y="{y1:.1f}" width="{ow:.1f}" height="{oh:.1f}" fill="#ffffff" stroke="{col}" stroke-width="1.3"/>')
            if ow >= 28:
                out.append(f'<text x="{x1+ow/2:.1f}" y="{y1+oh/2+3:.1f}" text-anchor="middle" font-size="6.8" font-weight="700" fill="{col}">{op["t2"]-op["t1"]:.0f}×{op["h2"]-op["h1"]:.0f}</text>')

        projected_ids={f["item_id"] for f in we.get("face_projections",[])} if compact else set()
        for sil in we.get("silhouettes") or []:
            if sil.get("item_id") in projected_ids: continue
            x1, y1, sw, sh = X(sil["t1"]), Y(sil["h2"]), (sil["t2"]-sil["t1"])*s, (sil["h2"]-sil["h1"])*s
            out.append(f'<rect x="{x1:.1f}" y="{y1:.1f}" width="{sw:.1f}" height="{sh:.1f}" fill="{sil.get("fill","#e2e8f0")}" fill-opacity="{0.22 if compact else 0.65}" stroke="{sil.get("stroke","#475569")}" stroke-width="1.0" stroke-dasharray="4 2"/>')
            if sw >= 28 and sh >= 14:
                out.append(f'<text x="{x1+sw/2:.1f}" y="{y1+sh/2+2.5:.1f}" text-anchor="middle" font-size="6.4" font-weight="700" fill="#1e293b">{esc(sil["label"][:16])}</text>')

        if compact:
            # Front surfaces sit in front of wall tiles. Paint the physical outline first,
            # then niche back and shelf front on top where present.
            for f in we.get("face_projections",[]):
                l=f["lay"]; Z=l["Z"]
                FX=lambda t: X(f["base"]+f["sign"]*t)
                FY=lambda h: Y(f["h"]+h)
                xx1,xx2=sorted((FX(Z["t1"]),FX(Z["t2"])))
                yy1,yy2=FY(Z["h2"]),FY(Z["h1"])
                # Remove wall tile labels occluded by this projected solid face.
                if f["label"].startswith(("Короб ","Экран ванны")):
                    cut_labels[:]=[c for c in cut_labels if not (xx1<c["x"]<xx2 and yy1<c["y"]<yy2)]
                out.append(f'<rect x="{xx1:.2f}" y="{yy1:.2f}" width="{xx2-xx1:.2f}" height="{yy2-yy1:.2f}" fill="#f3f0e9" stroke="#334155" stroke-width="1.1"/>')
                draw_tile_surface(out,cut_labels,l,FX,FY,s,f["label"])
                if f["label"].startswith(("Короб ","Экран ванны")):
                    out.append(f'<rect x="{xx1:.2f}" y="{yy1:.2f}" width="{xx2-xx1:.2f}" height="{yy2-yy1:.2f}" fill="none" stroke="#0f766e" stroke-width="1.4"/>')
                    shorthand=("Экран" if f["label"].startswith("Экран") else ("Короб · фасад" if "Фасад" in f["label"] else "Короб · бок"))
                    txt=f'{shorthand} {l.get("mat_code","")}'
                    # Place label outside the tile centre if possible; reserve its space.
                    px,py=(xx1+xx2)/2,yy1+10
                    place_drawing_label(face_overlay,occupied_labels,px,py,txt,7,"#0f766e","700",(ox-24,Y(ceil),ox+tot_len*s+24,Y(0)+1),leaders=False)
            corners.append(X(0))
            if idx_w==len(wall_entries)-1:corners.append(X(L))

        # Electrical points using CANONICAL marks matching Plan, ЭО-Р and Schedules!
        for ep in we.get("elec_pts") or []:
            if ep["t"] is None or ep["h"] is None: continue
            ex, ey = X(ep["t"]), Y(ep["h"])
            col = "#d9480f" if ep["type"] == "switch" else ("#c92a2a" if ep["type"] in ("cable", "panel") else ("#7048e8" if ep["type"] in WEAK_TYPES else "#1864ab"))
            elec_overlay.append(f'<rect x="{ex-3:.1f}" y="{ey-3:.1f}" width="6" height="6" fill="{col}" stroke="#fff" stroke-width="0.7"/>')
            if compact:
                # Horizontal coordinate from the left/start corner on THIS wall.
                label=f'{ep["mark"]} · {we["start_ax"]}+{ep["t"]:.0f} · H{ep["h"]:g}'
                # The actual centre remains marked even when a leader moves the label.
                if not place_drawing_label(elec_overlay,occupied_labels,ex,ey,label,7.3,col,"700",(ox-30,Y(ceil)-2,ox+tot_len*s+30,Y(0)+4),preferred=((0,-5),(0,20))):
                    # Dense wall fallback uses a numbered mark plus the exact local schedule.
                    elec_overlay.append(pill_text(ex,ey-6,label,fs=6.5,col=col,weight="700"))
            else:
                elec_overlay.append(pill_text(ex,ey-5.5,ep["mark"],fs=5.8,col=col,weight="700",op=.88))

        if compact and we.get("tile_lays"):
            lay=max(we["tile_lays"],key=lambda q:q["area"])
            pieces=lay.get("pieces",[])
            rows={round((p["b"]["h1"]+p["b"]["h2"])/2,1) for p in pieces}
            if rows:
                course=max(rows,key=lambda h:sum(p["w"] for p in pieces if p["b"]["h1"]<h<p["b"]["h2"]))
                row=sorted((p["b"] for p in pieces if p["b"]["h1"]<course<p["b"]["h2"]),key=lambda b:b["t1"])
                rail=Y(0)+8
                for b in row:
                    a0,b0=X(b["t1"]),X(b["t2"])
                    out.append(f'<path d="M {a0:.1f} {rail-2:.1f} V {rail+2:.1f} M {a0:.1f} {rail:.1f} H {b0:.1f} M {b0:.1f} {rail-2:.1f} V {rail+2:.1f}" fill="none" stroke="#64748b" stroke-width=".55"/>')
                    if b0-a0>=19:
                        out.append(f'<text x="{(a0+b0)/2:.1f}" y="{rail+9:.1f}" text-anchor="middle" font-size="7" fill="#374151">{b["t2"]-b["t1"]:.0f}</text>')
        dy2 = Y(0) + 26
        out.append(f'<line x1="{X(0):.1f}" y1="{Y(0)+2:.1f}" x2="{X(0):.1f}" y2="{dy2+4:.1f}" stroke="#1d4ed8" stroke-width="0.7"/>')
        out.append(f'<line x1="{X(L):.1f}" y1="{Y(0)+2:.1f}" x2="{X(L):.1f}" y2="{dy2+4:.1f}" stroke="#1d4ed8" stroke-width="0.7"/>')
        out.append(f'<line x1="{X(0):.1f}" y1="{dy2:.1f}" x2="{X(L):.1f}" y2="{dy2:.1f}" stroke="#1d4ed8" stroke-width="1.0"/>')
        out.append(f'<text x="{(X(0)+X(L))/2:.1f}" y="{dy2+10:.1f}" text-anchor="middle" font-size="7.8" font-weight="700" fill="#1d4ed8">{L:.0f}</text>')

        for ax_x,ax_name in [(X(0),we["start_ax"])]+([(X(L),we["end_ax"])] if idx_w==len(wall_entries)-1 else []):
            ax_y=12
            if compact and any(math.hypot(ax_x-x,ax_y-y)<18 for x,y in axis_labels):
                ax_y=30
            axis_labels.append((ax_x,ax_y))
            out.append(f'<line x1="{ax_x:.1f}" y1="{ax_y+8.5}" x2="{ax_x:.1f}" y2="{Y(ceil):.1f}" stroke="#475569" stroke-width=".7" stroke-dasharray="3 2"/>')
            out.append(f'<circle cx="{ax_x:.1f}" cy="{ax_y}" r="8.5" fill="#fff" stroke="#0f172a" stroke-width="1.1"/><text x="{ax_x:.1f}" y="{ax_y+3.2}" text-anchor="middle" font-size="8.2" font-weight="700" fill="#0f172a">{esc(ax_name)}</text>')

        cur_x_world += L

    if compact:
        for xx in corners:
            out.append(f'<line x1="{xx:.2f}" y1="{Y(ceil):.2f}" x2="{xx:.2f}" y2="{Y(0):.2f}" stroke="#0f172a" stroke-width="2.6"/>')
        out.extend(face_overlay)
        for c in sorted(cut_labels,key=lambda q:(q["pw"]*q["ph"])):
            txt=c["text"];fs=7.1
            if len(txt)>19:
                # Notch dimensions remain in the register; the visible cut gets an ID.
                txt=c["p"]["id"]
            if not place_drawing_label(out,occupied_labels,c["x"],c["y"]+2,txt,fs,c["color"],"500",(ox-24,Y(ceil)+1,ox+tot_len*s+20,Y(0)+3)):
                # The register has exact position and size, including thin cut strips.
                pass
    out.extend(elec_overlay)
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W_box}" height="{H_box}" viewBox="0 0 {W_box} {H_box}" font-family="DejaVu Sans, Arial, sans-serif">{"".join(out)}</svg>'

def render_detail_node_svg(title, w_mm, h_mm, lay, scale_txt="М 1:10", W_box=300, H_box=235, compact=False):
    padL, padT, padR, padB = 42, 32, 24, 34
    s = min((W_box-padL-padR)/max(1, w_mm), (H_box-padT-padB)/max(1, h_mm))
    ox = padL + ((W_box-padL-padR) - w_mm*s)/2.0; oy = padT + ((H_box-padT-padB) - h_mm*s)/2.0
    X = lambda v: ox + v*s; Y = lambda v: oy + (h_mm - v)*s
    out = [f'<rect width="{W_box}" height="{H_box}" fill="#fff"/>']
    out.append(f'<text x="8" y="13" font-size="8.2" font-weight="700" fill="#0f172a">{esc(title)}{" · "+scale_txt if scale_txt else ""}</text>')
    out.append(f'<text x="8" y="23" font-size="6.8" fill="#475569">{w_mm:.0f}×{h_mm:.0f} мм · {esc(lay.get("mat_code",""))} · шов {lay["gap"]} мм</text>')
    out.append(f'<rect x="{X(0):.1f}" y="{Y(h_mm):.1f}" width="{w_mm*s:.1f}" height="{h_mm*s:.1f}" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.2"/>')
    small_labels=[]; occupied=[]
    for p in lay["pieces"]+lay.get("sliver_pieces",[]):
        for q in p["parts"]:
            out.append(f'<rect x="{X(q["t1"]):.1f}" y="{Y(q["h2"]):.1f}" width="{(q["t2"]-q["t1"])*s:.1f}" height="{(q["h2"]-q["h1"])*s:.1f}" fill="{lay["col"]}" stroke="none"/>')
        d_str = "".join(f'M{X(a):.1f} {Y(b):.1f}L{X(c):.1f} {Y(d):.1f}' for a, b, c, d in p["edges"])
        out.append(f'<path d="{d_str}" fill="none" stroke="#334155" stroke-width="0.8"/>')
        b = p["b"]; rx, ry, pw, ph = X(b["t1"]), Y(b["h2"]), (b["t2"]-b["t1"])*s, (b["h2"]-b["h1"])*s
        if p["has_miter"]:
            for ms in p["miter_sides"]:
                if ms=="left": out.append(f'<line x1="{rx+1.3:.1f}" y1="{ry:.1f}" x2="{rx+1.3:.1f}" y2="{ry+ph:.1f}" stroke="#be185d" stroke-width="2.4"/>')
                if ms=="right": out.append(f'<line x1="{rx+pw-1.3:.1f}" y1="{ry:.1f}" x2="{rx+pw-1.3:.1f}" y2="{ry+ph:.1f}" stroke="#be185d" stroke-width="2.4"/>')
                if ms=="top": out.append(f'<line x1="{rx:.1f}" y1="{ry+1.3:.1f}" x2="{rx+pw:.1f}" y2="{ry+1.3:.1f}" stroke="#be185d" stroke-width="2.4"/>')
                if ms=="bottom": out.append(f'<line x1="{rx:.1f}" y1="{ry+ph-1.3:.1f}" x2="{rx+pw:.1f}" y2="{ry+ph-1.3:.1f}" stroke="#be185d" stroke-width="2.4"/>')
        if compact:
            txt=("! " if p.get("sliver") else "")+f'{round(p["w"],1):g}×{round(p["h"],1):g}'
            if p.get("rectangular") and pw>=len(txt)*4.6+7 and ph>=13:
                out.append(f'<text x="{rx+pw/2:.1f}" y="{ry+ph/2+2:.1f}" font-size="7.3" text-anchor="middle" fill="#334155">{esc(txt)}</text>')
        elif not compact and pw >= 26 and ph >= 14:
            mtag = " 45°" if p["has_miter"] else ""
            out.append(f'<text x="{rx+pw/2:.1f}" y="{ry+ph/2-1:.1f}" text-anchor="middle" font-size="6.4" font-weight="700" fill="#0f172a">{esc(p["id"])}</text>')
            out.append(f'<text x="{rx+pw/2:.1f}" y="{ry+ph/2+6.5:.1f}" text-anchor="middle" font-size="5.8" fill="#513b2b">{p["w"]:.0f}×{p["h"]:.0f}{mtag}</text>')
    if compact:
        counts={}
        for p in lay["pieces"]+lay.get("sliver_pieces",[]):
            k=f'{round(p["w"],1):g}×{round(p["h"],1):g}'
            counts[k]=counts.get(k,0)+1
        vals=[f'{k} ({v} шт.)' if v>1 else k for k,v in counts.items()]
        # A separate, aligned caption line lists sizes of all pieces, even narrow ones.
        out.append(f'<text x="{W_box/2}" y="{H_box-3}" text-anchor="middle" font-size="6.7" fill="#475569">{esc(" · ".join(vals) if len(" · ".join(vals))<=74 else "Размеры подрезок: см. ведомость узлов")}</text>')
    if lay.get("niche_rect"):
        n=lay["niche_rect"]
        out.append(f'<rect x="{X(n["t1"])}" y="{Y(n["h2"])}" width="{(n["t2"]-n["t1"])*s}" height="{(n["h2"]-n["h1"])*s}" fill="#dbe4ea" stroke="#64748b" stroke-dasharray="3 2" stroke-width=".8"/>')
        # Separate side-section with explicit dimensions, avoiding overlay with the face.
        out.append(f'<text x="{W_box/2:.1f}" y="{H_box-13:.1f}" text-anchor="middle" font-size="7.5" fill="#334155">Ниша {n["t2"]-n["t1"]:.0f}×{n["h2"]:.0f} · глубина {lay["niche_depth"]:.0f} мм</text>')
    if lay.get("hatch_rect"):
        h=lay["hatch_rect"]
        out.append(f'<rect x="{X(h["t1"])}" y="{Y(h["h2"])}" width="{(h["t2"]-h["t1"])*s}" height="{(h["h2"]-h["h1"])*s}" fill="none" stroke="#b91c1c" stroke-dasharray="4 2" stroke-width="1.3"/>')
    out.append(f'<text x="{ox+w_mm*s/2:.1f}" y="{Y(0)+14:.1f}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#1d4ed8">{w_mm:.0f} мм</text>')
    ym = (Y(0)+Y(h_mm))/2
    out.append(f'<text x="{ox-12:.1f}" y="{ym:.1f}" transform="rotate(-90 {ox-12:.1f} {ym:.1f})" text-anchor="middle" font-size="7.5" font-weight="700" fill="#1d4ed8">{h_mm:.0f} мм</text>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W_box}" height="{H_box}" viewBox="0 0 {W_box} {H_box}" font-family="DejaVu Sans, Arial, sans-serif">{"".join(out)}</svg>'

def render_elec_schematic_svg(el):
    switches, groups = el["switches"], el["groups"]
    if el["lighting_status"] == "incomplete_unassigned":
        W = 1240; H = max(280, 120 + len(switches)*38)
        rows = []
        for idx, sw in enumerate(switches):
            y = 100 + idx*36
            albl = sw["anchor"]["label"] if sw.get("anchor") else "—"
            rows.append(
                f'<rect x="28" y="{y}" width="1184" height="30" rx="4" fill="#fffbeb" stroke="#d97706" stroke-width="1.2"/>'
                f'<text x="42" y="{y+19}" font-size="11" font-weight="700" fill="#92400e">{esc(sw["mark"])} · {esc(sw["room"])} (ось {esc(sw["axis_pair"] or "—")}, {esc(albl)}, h={sw["h"]} мм, {esc(sw["frame_spec"])})</text>'
                f'<text x="1196" y="{y+19}" text-anchor="end" font-size="10.5" font-weight="700" fill="#b91c1c">ГРУППА ОСВЕЩЕНИЯ НЕ НАЗНАЧЕНА</text>'
            )
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="DejaVu Sans, Arial, sans-serif">'
            f'<rect width="{W}" height="{H}" fill="#fff"/>'
            f'<rect x="24" y="16" width="1192" height="68" rx="6" fill="#fef2f2" stroke="#dc2626" stroke-width="1.8"/>'
            f'<text x="620" y="42" text-anchor="middle" font-size="14" font-weight="700" fill="#991b1b">РАЗДЕЛ ОСВЕЩЕНИЯ НЕ ЗАВЕРШЁН — МОНТАЖНАЯ СХЕМА УПРАВЛЕНИЯ НЕ ГОТОВА</text>'
            f'<text x="620" y="64" text-anchor="middle" font-size="11" fill="#7f1d1d">В цифровой модели размещены выключатели ({len(switches)} шт.), но не заданы светильники и не выполнена привязка клавиш к группам света.</text>'
            + "".join(rows) + '</svg>'
        )

    def wrap(toks, mc):
        if not toks: return ["ГРУППЫ НЕ НАЗНАЧЕНЫ (НЕ ЗАВЕРШЕНО)"]
        ls, c = [], ""
        for t in toks:
            s = ", " if c else ""
            if c and len(c+s+t) > mc: ls.append(c); c = t
            else: c += s+t
        if c: ls.append(c)
        return ls
    sc = []
    for sw in switches:
        toks = [f"П{c['post']}.К{c['key']}→{c['gid']}{'(прох)' if c['pass'] else ''}" for c in sw["cgs"]]
        kl = wrap(toks, 46)
        sc.append({"sw": sw, "kl": kl, "h": 26 + len(kl)*12 + 12})
    gc = []
    for g in groups:
        toks = [f"{l['name']}×{l['cnt']}" for l in g["lights"]] or ["Светильники не размещены"]
        fl = wrap(toks, 48)
        gc.append({"g": g, "fl": fl, "h": 26 + len(fl)*11 + 11})
    gapY, topY, W = 7, 36, 1280
    H = max(260, max(sum(x["h"]+gapY for x in sc) if sc else 0, sum(x["h"]+gapY for x in gc) if gc else 0) + topY + 38)
    swX, swW, grpX, grpW = 16, 405, 800, 464
    out = [f'<rect width="{W}" height="{H}" fill="#fff"/>']
    out.append(f'<text x="{swX}" y="20" font-size="11" font-weight="700" fill="#0f172a">ВЫКЛЮЧАТЕЛИ (ПОСТЫ И КЛАВИШИ)</text>')
    out.append(f'<text x="{(swX+swW+grpX)/2:.0f}" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">СХЕМА УПРАВЛЕНИЯ</text>')
    out.append(f'<text x="{grpX}" y="20" font-size="11" font-weight="700" fill="#0f172a">ГРУППЫ ОСВЕЩЕНИЯ И СВЕТИЛЬНИКИ</text>')
    sw_y, cy = {}, topY
    for x in sc:
        sw, h = x["sw"], x["h"]; y = cy; cy += h + gapY; sw_y[sw["id"]] = y + h/2
        col_b = "#0f766e" if sw["cgs"] else "#dc2626"
        bg_b = "#f8fafc" if sw["cgs"] else "#fef2f2"
        out.append(f'<rect x="{swX}" y="{y}" width="{swW}" height="{h}" rx="4" fill="{bg_b}" stroke="{col_b}" stroke-width="1.1"/>')
        out.append(f'<text x="{swX+8}" y="{y+14}" font-size="10" font-weight="700" fill="#0f172a">{esc(sw["mark"])} · {esc(sw["room"])} (h={sw["h"]} мм)</text>')
        for li, ln in enumerate(x["kl"]): out.append(f'<text x="{swX+8}" y="{y+27+li*12}" font-size="9.2" font-weight="600" fill="{col_b}">{esc(ln)}</text>')
        out.append(f'<text x="{swX+8}" y="{y+h-4}" font-size="7.8" fill="#475569">{esc(sw["purp"][:62])}</text>')
    gr_y, cy = {}, topY
    for x in gc:
        g, h = x["g"], x["h"]; y = cy; cy += h + gapY; gr_y[g["id"]] = (y + h/2, g["col"], g["scheme"])
        bg = g["col"] if g["lights"] else "#94a3b8"
        out.append(f'<rect x="{grpX}" y="{y}" width="{grpW}" height="{h}" rx="4" fill="#fff" stroke="{bg}" stroke-width="1.3"/>')
        out.append(f'<rect x="{grpX+6}" y="{y+5}" width="36" height="18" rx="9" fill="{bg}"/><text x="{grpX+24}" y="{y+17.5}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">{esc(g["id"])}</text>')
        out.append(f'<text x="{grpX+48}" y="{y+15}" font-size="9.5" font-weight="700" fill="#0f172a">{esc(g["slabel"])}</text>')
        for li, ln in enumerate(x["fl"]): out.append(f'<text x="{grpX+48}" y="{y+27+li*11}" font-size="8.8" fill="#334155">{esc(ln)}</text>')
        out.append(f'<text x="{grpX+48}" y="{y+h-4}" font-size="7.8" fill="#64748b">{g["cnt"]} шт · {g["watts"]} Вт</text>')
    li = 0
    for sw in switches:
        y1 = sw_y[sw["id"]]
        for c in sw["cgs"]:
            if c["gid"] not in gr_y: continue
            li += 1; y2, col, sch = gr_y[c["gid"]]
            mid = swX + swW + 40 + (li*29) % 260
            dash = ' stroke-dasharray="6 3"' if sch in ("pass2", "pass_warn") or c["pass"] else (' stroke-dasharray="7 3 2 3"' if sch == "cross3" else "")
            out.append(f'<path d="M{swX+swW},{y1:.1f} C{mid},{y1:.1f} {mid},{y2:.1f} {grpX},{y2:.1f}" fill="none" stroke="{col}" stroke-width="1.7"{dash}/>')
            out.append(f'<circle cx="{swX+swW}" cy="{y1:.1f}" r="2.8" fill="{col}"/><circle cx="{grpX}" cy="{y2:.1f}" r="2.8" fill="{col}"/>')
    ly = H - 12
    out.append(f'<line x1="16" y1="{ly}" x2="56" y2="{ly}" stroke="#1864ab" stroke-width="1.6"/><text x="62" y="{ly+3}" font-size="9" fill="#334155">Обычная (1 точка)</text>')
    out.append(f'<line x1="200" y1="{ly}" x2="240" y2="{ly}" stroke="#c92a2a" stroke-width="1.7" stroke-dasharray="6 3"/><text x="246" y="{ly+3}" font-size="9" fill="#334155">Проходная (2 точки)</text>')
    out.append(f'<line x1="400" y1="{ly}" x2="440" y2="{ly}" stroke="#7048e8" stroke-width="1.7" stroke-dasharray="7 3 2 3"/><text x="446" y="{ly+3}" font-size="9" fill="#334155">Проходно-перекрёстная (3+ точек)</text>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="DejaVu Sans, Arial, sans-serif">{"".join(out)}</svg>'

def render_cutting_sheet_svg(sh, mat_name):
    sw, shh = sh["sw"], sh["sh"]; W, H = 610, 320
    padL, padT, padR, padB = 38, 28, 16, 30
    s = min((W-padL-padR)/sw, (H-padT-padB)/shh); dw, dh = sw*s, shh*s
    fills = ["#e8e4de", "#dde7ee", "#e4eadc", "#efe5d8", "#e6e0ec", "#dcebe7"]
    out = [f'<rect width="{W}" height="{H}" fill="#fff"/>']
    out.append(f'<text x="{padL}" y="16" font-size="10" font-weight="700" fill="#0f172a">Заготовка {esc(sh["sid"])} · {esc(mat_name)} · {sw:.0f}×{shh:.0f} мм (пропил 3 мм)</text>')
    out.append(f'<rect x="{padL}" y="{padT}" width="{dw:.1f}" height="{dh:.1f}" fill="#f5e6e8" stroke="#0f172a" stroke-width="1.3"/>')
    for fr in sh["free"]:
        if fr["w"] >= 60 and fr["h"] >= 60:
            fx, fy, fw, fh = padL+fr["x"]*s, padT+(shh-fr["y"]-fr["h"])*s, fr["w"]*s, fr["h"]*s
            out.append(f'<rect x="{fx:.1f}" y="{fy:.1f}" width="{fw:.1f}" height="{fh:.1f}" fill="#e9f5ec" stroke="#2f7d4b" stroke-width="0.8" stroke-dasharray="4 2"/>')
            if fw >= 40 and fh >= 16:
                out.append(f'<text x="{fx+fw/2:.1f}" y="{fy+fh/2-1:.1f}" text-anchor="middle" font-size="7" font-weight="700" fill="#166534">{esc(fr["oid"])}</text>')
                out.append(f'<text x="{fx+fw/2:.1f}" y="{fy+fh/2+7.5:.1f}" text-anchor="middle" font-size="6.5" fill="#166534">{fr["w"]:.0f}×{fr["h"]:.0f}</text>')
    for idx, pl in enumerate(sh["pls"]):
        rx, ry, rw, rh = padL+pl["x"]*s, padT+(shh-pl["y"]-pl["h"])*s, pl["w"]*s, pl["h"]*s
        out.append(f'<rect x="{rx:.1f}" y="{ry:.1f}" width="{rw:.1f}" height="{rh:.1f}" fill="{fills[idx%len(fills)]}" stroke="#0f172a" stroke-width="1.0"/>')
        if pl["x"]+pl["w"] < sw - 0.5: out.append(f'<line x1="{rx+rw+1:.1f}" y1="{ry:.1f}" x2="{rx+rw+1:.1f}" y2="{ry+rh:.1f}" stroke="#c21d37" stroke-width="1" stroke-dasharray="4 2"/>')
        if pl["y"]+pl["h"] < shh - 0.5: out.append(f'<line x1="{rx:.1f}" y1="{ry-1:.1f}" x2="{rx+rw:.1f}" y2="{ry-1:.1f}" stroke="#c21d37" stroke-width="1" stroke-dasharray="4 2"/>')
        if pl["has_miter"]:
            for ms in pl["ms"]:
                if ms=="left": out.append(f'<line x1="{rx+1.4:.1f}" y1="{ry:.1f}" x2="{rx+1.4:.1f}" y2="{ry+rh:.1f}" stroke="#be185d" stroke-width="2.5"/>')
                if ms=="right": out.append(f'<line x1="{rx+rw-1.4:.1f}" y1="{ry:.1f}" x2="{rx+rw-1.4:.1f}" y2="{ry+rh:.1f}" stroke="#be185d" stroke-width="2.5"/>')
                if ms=="top": out.append(f'<line x1="{rx:.1f}" y1="{ry+1.4:.1f}" x2="{rx+rw:.1f}" y2="{ry+1.4:.1f}" stroke="#be185d" stroke-width="2.5"/>')
                if ms=="bottom": out.append(f'<line x1="{rx:.1f}" y1="{ry+rh-1.4:.1f}" x2="{rx+rw:.1f}" y2="{ry+rh-1.4:.1f}" stroke="#be185d" stroke-width="2.5"/>')
        if rw >= 34 and rh >= 20:
            mtag = " 45°" if pl["has_miter"] else ""
            out.append(f'<text x="{rx+rw/2:.1f}" y="{ry+rh/2-2:.1f}" text-anchor="middle" font-size="8" font-weight="700" fill="#0f172a">{esc(pl["id"])}</text>')
            out.append(f'<text x="{rx+rw/2:.1f}" y="{ry+rh/2+7.5:.1f}" text-anchor="middle" font-size="7" fill="#41525c">{pl["origW"]:.0f}×{pl["origH"]:.0f}{mtag}</text>')
    ay = H - 8
    out.append(f'<line x1="{padL}" y1="{ay}" x2="{padL+40}" y2="{ay}" stroke="#0f766e" stroke-width="1.3"/><text x="{padL+46}" y="{ay+3}" font-size="7.5" fill="#0f766e">Направление рисунка (поворот запрещён)</text>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="DejaVu Sans, Arial, sans-serif">{"".join(out)}</svg>'

def compact_switch_keys(sw):
    """Show every configured key by its real index, including empty slots."""
    lines=[]
    for post in sw.get("raw_posts") or []:
        n=post["post"]
        if post["t"]=="so":
            lines.append(f"{n}: розетка")
            continue
        kg=post["kg"]
        for k in range(post["k"]):
            gid=kg[k] if k<len(kg) else None
            lines.append(f"{n}.{k+1}: {gid or 'не задано'}"+(" (п)" if gid and post["pass"] else ""))
    return "; ".join(lines) or "Не назначено"


def floor_origin(poly,fl):
    if float(fl.get("ox") or 0) or float(fl.get("oy") or 0):
        return float(fl.get("ox") or 0),float(fl.get("oy") or 0)
    x0,x1=min(q[0] for q in poly),max(q[0] for q in poly)
    y0,y1=min(q[1] for q in poly),max(q[1] for q in poly)
    return {"lt":(x0,y0),"rt":(x1,y0),"lb":(x0,y1),"rb":(x1,y1),"c":((x0+x1)/2,(y0+y1)/2)}.get(fl.get("startC") or "lt",(x0,y0))

def floor_pattern_svg(r,X,Y,s,fill,clip_id):
    """Vector joints clipped to actual room geometry. Herringbone preview uses
    the saved stock dimensions and a conventional ±45° interpretation of ang.
    No piece-count or exact cutting claim is made for that pattern.
    """
    poly=r["points"];fl=r["floor"];org=floor_origin(poly,fl)
    coords=lambda pp:" ".join(f"{X(a):.2f},{Y(b):.2f}" for a,b in pp)
    P=coords(poly)
    out=[f'<defs><clipPath id="{clip_id}"><polygon points="{P}"/></clipPath></defs>',
         f'<polygon points="{P}" fill="{fill}"/>',f'<g clip-path="url(#{clip_id})">']
    fw=max(10.,float(fl.get("w") or 600));fh=max(10.,float(fl.get("h") or 600));gap=max(0.,float(fl.get("gap") or 0))
    a=math.radians(float(fl.get("ang") or 0))
    herring=str(fl.get("pattern") or "").lower()=="herringbone"
    if herring:a+=math.pi/4
    u=(math.cos(a),math.sin(a));v=(-u[1],u[0])
    world=lambda q:(org[0]+q[0]*u[0]+q[1]*v[0],org[1]+q[0]*u[1]+q[1]*v[1])
    local=lambda q:((q[0]-org[0])*u[0]+(q[1]-org[1])*u[1],(q[0]-org[0])*v[0]+(q[1]-org[1])*v[1])
    uv=list(map(local,poly));xmin,xmax=min(q[0] for q in uv),max(q[0] for q in uv);ymin,ymax=min(q[1] for q in uv),max(q[1] for q in uv)
    def board(x,y,w,h,alt=False):
        if x+w<xmin or x>xmax or y+h<ymin or y>ymax:return
        pp=[world(q) for q in [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]]
        out.append(f'<polygon points="{coords(pp)}" fill="{fill}" fill-opacity="1" stroke="#64748b" stroke-opacity="{.49 if herring else .80}" stroke-width="{.55 if herring else .75}"/>')
    if herring:
        L=max(fw,fh)+gap;B=min(fw,fh)+gap
        # A true herringbone repeat: translations (B,B), (L,-L) and a
        # perpendicular pair. This works exactly for integral L/B modules.
        for m in range(math.floor((xmin-ymax)/(2*L))-2, math.ceil((xmax-ymin)/(2*L))+3):
            for k in range(math.floor((xmin+ymin)/(2*B))-2,math.ceil((xmax+ymax)/(2*B))+3):
                x=k*B+m*L;y=k*B-m*L
                board(x,y,L-gap,B-gap)
                board(x+L,y+B-L,B-gap,L-gap,True)
    elif not fl.get("roll"):
        pu,pv=fw+gap,fh+gap
        shift=float(fl.get("shift") or 0);off=float(fl.get("off") or 0)
        for j in range(math.floor(ymin/pv)-1,math.ceil(ymax/pv)+2):
            st=-mod_pos(shift*fw*j+off,pu)
            for i in range(math.floor((xmin-st)/pu)-1,math.ceil((xmax-st)/pu)+2):
                board(st+i*pu,j*pv,fw,fh)
    out.append('</g>')
    out.append(f'<polygon points="{P}" fill="none" stroke="#334155" stroke-width="1.6"/>')
    return "".join(out),org,u,v

def floor_start_svg(X,Y,org,u,v,label):
    x,y=X(org[0]),Y(org[1])
    out=[f'<circle cx="{x:.2f}" cy="{y:.2f}" r="3.1" fill="#b91c1c" stroke="white" stroke-width=".8"/>']
    for d in (u,v):
        x1,y1=x+21*d[0],y+21*d[1]
        xa,ya=x1-5*d[0]-2.5*d[1],y1-5*d[1]+2.5*d[0]
        xb,yb=x1-5*d[0]+2.5*d[1],y1-5*d[1]-2.5*d[0]
        out.append(f'<path d="M{x:.1f} {y:.1f} L{x1:.1f} {y1:.1f} M{xa:.1f} {ya:.1f} L{x1:.1f} {y1:.1f} L{xb:.1f} {yb:.1f}" fill="none" stroke="#b91c1c" stroke-width="1.25"/>')
    out.append(pill_text(x+13,y-8,label,fs=8,col="#b91c1c",weight="700"))
    return "".join(out)

def cut_register(walls):
    """Only cuts not adequately described by a rectangular label: thin strips,
    slivers and notches. Text identifies actual wall, size and local coordinates."""
    rows=[];seen=set()
    for w in walls:
        axis=w["start_ax"]+"–"+w["end_ax"]
        lays=[(lay,0,1,0,axis) for lay in w.get("tile_lays",[])]
        lays += [(f["lay"],f["base"],f["sign"],f["h"],f["label"]) for f in w.get("face_projections",[])]
        for lay,base,sign,h,owner in lays:
            for p in lay["pieces"]+lay.get("sliver_pieces",[]):
                if p["whole"] or (min(p["w"],p["h"])>=300 and p.get("rectangular",True)):continue
                key=(id(lay),p["id"])
                if key in seen:continue
                seen.add(key)
                b=p["b"]
                t=min(base+sign*b["t1"],base+sign*b["t2"])
                mark="! " if p.get("sliver") else ""
                rows.append(f'<tr><td>{esc(axis+" · "+owner if owner!=axis else axis)}</td><td>{esc(p["id"])}</td><td>{mark}{esc(surface_cut_label(p))}</td><td>{t:.0f}</td><td>{h+b["h1"]:.0f}</td></tr>')
    return rows

def tile_course_table(walls):
    rows=[];seen=set()
    for w in walls:
        axis=w["start_ax"]+"–"+w["end_ax"]
        for lay in w.get("tile_lays",[]):
            key=id(lay)
            if key in seen:continue
            seen.add(key)
            pcs=lay["pieces"]+lay.get("sliver_pieces",[])
            # Heights of courses in actual pieces, including cuts around openings.
            bands=sorted({(round(p["b"]["h1"],1),round(p["h"],1)) for p in pcs if p["h"]>=10})
            vals="; ".join(f'{a:g}:{b:g}' for a,b in bands)
            widths="; ".join(f'{x:g}' for x in sorted({round(p["w"],1) for p in pcs}))
            rows.append(f'<tr><td>{axis} · {esc(lay.get("mat_code",""))}</td><td>{esc(widths)}</td><td>{esc(vals)}</td></tr>')
    return '<table class="mini"><thead><tr><th>Стена</th><th>Ширины плит</th><th>Ряды h:высота</th></tr></thead><tbody>'+"".join(rows)+'</tbody></table>' if rows else ""

def render_tile_floor_svg(r, lay, W=350, H=290):
    """Draw actual tile grid from the same world origins used by takeoff, clipped to room."""
    pts=r["points"]; fl=r["floor"]
    x0,x1=min(p[0] for p in pts),max(p[0] for p in pts)
    y0,y1=min(p[1] for p in pts),max(p[1] for p in pts)
    scale=min((W-90)/max(x1-x0,1),(H-85)/max(y1-y0,1))
    X=lambda x: (W-(x1-x0)*scale)/2+(x-x0)*scale
    Y=lambda y: (H-(y1-y0)*scale)/2+(y-y0)*scale
    coords=lambda pp: " ".join(f"{X(a):.2f},{Y(b):.2f}" for a,b in pp)
    poly=coords(pts)
    out=[f'<defs><clipPath id="clipfloor{esc(r["id"])}"><polygon points="{poly}"/></clipPath></defs>',
         f'<polygon points="{poly}" fill="#f3f1ed" stroke="none"/>']
    a=math.radians(float(fl.get("ang") or 0)); u=(math.cos(a),math.sin(a)); v=(-math.sin(a),math.cos(a))
    fw,fh=lay["zw"],lay["zh"]; gap=lay["gap"]; pu,pv=fw+gap,fh+gap
    ox,oy=floor_origin(pts,fl)
    dot=lambda p,q:p[0]*q[0]+p[1]*q[1]
    ou,ov=dot((ox,oy),u),dot((ox,oy),v)
    us=[dot(p,u) for p in pts]; vs=[dot(p,v) for p in pts]
    shift=float(fl.get("shift") or 0); off=float(fl.get("off") or 0)
    out.append(f'<g clip-path="url(#clipfloor{esc(r["id"])})">')
    if str(fl.get("pattern") or "").lower() == "herringbone":
        out.append(f'<text x="{W/2}" y="{H/2}" text-anchor="middle" font-size="12">Ёлочка: схема не рассчитана</text>')
    else:
        for j in range(math.floor((min(vs)-ov)/pv)-1, math.ceil((max(vs)-ov)/pv)+1):
            vv=ov+j*pv; start=ou-mod_pos(shift*fw*j+off,pu)
            for i in range(math.floor((min(us)-start)/pu)-1, math.ceil((max(us)-start)/pu)+1):
                uu=start+i*pu
                world=[(a*u[0]+b*v[0],a*u[1]+b*v[1]) for a,b in [(uu,vv),(uu+fw,vv),(uu+fw,vv+fh),(uu,vv+fh)]]
                out.append(f'<polygon points="{coords(world)}" fill="{lay["col"]}" stroke="#64748b" stroke-width=".65"/>')
    out.append('</g>')
    out.append(floor_start_svg(X,Y,(ox,oy),u,v,"Старт"))
    out.append(f'<polygon points="{poly}" fill="none" stroke="#1f2937" stroke-width="2"/>')
    for it in r.get("items",[]):
        if it.get("type") in FURN_TYPES and it.get("x") is not None:
            out.append(f'<polygon points="{coords(box_corners(it))}" fill="#ffffff" fill-opacity=".08" stroke="#64748b" stroke-dasharray="3 2" stroke-width=".8"/>')
        if it.get("type") in OPENING_TYPES and it.get("wall") is not None:
            w=int(it["wall"])%len(pts); a0,b0=pts[w],pts[(w+1)%len(pts)]
            ll=math.hypot(b0[0]-a0[0],b0[1]-a0[1]) or 1
            q0=float(it.get("t") or 0);q1=q0+float(it.get("w") or 0)
            pp=[(a0[0]+(b0[0]-a0[0])*q/ll,a0[1]+(b0[1]-a0[1])*q/ll) for q in (q0,q1)]
            out.append(f'<polyline points="{coords(pp)}" fill="none" stroke="#fff" stroke-width="4"/><polyline points="{coords(pp)}" fill="none" stroke="#64748b" stroke-width=".7"/>')
    # Dimension wall edges without inventing cuts from sampled takeoff.
    center=visual_label_center(pts)
    chain_edges=[]
    for i,p in enumerate(pts):
        q=pts[(i+1)%len(pts)]
        if abs(p[1]-q[1])<3 and abs(p[0]-q[0])>500:chain_edges.append((True,math.dist(p,q),i))
        if abs(p[0]-q[0])<3 and abs(p[1]-q[1])>500:chain_edges.append((False,math.dist(p,q),i))
    chain_indices={max((e for e in chain_edges if e[0]==direction),default=(direction,0,-1))[2] for direction in (True,False)} if abs(math.sin(a))<.001 and math.cos(a)>.999 and str(fl.get("pattern") or "").lower()!="herringbone" else set()
    for i,p in enumerate(pts):
        q=pts[(i+1)%len(pts)]
        L=math.hypot(q[0]-p[0],q[1]-p[1])
        if L<450 or i in chain_indices:continue
        mx,my=(p[0]+q[0])/2,(p[1]+q[1])/2
        nx,ny=-(q[1]-p[1])/L,(q[0]-p[0])/L
        if not point_in_poly((mx+nx*20,my+ny*20),pts): nx,ny=-nx,-ny
        lx,ly=X(mx)-nx*12,Y(my)-ny*12
        out.append(pill_text(lx,ly+3,str(round(L)),fs=9,col="#374151",weight="500"))
    if abs(math.sin(a))<.001 and math.cos(a)>.999 and str(fl.get("pattern") or "").lower()!="herringbone":
        # At the longest upper/lower and side wall, indicate actual clipped tile lengths.
        horiz=[];vert=[]
        for i,p in enumerate(pts):
            q=pts[(i+1)%len(pts)]
            if abs(p[1]-q[1])<3 and abs(p[0]-q[0])>500:horiz.append((p,q))
            if abs(p[0]-q[0])<3 and abs(p[1]-q[1])>500:vert.append((p,q))
        for segs,is_h in ((horiz,True),(vert,False)):
            if not segs:continue
            pp,qq=max(segs,key=lambda t:math.dist(*t)); mx,my=(pp[0]+qq[0])/2,(pp[1]+qq[1])/2
            if is_h:
                inward=1 if point_in_poly((mx,my+8),pts) else -1
                row=math.floor((my+inward*8-ov)/pv)
                start=ou-mod_pos(shift*fw*row+off,pu)
                lo,hi=sorted([pp[0],qq[0]]);step,size=pu,fw
                axis=Y(my)-inward*20
                map_t=X
            else:
                inward=1 if point_in_poly((mx+8,my),pts) else -1
                lo,hi=sorted([pp[1],qq[1]]);start=ov;step,size=pv,fh
                axis=X(mx)-inward*20
                map_t=Y
            for ix in range(math.floor((lo-start)/step)-1,math.ceil((hi-start)/step)+1):
                aa=max(lo,start+ix*step);bb=min(hi,start+ix*step+size)
                if bb-aa<1:continue
                l1,l2=map_t(aa),map_t(bb);mid=(l1+l2)/2
                if is_h:
                    out.append(f'<path d="M {l1} {axis-3} V {axis+3} M {l1} {axis} H {l2} M {l2} {axis-3} V {axis+3}" stroke="#475569" stroke-width=".6" fill="none"/>')
                    if l2-l1>14:out.append(pill_text(mid,axis-4,str(round(bb-aa)),fs=7.6,col="#374151",weight="500"))
                else:
                    out.append(f'<path d="M {axis-3} {l1} H {axis+3} M {axis} {l1} V {l2} M {axis-3} {l2} H {axis+3}" stroke="#475569" stroke-width=".6" fill="none"/>')
                    if l2-l1>14:out.append(f'<text x="{axis-5}" y="{mid}" font-size="7.5" text-anchor="middle" transform="rotate(-90 {axis-5} {mid})" fill="#374151">{round(bb-aa)}</text>')
            if is_h:
                yy=axis-inward*14
                out.append(f'<path d="M {X(lo)} {yy-2} V {yy+2} M {X(lo)} {yy} H {X(hi)} M {X(hi)} {yy-2} V {yy+2}" stroke="#475569" stroke-width=".6" fill="none"/>')
                out.append(pill_text((X(lo)+X(hi))/2,yy-3,str(round(hi-lo)),fs=8.5,col="#374151",weight="600"))
            else:
                xx=axis-inward*15
                out.append(f'<path d="M {xx-2} {Y(lo)} H {xx+2} M {xx} {Y(lo)} V {Y(hi)} M {xx-2} {Y(hi)} H {xx+2}" stroke="#475569" stroke-width=".6" fill="none"/>')
                out.append(f'<text x="{xx-5}" y="{(Y(lo)+Y(hi))/2}" font-size="8.5" text-anchor="middle" transform="rotate(-90 {xx-5} {(Y(lo)+Y(hi))/2})" fill="#374151">{round(hi-lo)}</text>')
    # Tile module and exact saved setting; floor origin not drawn at fictional position.
    title=f'{lay.get("mat_code","")} · {fw:g}×{fh:g} · шов {gap:g} мм'
    out.append(f'<text x="{W/2}" y="12" font-size="10" text-anchor="middle" font-weight="700" fill="#111827">{esc(title)}</text>')
    # Net area is already displayed in the material table; leave dimension rails clear.
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="DejaVu Sans">{"".join(out)}</svg>'


def add_compact_electrical_schedule(el,add_pg):
    # A single point per original record, including distribution board and combined sockets.
    sws={e["id"]:e for e in el["switches"]}
    records=sorted(el["pts_by_id"].values(),key=lambda x:(x["room"],x["mw_idx"] if x["mw_idx"] is not None else -1,x["t_merged"] or 0))
    def row(e):
        a=e.get("anchor") or {}
        sw=sws.get(e["id"])
        key=compact_switch_keys(sw) if sw else NAME_RU.get(e["type"],e["type"])
        t=round(e["t_merged"]) if e["t_merged"] is not None else "—"
        return (f'<tr><td><b>{esc(e["mark"])}</b></td><td>{esc(e["room"])}</td>'
                f'<td>{esc(e["axis_pair"] or "—")} / {t}</td><td>{esc(a.get("label") or "—")}</td>'
                f'<td>{e["h"] if e["h"] is not None else "—"}</td><td>{esc(e["frame_spec"])}</td><td>{esc(key)}</td><td>{esc(e["purp"])}</td></tr>')
    batches=[]; batch=[]; budget=0
    for e in records:
        # Long captions or key mappings require extra rows. Keep readable font and avoid pagination drift.
        cost=max(1,math.ceil(len(e.get("purp") or "")/54),math.ceil(len(compact_switch_keys(sws[e["id"]]))/68) if e["id"] in sws else 1)
        if batch and budget+cost>39:
            batches.append(batch);batch=[];budget=0
        batch.append(e);budget+=cost
    if batch:batches.append(batch)
    i=0
    for page,ch in enumerate(batches,1):
        add_pg(f"ЭО-СП.{page}","Ведомость электроточек",f"Позиции {i+1}–{i+len(ch)} из {len(records)}","a3l",
               '<table class="compactpoints"><thead><tr><th>Марка</th><th>Помещение</th><th>Оси / t, мм</th><th>Привязка</th><th>h, мм</th><th>Рамка</th><th>Механизмы / клавиши</th><th>Назначение</th></tr></thead><tbody>'
               +"".join(row(e) for e in ch)+'</tbody></table>',
               "t — от первого угла стены по направлению осей. h — от чистого пола до центра блока. Шаг 71 мм — типовой; уточнить по выбранной серии. (п) — флаг проходной клавиши в проекте.")
        i+=len(ch)


def bath_niche_section_svg(niche,height,W=340,H=112):
    nw=float(niche.get("width") or 0);nh=float(niche.get("height") or 0);nd=float(niche.get("depth") or 0)
    if min(nw,nh,nd)<=0:return ""
    # Scale the short depth/height detail, break the upper part of the screen
    # rather than making 80 mm feature unreadably small.
    s=min(36/max(nd,1),44/max(nh,1))
    x=139;y=82; xr=x+nd*s;yt=y-nh*s
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="DejaVu Sans">'
       f'<text x="170" y="12" font-size="9" font-weight="700" text-anchor="middle" fill="#1e293b">Разрез экрана · ниша для ног</text>'
       f'<path d="M{x} 24 V{yt} H{xr} V{y}" stroke="#0f766e" stroke-width="2.5" fill="none"/>'
       f'<path d="M{x} 24 H{x+7} V{yt-6} H{xr+6} V{y} H{xr} V{yt} H{x} Z" fill="#d6d3d1" stroke="#64748b" stroke-width=".5"/>'
       f'<path d="M{x-20} {y} H{xr+30}" stroke="#334155" stroke-width="1.1"/>'
       f'<path d="M{x} {y+5} V{y+14} M{xr} {y+5} V{y+14} M{x} {y+10} H{xr}" stroke="#1d4ed8" stroke-width=".8" fill="none"/>'
       f'<text x="{(x+xr)/2}" y="{y+22}" text-anchor="middle" font-size="8" fill="#1d4ed8">{nd:g}</text>'
       f'<path d="M{xr+12} {yt} V{y} M{xr+9} {yt} H{xr+16} M{xr+9} {y} H{xr+16}" stroke="#1d4ed8" stroke-width=".8" fill="none"/>'
       f'<text x="{xr+20}" y="{(yt+y)/2+3}" font-size="8" fill="#1d4ed8">{nh:g}</text>'
       f'<text x="8" y="28" font-size="7" fill="#475569">Экран: h={height:g},</text><text x="8" y="39" font-size="7" fill="#475569">ширина ниши {nw:g}</text>'
       f'<text x="8" y="50" font-size="7" fill="#475569">Размеры в мм</text></svg>')

def add_compact_room_pages(rooms,room_wall_data,room_box_nodes,room_floor_lays,nested,tile_groups,el,add_pg):
    # One overview of installed floor materials, without a fictitious pattern for unsupported flooring.
    floors=[r for r in rooms if r.get("floor")]
    if floors:
        palette=["#eee7db","#e0e7e9","#e9ddd3","#e6ebda","#dddde4"]
        keys=list(dict.fromkeys(r["floor"].get("name") or r["floor"].get("kind") or "Не задано" for r in floors))
        colors={k:palette[i%len(palette)] for i,k in enumerate(keys)}
        def floor_ov(tx,ty,s):
            out=[];starts=[]
            for ri,r in enumerate(floors,1):
                k=r["floor"].get("name") or r["floor"].get("kind") or "Не задано"
                svg,org,u,v=floor_pattern_svg(r,tx,ty,s,colors[k],f"floorov{ri}")
                out.append(svg)
                cx,cy=visual_label_center(r["points"])
                out.append(pill_text(tx(cx),ty(cy),f'{keys.index(k)+1} · {poly_area(r["points"])/1e6:.2f} м²',fs=10))
                starts.append(floor_start_svg(tx,ty,org,u,v,f"С{ri}"))
            return "".join(out+starts)
        rows=[]
        for i,k in enumerate(keys,1):
            rs=[r for r in floors if (r["floor"].get("name") or r["floor"].get("kind") or "Не задано")==k]
            rows.append(f'<tr><td style="background:{colors[k]}">{i}</td><td>{esc(k)}</td><td>{sum(poly_area(r["points"]) for r in rs)/1e6:.2f}</td></tr>')
        origins=[]
        for i,r in enumerate(floors,1):
            fl=r["floor"];org=floor_origin(r["points"],fl)
            x0=min(q[0] for q in r["points"]);y0=min(q[1] for q in r["points"])
            pat="ёлочка (±45°)" if str(fl.get("pattern") or "").lower()=="herringbone" else "прямая / смещение"
            origins.append(f'<tr><td><b>С{i}</b></td><td>{esc(r["name"])}<br>{esc(pat)} · {float(fl.get("w") or 600):g}×{float(fl.get("h") or 600):g}<br>ΔX {org[0]-x0:.0f}; ΔY {org[1]-y0:.0f}</td></tr>')
        leg='<h3>Точки начала раскладки</h3><table class="mini"><tbody>'+"".join(origins)+'</tbody></table><p>ΔX вправо, ΔY вниз от верхнего левого угла габарита каждого помещения. Красные стрелки — оси рисунка.</p><p>Ёлочка: визуальная схема по заданным формату, углу и старту, не карта раскроя.</p>'
        add_pg("АР-П","План напольных покрытий","Рисунок, направление и точки начала укладки","a3l",
               f'<div class="planlay"><div class="planmain">{render_plan_svg(rooms,overlay_fn=floor_ov,show_room_labels=False)}</div><div class="planside"><table><thead><tr><th>№</th><th>Материал</th><th>м²</th></tr></thead><tbody>{"".join(rows)}</tbody></table>{leg}</div></div>',
               "Площади без запаса. Схема ёлочки по настройкам проекта; направление утверждается до укладки. Детальная раскладка керамогранита — на листах помещения.")
    for ri,r in enumerate(rooms,1):
        if r["id"] not in room_wall_data:continue
        merged,walls=room_wall_data[r["id"]]; nodes=room_box_nodes.get(r["id"],[]); floor=room_floor_lays.get(r["id"])
        tile=bool(nodes or floor or any(w["tile_lays"] for w in walls))
        # Wall rows limited by actual wall length; very long runs retain continuation sheets.
        limit=12000 if tile else 15500
        strips=[]; run=[]; length=0
        for w in walls:
            if run and length+w["len"]>limit:
                strips.append(run);run=[];length=0
            run.append(w);length+=w["len"]
        if run:strips.append(run)
        active=[w["k"] for w in walls]
        if tile:
            material_lays=[lay for w in walls for lay in w["tile_lays"]]+[n[3] for n in nodes]+([floor] if floor else [])
            summary={}
            for lay in material_lays:
                k=lay.get("material_key")
                q=summary.setdefault(k,{"lay":lay,"area":0});q["area"]+=lay["area"]
            mats=[]
            for k,q in summary.items():
                l=q["lay"]
                mats.append(f'<tr><td><b>{esc(l.get("mat_code",""))}</b></td><td>{esc(l["name"])}<br>{l["zw"]:g}×{l["zh"]:g} · шов {l["gap"]:g}</td><td>{q["area"]/1e6:.2f}</td><td>{nested.get(k,{}).get("purch_opt","—")}</td></tr>')
            mat_table='<table class="mini"><thead><tr><th>Код</th><th>Формат / шов, мм</th><th>м² *</th><th>шт. **</th></tr></thead><tbody>'+"".join(mats)+'</tbody></table>'
            phase=[l["phase_proposal"] for l in material_lays if l.get("phase_proposal")]
            phase_note=""
            if phase:
                # One concise line per distinct change, with all surfaces named.
                grouped_phase={}
                for v in phase:
                    k=(v["axis"],v["old"],v["new"])
                    grouped_phase.setdefault(k,[]).append(v["surface"].split(" · ",1)[-1])
                phase_note='<p class="shortwarn"><b>Вариант раскладки, не утверждён:</b> '+esc("; ".join(", ".join(names)+f" · {k[0]} {k[1]:g} → {k[2]:g} мм" for k,names in grouped_phase.items()))+'</p>'
            anchors=[l["anchor_note"] for l in material_lays if l.get("anchor_note")]
            if anchors:
                atext=[]
                for a in anchors:
                    side="справа" if a["side"]=="right" else "слева"
                    msg=f'{a["surface"].split(" · ",1)[-1]}: целый модуль от короба {side}'
                    if a["balanced"]:msg+=", подрезки уравнены"
                    if a["remaining_slivers"]:msg+=f', осталось микро-подрезок: {a["remaining_slivers"]}'
                    atext.append(msg)
                anchor_text='<b>Опорная грань:</b> '+esc("; ".join(atext))
                if phase_note:
                    phase_note=phase_note.replace('<p class="shortwarn">','<p class="shortwarn">'+anchor_text+'; ',1)
                else:
                    phase_note='<p class="shortwarn">'+anchor_text+'</p>' 
            important=[n for n in nodes if "Фасад" in n[0] or ("Экран ванны" in n[0] and "Фронт" in n[0])]
            main_nodes=important[:2]; rest=[n for n in nodes if n not in main_nodes]
            for i,strip in enumerate(strips):
                active=[w["k"] for w in strip]
                drawing=render_diafilm_strip_svg(r,merged,strip,1200,365,compact=True)
                if i==0:
                    mini=render_mini_plan_svg(r,merged,active,320,250)
                    floor_html=render_tile_floor_svg(r,floor,340,270) if floor else ""
                    for it in r.get("items",[]):
                        bs=it.get("bathScreen297") or {};ni=bs.get("niche") or {}
                        if ni.get("enabled") and all(float(ni.get(k) or 0)>0 for k in ("width","height","depth")):
                            floor_html+=bath_niche_section_svg(ni,float(bs.get("height") or it.get("h") or 600))
                    nhtml="".join(render_detail_node_svg(n[0],n[1],n[2],n[3],"",300,190,compact=True) for n in main_nodes)
                    screen_alert = any((it.get("bathScreen297") or {}).get("niche",{}).get("enabled") and not all(float((it.get("bathScreen297") or {}).get("niche",{}).get(k) or 0)>0 for k in ("width","height","depth")) for it in r.get("items",[]))
                    if screen_alert:
                        nhtml += '<p class="shortwarn">Ниша экрана: не заданы высота/глубина.</p>'
                    bottom=f'<div class="tilebottom"><div><h3>Ориентация стен</h3>{mini}<h3>Материалы</h3>{mat_table}</div><div><h3>Раскладка пола</h3>{floor_html or "<p>Не задана.</p>"}</div><div><h3>Основные узлы</h3>{nhtml or "<p>Отдельные узлы не заданы.</p>"}</div></div>'
                else:
                    bottom=f'<div class="tilecont">{render_mini_plan_svg(r,merged,active,320,250)}{mat_table}</div>'
                add_pg(f"ПЛ-{ri}.{i+1}",f"Раскладка плитки · {r['name']}","Развёртка, привязки и узлы","a3l",
                       f'{phase_note}<div class="compactstrip">{drawing}</div>{bottom}',"У точки: марка / высота центра от чистого пола. Синие размерные линии — от ближайшего угла; пунктир — до центра электроточки; серый ряд — ширины плит верхнего ряда; мелкие размеры в таблице. Высоты рядов и подрезки — в узлах. Размеры в мм. * Площадь зон. ** Закупка по проекту, см. ПЛ-З.")
            cuts=cut_register(walls)
            def cut_table(group):
                split=(len(group)+1)//2
                def tab(seq):
                    return '<table class="mini"><thead><tr><th>Стена / грань</th><th>Деталь</th><th>Размер, мм</th><th>t</th><th>h</th></tr></thead><tbody>'+"".join(seq)+'</tbody></table>'
                return '<h3>Узкие подрезки и вырезы</h3><div class="grid2">'+tab(group[:split])+tab(group[split:])+'</div><p>t — от начальной оси стены до левой границы; h — от чистого пола до нижней границы. ! — менее 10 мм, исключено из закупки. Размер выреза не равен размеру заготовки. В таблице рядов h — отметка низа плитки.</p>'
            # Identical surfaces share one drawing with an explicit name list and count.
            def signature(n):
                lay=n[3]
                return (round(n[1],3),round(n[2],3),lay.get("material_key"),lay["gap"],
                    tuple((tuple(tuple(round(q[k],3) for k in ("t1","h1","t2","h2")) for q in p["parts"]),tuple(p["miter_sides"])) for p in lay["pieces"]))
            groups={}
            for n in rest:
                groups.setdefault(signature(n),[]).append(n)
            grouped=[]
            for g in groups.values():
                n=g[0]
                if len(g)>1:
                    label="; ".join(x[0] for x in g)
                    # Compact combined labels for equal shelves and niche top/bottom.
                    if all(x[0].startswith(("Ниша · ","Полка ")) for x in g):
                        label=f"Одинаковые грани · {len(g)} шт."
                    grouped.append((label,n[1],n[2],n[3],n[4],"; ".join(x[0] for x in g),len(g)))
                else:
                    grouped.append((*n,"",1))
            rest=grouped
            # Reuse the vacant bottom of up to two rows of node drawings (A3).
            embed_cuts=bool(cuts and 0<len(rest)<=8 and len(cuts)<=34)
            for j in range(0,len(rest),12):
                ch=rest[j:j+12]
                cards="".join(f'<div class="nodecompact">{render_detail_node_svg(n[0],n[1],n[2],n[3],"",300,205,compact=True)}'+(f'<p class="nodecount"><b>{n[6]} одинаковых граней:</b> {esc(n[5])}</p>' if n[6]>1 else "")+'</div>' for n in ch)
                register=(('<h3>Размеры плит по стенам</h3>'+tile_course_table(walls)) if j==0 else "")+(cut_table(cuts) if embed_cuts and j==0 else "")
                title="Узлы, ниши и подрезки" if register else "Примыкания, ниши и полки"
                add_pg(f"ПЛ-{ri}.У{j//12+1}",f"{title} · {r['name']}","Детали облицовки","a3l",f'<div class="nodegrid">{cards}</div>{register}',"Красно-малиновая линия — запил 45°. Размеры чистовой облицовки в мм.")
            if cuts and not embed_cuts:
                for j in range(0,len(cuts),46):
                    add_pg(f"ПЛ-{ri}.П{j//46+1}",f"Узкие подрезки плитки · {r['name']}","Размеры и места установки","a3l",cut_table(cuts[j:j+46]),"Размеры чистовой облицовки — в мм.")
        else:
            for i in range(0,len(strips),2):
                run=strips[i:i+2]
                active=[w["k"] for strip in run for w in strip]
                mini=render_mini_plan_svg(r,merged,active,300,245)
                ce=r.get("dropC") or r.get("ceiling")
                info=f'<h3>Отделка</h3><p>Потолок: {ce:g} мм<br>Пол: {esc((r.get("floor") or {}).get("name") or "не задан")}</p>'
                draw="".join(f'<div class="compactstrip">{render_diafilm_strip_svg(r,merged,strip,960,430 if len(run)==1 else 300,compact=True)}</div>' for strip in run)
                add_pg(f"АР-Р{ri}.{i//2+1}",f"Развёртки стен · {r['name']}","Привязки оборудования и отделка","a3l",
                       f'<div class="diaflay"><div class="diafleft">{mini}{info}</div><div class="diafright">{draw}</div></div>',
                       "У точки: марка / высота центра от чистого пола, мм. Синяя размерная линия внизу — от ближайшего угла; пунктир — до центра точки. Марка рядом с размером связывает его с точкой. Состав рамок — в ведомости электроточек.")


def generate_universal_pdf(json_path, pdf_out_path, include_cutting_appendix=False, strict_mounting_gate=False, compact=True, optimize_cuts=False):
    proj = json.load(open(json_path, encoding="utf-8"))
    rooms = [r for r in (proj.get("rooms") or []) if len(r.get("points") or []) >= 3 and not r.get("common") and not COMMON_RE.match(str(r.get("name") or ""))]
    if not rooms: raise ValueError("No valid rooms in project JSON")

    merged_by_room = {r["id"]: build_merged_wall_room(r) for r in rooms}
    el = analyze_electrical(rooms, merged_by_room)

    if strict_mounting_gate and el["blocking_errors"]:
        raise RuntimeError(f"BLOCKED: {len(el['blocking_errors'])} electrical mounting errors: {el['blocking_errors'][:3]}")

    tile_groups, all_miter_details, all_micro_slivers = {}, [], []
    room_tile_areas, room_wall_data, room_box_nodes, room_floor_lays = {}, {}, {}, {}
    occluded_total_m2 = 0.0
    grout_by_color = {}

    for r in rooms:
        merged = merged_by_room[r["id"]]
        if not merged: continue
        ceil = float(r.get("ceiling") or 2700)
        pts = merged["points"]; wcnt = len(pts)
        boxes = [it for it in (r.get("items") or []) if it.get("type") == "gkbox"]

        z_by_k = {}
        for z in (r.get("tiles") or []):
            e = min(len(r["points"])-1, max(0, int(z.get("wall") or 0)))
            k = merged["side"][e]; off = merged["off"][e]
            nz = dict(z, wall=k, t1=float(z.get("t1") or 0)+off, t2=float(z.get("t2") or 0)+off)
            z_by_k.setdefault(k, []).append(nz)

        room_wops = collect_wall_openings_with_adjacent(r, merged, rooms)
        wall_entries = []
        for k in range(wcnt):
            L = merged["mlens"][k]
            openings = [dict(rect(op["t1"], op["h1"], op["t2"], op["h2"]), type=op["type"]) for op in room_wops[k]]
            cuts = [rect(op["t1"], op["h1"], op["t2"], op["h2"]) for op in room_wops[k]]
            sils, elecs = [], []
            box_contacts=[]
            for it in (r.get("items") or []):
                if it["id"] in el["pts_by_id"]:
                    rec = el["pts_by_id"][it["id"]]
                    if rec["mw_idx"] == k:
                        elecs.append({"t": rec["t_merged"], "h": rec["h"], "type": rec["type"], "mark": rec["mark"]})
                elif it.get("type") in ("bath", "basin", "inst", "washcol", "sink", "hob", "bed2", "sofa", "wardrobe", "tv"):
                    if it.get("type") == "tv" and not is_tv_furniture(it): continue
                    pr = furn_projection_on_wall(pts, it, k)
                    if pr:
                        mnt = float(it.get("mount") or 0); fh = float(it.get("h") or 800)
                        sils.append({"t1": pr[0], "t2": pr[1], "h1": mnt, "h2": min(ceil, mnt+fh), "label": NAME_RU.get(it["type"], it["type"]), "item_id":it["id"], "stroke": "#0284c7" if it["type"] in PLUMB_TYPES else "#64748b"})
            for bx in boxes:
                mnt = max(0.0, float(bx.get("mount") or 0)); top = min(ceil, mnt + float(bx.get("h") or ceil))
                for c in box_contact(pts, bx, k):
                    if c["hi"] > c["lo"] and top > mnt:
                        contact=rect(c["lo"], mnt, c["hi"], top)
                        cuts.append(contact)
                        box_contacts.append(contact)
                        sils.append({"t1": c["lo"], "t2": c["hi"], "h1": mnt, "h2": top, "label": "Короб ГКЛ", "item_id":bx["id"], "stroke": "#d97706", "fill": "#fef3c7"})

            tile_lays = []
            w_zones = z_by_k.get(k) or []
            ordered = sorted([(z.get("layerPriority296", i), i, z, rect(z["t1"], z["h1"], z["t2"], z["h2"])) for i, z in enumerate(w_zones)], key=lambda x: (x[0], x[1]))
            for i, (_, _, z, zr) in enumerate(ordered):
                uc = [ordered[j][3] for j in range(i+1, len(ordered)) if ordered[j][2].get("layerMode296") != "physical_multilayer" and rhit(zr, ordered[j][3])]
                bv = sub_rects([zr], cuts); eff = sub_rects(bv, uc)
                occluded_total_m2 += max(0.0, sum(rarea(q) for q in bv) - sum(rarea(q) for q in eff)) / 1e6
                if not eff: continue
                ax_pair = f"{ax_let(k)}{ax_let((k+1)%wcnt)}"
                lay = layout_surface_clean(z, eff, f"С{ax_pair}", f"{r['name']} · Стена {ax_let(k)}–{ax_let((k+1)%wcnt)}")
                if optimize_cuts:
                    lay=propose_wall_phase(z,eff,f"С{ax_pair}",f"{r['name']} · Стена {ax_let(k)}–{ax_let((k+1)%wcnt)}",lay,box_contacts)
                tile_lays.append(lay)
                all_micro_slivers.extend(lay["micro_slivers"])
                room_tile_areas[r["name"]] = room_tile_areas.get(r["name"], 0.0) + lay["area"]/1e6
                g_key = GCOL_RU.get(lay["gcol"], lay["gcol"])
                grout_by_color[g_key] = grout_by_color.get(g_key, 0.0) + (((lay["zw"]+lay["zh"])/(lay["zw"]*lay["zh"]))*lay["gap"]*lay["thick"]*1.6*lay["area"]/1e6)
                mkey = tile_material_group_key(lay, z)
                lay["material_key"] = mkey
                grp = tile_groups.setdefault(mkey, {"name": lay["name"], "article": z.get("article") or z.get("sku") or "", "sw": max(lay["zw"], lay["zh"]), "sh": min(lay["zw"], lay["zh"]), "brand": lay["brand"], "reserve": float(z.get("reserve")) if z.get("reserve") is not None else 7.0, "pcs": [], "where": set(), "rooms": set()})
                grp["pcs"].extend(lay["pieces"]); grp["where"].add("Стены"); grp["rooms"].add(r["name"])

            wall_entries.append({"k": k, "start_ax": ax_let(k), "end_ax": ax_let((k+1)%wcnt), "len": L, "openings": openings, "silhouettes": sils, "elec_pts": elecs, "tile_lays": tile_lays})
        room_wall_data[r["id"]] = (merged, wall_entries)

        bx_nodes = []
        for b_idx, bx in enumerate(boxes, 1):
            bw, bh, bd = float(bx.get("w") or 600), float(bx.get("h") or ceil), float(bx.get("d") or 250)
            nw, nh = min(bw-2, float(bx.get("gknw") or 500)), min(bh-2, float(bx.get("gknh") or 400))
            nb = max(0.0, min(bh-nh, float(bx.get("gknb") if bx.get("gknb") is not None else 900)))
            nd = max(10.0, min(bd-1, float(bx.get("gknd") or bd-36)))
            nx = float(bx["gknx295"]) if bx.get("gknx295") is not None else (bw-nw)/2.0
            hide = set()
            for wi in range(len(r["points"])):
                for c in box_contact(r["points"], bx, wi):
                    if c["hi"] - c["lo"] >= c["span"] - 12: hide.add(["back", "right", "front", "left"][c["k"]])
            if float(bx.get("mount") or 0) + bh >= ceil - 1: hide.add("top")
            if float(bx.get("mount") or 0) <= 1: hide.add("bottom")
            inh = next((z for z in (r.get("tiles") or []) if z.get("col")), (r.get("tiles") or [None])[0])
            ov = (bx.get("finish288") or {}).get("faces") or {}
            n_rect = rect(nx, nb, nx+nw, nb+nh) if bx.get("gkn") else None
            sh_list = sorted([s for s in (bx.get("gkShelves293") or []) if s.get("material") == "gkl"], key=lambda x: float(x.get("y") or 0))
            sh_cuts_back = [rect(0, float(s["y"]), nw, float(s["y"])+float(s["thick"])) for s in sh_list]
            sh_cuts_side = [rect(0, float(s["y"]), float(s["depth"]), float(s["y"])+float(s["thick"])) for s in sh_list]
            cand_faces = [
                ("front", f"Короб {b_idx} · Фасад", bw, bh, [n_rect] if n_rect else [], n_rect, "М 1:20"),
                ("left", f"Короб {b_idx} · Левая", bd, bh, [], None, "М 1:20"),
                ("right", f"Короб {b_idx} · Правая", bd, bh, [], None, "М 1:20"),
            ]
            if bx.get("gkn"):
                cand_faces.extend([
                    ("nback", "Ниша · задняя", nw, nh, sh_cuts_back, None, "М 1:10"),
                    ("nleft", "Ниша · левая", nd, nh, sh_cuts_side, None, "М 1:10"),
                    ("nright", "Ниша · правая", nd, nh, sh_cuts_side, None, "М 1:10"),
                    ("ntop", "Ниша · верх", nw, nd, [], None, "М 1:10"),
                    ("nbot", "Ниша · дно", nw, nd, [], None, "М 1:10"),
                ])
                for si, sh in enumerate(sh_list, 1):
                    cand_faces.extend([
                        (f"s{si}t", f"Полка {si} · верх", nw, float(sh["depth"]), [], None, "М 1:10"),
                        (f"s{si}b", f"Полка {si} · низ", nw, float(sh["depth"]), [], None, "М 1:10"),
                        (f"s{si}f", f"Полка {si} · торец", nw, float(sh["thick"]), [], None, "М 1:5"),
                    ])
            for fid, fnm, fw, fh, fcuts, fnr, fscl in cand_faces:
                if fid in hide: continue
                mat = ov.get(fid, inh)
                if not mat: continue
                z = dict(mat, t1=0, t2=fw, h1=0, h2=fh)
                eff = sub_rects([rect(0, 0, fw, fh)], fcuts)
                lay = layout_surface_clean(z, eff, f"К{b_idx}-{fid[:3].upper()}", f"{r['name']} · {fnm}", is_box=True, face_id=fid, niche_rect=fnr)
                if optimize_cuts and fid in ("nback","nleft","nright"):
                    lay=propose_niche_phase(z,eff,f"К{b_idx}-{fid[:3].upper()}",f"{r['name']} · {fnm}",lay,sh_list,is_box=True,face_id=fid,niche_rect=fnr)
                all_micro_slivers.extend(lay["micro_slivers"])
                all_miter_details.extend(lay["miter_details"])
                bx_nodes.append((fnm, fw, fh, lay, fscl))
                mount=float(bx.get("mount") or 0)
                if fid in ("front","left","right"):
                    add_face_projection(wall_entries,pts,bx,fid,lay,fnm,h_offset=mount)
                elif fid=="nback":
                    add_face_projection(wall_entries,pts,bx,"front",lay,fnm,h_offset=mount+nb,t_offset=nx)
                elif re.fullmatch(r"s\d+f",fid):
                    sh=sh_list[int(fid[1:-1])-1]
                    add_face_projection(wall_entries,pts,bx,"front",lay,fnm,h_offset=mount+nb+float(sh["y"]),t_offset=nx)
                room_tile_areas[r["name"]] = room_tile_areas.get(r["name"], 0.0) + lay["area"]/1e6
                g_key = GCOL_RU.get(lay["gcol"], lay["gcol"])
                grout_by_color[g_key] = grout_by_color.get(g_key, 0.0) + (((lay["zw"]+lay["zh"])/(lay["zw"]*lay["zh"]))*lay["gap"]*lay["thick"]*1.6*lay["area"]/1e6)
                mkey = tile_material_group_key(lay, z)
                lay["material_key"] = mkey
                grp = tile_groups.setdefault(mkey, {"name": lay["name"], "article": z.get("article") or z.get("sku") or "", "sw": max(lay["zw"], lay["zh"]), "sh": min(lay["zw"], lay["zh"]), "brand": lay["brand"], "reserve": float(z.get("reserve")) if z.get("reserve") is not None else 7.0, "pcs": [], "where": set(), "rooms": set()})
                grp["pcs"].extend(lay["pieces"]); grp["where"].add("Короба и ниши"); grp["rooms"].add(r["name"])

        # Bath Screen (Экран ванны из керамогранита): none / factory (excluded) / tiled (included in joint nesting!)
        for bath_idx, b_it in enumerate([x for x in (r.get("items") or []) if x.get("type") == "bath"], 1):
            bs = b_it.get("bathScreen297") or b_it.get("bathScreen296") or b_it.get("screen296")
            if not bs: continue
            is_v297 = "bathScreen297" in b_it
            if is_v297:
                if not bs.get("enabled"): continue
                bs_type = "tiled"
            else:
                bs_type = bs.get("type") or "none"
                if bs_type != "tiled":
                    continue  # factory or none MUST NEVER be included in tile takeoff!
            bw_b = float(b_it.get("w") or 1700)
            bd_b = float(b_it.get("d") or 750)
            bh_b = float(bs.get("height") or b_it.get("h") or 600)
            recess = float(bs.get("recess") or 25)
            sides = bs.get("sides") or ["front"]
            tk = bs.get("toeKick")
            tk_rect = rect(float(tk.get("start") or 0), 0.0, float(tk.get("end") or bw_b), float(tk.get("height") or 100)) if (tk and tk.get("enabled", True)) else None
            niche = bs.get("niche") or {}
            niche_rect=None
            if is_v297 and niche.get("enabled") and all(float(niche.get(k) or 0)>0 for k in ("width","height","depth")):
                nx=max(0.,min(bw_b,float(niche.get("x") or 0)))
                nw=min(bw_b-nx,float(niche["width"]))
                nh=min(bh_b,float(niche["height"]))
                nd=float(niche["depth"])
                if nw>0 and nh>0 and nd>0:niche_rect=rect(nx,0,nx+nw,nh)
            ht = bs.get("hatch")
            ht_enabled = bool(ht and ht.get("enabled", True))
            inh_b = bs.get("material")
            source = str(bs.get("source") or "")
            if not inh_b and source == "floor":
                inh_b = r.get("floor")
            elif not inh_b and source.startswith("wall:"):
                sid = source.split(":", 1)[1]
                for ti, tile in enumerate(r.get("tiles") or []):
                    if str(tile.get("id") or ti) == sid:
                        inh_b = tile
                        break
            elif not inh_b and source.startswith("box:"):
                bits = source.split(":")
                box_id = bits[1] if len(bits) > 1 else ""
                face_id = bits[2] if len(bits) > 2 else "front"
                bx_src = next((q for q in (r.get("items") or []) if q.get("type") == "gkbox" and str(q.get("id")) == box_id), None)
                inh_b = (((bx_src or {}).get("finish288") or {}).get("faces") or {}).get(face_id) if bx_src else None
            if not inh_b:
                inh_b = next((z for z in (r.get("tiles") or []) if z.get("col")), (r.get("tiles") or [None])[0])
            if not inh_b: continue
            bs_faces = []
            if "front" in sides:
                bs_faces.append(("front", f"Экран ванны {bath_idx} · Фронт", bw_b, bh_b, [tk_rect] if tk_rect else [], "М 1:10"))
            if "left" in sides:
                bs_faces.append(("left", f"Экран ванны {bath_idx} · Левый торец", max(100.0, bd_b - recess), bh_b, [], "М 1:10"))
            if "right" in sides:
                bs_faces.append(("right", f"Экран ванны {bath_idx} · Правый торец", max(100.0, bd_b - recess), bh_b, [], "М 1:10"))
            # Tiled recess: back and underside; side returns only where there
            # is actually a face inside the screen footprint. No duplicate floor.
            if niche_rect and niche.get("tiled") and "front" in sides:
                nx,nw,nh,nd=niche_rect["t1"],niche_rect["t2"]-niche_rect["t1"],niche_rect["h2"],float(niche["depth"])
                bs_faces.extend([
                    ("niche_back",f"Экран ванны {bath_idx} · Ниша · задняя",nw,nh,[],"М 1:10"),
                    ("niche_top",f"Экран ванны {bath_idx} · Ниша · верх",nw,nd,[],"М 1:10"),
                ])
                if nx>0.5:bs_faces.append(("niche_left",f"Экран ванны {bath_idx} · Ниша · левая",nd,nh,[],"М 1:10"))
                if nx+nw<bw_b-.5:bs_faces.append(("niche_right",f"Экран ванны {bath_idx} · Ниша · правая",nd,nh,[],"М 1:10"))
            for fid, fnm, fw, fh, fcuts, fscl in bs_faces:
                cuts_f = list(fcuts)
                if niche_rect and fid == "front": cuts_f.append(niche_rect)
                ht_box = None
                if ht_enabled and (ht.get("face") or "front") == fid:
                    hx0, hy0, hw0, hh0 = float(ht.get("x") or 100), float(ht.get("y") or 120), float(ht.get("w") or ht.get("width") or 400), float(ht.get("h") or ht.get("height") or 400)
                    ht_box = rect(hx0, hy0, hx0+hw0, hy0+hh0)
                    if ht.get("tiled") is False:
                        cuts_f.append(ht_box)
                z_bs = dict(inh_b, t1=0, t2=fw, h1=0, h2=fh, cornerTreatment296="miter_45" if len(sides) > 1 else "none")
                if is_v297:
                    z_bs.update({
                        "w": float(bs.get("w") or inh_b.get("w") or 300),
                        "h": float(bs.get("h") or inh_b.get("h") or 300),
                        "gap": float(bs.get("gap") if bs.get("gap") is not None else inh_b.get("gap") or 2),
                        "dir": bs.get("dir") or inh_b.get("dir") or "h",
                        "off": float(bs.get("gridX291") if bs.get("gridX291") is not None else bs.get("off") or 0),
                        "offY291": float(bs.get("gridY291") if bs.get("gridY291") is not None else bs.get("offY291") or 0),
                        "col": bs.get("col") or inh_b.get("col") or inh_b.get("colorHex"),
                        "gcol": bs.get("gcol") or inh_b.get("gcol"),
                    })
                if fid.startswith("niche_") and niche_rect and fid in ("niche_back","niche_top"):
                    z_bs["off"]=float(z_bs.get("off") or 0)-niche_rect["t1"]
                    z_bs["offY291"]=0.
                eff = sub_rects([rect(0, 0, fw, fh)], cuts_f)
                lay = layout_surface_clean(z_bs, eff, f"ЭВ{bath_idx}-{fid.upper()}", f"{r['name']} · {fnm}", is_box=(len(sides) > 1), face_id=fid)
                if ht_box:
                    lay["hatch_rect"] = ht_box
                if tk_rect and fid == "front":
                    lay["toekick_rect"] = tk_rect
                if niche_rect and fid=="front":
                    lay["niche_rect"]=niche_rect
                    lay["niche_depth"]=float(niche["depth"])
                all_micro_slivers.extend(lay["micro_slivers"])
                all_miter_details.extend(lay["miter_details"])
                bx_nodes.append((fnm, fw, fh, lay, fscl))
                if fid in ("front","left","right"):
                    add_face_projection(wall_entries,pts,b_it,fid,lay,fnm,bath=True,h_offset=float(b_it.get("mount") or 0))
                elif fid=="niche_back" and niche_rect:
                    add_face_projection(wall_entries,pts,b_it,"front",lay,fnm,bath=True,h_offset=float(b_it.get("mount") or 0),t_offset=niche_rect["t1"])
                    for w0 in wall_entries:
                        for f0 in w0.get("face_projections",[]):
                            if f0["lay"] is lay:f0["recessed"]=True
                room_tile_areas[r["name"]] = room_tile_areas.get(r["name"], 0.0) + lay["area"]/1e6
                g_key = GCOL_RU.get(lay["gcol"], lay["gcol"])
                grout_by_color[g_key] = grout_by_color.get(g_key, 0.0) + (((lay["zw"]+lay["zh"])/(lay["zw"]*lay["zh"]))*lay["gap"]*lay["thick"]*1.6*lay["area"]/1e6)
                mkey = tile_material_group_key(lay, z_bs)
                lay["material_key"] = mkey
                grp = tile_groups.setdefault(mkey, {"name": lay["name"], "article": z_bs.get("article") or z_bs.get("sku") or "", "sw": max(lay["zw"], lay["zh"]), "sh": min(lay["zw"], lay["zh"]), "brand": lay["brand"], "reserve": float(z_bs.get("reserve")) if z_bs.get("reserve") is not None else 7.0, "pcs": [], "where": set(), "rooms": set()})
                grp["pcs"].extend(lay["pieces"]); grp["where"].add("Экран ванны"); grp["rooms"].add(r["name"])
        if bx_nodes: room_box_nodes[r["id"]] = bx_nodes


        fl = r.get("floor")
        fl_kind = str((fl or {}).get("kind") or "")
        tile_like_floor = bool((fl or {}).get("tileLike")) or bool(re.match(r"^(finish288_|tile|por|cer)", fl_kind, re.I)) or fl_kind.lower() in ("lvt", "vinyl_tile")
        if fl and not fl.get("roll") and tile_like_floor:
            f_area = poly_area(r["points"])
            fw, fh = float(fl.get("w") or 600), float(fl.get("h") or 600)
            # Stop before takeoff when the label and numeric stock size disagree.
            validate_floor_dimensions(r["name"], fl)
            lay_fl = layout_floor_polygon(r["points"], fl, f"ПЛ{r['name'][:2].upper()}", f"{r['name']} · Пол")
            if lay_fl is None:
                continue
            room_floor_lays[r["id"]] = lay_fl
            room_tile_areas[r["name"]] = room_tile_areas.get(r["name"], 0.0) + f_area/1e6
            g_key = GCOL_RU.get(lay_fl["gcol"], lay_fl["gcol"])
            grout_by_color[g_key] = grout_by_color.get(g_key, 0.0) + (((fw+fh)/(fw*fh))*max(1.5, float(fl.get("gap") or 2))*float(fl.get("thick") or 9)*1.6*f_area/1e6)
            mkey = f"{lay_fl['name']} ({lay_fl['col']})"
            floor_reserve = float(fl.get("reserve")) if fl.get("reserve") is not None else 7.0
            is_herringbone = str(fl.get("pattern") or "").lower() == "herringbone"
            if is_herringbone:
                floor_reserve = max(floor_reserve, 15.0)
                mkey += " [ёлочка]"
            lay_fl["material_key"] = mkey
            grp = tile_groups.setdefault(mkey, {"name": lay_fl["name"], "article": fl.get("article") or fl.get("sku") or "", "sw": max(fw, fh), "sh": min(fw, fh), "brand": lay_fl["brand"], "reserve": floor_reserve, "pcs": [], "where": set(), "rooms": set(), "herringbone": is_herringbone, "area_based_tiles": 0, "measured_area_mm2": 0.0})
            grp["reserve"] = max(grp.get("reserve", 7.0), floor_reserve)
            if is_herringbone:
                grp["area_based_tiles"] += math.ceil(f_area / max(1.0, fw * fh))
                grp["measured_area_mm2"] += f_area
            else:
                grp["pcs"].extend(lay_fl["pieces"])
            grp["where"].add("Пол · ёлочка" if is_herringbone else "Пол"); grp["rooms"].add(r["name"])

    nested = {}
    for i, (k, v) in enumerate(tile_groups.items(), 1):
        n = nest_universal(v["sw"], v["sh"], v["pcs"], f"М{i}", res_pct=v.get("reserve", 7.0))
        if v.get("herringbone"):
            base_tiles = int(v.get("area_based_tiles", 0))
            reserve_pct = float(v.get("reserve", 15.0))
            reserve_tiles = math.ceil(base_tiles * reserve_pct / 100.0) if base_tiles else 0
            purchase = base_tiles + reserve_tiles
            n.update({"wholes": 0, "cuts": 0, "sheets": [], "ledger": [], "reused": 0,
                      "net_opt": base_tiles, "res_opt": reserve_tiles, "purch_opt": purchase,
                      "net_cons": base_tiles, "purch_cons": purchase,
                      "area_m2": float(v.get("measured_area_mm2", 0.0)) / 1e6,
                      "util": None, "waste_m2": None, "pattern_estimate_only": True})
        nested[k] = n
    for _, entries in room_wall_data.values():
        for entry in entries:
            for lay in entry["tile_lays"]:
                lay["mat_code"] = nested.get(lay.get("material_key"), {}).get("prefix", "")
    for nodes in room_box_nodes.values():
        for _, _, _, lay, _ in nodes:
            lay["mat_code"] = nested.get(lay.get("material_key"), {}).get("prefix", "")
    for lay in room_floor_lays.values():
        lay["mat_code"] = nested.get(lay.get("material_key"), {}).get("prefix", "")
    tot_tile_area = sum(v["area_m2"] for v in nested.values())
    tot_net_opt = sum(v["net_opt"] for v in nested.values())
    tot_res_opt = sum(v["res_opt"] for v in nested.values())
    tot_purch_opt = sum(v["purch_opt"] for v in nested.values())
    tot_purch_cons = sum(v["purch_cons"] for v in nested.values())
    tot_reused = sum(v["reused"] for v in nested.values())
    total_miter_m = sum(d["len"] for d in all_miter_details) / 1000.0
    reused_ledger = [o for v in nested.values() for o in v["ledger"] if o["status"] == "reused"]

    exp_rows = "".join(f'<tr><td>{i}</td><td>{esc(r["name"])}</td><td><b>{poly_area(r["points"])/1e6:.2f}</b></td></tr>' for i, r in enumerate(rooms, 1))
    exp_tot = sum(poly_area(r["points"]) for r in rooms) / 1e6
    exp_tbl = (
        '<div class="sideblock"><h3>Экспликация помещений</h3><table class="mini"><thead><tr><th>№</th><th>Помещение</th><th>S, м²</th></tr></thead><tbody>'
        + exp_rows
        + f'<tr class="tot"><td colspan="2"><b>Общая площадь</b></td><td><b>{exp_tot:.2f}</b></td></tr></tbody></table></div>'
    )

    def sheet_frame(code, title, subtitle, cls, main_html, notes_html, scale_txt=""):
        scl_part = (" · " + scale_txt) if scale_txt and not compact else ""
        fmt_s = "A3 альб." if cls == "a3l" else "A4 книж."
        pname = esc(proj.get("name") or "Без названия")
        pdate = esc(proj.get("date") or "23.12.2026")
        return (
            f'<section class="page {cls}">'
            f'<div class="topbar"><span class="brand">FLATDESIGNER / ОБМЕРКА</span><span class="stitle">{esc(title.upper())}</span><span class="scode">{esc(code)}{scl_part} · __PNO__</span></div>'
            f'<div class="body">{main_html}</div>'
            f'<div class="bottombar">'
            f'<div class="notes"><b>ПРИМЕЧАНИЕ:</b> {notes_html}</div>'
            f'<table class="stamp"><tr><td>Проект</td><td><b>{pname}</b></td><td rowspan="2" class="st-title"><b>{esc(title)}</b><br><span>{esc(subtitle)}</span></td><td rowspan="2" class="st-logo"><b>{esc(code)}</b><br><span>{fmt_s}</span></td></tr>'
            f'<tr><td>Дата</td><td>{pdate}</td></tr></table>'
            f'</div></section>'
        )

    pages = []
    def add_pg(code, title, sub, cls, main_html, notes, scl=""):
        pages.append((code, title, "A3 альб." if cls=="a3l" else "A4 книж.", sheet_frame(code, title, sub, cls, main_html, notes, scl)))

    # 1. AR-01 Measured Plan
    leg_ar = '<div class="sideblock"><h3>Условные обозначения</h3><ul class="leg"><li><i style="background:#1e293b"></i>Стены и перегородки</li><li><i style="background:#b45309"></i>Дверные проёмы</li><li><i style="background:#0284c7"></i>Оконные проёмы</li><li><b style="color:#1d4ed8">1200</b> — внутренние габариты, мм</li></ul></div>'
    add_pg("АР-01", "Обмерный план квартиры", "Габариты стен и площади помещений", "a3l",
        f'<div class="planlay"><div class="planmain">{render_plan_svg(rooms, show_dims=True)}</div><div class="planside">{exp_tbl}{leg_ar}</div></div>',
        "1. Все размеры указаны в миллиметрах. 2. Общая площадь указана по фактической геометрии модели без МОП.", "М 1:50")

    # Demolition and build plan only when measured wall geometry actually differs.
    def net_geometry(net):
        ns = {n["id"]: (round(n["x"], 1), round(n["y"], 1)) for n in net.get("nodes", [])}
        return {(*sorted((ns[w["a"]], ns[w["b"]])), float(w.get("t") or 0))
                for w in net.get("walls", []) if w["a"] in ns and w["b"] in ns}
    src_net = (proj.get("src") or {}).get("net") or {}
    now_net = proj.get("net") or {}
    if src_net.get("walls") and now_net.get("walls"):
        old, new = net_geometry(src_net), net_geometry(now_net)
        removed, added = old-new, new-old
        if removed or added:
            def ov_changes(tx,ty,scale):
                out=[]
                for walls,col,dash in ((removed,"#b91c1c",' stroke-dasharray="6 3"'),(added,"#047857","")):
                    for a,b,w in sorted(walls):
                        out.append(f'<line x1="{tx(a[0])}" y1="{ty(a[1])}" x2="{tx(b[0])}" y2="{ty(b[1])}" stroke="{col}" stroke-width="{max(2,w*scale)}"{dash}/>')
                return "".join(out)
            add_pg("АР-02","План демонтажа и монтажа","Изменения относительно обмера","a3l",
                f'<div class="planlay"><div class="planmain">{render_plan_svg(rooms,overlay_fn=ov_changes,show_dims=True)}</div><div class="planside"><div class="sideblock"><h3>Изменения стен</h3><p style="color:#b91c1c">Демонтаж: {len(removed)}</p><p style="color:#047857">Монтаж: {len(added)}</p></div></div></div>',
                "Красный пунктир — демонтируемые стены; зелёным — новые. Уточнить конструкцию и согласование изменений до работ.")
    # 3. AR-03 Furniture Plan
    if any(it.get("type") in FURN_TYPES for r in rooms for it in r.get("items", [])):
        add_pg("АР-03", "План расстановки мебели и оборудования", "В реальных габаритах модели", "a3l",
            f'<div class="planlay"><div class="planmain">{render_plan_svg(rooms, show_furn=True)}</div><div class="planside">{exp_tbl}<div class="sideblock"><h3>Обозначения</h3><ul class="leg"><li><i style="background:#e2e8f0;border:1px solid #64748b"></i>Мебель и сантехника</li><li><i style="background:#fde68a;border:1px solid #d97706"></i>Короба ГКЛ и ниши</li></ul></div></div></div>',
            "1. Все габариты мебели соответствуют цифровой модели. 2. Привязки оборудования приведены на развёртках стен.", "М 1:50")

    # 4. Electrical Plans + Dedicated Mounting Elevations (ЭО-Р) + Explicit Lighting Status!
    if el["sockets"] or el["switches"] or el["weaks"] or el["panels"]:
        sock_co = []
        for s in el["sockets"]:
            if compact and s["cat"]=="В рамке выкл.": continue
            albl = s["anchor"]["short"] if s.get("anchor") else ""
            mtag = f" {s['posts']}п" if s["posts"] > 1 else ""
            sock_co.append({"pos": s["pos"], "title": f'{s["mark"]}{mtag} (h={s["h"]})', "sub": f'{albl} · {s["purp"]}' if albl else s["purp"], "col": "#c92a2a" if s["cat"]=="Отд. линия" else "#1864ab"})
        for w in el["weaks"]:
            if w["type"] != "socket":
                albl = w["anchor"]["short"] if w.get("anchor") else ""
                sock_co.append({"pos": w["pos"], "title": f'{w["mark"]} (h={w["h"]})', "sub": f'{albl} · {w["purp"]}', "col": "#7048e8"})
        for p in el["panels"]:
            albl = p["anchor"]["short"] if p.get("anchor") else ""
            sock_co.append({"pos": p["pos"], "title": f'{p["mark"]} (h={p["h"]})', "sub": f'{albl} · Щит распределительный', "col": "#b91c1c"})
        # Also show switches on ЭО-01 when no separate lighting plan exists, so every point is visible on plan
        if not el["lights"] or compact:
            for sw in el["switches"]:
                albl = sw["anchor"]["short"] if sw.get("anchor") else ""
                sock_co.append({"pos": sw["pos"], "title": f'{sw["mark"]} (h={sw["h"]})', "sub": f'{albl} · Выключатель', "col": "#d9480f"})
        leg_so = (
            '<div class="sideblock"><h3>Обозначения ЭО-01</h3><ul class="leg">'
            '<li><i style="background:#1864ab"></i>Бытовые розетки 230 В</li>'
            '<li><i style="background:#c92a2a"></i>Отдельные силовые линии и ЩР</li>'
            '<li><i style="background:#7048e8"></i>Слаботочные сети (UTP, ДМФ, ТВ)</li>'
            '<li><i style="background:#d9480f"></i>Выключатели</li></ul>'
            '<p style="margin-top:1.5mm">Размерные привязки — на развёртках помещений и в ведомости электроточек.</p></div>'
        )
        add_pg("ЭО-01", "План розеток, силовых выводов и слаботочных сетей", f"Точек 230 В: {len(el['sockets'])} · Выкл.: {len(el['switches'])} · Слаботочка: {len(el['weaks'])}", "a3l",
            f'<div class="planlay"><div class="planmain">{render_plan_svg(rooms, callouts=sock_co, show_furn=True)}</div><div class="planside">{exp_tbl}{leg_so}</div></div>',
            "Высоты до центра механизма от чистого пола. Марки соответствуют ведомости электроточек.", "М 1:50")

    if el["lights"]:
        gcol = {g["id"]: g["col"] for g in el["groups"]}
        def ov_lt_axes(tx, ty, s):
            g = []
            for l in el["lights"]:
                col = gcol.get(l["gid"], "#334155")
                lb = l["binding"]
                ap = lb["anchor_pt"]
                if l.get("aux"):
                    g.append(pill_text(tx(ap[0]),ty(ap[1]),l["gid"] or "—",fs=7.5,col=col)); continue
                # Wall-to-fixture X and Y dimensional anchor lines (blue dashed + mm pill)
                for h_info in (lb["hx"], lb["hy"]):
                    if not h_info: continue
                    _, dist_mm, wpt = h_info
                    if dist_mm < 25: continue
                    x1, y1, x2, y2 = tx(ap[0]), ty(ap[1]), tx(wpt[0]), ty(wpt[1])
                    g.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#1d4ed8" stroke-width="0.75" stroke-dasharray="3 2" opacity="0.85"/>')
                    g.append(f'<circle cx="{x2:.1f}" cy="{y2:.1f}" r="1.8" fill="#1d4ed8"/>')
                    g.append(pill_text((x1+x2)/2.0, (y1+y2)/2.0 + 2.2, f"{round(dist_mm)}", fs=6.2, col="#1d4ed8", weight="700", op=0.92))
                # Center-to-center spacing between adjacent fixtures in arrays
                for pa, pb, sp_mm in lb["step_segs"]:
                    x1, y1, x2, y2 = tx(pa[0]), ty(pa[1]), tx(pb[0]), ty(pb[1])
                    g.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{col}" stroke-width="0.9" stroke-dasharray="4 2" opacity="0.78"/>')
                    g.append(pill_text((x1+x2)/2.0, (y1+y2)/2.0 + 2.2, f"{sp_mm}", fs=6.2, col=col, weight="700", op=0.92))
                for px, py in l["pts"]:
                    x, y = tx(px), ty(py)
                    g.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4.8" fill="#fff" stroke="{col}" stroke-width="1.6"/><line x1="{x-3.3:.1f}" y1="{y-3.3:.1f}" x2="{x+3.3:.1f}" y2="{y+3.3:.1f}" stroke="{col}" stroke-width="1.1"/><line x1="{x+3.3:.1f}" y1="{y-3.3:.1f}" x2="{x-3.3:.1f}" y2="{y+3.3:.1f}" stroke="{col}" stroke-width="1.1"/>')
            return "".join(g)
        lt_co = [{"pos": l["binding"]["anchor_pt"], "title": f'{l["gid"] or "Без гр."} · {l["name"]}' if l.get("aux") else f'{l["gid"] or "Без гр."} ({l["cnt"]} шт)', "sub": f'{l["name"]} · {l["binding"]["short"]}', "col": gcol.get(l["gid"], "#334155")} for l in el["lights"]]
        tot_w = sum(l["watts"] for l in el["lights"])
        add_pg("ЭО-02", "План размещения светильников с привязками", f"Групп: {len(el['groups'])}", "a3l",
            f'<div class="planlay"><div class="planmain">{render_plan_svg(rooms, overlay_fn=ov_lt_axes, callouts=lt_co, show_furn=True)}</div><div class="planside">{exp_tbl}<div class="sideblock"><h3>Обозначения ЭО-02</h3><p>Перекрестия в круге — светильники.<br><b style="color:#1d4ed8">Синий пунктир</b> — привязка центра первого светильника от ближайших стен (X, Y, мм).<br><b>Цветной пунктир</b> — шаг между центрами светильников в ряду/сетке (мм).<br>Подсветка карнизов и зеркал обозначена группой; точки монтажа уточняются по изделию.</p></div></div></div>',
            "1. Все привязки потолочных светильников указаны от чистовой поверхности ближайших стен до центров приборов (мм). 2. Для влажных зон применять светильники IP44–IP65.", "М 1:50")

        def ov_sw_arcs(tx, ty, s):
            g = []
            for l in el["lights"]:
                col = gcol.get(l["gid"], "#334155")
                for px, py in l["pts"]:
                    x, y = tx(px), ty(py)
                    g.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4.2" fill="#fff" stroke="{col}" stroke-width="1.4"/>')
                x0, y0 = tx(l["pts"][0][0]), ty(l["pts"][0][1])
                g.append(f'<circle cx="{x0+9:.1f}" cy="{y0-7:.1f}" r="6.8" fill="{col}"/><text x="{x0+9:.1f}" y="{y0-4.6:.1f}" text-anchor="middle" font-size="6.2" font-weight="700" fill="#fff">{esc(l["gid"] or "?")}</text>')
            for sw in el["switches"]:
                if not sw["pos"]: continue
                sx, sy = tx(sw["pos"][0]), ty(sw["pos"][1])
                g.append(f'<rect x="{sx-4.5:.1f}" y="{sy-4.5:.1f}" width="9" height="9" rx="1.5" fill="#d9480f" stroke="#fff" stroke-width="1"/>')
                for gi, c in enumerate(sw["cgs"]):
                    col = gcol.get(c["gid"], "#1864ab")
                    targets = [l["pts"][0] for l in el["lights"] if l["gid"] == c["gid"]]
                    for tp in targets:
                        dx, dy = tx(tp[0]), ty(tp[1])
                        mx, my = (sx+dx)/2, (sy+dy)/2
                        nx, ny = -(dy-sy), (dx-sx); nl = math.hypot(nx, ny) or 1.0
                        bend = (24 + (gi % 3)*14) * (1 if gi % 2 == 0 else -1)
                        cx_a, cy_a = mx + nx/nl*bend, my + ny/nl*bend
                        dash = "5 3" if c["pass"] else "3 2"
                        g.append(f'<path d="M{sx:.1f},{sy:.1f} Q{cx_a:.1f},{cy_a:.1f} {dx:.1f},{dy:.1f}" fill="none" stroke="{col}" stroke-width="1.3" stroke-dasharray="{dash}" opacity="0.82"/>')
            return "".join(g)
        sw_co = [{"pos": sw["pos"], "title": f'{sw["mark"]} (h={sw["h"]})', "sub": ", ".join(f'{c["gid"]}{"(п)" if c["pass"] else ""}' for c in sw["cgs"]) or "НЕ НАЗНАЧЕНО!", "col": "#d9480f"} for sw in el["switches"]]
        key_rows = "".join(f'<tr><td><b>{esc(sw["mark"])}</b></td><td>{esc(compact_switch_keys(sw))}</td></tr>' for sw in el["switches"])
        key_table = f'<div class="sideblock"><h3>Клавиши → группы</h3><table class="mini"><tbody>{key_rows}</tbody></table></div>' if compact else ""
        add_pg("ЭО-03", "План распределения групп светильников к выключателям", f"Выключателей: {len(el['switches'])} · дуги связей на плане", "a3l",
            f'<div class="planlay"><div class="planmain">{render_plan_svg(rooms, overlay_fn=ov_sw_arcs, callouts=sw_co, show_furn=True)}</div><div class="planside">{key_table}<div class="sideblock"><h3>Обозначения ЭО-03</h3><p>Цветные пунктирные дуги связывают каждый выключатель с управляемой группой светильников. Индекс <b>(п)</b> — проходная/перекрёстная клавиша.</p></div></div></div>',
            "См. ведомость точек и развёртки помещений. Связи неполных групп уточнить до монтажа.", "М 1:50")

    # ALWAYS emit ЭО-04 when switches OR lights exist — so unassigned switches (e.g. Galerny) are explicitly shown as INCOMPLETE!
    if not compact and (el["lights"] or el["switches"]):
        all_aud = el["incomplete_warns"] + el["anomalies"]
        anom_items = "".join(f"<li>{esc(a)}</li>" for a in all_aud)
        if el["lighting_status"] == "incomplete_unassigned":
            anom_html = f'<div class="box-err"><b>СТАТУС РАЗДЕЛА ОСВЕЩЕНИЯ — НЕ ЗАВЕРШЕНО (НЕ ДЛЯ МОНТАЖА):</b><ul>{anom_items}</ul></div>'
            ttl_04 = "Схема управления освещением — НЕ ЗАВЕРШЕНО (группы не назначены)"
        elif all_aud:
            anom_html = f'<div class="box-warn"><b>Аудит исходного JSON ({len(all_aud)} замечаний — данные не изменялись):</b><ul class="cols2">{anom_items}</ul></div>'
            ttl_04 = "Схема управления освещением и аудит цепей"
        else:
            anom_html = '<div class="box-ok"><b>Аудит цепей:</b> все выключатели, клавиши и группы светильников согласованы (0 противоречий).</div>'
            ttl_04 = "Схема управления освещением и аудит цепей"
        add_pg("ЭО-04", ttl_04, el["lighting_label"], "a3l",
            f'<div class="svgbox">{render_elec_schematic_svg(el)}</div>{anom_html}',
            "Обычная (1 точка), проходная (2 точки) и перекрёстная (3+ точек) схемы определяются автоматически. Неназначенные выключатели явно маркируются как незавершённая часть проекта.", "")

    # Spatial switch-location plans: one room per sheet, with explicit key -> group -> luminaire mapping.
    switch_plan_no = 1
    for r in ([] if compact else rooms):
        room_switches = [sw for sw in el["switches"] if sw["room_id"] == r["id"]]
        if not room_switches:
            continue
        def switch_group_text(sw):
            parts = []
            for c in sw.get("cgs", []):
                grp = next((g for g in el["groups"] if g["id"] == c["gid"]), None)
                targets = ", ".join(f'{l["name"]} ×{l["cnt"]} ({l["room"]})' for l in (grp or {}).get("lights", [])) or "светильники не размещены"
                parts.append(f'Пост {c["post"]}, клавиша {c["key"]} → {c["gid"]}{" (проходной)" if c["pass"] else ""}: {targets}')
            if not parts:
                parts.append("НЕ НАЗНАЧЕНО: клавиши не связаны с группами света")
            if sw.get("raw_posts"):
                socket_posts = [p for p in sw["raw_posts"] if p.get("t") == "so"]
                if socket_posts:
                    parts.append(f'Розеточных постов в общей рамке: {len(socket_posts)}')
            return "; ".join(parts)
        switch_callouts = [
            {"pos": sw["pos"], "title": sw["mark"], "sub": f'h={sw["h"]} мм · ' + ", ".join(c["gid"] for c in sw.get("cgs", [])) if sw.get("cgs") else f'h={sw["h"]} мм · НЕ НАЗНАЧЕНО', "col": "#d9480f"}
            for sw in room_switches if sw.get("pos")
        ]
        switch_rows = "".join(
            f'<tr><td><b>{esc(sw["mark"])}</b></td><td>{esc(sw.get("axis_pair") or "—")}<br><small>{esc((sw.get("anchor") or {}).get("label") or "Нет горизонтальной привязки")}</small></td><td>{sw.get("h") if sw.get("h") is not None else "—"}</td><td>{esc(sw.get("frame_spec") or "1п")}</td><td>{esc(switch_group_text(sw))}</td></tr>'
            for sw in room_switches
        )
        add_pg(
            f"ЭО-05.{switch_plan_no}", f"Расположение выключателей · {r['name']}",
            f"Выключателей: {len(room_switches)} · фактические места установки и назначение клавиш", "a3l",
            f'<div class="planlay"><div class="planmain">{render_plan_svg([r], callouts=switch_callouts, W=960, H=350)}</div><div class="planside"><div class="sideblock"><h3>Как читать план</h3><p>Красные маркеры показывают места установки выключателей. Марка у маркера совпадает с таблицей. Для каждой клавиши перечислены группа света и управляемые светильники.</p></div></div></div><table><thead><tr><th>Марка</th><th>Стена / горизонтальная привязка</th><th>h, мм</th><th>Рамка</th><th>Посты, клавиши и управляемые светильники</th></tr></thead><tbody>{switch_rows}</tbody></table>',
            "Маркер на плане соответствует марке в таблице. Высоты h указаны от чистого пола до центра механизма. Если назначение клавиши отсутствует, это явно отмечено и схема не считается завершённой.", "М 1:50"
        )
        switch_plan_no += 1

    # Dedicated Installer-Ready Electrical Wall Mounting Elevations (ЭО-Р) for EVERY room with electrical points!
    all_elec_walls = []
    for r in rooms:
        for wb in el["wall_bundles"].get(r["id"], []):
            all_elec_walls.append((r, merged_by_room[r["id"]], wb))
    for ei in range(0, 0 if compact else len(all_elec_walls), 2):
        chunk = all_elec_walls[ei:ei+2]
        no = ei // 2 + 1
        r0, m0, wb0 = chunk[0]
        # Left column: mini-plan(s) with active electrical walls highlighted + mounting rules legend
        seen_rids = set()
        minis = []
        for rr, mm, wbb in chunk:
            if rr["id"] in seen_rids: continue
            seen_rids.add(rr["id"])
            aks = [x[2]["k"] for x in chunk if x[0]["id"] == rr["id"]]
            minis.append(render_mini_plan_svg(rr, mm, aks, 270, 215))
        e_leg = (
            '<div class="sideblock"><h3>Правила монтажа ЭО-Р</h3><p>'
            '<b>Горизонталь:</b> цепочка размеров от углов/проёмов до центра точки.<br>'
            '<b>Вертикаль:</b> высота <b>h</b> от чистового пола (+0.000) до центра.<br>'
            f'<b>Многопостовые рамки:</b> шаг осей <b>{STANDARD_POST_PITCH_MM} мм</b> (Г — гориз., В — верт.).<br>'
            '<b>Жёлтый Δ:</b> межосевой шаг соседних точек группы.</p></div>'
        )
        panels_html = "".join(f'<div class="stripbox">{render_elec_wall_mounting_svg(wbb, 940, 318)}</div>' for _, _, wbb in chunk)
        ax_summary = ", ".join(f"{wbb['room']} (ось {wbb['axis_pair']})" for _, _, wbb in chunk)
        add_pg(f"ЭО-Р.{no}", f"Размерные привязки электроточек на развёртках стен (лист {no})", ax_summary, "a3l",
            f'<div class="diaflay"><div class="diafleft">{"".join(minis)}{e_leg}</div><div class="diafright">{panels_html}</div></div>',
            f"1. Все привязки выполнены до центров электроточек. 2. Межосевое расстояние в многопостовых рамках — {STANDARD_POST_PITCH_MM} мм. 3. Номера точек совпадают с планом ЭО-01 и ведомостями ЭО-СП.",
            "Автомасштаб М 1:20–1:25")

    # 5. Plumbing Plan
    plumb_co = []
    for r in rooms:
        for it in r.get("items", []):
            if it.get("type") in PLUMB_TYPES:
                plumb_co.append({"pos": item_world_pos(r, it), "title": NAME_RU.get(it["type"], it["type"]), "sub": f'{r["name"][:14]} · h={it.get("h") or 0}', "col": "#78350f" if it["type"]=="sewer" else "#0284c7"})
    if plumb_co or (proj.get("serviceRoutes") or []):
        def ov_routes(tx, ty, s):
            g = []
            for sr in proj.get("serviceRoutes") or []:
                pts = sr.get("points") or []
                if len(pts) < 2: continue
                col = "#0891b2" if sr.get("type") == "freon" else "#65a30d"
                dash = ' stroke-dasharray="6 3"' if sr.get("type") == "drain" else ""
                pstr = " ".join(f"{tx(p[0]):.1f},{ty(p[1]):.1f}" for p in pts)
                g.append(f'<polyline points="{pstr}" fill="none" stroke="{col}" stroke-width="2.2"{dash}/>')
            return "".join(g)
        add_pg("ВК-01", "План сантехники, канализации и инженерных трасс", f"Приборов/выводов: {len(plumb_co)} · трасс: {len(proj.get('serviceRoutes') or [])}", "a3l",
            f'<div class="planlay"><div class="planmain">{render_plan_svg(rooms, overlay_fn=ov_routes, callouts=plumb_co, show_furn=True)}</div><div class="planside">{exp_tbl}<div class="sideblock"><h3>Обозначения ВК-01</h3><ul class="leg"><li><i style="background:#0284c7"></i>Водоснабжение и приборы ВК</li><li><i style="background:#78350f"></i>Канализация (уклон 2–3%)</li><li><i style="background:#0891b2"></i>Фреонопроводы кондиционеров</li><li><i style="background:#65a30d"></i>Дренаж кондиционеров</li></ul></div></div></div>',
            "1. Все высоты выводов от чистового пола. 2. Координаты стояков и привязки смесителей уточнить по техкартам приборов.", "М 1:50")

    # 6. Heating & Warm Floor Plan
    hvac_co = []
    hf_rooms = [r for r in rooms if (r.get("hf") or {}).get("on")]
    for r in rooms:
        for it in r.get("items", []):
            if it.get("type") in HVAC_TYPES:
                hvac_co.append({"pos": item_world_pos(r, it), "title": NAME_RU.get(it["type"], it["type"]), "sub": f'{r["name"][:14]} · h={it.get("h") or 0}', "col": "#dc2626" if it["type"] in ("radv","radiator","towel","thermostat285") else "#0284c7"})
    if hvac_co or hf_rooms:
        def ov_hf(tx, ty, s):
            g = []
            for r in hf_rooms:
                pts = r["points"]; xs, ys = [p[0] for p in pts], [p[1] for p in pts]
                edge = float((r.get("hf") or {}).get("edge") or 100)
                x0, x1, y0, y1 = min(xs)+edge, max(xs)-edge, min(ys)+edge, max(ys)-edge
                if x1 > x0 + 200 and y1 > y0 + 200:
                    cx, cy = visual_label_center(pts)
                    hw, hh = (x1-x0)*0.30, (y1-y0)*0.30
                    g.append(f'<rect x="{tx(cx-hw):.1f}" y="{ty(cy-hh):.1f}" width="{2*hw*s:.1f}" height="{2*hh*s:.1f}" fill="#fee2e2" fill-opacity="0.6" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="5 3"/>')
                    g.append(pill_text(tx(cx), ty(cy)+22, f"Тёплый пол (отступ {edge:.0f} мм)", fs=7.2, col="#b91c1c", weight="700"))
            return "".join(g)
        add_pg("ОВ-01", "План отопления, климата и тёплых полов", f"Зон тёплого пола: {len(hf_rooms)} · приборов ОВ: {len(hvac_co)}", "a3l",
            f'<div class="planlay"><div class="planmain">{render_plan_svg(rooms, overlay_fn=ov_hf, callouts=hvac_co, show_furn=True)}</div><div class="planside">{exp_tbl}<div class="sideblock"><h3>Обозначения ОВ-01</h3><ul class="leg"><li><i style="background:#fee2e2;border:1px solid #dc2626"></i>Электрический тёплый пол (≤ 31 °C СП 60.13330.2020)</li><li><i style="background:#dc2626"></i>Радиаторы, полотенцесуш., термостат</li><li><i style="background:#0284c7"></i>Кондиционирование и вентиляция</li></ul></div></div></div>',
            "1. Тёплый пол укладывать с отступом 100–150 мм от стен и стационарной мебели/сантехники. 2. Защита цепи УЗО ≤ 30 мА.", "М 1:50")

    # 7. Compact room documents: floor + walls + key nodes; expanded legacy output on request.
    if compact:
        add_compact_room_pages(rooms, room_wall_data, room_box_nodes, room_floor_lays, nested, tile_groups, el, add_pg)
    for r in ([] if compact else rooms):
        merged, wall_entries = room_wall_data[r["id"]]
        has_tiles = any(we["tile_lays"] for we in wall_entries)
        perim = sum(we["len"] for we in wall_entries)
        avail_w_mm = 285.0
        scale_denom = 20 if (has_tiles and perim/20 <= avail_w_mm*1.9) else (25 if has_tiles else (25 if perim/25 <= avail_w_mm*1.9 else 50))
        max_strip_world = avail_w_mm * scale_denom
        strips, cur, clen = [], [], 0.0
        for we in wall_entries:
            if cur and clen + we["len"] > max_strip_world:
                strips.append(cur); cur = [we]; clen = we["len"]
            else:
                cur.append(we); clen += we["len"]
        if cur: strips.append(cur)

        rows_per_sheet = 1 if (len(strips) == 1 and r["id"] in room_box_nodes) else 2
        for si in range(0, len(strips), rows_per_sheet):
            chunk = strips[si:si+rows_per_sheet]
            active_ks = [we["k"] for st in chunk for we in st]
            ax_rng = f"{chunk[0][0]['start_ax']}–{chunk[-1][-1]['end_ax']}"
            mini_svg = render_mini_plan_svg(r, merged, active_ks)
            fl_nm = (r.get("floor") or {}).get("name") or "Не задано"
            ceil_s = f"{int(r.get('dropC') or r.get('ceiling') or 2700)} мм" + (" (натяжной)" if r.get("stretch") else "")
            tile_s = f"{room_tile_areas.get(r['name'], 0):.2f} м²" if has_tiles else "Покраска / обои"
            fin_box = (
                f'<div class="sideblock"><h3>Ведомость по помещению</h3><p>'
                f'<b>Помещение:</b> {esc(r["name"])} ({poly_area(r["points"])/1e6:.2f} м²)<br>'
                f'<b>Потолок:</b> {esc(ceil_s)}<br>'
                f'<b>Стены:</b> {esc(tile_s)}<br>'
                f'<b>Пол:</b> {esc(fl_nm)}</p></div>'
            )
            strip_h = 310 if len(chunk) == 2 else 340
            strips_html = "".join(f'<div class="stripbox">{render_diafilm_strip_svg(r, merged, st, 960, strip_h)}</div>' for st in chunk)
            pfx = "ПЛ" if has_tiles else "АР-Р"
            code = f"{pfx}-{r['name'][:3].upper()}.{si//rows_per_sheet+1}"
            ttl_p = "Раскладка плитки и развёртки стен" if has_tiles else "Развёртка стен"
            ttl = f"{ttl_p}: {r['name']} (оси {ax_rng})"
            add_pg(code, ttl, f"Последовательный «диафильм» стен · масштаб М 1:{scale_denom}", "a3l",
                f'<div class="diaflay"><div class="diafleft">{mini_svg}{fin_box}</div><div class="diafright">{strips_html}</div></div>',
                "1. Кружки с буквами (А, Б, В...) соответствуют углам на мини-плане слева. 2. Подробные размерные привязки электроточек приведены на листах ЭО-Р. 3. Г-/П-плитки показаны по истинному наружному контуру.",
                f"М 1:{scale_denom}")

        if r["id"] in room_box_nodes:
            nodes = room_box_nodes[r["id"]]
            for ni in range(0, len(nodes), 6):
                nchunk = nodes[ni:ni+6]
                cards = "".join(f'<div class="ncard">{render_detail_node_svg(fnm, fw, fh, lay, fscl)}</div>' for fnm, fw, fh, lay, fscl in nchunk)
                add_pg(f"УЗ-{r['name'][:3].upper()}.{ni//6+1}", f"Узлы сложных конструкций (короб ГКЛ, ниши, запил 45°): {r['name']}",
                    f"Грани {ni+1}–{ni+len(nchunk)} из {len(nodes)} · запил 45°: {total_miter_m:.2f} м.п.", "a3l",
                    f'<div class="grid3">{cards}</div>',
                    "Малиновая кромка «45°» — внешний угол с запилом под 45° (припуск на шлифовку 2 мм учтён в картах раскроя). Отображены ВСЕ облицовываемые грани.",
                    "М 1:20 / 1:10 / 1:5")

    # 8. Electrical Schedules with Unambiguous Mounting Anchors, Multi-Post Pitch & Lighting Status (A4P)
    if compact and el["pts_by_id"]:
        add_compact_electrical_schedule(el, add_pg)
    if not compact and (el["sockets"] or el["switches"] or el["weaks"]):
        sw_rows_list = []
        for sw in el["switches"]:
            cg_parts = [f'П{c["post"]}.К{c["key"]} → <b>{esc(c["gid"])}</b>{" (прох.)" if c["pass"] else ""}' for c in sw["cgs"]]
            cg_html = "<br>".join(cg_parts) if cg_parts else '<span style="color:#b91c1c;font-weight:700">НЕ НАЗНАЧЕНО (не завершено)</span>'
            albl = sw["anchor"]["label"] if sw.get("anchor") else "—"
            bind_s = f'Ось {sw["axis_pair"] or "—"}<br><small>{esc(albl)} (t={round(sw["t_merged"]) if sw["t_merged"] is not None else "—"} мм)</small>'
            sw_rows_list.append(f'<tr><td><b>{esc(sw["mark"])}</b></td><td>{esc(sw["room"])}</td><td>{bind_s}</td><td><b>{sw["h"]}</b></td><td>{esc(sw["frame_spec"])}</td><td>{cg_html}</td><td>{esc(sw["purp"])}</td></tr>')
        sw_rows = "".join(sw_rows_list) or "<tr><td colspan=7>Нет выключателей</td></tr>"

        wk_rows_list = []
        for w in el["weaks"]:
            albl = w["anchor"]["label"] if w.get("anchor") else "—"
            adj = f'<br><small>Группа: {esc(", ".join(w["adj_notes"]))}</small>' if w.get("adj_notes") else ""
            bind_s = f'Ось {w["axis_pair"] or "—"}<br><small>{esc(albl)}</small>{adj}'
            wk_rows_list.append(f'<tr><td><b>{esc(w["mark"])}</b></td><td>{esc(w["room"])}</td><td>{bind_s}</td><td><b>{w["h"] if w["h"] is not None else "—"}</b></td><td>{esc(w["type"])}</td><td>{esc(w["purp"])}</td></tr>')
        wk_rows = "".join(wk_rows_list) or "<tr><td colspan=6>Нет слаботочных точек</td></tr>"

        lstat_box = (
            f'<div class="box-err"><b>Статус освещения:</b> {esc(el["lighting_label"])}</div>'
            if el["lighting_status"] == "incomplete_unassigned"
            else (f'<div class="box-warn"><b>Статус освещения:</b> {esc(el["lighting_label"])}</div>' if el["lighting_status"] == "partial_incomplete" else "")
        )

        lt_rows_list = []
        for l in el["lights"]:
            lb = l["binding"]
            lt_rows_list.append(f'<tr><td><b>{esc(l["gid"] or l["mark"])}</b></td><td>{esc(l["room"])}</td><td>{esc(l["name"])} · <b>{l["cnt"]} шт</b> ({l["watts"]} Вт)</td><td>{esc(lb["full"])}</td><td><b>{esc(lb["step_label"])}</b></td><td>{l["h"]}</td></tr>')
        lt_tbl_html = (
            "<h3>Ведомость светильников с размерными привязками (ЭО-02)</h3>"
            + f"<table><thead><tr><th>Группа</th><th>Помещение</th><th>Тип / кол-во</th><th>Привязка первого светильника от стен</th><th>Шаг (ΔX×ΔY)</th><th>h, мм</th></tr></thead><tbody>{''.join(lt_rows_list)}</tbody></table>"
        ) if lt_rows_list else ""

        add_pg("ЭО-СП.1", "Ведомость выключателей, светильников и слаботочных сетей", f"Выкл.: {len(el['switches'])} · Светил.: {len(el['lights'])} · Слаботочка: {len(el['weaks'])}", "a4p",
            lstat_box
            + "<h3>Ведомость выключателей (привязка по осям и группам освещения)</h3>"
            + f"<table><thead><tr><th>Марка</th><th>Помещение</th><th>Привязка (ось и ориентир)</th><th>h, мм</th><th>Рамка / шаг осей</th><th>Клавиши → Группы</th><th>Назначение</th></tr></thead><tbody>{sw_rows}</tbody></table>"
            + lt_tbl_html
            + "<h3>Ведомость слаботочных сетей</h3>"
            + f"<table><thead><tr><th>Марка</th><th>Помещение</th><th>Привязка (ось и ориентир)</th><th>h, мм</th><th>Тип</th><th>Назначение</th></tr></thead><tbody>{wk_rows}</tbody></table>",
            "Все координаты и номера точек синхронизированы с планами ЭО-01, ЭО-02 и развёртками ЭО-Р.", "")

        for pi in range(0, max(1, len(el["sockets"])), 20):
            ch = el["sockets"][pi:pi+20]
            so_rows = []
            for s in ch:
                albl = s["anchor"]["label"] if s.get("anchor") else "—"
                adj = f'<br><small>Группа: {esc(", ".join(s["adj_notes"]))}</small>' if s.get("adj_notes") else ""
                t_val = round(s["t_merged"]) if s.get("t_merged") is not None else "—"
                bind_s = f'Ось {s["axis_pair"] or "—"}<br><small>{esc(albl)} (t={t_val} мм)</small>{adj}'
                st_h = s["h"] if s["h"] is not None else "—"
                so_rows.append(f'<tr><td><b>{esc(s["mark"])}</b></td><td>{esc(s["room"])}</td><td>{bind_s}</td><td><b>{st_h}</b></td><td>{esc(s["frame_spec"])}</td><td>{esc(s["cat"])}</td><td>{esc(s["purp"])}</td></tr>')
            add_pg(f"ЭО-СП.{2 + pi//20}", "Ведомость розеток и силовых выводов с привязками", f"Позиции {pi+1}–{pi+len(ch)} из {len(el['sockets'])}", "a4p",
                '<table><thead><tr><th>Марка</th><th>Помещение</th><th>Привязка (ось и ориентир)</th><th>h, мм</th><th>Рамка / шаг осей</th><th>Категория</th><th>Назначение</th></tr></thead><tbody>' + "".join(so_rows) + '</tbody></table>',
                f"Высоты h от уровня чистового пола (+0.000) до центра блока. Шаг механизмов в многопостовых рамках — {STANDARD_POST_PITCH_MM} мм.", "")

    # 9. Unified Tile Specification (A4P)
    if nested:
        sliver_warn = ""
        if all_micro_slivers:
            s0 = all_micro_slivers[0]
            sliver_warn = f'<div class="box-warn"><b>Технологическое предупреждение по микро-подрезкам:</b> исключено {len(all_micro_slivers)} невыполнимых микро-полос (&lt; 10 мм, напр. {s0[0]}×{s0[1]} мм на {esc(s0[2])}). Рекомендуется скорректировать сдвиг раскладки на 3–10 мм в редакторе (данные JSON не изменялись).</div>'
        grout_rows = "".join(f'<tr><td>Затирка ({esc(gc)})</td><td><b>{kg:.2f} кг</b></td><td>Расчёт по формату, ширине шва и толщине плитки</td></tr>' for gc, kg in sorted(grout_by_color.items()))
        art_rows = []
        for k, v in nested.items():
            wh_s = ", ".join(sorted(tile_groups[k]["where"]))
            cuts_label = f'{v["net_opt"]} по площади / —' if v.get("pattern_estimate_only") else f'{v["wholes"]} / {v["cuts"]}'
            reuse_label = "—" if v.get("pattern_estimate_only") else str(v["reused"])
            waste_label = "—" if v.get("waste_m2") is None else f'{v["waste_m2"]:.2f} м²'
            art_rows.append(f'<tr><td><b>{v["prefix"]} · {esc(tile_groups[k].get("name") or k)} {esc(tile_groups[k].get("article") or "")}</b></td><td>{esc(tile_groups[k]["brand"])}</td><td>{esc(wh_s)}</td><td>{v["area_m2"]:.2f}</td><td>{cuts_label}</td><td><b>{reuse_label}</b></td><td><b>{v["purch_opt"]} шт</b> ({v["net_opt"]}+{v["res_opt"]})</td><td>{v["purch_cons"]} шт</td><td>{waste_label}</td></tr>')
        tot_wh = sum(v["wholes"] for v in nested.values())
        tot_ct = sum(v["cuts"] for v in nested.values())
        tot_ws = sum(v["waste_m2"] or 0 for v in nested.values())
        has_herringbone_estimate = any(v.get("pattern_estimate_only") for v in nested.values())
        hb_base_total = sum(v["net_opt"] for v in nested.values() if v.get("pattern_estimate_only"))
        total_piece_label = (f'{tot_wh} / {tot_ct} (ёлочка: {hb_base_total} по площади / —)' if has_herringbone_estimate else f'{tot_wh} / {tot_ct}')
        hb_note = '<div class="box-warn"><b>Ёлочка:</b> закупка рассчитана по чистой площади с запасом не менее 15%. Ведомость не содержит карты отдельных подрезок и повторного использования обрезков; отходы и число подрезанных деталей для этой раскладки не заявляются.</div>' if has_herringbone_estimate else ""
        rm_rows = "".join(f'<tr><td>Площадь облицовки: {esc(rn)}</td><td><b>{ra:.2f} м²</b></td><td>Без двойного учёта перекрытых слоёв (исключено {occluded_total_m2:.2f} м²)</td></tr>' for rn, ra in sorted(room_tile_areas.items()))

        add_pg("ПЛ-З", "Сводная ведомость плитки, затирки, профилей и запила 45°", f"Общая чистая площадь: {tot_tile_area:.2f} м²", "a3l" if compact else "a4p",
            '<h3>Ведомость плитки по артикулам (сравнение: С обрезками vs БЕЗ обрезков)</h3>'
            '<table><thead><tr><th>Код / Наименование</th><th>Бренд/колл.</th><th>Где</th><th>Чистая S, м²</th><th>Целых / подр.</th><th>Обрезков</th><th>К закупке (с запасом)</th><th>Без обрезков</th><th>Отходы</th></tr></thead><tbody>'
            + "".join(art_rows)
            + f'<tr class="tot"><td colspan="3"><b>ИТОГО ПЛИТКА ПО ОБЪЕКТУ</b></td><td><b>{tot_tile_area:.2f} м²</b></td><td><b>{total_piece_label}</b></td><td><b>{tot_reused}</b></td><td><b>{tot_purch_opt} шт</b></td><td><b>{tot_purch_cons} шт</b></td><td><b>{tot_ws:.2f} м²</b></td></tr></tbody></table>'
            + '<h3>Распределение по помещениям, затирка, клей и обработка углов</h3>'
            + '<table><thead><tr><th>Позиция</th><th>Значение</th><th>Примечание</th></tr></thead><tbody>'
            + rm_rows + grout_rows
            + f'<tr><td>Клей плиточный (C2TE S1)</td><td><b>{tot_tile_area*6.0:.1f} кг</b></td><td>Расход ~6 кг/м² по чистой площади</td></tr>'
            + f'<tr><td>Запил внешних углов под 45° (заусовка)</td><td><b>{total_miter_m:.2f} м.п. ({len(all_miter_details)} кромок)</b></td><td>Припуск +2 мм учтён в раскрое; альтернатива — наружный профиль</td></tr>'
            + '</tbody></table>' + hb_note + sliver_warn,
            "Количество к закупке включает заданный в проекте запас; расчёт предварительный. Клей и затирка — оценки по площади.", "")

        if include_cutting_appendix:
            all_sheets = [(k, sh) for k, v in nested.items() for sh in v["sheets"]]
            for pi in range(0, len(all_sheets), 4):
                chunk = all_sheets[pi:pi+4]
                cards = []
                for k, sh in chunk:
                    instr_parts = []
                    for pl in sh["pls"]:
                        m45 = ", запил 45°" if pl["has_miter"] else ""
                        foid = f' [из остатка {pl["from_oid"]}]' if pl["from_oid"] else ""
                        instr_parts.append(f'{pl["id"]} ({pl["origW"]:.0f}×{pl["origH"]:.0f}{m45}) → {pl["surf"]}{foid}')
                    cards.append(f'<div class="card">{render_cutting_sheet_svg(sh, k)}<div class="sub"><b>Инструкция ({esc(sh["sid"])}):</b> {esc("; ".join(instr_parts))}</div></div>')
                add_pg(f"ПРИЛ-КР.{pi//4+1}", f"Приложение: карты раскроя плитки (лист {pi//4+1})", "Пошаговые инструкции по раскрою и использованию обрезков", "a3l",
                    f'<div class="grid2">{"".join(cards)}</div>',
                    "Красный пунктир — рез 90°. Малиновая линия — запил 45°. Зелёный — пригодный остаток с ID (≥60 мм). Розовый — отход.", "")

            if reused_ledger:
                ed_map = {"left":"Лев.зав.","right":"Прав.зав.","top":"Верх.зав.","bottom":"Низ.зав."}
                for pi in range(0, len(reused_ledger), 24):
                    ch = reused_ledger[pi:pi+24]
                    lrows = []
                    for o in ch:
                        es = ", ".join(ed_map[k] for k, v in o["edges"].items() if v == "factory") or "Резаные"
                        lrows.append(f'<tr><td><b>{esc(o["oid"])}</b></td><td>{esc(o["sid"])}</td><td>{o["w"]:.0f}×{o["h"]:.0f}</td><td>{esc(es)}</td><td>{esc(o["src_pid"])} ({esc(o["src_surf"])})</td><td><b>{esc(o["dst_pid"])}</b> ({esc(o["dst_surf"])})</td></tr>')
                    add_pg(f"ПРИЛ-ОСТ.{pi//24+1}", "Приложение: журнал повторного использования обрезков", f"Повторно использовано: {len(reused_ledger)} обрезков (0 дублей)", "a4p",
                        '<table><thead><tr><th>ID обрезка</th><th>Заготовка</th><th>Размер, мм</th><th>Кромки</th><th>Получен от</th><th>Использован для</th></tr></thead><tbody>' + "".join(lrows) + '</tbody></table>',
                        "Каждый ID остатка используется строго однократно.", "")

    # Prepend Sheet 1: TOC + Electrical Mounting Readiness Audit
    toc_rows = "".join(f'<tr><td><b>{i+2}</b></td><td><b>{esc(c)}</b></td><td>{esc(t)}</td><td>{esc(f)}</td></tr>' for i, (c, t, f, _) in enumerate(pages))
    if el["blocking_errors"]:
        readiness_box = f'<div class="box-err"><b>ОШИБКИ ПРИВЯЗКИ ЭЛЕКТРОТОЧЕК ({len(el["blocking_errors"])} — МОНТАЖ ЗАБЛОКИРОВАН):</b> ' + "; ".join(esc(x) for x in el["blocking_errors"][:5]) + '</div>'
    elif el["lighting_status"] == "incomplete_unassigned":
        readiness_box = f'<div class="box-err"><b>СТАТУС ГОТОВНОСТИ ЭО:</b> привязки розеток/выводов проверены (0 ошибок, синхронизация План ↔ ЭО-Р ↔ ЭО-СП: 100%), однако <b>{esc(el["lighting_label"])}</b>.</div>'
    elif el["lighting_status"] == "partial_incomplete":
        readiness_box = f'<div class="box-warn"><b>СТАТУС ГОТОВНОСТИ ЭО:</b> размерные привязки проверены (0 ошибок), однако <b>{esc(el["lighting_label"])}</b> (см. лист ЭО-04).</div>'
    else:
        readiness_box = '<div class="box-ok"><b>СТАТУС ГОТОВНОСТИ ЭО:</b> все привязки электроточек (План ↔ ЭО-Р ↔ ЭО-СП) и группы освещения проверены (0 ошибок).</div>'

    toc_main = (
        '<table class="compact"><thead><tr><th style="width:8%">Лист</th><th style="width:16%">Шифр</th><th style="width:62%">Наименование листа</th><th style="width:14%">Формат</th></tr></thead><tbody>'
        '<tr><td><b>1</b></td><td><b>ОД-01</b></td><td>Ведомость рабочих чертежей и общие данные</td><td>A4 книж.</td></tr>'
        + toc_rows + '</tbody></table>'
        f'<div class="box-ok"><b>Сводка проекта (универсальный движок FlatDesigner):</b> помещений: <b>{len(rooms)}</b> ({exp_tot:.2f} м²) · электроточек с привязкой: <b>{len(el["pts_by_id"])}</b> (развёрток ЭО-Р: <b>{(len(all_elec_walls)+1)//2}</b>) · групп света: <b>{len(el["groups"])}</b> · площадь плитки: <b>{tot_tile_area:.2f} м²</b> ({tot_purch_opt} шт к закупке, {tot_reused} обрезков, {total_miter_m:.2f} м.п. запила 45°).</div>'
        + readiness_box
    )
    if compact:
        audit = el["blocking_errors"] + el["incomplete_warns"] + el["anomalies"]
        tile_alerts = []
        if optimize_cuts:
            tile_alerts.append("Раскладка плитки — предложенный вариант оптимизации; изменения сетки указаны на листах ПЛ. Исходный JSON не перезаписывается.")
        if all_micro_slivers:
            tile_alerts.append(f"Плитка: {len(all_micro_slivers)} подрезок шириной менее 10 мм исключены из расчёта; узкую подрезку необходимо согласовать.")
        for rr in rooms:
            for it in rr.get("items", []):
                ni = (it.get("bathScreen297") or {}).get("niche") or {}
                if ni.get("enabled") and not all(float(ni.get(k) or 0)>0 for k in ("width","height","depth")):
                    tile_alerts.append(f"{rr['name']}: параметры ниши экрана ванны неполные; высоту и глубину уточнить до заказа.")
        warnings = "".join(f"<li>{esc(a)}</li>" for a in audit+tile_alerts)
        toc_main = (
            '<div class="compacttoc"><div><table><thead><tr><th>Лист</th><th>Шифр</th><th>Наименование</th><th>Формат</th></tr></thead><tbody>'
            '<tr><td>1</td><td>ОД-01</td><td>Состав комплекта</td><td>A3 альб.</td></tr>'
            + toc_rows + '</tbody></table></div><div><h3>Требует уточнения до работ</h3>'
            + (f'<ul class="audit">{warnings}</ul>' if warnings else '<p>По автоматической проверке замечаний нет.</p>')
            + '<p>Исходный проект не изменён. Размеры в мм. Высоты — от чистого пола.</p></div></div>')
    toc_page = sheet_frame("ОД-01", "Ведомость рабочих чертежей и общие данные", "Рабочие чертежи", "a3l" if compact else "a4p", toc_main, "1. Все размеры в мм, площади в м². 2. Исходные данные JSON не изменяются.", "")
    all_pages = [toc_page] + [p[3] for p in pages]
    tot_p = len(all_pages)
    numbered = [pg.replace("__PNO__", f"Лист {i+1} из {tot_p}") for i, pg in enumerate(all_pages)]

    doc_html = f"""<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>
    @page a4p {{ size: A4 portrait; margin: 9mm; }}
    @page a3l {{ size: A3 landscape; margin: 9mm; }}
    body {{ font-family: "DejaVu Sans", Arial, sans-serif; color: #1e293b; font-size: 7.5pt; margin: 0; }}
    .page {{ page-break-after: always; display: flex; flex-direction: column; box-sizing: border-box; }}
    .page.a4p {{ page: a4p; min-height: 277mm; }}
    .page.a3l {{ page: a3l; min-height: 277mm; }}
    .page:last-child {{ page-break-after: auto; }}
    .topbar {{ display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1.8px solid #0f766e; padding-bottom: 1.8mm; margin-bottom: 2.2mm; }}
    .topbar .brand {{ font-size: 7.5pt; font-weight: 700; color: #0f766e; letter-spacing: 0.6px; }}
    .topbar .stitle {{ font-size: 10.2pt; font-weight: 700; color: #0f172a; }}
    .topbar .scode {{ font-size: 8pt; font-weight: 700; color: #334155; }}
    .body {{ flex: 1; }}
    .planlay {{ display: grid; grid-template-columns: 1fr 78mm; gap: 3.5mm; align-items: start; }}
    .planmain {{ border: 0.6px solid #cbd5e1; padding: 1.5mm; background: #fff; }}
    .planmain svg {{ width: 100%; height: auto; max-height: 230mm; display: block; }}
    .planside {{ display: flex; flex-direction: column; gap: 2.5mm; }}
    .sideblock {{ border: 0.6px solid #cbd5e1; padding: 2mm; background: #fafbfc; }}
    .sideblock h3 {{ font-size: 8pt; color: #0f766e; margin: 0 0 1.5mm; border-bottom: 0.5px solid #cbd5e1; padding-bottom: 0.8mm; }}
    .sideblock p {{ font-size: 6.9pt; margin: 0; line-height: 1.42; }}
    ul.leg {{ list-style: none; padding: 0; margin: 0; font-size: 6.9pt; line-height: 1.52; }}
    ul.leg i {{ display: inline-block; width: 10px; height: 8px; margin-right: 5px; vertical-align: middle; }}
    .diaflay {{ display: grid; grid-template-columns: 80mm 1fr; gap: 3.2mm; align-items: start; }}
    .diafleft {{ display: flex; flex-direction: column; gap: 2.2mm; }}
    .diafleft svg {{ width: 100%; height: auto; border: 0.6px solid #cbd5e1; }}
    .diafright {{ display: flex; flex-direction: column; gap: 2.2mm; }}
    .stripbox {{ border: 0.6px solid #cbd5e1; padding: 1.2mm; background: #fff; }}
    .stripbox svg {{ width: 100%; height: auto; display: block; }}
    .svgbox {{ border: 0.6px solid #cbd5e1; padding: 1.5mm; background: #fff; margin-bottom: 2mm; }}
    .svgbox svg {{ width: 100%; height: auto; max-height: 195mm; display: block; }}
    .grid2 {{ display: grid; grid-template-columns: 1fr 1fr; gap: 3mm; align-items: start; }}
    .grid3 {{ display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 2.8mm; align-items: start; }}
    .ncard, .card {{ border: 0.6px solid #cbd5e1; padding: 1.5mm; background: #fff; }}
    .ncard svg, .card svg {{ width: 100%; height: auto; display: block; }}
    .card .sub {{ font-size: 6.5pt; color: #334155; margin-top: 1mm; line-height: 1.3; }}
    h3 {{ font-size: 8.3pt; color: #0f766e; margin: 2.2mm 0 1mm; }}
    table {{ width: 100%; border-collapse: collapse; margin-bottom: 1.8mm; font-size: 6.8pt; }}
    table.mini {{ font-size: 6.5pt; margin-bottom: 0; }}
    table.compact {{ font-size: 6.4pt; }}
    th {{ background: #e8f3f1; text-align: left; padding: 1.0mm 1.3mm; border: 0.5px solid #94a3b8; color: #0f172a; }}
    td {{ padding: 0.9mm 1.3mm; border: 0.5px solid #cbd5e1; vertical-align: top; }}
    tr.tot td {{ background: #f1f5f9; }}
    .box-ok {{ background: #ecfdf5; border: 0.8px solid #10b981; padding: 1.8mm 2.3mm; margin-top: 1.8mm; font-size: 7pt; }}
    .box-warn {{ background: #fffbeb; border: 0.8px solid #d97706; padding: 1.6mm 2.3mm; margin-top: 1.8mm; font-size: 6.7pt; color: #78350f; }}
    .box-err {{ background: #fef2f2; border: 1.1px solid #dc2626; padding: 1.8mm 2.3mm; margin-top: 1.8mm; font-size: 6.9pt; color: #991b1b; }}
    .box-warn ul.cols2 {{ columns: 2; column-gap: 6mm; margin: 1mm 0 0 4mm; padding: 0; }}
    .box-err ul {{ margin: 1mm 0 0 4mm; padding: 0; }}
    .compacttoc {{ display:grid; grid-template-columns: 1.15fr 1fr; gap: 7mm; }}
    .audit {{ font-size: 7.5pt; margin: 0; padding-left: 5mm; line-height: 1.4; }}
    .audit li {{ margin-bottom: 1.4mm; }}
    .compactstrip svg {{ width:100%; height:auto; display:block; }}
    .tilebottom {{ display:grid; grid-template-columns: 1fr 1.05fr 1.2fr; gap: 4mm; align-items:start; }}
    .tilebottom svg {{ width:100%; height:auto; display:block; max-height: 84mm; }}
    .tilebottom > div:last-child svg {{ max-height:57mm; }}
    .tilebottom > div:first-child svg {{ max-height:65mm; }}
    .tilebottom h3 {{ margin: .8mm 0 1mm; color:#1e293b; border-bottom:.5px solid #94a3b8; }}
    .tilecont {{ display:grid; grid-template-columns: 100mm 120mm; gap:6mm; }}
    .tilecont svg {{ width: 100%; max-height:90mm; }}
    .nodegrid {{ display:grid; grid-template-columns: repeat(4,1fr); gap:1.6mm; }}
    .nodecompact {{ border: .5px solid #cbd5e1; }}
    .nodecount {{ margin: .4mm 1.7mm 1.3mm; font-size: 7.3pt; line-height:1.25; }}
    .shortwarn {{ margin: 0; color:#991b1b; font-size:7.3pt; }}
    .nodecompact svg {{ width:100%; height:auto; display:block; max-height:74mm; }}
    table.compactpoints {{ font-size:7.6pt; }}
    table.compactpoints th, table.compactpoints td {{ padding:.85mm 1.15mm; }}
    .bottombar {{ margin-top: auto; padding-top: 1.8mm; border-top: 0.8px solid #94a3b8; display: grid; grid-template-columns: 1fr 132mm; gap: 4mm; align-items: end; }}
    .page.a4p .bottombar {{ grid-template-columns: 1fr 98mm; }}
    .notes {{ font-size: 6.3pt; color: #475569; line-height: 1.32; }}
    table.stamp {{ margin: 0; font-size: 6.3pt; border: 1px solid #0f172a; }}
    table.stamp td {{ border: 0.5px solid #64748b; padding: 0.8mm 1.3mm; }}
    table.stamp td.st-title {{ width: 44%; text-align: center; vertical-align: middle; }}
    table.stamp td.st-logo {{ width: 16%; text-align: center; vertical-align: middle; background: #0f766e; color: #fff; }}
    table.stamp td.st-logo b {{ font-size: 8.8pt; }}
    </style></head><body>{"".join(numbered)}</body></html>"""

    doc = weasyprint.HTML(string=doc_html).render()
    if compact and len(doc.pages) != tot_p:
        raise RuntimeError(f"PDF pagination mismatch: {tot_p} logical versus {len(doc.pages)} physical pages")
    doc.write_pdf(pdf_out_path)
    return {
        "project": proj.get("name"),
        "rooms": len(rooms),
        "pages": tot_p,
        "a3l": int(compact) + sum(1 for p in pages if p[2] == "A3 альб."),
        "a4p": int(not compact) + sum(1 for p in pages if p[2] == "A4 книж."),
        "size_kb": round(os.path.getsize(pdf_out_path) / 1024.0, 1),
        "elec_points": len(el["pts_by_id"]),
        "elec_mounting_walls": len(all_elec_walls),
        "elec_blocking_errors": len(el["blocking_errors"]),
        "elec_lighting_status": el["lighting_status"],
        "elec_groups": len(el["groups"]),
        "elec_anomalies": len(el["anomalies"]),
        "tile_area_m2": round(tot_tile_area, 3),
        "tile_net_opt": tot_net_opt,
        "tile_purch_opt": tot_purch_opt,
        "tile_purch_cons": tot_purch_cons,
        "reused_offcuts": tot_reused,
        "micro_slivers_filtered": len(all_micro_slivers),
        "miter_m": round(total_miter_m, 2),
    }

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: universal_doc_generator.py <input.json> <output.pdf> [--strict] [--detailed] [--cutting] [--optimize-cuts]")
        sys.exit(1)
    strict = "--strict" in sys.argv[3:]
    res = generate_universal_pdf(sys.argv[1], sys.argv[2], strict_mounting_gate=strict, compact="--detailed" not in sys.argv[3:], include_cutting_appendix="--cutting" in sys.argv[3:], optimize_cuts="--optimize-cuts" in sys.argv[3:])
    print(json.dumps(res, ensure_ascii=False))
