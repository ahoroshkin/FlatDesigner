"""Bounded Gemini tool loop. Pass the existing quota-aware send function."""
import json
import pathlib
import subprocess
import time

ROOT = pathlib.Path(__file__).resolve().parent
DECLARATION = {"name":"geometry_batch","description":"Execute room geometry, catalog, find, place, move, remove, repair or validate operations.",
 "parametersJsonSchema":{"type":"object","properties":{"operations":{"type":"array","items":{"type":"object",
 "properties":{"action":{"type":"string","enum":["project","catalog","room","find","place","move","remove","repair","validate"]},
 "room":{"type":"string"},"id":{"type":"string"},"type":{"type":"string"},
 "pose":{"type":"object","properties":{k:{"type":"number"} for k in ("x","y","ang")}}},"required":["action"]}}},"required":["operations"]}}


def dispatch(scene, items, operations):
    payload=dict(scene=scene,inventory=items,operations=operations)
    output=subprocess.check_output(["node",str(ROOT/"tool-geometry.cjs")],
                                   input=json.dumps(payload).encode(),timeout=15)
    return json.loads(output)


def run(send, scene, wishes, initial=(), turns=4, seconds=100):
    history=[{"role":"user","parts":[{"text":wishes+" Используй geometry_batch. Используй устойчивые ID предметов."}]}]
    items=list(initial)
    def score(snapshot):
        check=dispatch(scene,snapshot,[{"action":"validate","room":r["id"]} for r in scene["rooms"]])
        return (sum(not errors for errors in check["responses"]) - len(scene["rooms"]),
                len({it["room"] for it in snapshot}),len(snapshot))
    best=items
    deadline=time.monotonic()+seconds
    for _ in range(turns):
        if time.monotonic()>=deadline:
            break
        data=send({"contents":history,"tools":[{"functionDeclarations":[DECLARATION]}]})
        content=(data.get("candidates") or [{}])[0].get("content",{})
        parts=content.get("parts",[])
        replies=[]
        for part in parts[:8]:
            call=part.get("functionCall")
            if not call or call.get("name")!=DECLARATION["name"]:
                continue
            out=dispatch(scene,items,call.get("args",{}).get("operations",[]))
            items=out["items"]
            if score(items)>score(best):
                best=items
            response={"name":call["name"],"response":{"results":out["responses"]}}
            if "id" in call:
                response["id"]=call["id"]
            replies.append({"functionResponse":response})
        if not replies:
            break
        history.extend([content,{"role":"user","parts":replies}])
    return best


if __name__ == "__main__":
    import argparse
    import sys
    from benchmark import LIMITS, OUT, models

    parser=argparse.ArgumentParser()
    parser.add_argument("model",choices=LIMITS)
    parser.add_argument("scene",type=pathlib.Path)
    parser.add_argument("wishes")
    parser.add_argument("--turns",type=int,choices=range(1,5),default=4)
    args=parser.parse_args()
    models()
    def send(body):
        path=OUT/"function-loop.request.json"
        path.write_text(json.dumps(body,ensure_ascii=False))
        proc=subprocess.run([sys.executable,str(ROOT/"benchmark.py"),"--model",args.model,
                             "--prompt",str(path)],capture_output=True,text=True)
        return json.loads(pathlib.Path(proc.stdout.strip()).read_text())["response"] if proc.returncode==0 else {}
    best=run(send,json.loads(args.scene.read_text()),args.wishes,turns=args.turns)
    (OUT/"function-loop.best.json").write_text(json.dumps(best,ensure_ascii=False,indent=2))
