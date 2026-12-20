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

    @unittest.skipUnless(os.environ.get("FLATDESIGNER_KNOWLEDGE_V2"),"путь v2 не задан")
    def test_v2_contract_and_bad_expectations(self):
        import json
        from knowledge import inspect_archive,scene_context
        path=pathlib.Path(os.environ["FLATDESIGNER_KNOWLEDGE_V2"])
        audit=inspect_archive(path)
        self.assertEqual((audit["total"],len(audit["modules"]),audit["sources"],audit["scenarios"]),(181,20,24,60))
        self.assertEqual(audit["invalid_scenario_references"],["TC_038","TC_052","TC_057"])
        self.assertEqual(audit["execution"]["unknown"],57)
        self.assertEqual(audit["execution"]["quarantined"],3)
        self.assertEqual(audit["unexpected_invalid_scenarios"],[])
        rules=load_knowledge(path)
        scene=json.loads(pathlib.Path(__file__).with_name("results").joinpath("scene.json").read_text())
        context=scene_context(rules,scene,jurisdiction="RU_MKD",characters=1200)
        self.assertTrue(context)
        self.assertLessEqual(sum(len(s)+1 for s in context),1200)
