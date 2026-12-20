"""Сводка и предпросмотр по сохранённым ответам без сети."""
import collections
import json
from benchmark import LIMITS,OUT,ROOT
from experiment import geometry,drawing
from access import evaluate

scene=json.loads((OUT/"scene.json").read_text())
dest=ROOT/"results"
dest.mkdir(exist_ok=True)
table=[]
for model in LIMITS:
    directory=OUT/model
    metrics=json.loads((directory/"metrics.json").read_text())
    row={"model":model,"requests":len((OUT/(model+".lock")).read_text().splitlines()),
         "calls":[],"plans":{}}
    if (directory/"first-attempt.json").exists():
        metrics=json.loads((directory/"first-attempt.json").read_text())+metrics
    if (directory/"thinking.json").exists():
        metrics+=json.loads((directory/"thinking.json").read_text())
    if (directory/"repeat.json").exists():
        metrics+=json.loads((directory/"repeat.json").read_text())
    for r in metrics:
        call={k:r[k] for k in ("stage","seconds","error","items","invalid") if k in r}
        if "timeout" in call.get("error","").lower():call["error"]="Тайм-аут ответа"
        if "RemoteDisconnected" in call.get("error",""):call["error"]="Соединение закрыто до получения ответа"
        call["tokens"]=r.get("usage",{}).get("totalTokenCount")
        usage=r.get("usage") or {}
        call["input_tokens"]=usage.get("promptTokenCount")
        call["output_tokens"]=usage.get("candidatesTokenCount")
        call["thinking_tokens"]=usage.get("thoughtsTokenCount")
        if r["stage"]=="probe" and r.get("parts"):
            try:call["json_ok"]=json.loads("".join(p.get("text","") for p in r["parts"] if not p.get("thought")))=={"ok":True}
            except ValueError:call["json_ok"]=False
        if r["stage"]=="vision-function":
            call["room_counts"]=[p["functionCall"]["args"].get("rooms") for p in (r.get("parts") or []) if "functionCall" in p]
        if r["stage"]=="repeat":call["base_errors"]=r.get("errors")
        row["calls"].append(call)
    signatures=[]
    for stage in ["initial","revision"]:
        path=directory/(stage+".plan.json")
        if not path.exists():continue
        plan=json.loads(path.read_text())
        check=geometry("check",dict(scene=scene,plan=plan))
        extra=evaluate(scene,plan,check["placed"])
        sig=lambda x:tuple((plan["items"][v]["room"],plan["items"][v]["type"]) if isinstance(v,int) else v for v in x)
        signatures.append(collections.Counter(map(sig,check["errors"])))
        row["plans"][stage]={"items":len(plan["items"]),"base":check["errors"],"additional":extra,"filtered":check["confirmed"]}
        safe=model.replace(" ","-")+"-"+stage
        (dest/(safe+".json")).write_text(json.dumps({k:plan[k] for k in ("items","explanation") if k in plan},ensure_ascii=False,indent=2))
        from html import escape
        svg=drawing(scene,check["placed"])[:-6]
        for obj in check["placed"]:
            it=plan["items"][obj["i"]]
            svg+=f'<text x="{it["x"]}" y="{it["y"]}" font-family="sans-serif" font-size="90" text-anchor="middle">{escape(it["type"])}</text>'
        (dest/(safe+".svg")).write_text(svg+"</svg>")
    if len(signatures)==2:
        row["removed"]=sum((signatures[0]-signatures[1]).values())
        row["new"]=sum((signatures[1]-signatures[0]).values())
    table.append(row)
(dest/"metrics.json").write_text(json.dumps(table,ensure_ascii=False,indent=2))
for r in table:
    print(r["model"],r["requests"],[(c["stage"],c.get("seconds"),c["tokens"],c.get("room_counts"),c.get("error")) for c in r["calls"]],[(s,p["items"],len(p["base"]),len(p["additional"])) for s,p in r["plans"].items()],r.get("removed"),r.get("new"))
