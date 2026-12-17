#!/usr/bin/env python3
"""Offline import of authorized supplier exports. No site scraping."""
import argparse, csv, json, re, math, sys
from pathlib import Path
from datetime import date
from urllib.parse import urlparse
import xml.etree.ElementTree as ET
from collections import Counter

VENDORS = {"hoff": ("Hoff", "hoff.ru"), "lemanapro": ("Лемана ПРО", "lemanapro.ru"), "vivat": ("VIVAT", "mebel.com"), "sbk": ("SbkHome", "sbkhome.ru")}
TYPES = {"kmod", "kmodw", "kpen"}
REGION = "Санкт-Петербург"

def rows(path):
    if path.suffix.lower() in (".xml", ".yml"):
        # Reject DTD/entity declarations; only trusted, authorized exports.
        raw = path.read_bytes()
        raw.decode("utf-8-sig")  # reject non-UTF8 XML before checking declarations
        if re.search(br"<!\s*(DOCTYPE|ENTITY)", raw, re.I):
            raise ValueError("DTD/entity declarations not accepted")
        root = ET.fromstring(raw)
        categories = {e.get("id"): e.text for e in root.findall(".//categories/category")}
        for offer in root.findall(".//offer"):
            row = {e.tag: e.text for e in offer if e.tag != "param"}
            row["offer_id"] = offer.get("id")
            row["available"] = offer.get("available")
            row["category_name"] = categories.get(row.get("categoryId"))
            for p in offer.findall("param"):
                key = "param:" + str(p.get("name"))
                val = {"value": p.text, "unit": p.get("unit")}
                if key in row and row[key] != val:
                    raise ValueError("Conflicting repeated parameter: " + key)
                row[key] = val
            yield row
    elif path.suffix.lower() == ".csv":
        with path.open(encoding="utf-8-sig", newline="") as f:
            yield from csv.DictReader(f)
    else:
        obj = json.loads(path.read_text(encoding="utf-8-sig"))
        if isinstance(obj, dict) and isinstance(obj.get("products"), list):
            obj = obj["products"]
        if not isinstance(obj, list):
            raise ValueError("JSON export must be an array of records; unwrap API response first")
        for row in obj:
            if isinstance(row, dict) and isinstance(row.get("productParams"), list):
                row = dict(row)
                for p in row["productParams"]:
                    key = "param:" + str(p.get("paramName"))
                    val = {"value": p.get("paramValue"), "unit": p.get("paramUnit")}
                    if key in row and row[key] != val:
                        raise ValueError("Conflicting repeated parameter: " + key)
                    row[key] = val
            yield row

def get(row, path):
    if not path:
        return None
    if path in row:
        return row[path] if row[path] != "" else None
    for key in path.split("."):
        if not isinstance(row, dict):
            return None
        row = row.get(key)
    return row if row != "" else None

def number(value):
    if value is None or isinstance(value, bool):
        return None
    try:
        n = float(str(value).strip().replace(",", "."))
        return n if math.isfinite(n) else None
    except (ValueError, TypeError):
        return None

def dim(value, default_unit):
    unit = default_unit
    if isinstance(value, dict):
        unit = value.get("unit") or unit
        value = value.get("value")
    units = {"mm": 1, "мм": 1, "cm": 10, "см": 10, "m": 1000, "м": 1000}
    n = number(value)
    if n is None or unit not in units:
        return None
    n *= units[unit]
    return n if 0 < n <= 10000 else None

def official(url, host):
    if not isinstance(url, str):
        return False
    u = urlparse(url)
    return u.scheme == "https" and not u.username and not u.password and (u.hostname == host or (u.hostname or "").endswith("." + host))

def normalize(row, cfg, vendor):
    if not isinstance(row, dict):
        return None, "invalid_record"
    name, host = VENDORS[vendor] if vendor in VENDORS else (cfg["vendor_name"], cfg["vendor_domain"])
    f = cfg["fields"]
    v = lambda key: get(row, f.get(key))
    raw_sku = v("sku")
    sku = str(raw_sku).strip() if isinstance(raw_sku, (str, int)) and not isinstance(raw_sku, bool) else ""
    if not re.fullmatch(r"[A-Za-z0-9_-]+", sku):
        return None, "invalid_sku"
    title, url = v("name"), v("url")
    if not isinstance(title, str) or not title.strip() or not official(url, host):
        return None, "missing_name_or_official_url"
    # Exact source category mapping, not guesses from titles.
    cat = str(v("category") or "")
    base = cfg["category_map"].get(cat)
    if base not in TYPES:
        return None, "unmapped_category"
    dims = {k: dim(v(k), cfg.get("units", {}).get(k)) for k in ("width", "depth", "height")}
    if any(n is None for n in dims.values()):
        return None, "missing_or_invalid_dimensions"
    region_ok = cfg.get("region_confirmed") is True
    price = number(v("price")) if region_ok and v("currency") == "RUB" else None
    if price is not None and price < 0:
        price = None
    stamp = cfg.get("source_date")
    available = cfg.get("availability_map", {}).get(str(v("availability"))) if region_ok else None
    if available not in ("in_stock", "out_of_stock"):
        available = "unknown"
    return {
        "id": vendor + ":" + sku, "vendor": name, "sku": sku,
        "manufacturer": v("manufacturer"), "name": title.strip(), "url": url,
        "category": "Кухонные модули", "collection": v("collection"), "baseType": base,
        "dimensions": dims, "color": v("color"), "material": v("material"),
        "construction": {"subtype": v("subtype"), "handedness": v("handedness")},
        "price": {"amount": price, "currency": "RUB", "region": REGION, "checkedAt": stamp if price is not None else None},
        "availability": {"status": available, "checkedAt": stamp if available != "unknown" else None},
        "image": {"url": None, "rights": "unverified"},
        "verification": {"status": "imported-needs-source-audit", "source": cfg["source_label"], "sourceUrl": row.get("sourceUrl") or url, "checkedAt": stamp, "regionVerified": region_ok},
        "model": {"kind": "parametric", "geometry": "cabinet"}, "compatibility": [],
        "clearances": {"front": None, "side": None},
        "opening": {"kind": v("opening"), "handedness": v("handedness"), "travel": None}
    }, None

def collect(records, cfg, vendor, existing, limit):
    counts, candidates, conflicts = Counter(), {}, set()
    for row in records:
        counts["read"] += 1
        p, reason = normalize(row, cfg, vendor)
        if reason:
            counts[reason] += 1
            continue
        key = p["id"]
        if key in existing:
            counts["existing_id"] += 1
        elif key in conflicts:
            counts["conflicting_duplicate"] += 1
        elif key in candidates:
            if candidates[key] == p:
                counts["identical_duplicate"] += 1
            else:
                del candidates[key]
                conflicts.add(key)
                counts["conflicting_duplicate"] += 1
        else:
            candidates[key] = p
    selected = list(candidates.values())[:limit]
    counts["eligible"] = len(candidates)
    counts["selected"] = len(selected)
    missing = Counter(k for p in selected for k in ("manufacturer", "collection", "color", "material") if p[k] is None)
    missing["price"] = sum(p["price"]["amount"] is None for p in selected)
    missing["image"] = len(selected)
    return {"schemaVersion": 1, "products": selected}, {"counts": dict(counts), "missing_optional": dict(missing)}

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--vendor", required=True)
    ap.add_argument("--input", type=Path, required=True)
    ap.add_argument("--mapping", type=Path, required=True)
    ap.add_argument("--existing", type=Path, required=True)
    ap.add_argument("--output", type=Path, required=True)
    ap.add_argument("--limit", type=int, default=100)
    ap.add_argument("--authorized", action="store_true", help="Confirm permission to process this export")
    args = ap.parse_args()
    if not args.authorized or args.limit < 1:
        ap.error("Authorized export and positive limit required")
    if "catalog" in args.output.resolve().parts or args.output.resolve() in (args.input.resolve(), args.mapping.resolve(), args.existing.resolve()):
        ap.error("Output must be a separate staging file")
    cfg = json.loads(args.mapping.read_text(encoding="utf-8"))
    date.fromisoformat(cfg["source_date"])
    if args.vendor not in VENDORS and (not re.fullmatch(r"[a-z0-9_-]+", args.vendor) or not cfg.get("vendor_name") or not re.fullmatch(r"[a-z0-9.-]+\.[a-z]{2,}", cfg.get("vendor_domain", ""))):
        ap.error("Custom vendor requires slug, vendor_name and vendor_domain")
    if not cfg.get("source_label"):
        ap.error("Source label required")
    old = json.loads(args.existing.read_text(encoding="utf-8"))
    if old["schemaVersion"] != 1:
        ap.error("Expected schemaVersion 1")
    ids = [p["id"] for p in old["products"]]
    if len(ids) != len(set(ids)):
        ap.error("Existing catalog has duplicate IDs")
    result, report = collect(rows(args.input), cfg, args.vendor, set(ids), args.limit)
    with args.output.open("x", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2, allow_nan=False)
        f.write("\n")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if result["products"] else 2

if __name__ == "__main__":
    sys.exit(main())
