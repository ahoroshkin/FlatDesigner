import pathlib
import unittest
from rules import load_rules,evaluate_rules


class RulesTests(unittest.TestCase):
    def test_statuses(self):
        rules=load_rules(pathlib.Path(__file__).with_name("rules-experimental.json"))
        facts={"outside_area_mm2":4,"accessible_at_600_mm":True,"requires_connection":True}
        self.assertEqual([r["status"] for r in evaluate_rules(rules,facts)],["failed","passed","unknown"])
        facts["requires_connection"]=False
        self.assertEqual(evaluate_rules(rules,facts)[2]["status"],"not_applicable")
