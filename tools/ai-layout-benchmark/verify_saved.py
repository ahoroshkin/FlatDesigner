"""Повтор независимой проверки опубликованных результатов без ключа и сети."""
import json
import sys
from access import evaluate
from benchmark import ROOT
from experiment import geometry

results=ROOT/"results"
scene=json.loads((results/"scene.json").read_text())
checks = {}
for model in json.loads((results/"metrics.json").read_text()):
    for stage, expected in model["plans"].items():
        name=model["model"].replace(" ","-")+"-"+stage
        plan=json.loads((results/(name+".json")).read_text())
        actual=geometry("check",dict(scene=scene,plan=plan))
        checks[name] = {"base":actual["errors"], "filtered":actual["confirmed"],
                        "additional":evaluate(scene,plan,actual["placed"])}
        print(name, "OK")
snapshot = results/"geometry-v2.json"
if sys.argv[1:] == ["--record"]:
    snapshot.write_text(json.dumps(checks,ensure_ascii=False,indent=2)+"\n")
elif checks != json.loads(snapshot.read_text()):
    raise SystemExit("Расхождение с контрольной сводкой геометрии")
