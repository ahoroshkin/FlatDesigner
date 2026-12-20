import json
import unittest
from function_loop import ROOT, dispatch, run


class FunctionLoopTests(unittest.TestCase):
    def test_round_trip(self):
        scene=json.loads((ROOT/"results/scene.json").read_text())
        room=scene["rooms"][0]["id"]
        kind="wc"
        pose=dispatch(scene,[],[dict(action="find",room=room,type=kind)])["responses"][0][0]
        calls=[]
        def send(body):
            calls.append(body)
            if len(calls)==1:
                return {"candidates":[{"content":{"role":"model","parts":[{"functionCall":{
                    "name":"geometry_batch","id":"fixture",
                    "args":{"operations":[dict(action="place",room=room,type=kind,id="wc1",pose=pose)]}
                }}]}}]}
            return {}
        best=run(send,scene,"Санузел")
        self.assertEqual(best[0]["id"],"wc1")
        self.assertEqual(calls[1]["contents"][-1]["parts"][0]["functionResponse"]["id"],"fixture")


if __name__ == "__main__":
    unittest.main()
