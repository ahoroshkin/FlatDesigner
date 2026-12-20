"""Один независимый повтор того же запроса для оценки стабильности."""
import json
import pathlib
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from benchmark import LIMITS,OUT,ROOT,models
from experiment import geometry

def repeat(model):
    directory=OUT/model
    cmd=[sys.executable,str(ROOT/"benchmark.py"),"--model",model,"--prompt",str(directory/"initial.request.json")]
    proc=subprocess.run(cmd,capture_output=True,text=True)
    record={"stage":"repeat"}
    if proc.returncode:
        record["error"]=proc.stderr.strip()[-180:]
    else:
        raw=json.loads(pathlib.Path(proc.stdout.strip()).read_text())
        record.update(seconds=raw["seconds"],usage=raw["response"].get("usageMetadata"))
        try:
            parts=raw["response"]["candidates"][0]["content"]["parts"]
            plan=json.loads("".join(p.get("text","") for p in parts if not p.get("thought")))
            check=geometry("check",dict(scene=json.loads((OUT/"scene.json").read_text()),plan=plan))
            record.update(items=len(plan["items"]),errors=len(check["errors"]))
        except (ValueError,KeyError):record["invalid"]=True
    (directory/"repeat.json").write_text(json.dumps([record]))

if __name__=="__main__":
    models()
    with ThreadPoolExecutor(3) as pool:list(pool.map(repeat,LIMITS))
