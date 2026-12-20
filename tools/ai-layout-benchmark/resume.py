"""Повтор незавершённого этапа по сохранённому запросу и текущему журналу."""
import argparse
import json
import subprocess
import sys
from pathlib import Path
from benchmark import LIMITS,OUT,ROOT,models
from experiment import geometry,drawing

def resume(model):
    directory=OUT/model
    metrics=json.loads((directory/"metrics.json").read_text())
    scene=json.loads((OUT/"scene.json").read_text())
    for stage in ["initial","revision"]:
        result=directory/(stage+".plan.json")
        if result.exists():continue
        path=directory/(stage+".request.json")
        if not path.exists():return
        body=json.loads(path.read_text())
        proc=subprocess.run([sys.executable,str(ROOT/"benchmark.py"),"--model",model,"--prompt",str(path)],capture_output=True,text=True)
        record={"stage":stage}
        metrics.append(record)
        if proc.returncode:
            record["error"]=proc.stderr.strip()[-180:]
        else:
            latest=Path(proc.stdout.strip())
            data=json.loads(latest.read_text());resp=data["response"]
            record.update(seconds=data["seconds"],usage=resp.get("usageMetadata"))
            content=resp["candidates"][0]["content"]["parts"]
            plan=json.loads("".join(p.get("text","") for p in content if not p.get("thought")))
            check=geometry("check",dict(scene=scene,plan=plan))
            record["errors"]=check["errors"]
            result.write_text(json.dumps(plan,ensure_ascii=False,indent=2))
            (directory/(stage+".svg")).write_text(drawing(scene,check["placed"]))
            if stage=="initial" and check["errors"]:
                body["contents"][0]["parts"][0]["text"]+=" Исправь предыдущий ответ: "+json.dumps(plan,ensure_ascii=False)+" Замечания: "+json.dumps(check["errors"])
                (directory/"revision.request.json").write_text(json.dumps(body))
        (directory/"metrics.json").write_text(json.dumps(metrics,ensure_ascii=False))
        if proc.returncode:return

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("model",choices=LIMITS)
    args=parser.parse_args()
    models()
    resume(args.model)
