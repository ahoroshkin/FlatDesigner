import os
import pathlib
import unittest
from knowledge import condition,load_knowledge,mathematical_status,prompt_rules,relevant


class KnowledgeTests(unittest.TestCase):
    def test_formal_conditions(self):
        self.assertIsNone(condition("__import__('os')",{}))
        self.assertTrue(condition({"all":[{"field":"n","op":"ge","value":2}]},{"n":3}))
        self.assertIsNone(condition({"field":"n","op":"eq","value":2},{}))
        rule={"id":"test","conditions":[],"exceptions":[{"field":"flag","op":"eq","value":True}]}
        registry={"test":("partial",lambda _: "failed")}
        self.assertEqual(mathematical_status(rule,{},registry)["status"],"unknown")
        self.assertEqual(mathematical_status(rule,{"flag":True},registry)["status"],"not_applicable")
        self.assertFalse(mathematical_status(rule,{"flag":False},registry)["blocking"])

    @unittest.skipUnless(os.environ.get("FLATDESIGNER_KNOWLEDGE_ARCHIVE"),"путь к архиву не задан")
    def test_full_archive(self):
        path=pathlib.Path(os.environ["FLATDESIGNER_KNOWLEDGE_ARCHIVE"])
        rules=load_knowledge(path)
        self.assertEqual(len(rules),125)
        self.assertEqual(len({i["module"] for i in rules}),19)
        self.assertTrue(all(mathematical_status(r,{})["status"]=="unknown" for r in rules))
        self.assertTrue(all(r["module"]=="kitchen" for r in load_knowledge(path,["kitchen"])))
        selected=relevant(rules,modules=["kitchen"],objects=["sink"],limit=5)
        self.assertEqual(len(selected),5)
        self.assertLessEqual(sum(len(s)+1 for s in prompt_rules(selected,characters=1200)),1200)
