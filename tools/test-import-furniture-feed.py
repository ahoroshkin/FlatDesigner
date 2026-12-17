#!/usr/bin/env python3
"""Synthetic fixtures only. No supplier data or network requests."""
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("importer", Path(__file__).with_name("import-furniture-feed.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

CFG = {
    "source_label": "synthetic-test", "source_date": "2026-12-18",
    "region_confirmed": False, "category_map": {"floor": "kmod"},
    "fields": {"sku": "vendorCode", "name": "name", "url": "url",
               "category": "category_name", "width": "param:Width",
               "depth": "param:Depth", "height": "param:Height",
               "price": "price", "currency": "currencyId"},
    "units": {"width": "cm", "depth": "cm", "height": "cm"}
}

def row(i):
    return {"vendorCode": "TEST_" + str(i), "name": "SYNTHETIC",
            "url": "https://hoff.ru/test-fixture", "category_name": "floor",
            "param:Width": {"value": "60", "unit": "cm"},
            "param:Depth": {"value": "52,6", "unit": "cm"},
            "param:Height": {"value": "720", "unit": "mm"},
            "price": "100", "currencyId": "RUB"}

class ImportTest(unittest.TestCase):
    def test_batch(self):
        data = [row(i) for i in range(100)]
        data += [row(3), dict(row(4), name="conflict"),
                 dict(row(101), vendorCode=""), dict(row(102), url="https://hoff.ru.evil.example/"),
                 dict(row(103), **{"param:Height": "-1"}),
                 dict(row(104), category_name="unknown")]
        result, report = m.collect(data, CFG, "hoff", {"hoff:TEST_0"}, 100)
        self.assertEqual(len(result["products"]), 98)
        self.assertEqual(len({p["id"] for p in result["products"]}), 98)
        self.assertEqual(report["counts"]["identical_duplicate"], 1)
        self.assertEqual(report["counts"]["conflicting_duplicate"], 1)
        for k in ("invalid_sku", "missing_name_or_official_url", "missing_or_invalid_dimensions", "unmapped_category"):
            self.assertEqual(report["counts"][k], 1)
        p = result["products"][0]
        self.assertEqual(p["dimensions"], {"width":600,"depth":526,"height":720})
        self.assertIsNone(p["price"]["amount"])
        self.assertIsNone(p["image"]["url"])
    def test_xml_and_csv_and_json(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td)/"test.xml"
            p.write_text('<yml_catalog><shop><categories><category id="1">floor</category></categories><offers><offer id="X"><vendorCode>TEST_1</vendorCode><name>SYNTHETIC</name><url>https://hoff.ru/test-fixture</url><categoryId>1</categoryId><param name="Width" unit="cm">60</param><param name="Depth" unit="cm">52.6</param><param name="Height" unit="mm">720</param></offer></offers></shop></yml_catalog>', encoding="utf-8")
            self.assertEqual(len(m.collect(m.rows(p), CFG, "hoff", set(), 100)[0]["products"]),1)
            p.write_text('<!DOCTYPE x [<!ENTITY z "x">]><x/>',encoding="utf-8")
            with self.assertRaises(ValueError):
                list(m.rows(p))
            p = Path(td)/"test.csv"
            p.write_text("vendorCode,name\nTEST_1,SYNTHETIC\n",encoding="utf-8")
            self.assertEqual(list(m.rows(p))[0]["vendorCode"],"TEST_1")
            p = Path(td)/"test.json"
            p.write_text(json.dumps({"products":[{"productItem":123,"productParams":[{"paramName":"Width","paramValue":"60"}]}]}),encoding="utf-8")
            self.assertEqual(list(m.rows(p))[0]["param:Width"]["value"],"60")
    def test_limit_and_units(self):
        result,_ = m.collect([row(i) for i in range(100)], CFG, "hoff", set(), 50)
        self.assertEqual(len(result["products"]),50)
        self.assertIsNone(m.dim("60",None))
        self.assertIsNone(m.dim("NaN","cm"))
        self.assertIsNone(m.dim(True,"cm"))
        self.assertIsNone(m.dim("12000","mm"))
        self.assertEqual(m.dim("0.6","m"),600)

if __name__ == "__main__":
    unittest.main()
