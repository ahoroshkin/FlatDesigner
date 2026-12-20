"""Recheck published plans with frozen inventory. No Gemini or project writes."""
import hashlib
import json
import time
from pathlib import Path
from function_loop import dispatch
from experiment import geometry
from access import evaluate

ROOT=Path(__file__).resolve().parent
SCENE=json.loads((ROOT/"results/scene.json").read_text())


def measure(scene, items):
    check=geometry("check",{"scene":scene,"plan":{"items":items,"explanation":"Контроль"}})
    missing=[r["id"] for r in scene["rooms"] if not any(i["room"]==r["id"] for i in items)]
    extra=evaluate(scene,{"items":items},check["placed"])
    return {"items":len(items),"geometry":len(check["confirmed"]),"empty_rooms":missing,
            "blocked_approaches":sum(e[-1]=="no approach from entry at 600 mm" for e in extra)}


def run_case(name, scene, items, locked=()):
    indexed=[dict(i,id=f"item-{n}",locked=n in locked) for n,i in enumerate(items)]
    before=measure(scene,indexed)
    start=time.monotonic()
    updated=dispatch(scene,indexed,[{"action":"repair","room":r["id"]} for r in scene["rooms"]])["items"]
    assert [(i["id"],i["type"],i["w"],i["d"],i["h"]) for i in indexed]==[
        (i["id"],i["type"],i["w"],i["d"],i["h"]) for i in updated]
    assert all(indexed[n]==updated[n] for n in locked)
    after=measure(scene,updated)
    return dict(case=name,before=before,after=after,changed=sum(a!=b for a,b in zip(indexed,updated)),
                seconds=round(time.monotonic()-start,3),api_calls=0,tokens=0)


if __name__=="__main__":
    path=ROOT/"results/Gemini-3.6-Flash-initial.json"
    frozen=json.loads(path.read_text())["items"]
    rows=[run_case("Вся квартира",SCENE,frozen)]
    for name,key in [("Четырёхугольник","R1"),("Контур 5 вершин","R3"),
                     ("Контур 19 вершин","R2"),("Кухня-гостиная","R2"),("Компактный санузел","R1")]:
        rooms=[r for r in SCENE["rooms"] if r["id"]==key]
        rows.append(run_case(name,dict(SCENE,rooms=rooms),[i for i in frozen if i["room"]==key]))
    rows.append(run_case("Зафиксированная мебель",SCENE,frozen,(0,1,2)))
    room={"id":"R1","points":[[0,0],[6000,0],[6000,6000],[0,6000]],"ceiling":3000,"fixed":[]}
    catalog={c["t"]:c for c in SCENE["catalog"]}
    pairs=[]
    for x in (1500,4500):
        for kind in ("dtable","chair"):
            c=catalog[kind]
            pairs.append(dict(type=kind,room="R1",x=x,y=2000,w=c["w"],d=c["d"],h=c["h"],ang=0,mount=0))
    allowed=run_case("Две допустимые пары стул–стол",dict(SCENE,rooms=[room]),pairs)
    assert allowed["before"]["geometry"]==0 and allowed["changed"]==0
    rows.append(allowed)
    print(json.dumps({"source_sha256":hashlib.sha256(path.read_bytes()).hexdigest(),"results":rows},
                     ensure_ascii=False,indent=2))
