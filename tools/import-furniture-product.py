#!/usr/bin/env python3
"""Prepare one product from a URL and optionally a locally saved HTML page.
No automatic requests, crawling, cookies, or remote JSON-LD context loading.
Review the draft manually, then reuse the existing feed importer.
"""
import argparse, importlib.util, json
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse
from datetime import date

spec = importlib.util.spec_from_file_location("feed", Path(__file__).with_name("import-furniture-feed.py"))
feed = importlib.util.module_from_spec(spec)
spec.loader.exec_module(feed)

class LD(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.active = False
        self.buf = []
        self.products = []
    def handle_starttag(self, tag, attrs):
        if tag == "script" and dict(attrs).get("type", "").split(";")[0].strip().lower() == "application/ld+json":
            self.active, self.buf = True, []
    def handle_data(self, data):
        if self.active:
            self.buf.append(data)
    def handle_endtag(self, tag):
        if tag == "script" and self.active:
            self.active = False
            try:
                self.products.extend(products(json.loads("".join(self.buf))))
            except json.JSONDecodeError:
                pass

def products(node):
    if isinstance(node, list):
        for x in node:
            yield from products(x)
    elif isinstance(node, dict):
        types = node.get("@type", [])
        if isinstance(types, str):
            types = [types]
        if isinstance(types, list) and any(t in ("Product","https://schema.org/Product","http://schema.org/Product") for t in types):
            yield node
        for key in ("@graph", "mainEntity", "hasVariant"):
            yield from products(node.get(key))

def quantity(v):
    if isinstance(v, dict):
        code = v.get("unitCode")
        unit = v.get("unitText") or {"MMT":"mm","CMT":"cm","MTR":"m"}.get(code)
        return feed.dim({"value":v.get("value"), "unit":unit}, None)
    return None

def draft(url, html=None, sku=None):
    nodes = []
    if html is not None:
        p = LD()
        p.feed(html)
        nodes = p.products
    if sku is not None:
        nodes = [p for p in nodes if str(p.get("sku")) == sku]
    if len(nodes) > 1:
        raise ValueError("Multiple products or variants: supply --sku or use manual draft")
    p = nodes[0] if nodes else {}
    manufacturer = p.get("manufacturer")
    if isinstance(manufacturer, dict):
        manufacturer = manufacturer.get("name")
    if not isinstance(manufacturer, str):
        manufacturer = None
    return {"sku":p.get("sku"), "name":p.get("name"), "url":url,
            "manufacturer":manufacturer, "collection":None,
            "color":p.get("color"), "material":p.get("material"),
            "width":quantity(p.get("width")), "depth":quantity(p.get("depth")),
            "height":quantity(p.get("height")), "category":None,
            "sourceUrl":url, "reviewConfirmed":False}

def write_new(path, obj):
    if "catalog" in path.resolve().parts:
        raise ValueError("Use private staging outside catalog")
    with path.open("x", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2, allow_nan=False)
        f.write("\n")

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="action", required=True)
    d = sub.add_parser("draft")
    d.add_argument("--url", required=True)
    d.add_argument("--html", type=Path)
    d.add_argument("--sku")
    d.add_argument("--output", type=Path, required=True)
    c = sub.add_parser("confirm")
    c.add_argument("--draft", type=Path, required=True)
    c.add_argument("--vendor", required=True)
    c.add_argument("--vendor-name", required=True)
    c.add_argument("--vendor-domain", required=True)
    c.add_argument("--existing", type=Path, required=True)
    c.add_argument("--output", type=Path, required=True)
    c.add_argument("--authorized", action="store_true")
    args = ap.parse_args()
    if args.action == "draft":
        u = urlparse(args.url)
        if u.scheme != "https" or not u.hostname or u.username or u.password:
            ap.error("Public HTTPS product URL required")
        html = args.html.read_text(encoding="utf-8-sig") if args.html else None
        write_new(args.output, draft(args.url, html, args.sku))
        return
    row = json.loads(args.draft.read_text(encoding="utf-8"))
    if not args.authorized or row.get("reviewConfirmed") is not True:
        ap.error("Confirm facts manually in draft and permission for intended use")
    if not feed.re.fullmatch(r"[a-z0-9_-]+", args.vendor):
        ap.error("Invalid vendor slug")
    cfg = {"vendor_name":args.vendor_name, "vendor_domain":args.vendor_domain,
           "source_label":"manual-confirmed-public-source", "source_date":date.today().isoformat(),
           "region_confirmed":False, "category_map":{k:k for k in feed.TYPES},
           "fields":{k:k for k in ("sku","name","url","category","width","depth","height","manufacturer","collection","color","material")},
           "units":{k:"mm" for k in ("width","depth","height")}}
    old = json.loads(args.existing.read_text(encoding="utf-8"))
    if old.get("schemaVersion") != 1:
        ap.error("Invalid existing catalog")
    data, report = feed.collect([row],cfg,args.vendor,{p["id"] for p in old["products"]},1)
    if not data["products"]:
        ap.error(str(report))
    data["products"][0]["verification"]["status"] = "manual-confirmed"
    write_new(args.output,data)

if __name__ == "__main__":
    main()
