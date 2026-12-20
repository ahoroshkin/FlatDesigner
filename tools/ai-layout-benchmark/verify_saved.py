"""Повтор независимой проверки опубликованных результатов без ключа и сети."""
import json
from access import evaluate
from benchmark import ROOT
from experiment import geometry

results=ROOT/"results"
scene=json.loads((results/"scene.json").read_text())
for model in json.loads((results/"metrics.json").read_text()):
    for stage, expected in model["plans"].items():
        name=model["model"].replace(" ","-")+"-"+stage
        plan=json.loads((results/(name+".json")).read_text())
        actual=geometry("check",dict(scene=scene,plan=plan))
        if (actual["errors"]!=expected["base"] or actual["confirmed"]!=expected["filtered"]
                or evaluate(scene,plan,actual["placed"])!=expected["additional"]):
            raise SystemExit("Расхождение "+name)
        print(name,"OK")
