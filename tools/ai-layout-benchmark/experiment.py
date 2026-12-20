"""Запуск: GEMINI_API_KEY в окружении либо скрытый ввод при первом запросе."""
import argparse
import base64
import concurrent.futures
import json
import pathlib
import subprocess
import sys
from benchmark import LIMITS, OUT, ROOT, models

def geometry(action, data):
    return json.loads(subprocess.check_output(["node", str(ROOT/"geometry.cjs"), action], input=json.dumps(data).encode()))

def drawing(scene, placed=()):
    rings=[r["points"] for r in scene["rooms"]]
    pts=sum(rings,[])
    x,y=map(min,zip(*pts)); right,bottom=map(max,zip(*pts))
    svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x-200} {y-200} {right-x+400} {bottom-y+400}">']
    for ring,color in [(p,"white") for p in rings]+[(p["box"],"#88c7a2") for p in placed]:
        coords=" ".join(f"{a},{b}" for a,b in ring)
        svg.append(f'<polygon points="{coords}" fill="{color}" stroke="black" stroke-width="24"/>')
    return "".join(svg)+"</svg>"

def test(model,scene,png):
    directory=OUT/model
    directory.mkdir(exist_ok=True)
    records=[]
    def call(stage,body):
        prompt=directory/(stage+".request.json")
        prompt.write_text(json.dumps(body))
        proc=subprocess.run([sys.executable,str(ROOT/"benchmark.py"),"--model",model,"--prompt",str(prompt)],capture_output=True,text=True)
        if proc.returncode:
            records.append(dict(stage=stage,error=proc.stderr.strip()[-180:]))
            return {}
        result=json.loads(pathlib.Path(proc.stdout.strip()).read_text());data=result["response"]
        records.append(dict(stage=stage,seconds=round(result["seconds"],2),usage=data.get("usageMetadata",{})))
        return data.get("candidates",[{}])[0].get("content",{})
    def body(text,config=None):
        return {"contents":[{"parts":[{"text":text}]}],"generationConfig":config or {}}
    jsoncfg={"responseMimeType":"application/json"}
    probe=body('Return {"ok":true}',jsoncfg)
    result=call("probe",probe)
    if result:
        query=body("Сколько отдельных контуров на рисунке? Вызови count с числом.")
        query["contents"][0]["parts"].append({"inlineData":{"mimeType":"image/png","data":png}})
        query["tools"]=[{"functionDeclarations":[{"name":"count","description":"Report room count","parameters":{"type":"OBJECT","properties":{"rooms":{"type":"INTEGER"}},"required":["rooms"]}}]}]
        records[-1]["parts"]=result.get("parts")
        records_image=call("vision-function",query)
        records[-1]["parts"]=records_image.get("parts")
        task='Спланируй всю квартиру для пары. R1 санузел, R2 кухня, столовая, гостиная и прихожая, R3 отдельная спальня. Обеспечь хранение, проходы, открывание и доступ к сетям. Не выдумывай выводы. Все items строго по каталогу, полный комплект. Центр x,y в мм, ang в градусах вдоль ширины, mount отметка низа. JSON {"items":[{"room":"R1","type":"тип","x":0,"y":0,"w":0,"d":0,"h":0,"ang":0,"mount":0}],"explanation":"обоснование и ограничения"}. Исходные данные '+json.dumps(scene,ensure_ascii=False)
        for stage in ["initial","revision"]:
            answer=call(stage,body(task,jsoncfg))
            try:
                plan=json.loads("".join(p.get("text","") for p in answer["parts"] if not p.get("thought")))
                check=geometry("check",dict(scene=scene,plan=plan))
            except (KeyError,ValueError,subprocess.CalledProcessError):
                records[-1]["invalid"]=True
                break
            records[-1]["errors"]=check["errors"]
            (directory/(stage+".svg")).write_text(drawing(scene,check["placed"]))
            (directory/(stage+".plan.json")).write_text(json.dumps(plan,ensure_ascii=False,indent=2))
            if not check["errors"]:break
            task+=' Исправь предыдущий ответ: '+json.dumps(plan,ensure_ascii=False)+' Замечания: '+json.dumps(check["errors"])
    (directory/"metrics.json").write_text(json.dumps(records,ensure_ascii=False,indent=2))
    print(model,[(r["stage"],r.get("error",len(r.get("errors",[])))) for r in records],flush=True)

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("project",type=pathlib.Path)
    args=parser.parse_args()
    scene=geometry("export",json.loads(args.project.read_text()))
    (OUT/"scene.json").write_text(json.dumps(scene,ensure_ascii=False))
    svg=OUT/"rooms.svg"
    svg.write_text(drawing(scene))
    subprocess.run(["sips","-s","format","png",str(svg),"--resampleHeightWidthMax","740","--out",str(OUT/"rooms.png")],check=True)
    png=base64.b64encode((OUT/"rooms.png").read_bytes()).decode()
    models()
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(pool.map(lambda m:test(m,scene,png),LIMITS))
