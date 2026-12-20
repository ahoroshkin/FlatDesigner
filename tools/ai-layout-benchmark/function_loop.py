"""Bounded Gemini tool loop. Pass the existing quota-aware send function."""
import json
import pathlib
import subprocess
import time

ROOT = pathlib.Path(__file__).resolve().parent
DECLARATION = {"name":"geometry_batch","description":"Execute room geometry, catalog, find, place_best (catalog dimensions and automatic local coordinates), place, move, remove, repair or validate operations.",
 "parametersJsonSchema":{"type":"object","properties":{"operations":{"type":"array","items":{"type":"object",
 "properties":{"action":{"type":"string","enum":["project","catalog","room","find","place_best","place","move","remove","repair","validate","openings"]},
 "room":{"type":"string"},"id":{"type":"string"},"type":{"type":"string"},
 "pose":{"type":"object","properties":{k:{"type":"number"} for k in ("x","y","ang")}}},"required":["action"]}}},"required":["operations"]}}


INVENTORY_DECLARATION = {
    "name": "place_inventory",
    "description": "Place each requested catalog item at a locally computed position.",
    "parametersJsonSchema": {
        "type": "object",
        "properties": {"items": {"type": "array", "items": {
            "type": "object",
            "properties": {"room":{"type":"string","description":"Exact room ID, e.g. R1"},
                           "type":{"type":"string","description":"Exact catalog type, e.g. wc"},
                           "id":{"type":"string","description":"Unique ID for this item"}},
            "required":["room","type","id"]}}},
        "required":["items"]
    }
}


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
        return (-sum(len(errors) for errors in check["responses"]),
                len({it["room"] for it in snapshot}),len(snapshot))
    required={it["id"] for it in initial}
    repair=[{"action":"repair","room":r["id"]} for r in scene["rooms"]]
    best=items
    deadline=time.monotonic()+seconds
    for _ in range(turns):
        if time.monotonic()>=deadline:
            break
        data=send({"contents":history,"tools":[{"functionDeclarations":[DECLARATION, INVENTORY_DECLARATION]}]})
        content=(data.get("candidates") or [{}])[0].get("content",{})
        parts=content.get("parts",[])
        replies=[]
        for part in parts[:8]:
            call=part.get("functionCall")
            if not call or call.get("name") not in {DECLARATION["name"], INVENTORY_DECLARATION["name"]}:
                continue
            args=call.get("args",{})
            operations=args.get("operations",[])
            if call["name"]==INVENTORY_DECLARATION["name"]:
                operations=[{**entry,"action":"place_best"} for entry in args.get("items",[])]
            out=dispatch(scene,items,operations)
            if required and required!={it["id"] for it in out["items"]}:
                out["items"]=items
                out["responses"].append({"error":"Обязательный состав сохранён."})
            items=out["items"]
            repairs=[]
            if items:
                fixed=dispatch(scene,items,repair)
                items=fixed["items"]
                repairs=fixed["responses"]
            if score(items)>score(best):
                best=items
            response={"name":call["name"],"response":{"results":out["responses"],"local_repairs":repairs}}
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
