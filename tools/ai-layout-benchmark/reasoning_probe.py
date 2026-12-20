"""Одна проверка LOW на модель. Учитывается в общем журнале попыток."""
import json
import subprocess
import sys
import time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from benchmark import LIMITS,OUT,ROOT,models

def probe(model):
    directory=OUT/model
    directory.mkdir(exist_ok=True)
    path=directory/"thinking.request.json"
    path.write_text(json.dumps({"contents":[{"parts":[{"text":"Return JSON with field sum equal to 2+3."}]}],"generationConfig":{"responseMimeType":"application/json","thinkingConfig":{"thinkingLevel":"LOW"}}}))
    start=time.monotonic()
    proc=subprocess.run([sys.executable,str(ROOT/"benchmark.py"),"--model",model,"--prompt",str(path)],capture_output=True,text=True)
    record={"stage":"thinking-low","seconds":round(time.monotonic()-start,2)}
    if proc.returncode:
        record["error"]=proc.stderr.strip()[-180:]
    else:
        path=Path(proc.stdout.strip())
        data=json.loads(path.read_text())
        record.update(seconds=data["seconds"],usage=data["response"].get("usageMetadata",{}))
    (directory/"thinking.json").write_text(json.dumps([record]))

if __name__=="__main__":
    models()
    with ThreadPoolExecutor(3) as pool:list(pool.map(probe,LIMITS))
