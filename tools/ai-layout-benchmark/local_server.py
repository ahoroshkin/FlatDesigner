"""Loopback-only bridge. Serve the editor and authorize POST by same origin."""
import getpass
import json
import os
import pathlib
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from benchmark import LIMITS, OUT, ROOT
from function_loop import run, dispatch
from knowledge import load_knowledge, scene_context

PORT = 8764
HOST = f"127.0.0.1:{PORT}"
ORIGIN = "http://" + HOST
REPO = ROOT.parent.parent
BUSY = threading.Lock()
STAGES = []
STATIC_MIME = {".html":"text/html; charset=utf-8",".js":"text/javascript",".json":"application/json",
               ".css":"text/css",".png":"image/png",".svg":"image/svg+xml",".woff2":"font/woff2"}


class Handler(BaseHTTPRequestHandler):
    def send_data(self, status, data, mime="application/json"):
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(data)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.end_headers()
        self.wfile.write(data)

    def json(self,status,data):
        self.send_data(status,json.dumps(data,ensure_ascii=False).encode())

    def do_GET(self):
        if self.headers.get("Host")!=HOST:
            return self.json(403,{"error":"Недопустимый хост"})
        route=urlsplit(self.path).path
        if route=="/ai-layout/status":
            return self.json(200,{"models":list(LIMITS),"stages":list(STAGES),"furnitureProfiles":json.loads((ROOT/"furniture-profiles.json").read_text())})
        if route=="/":
            route="/index.html"
        permitted=route in ("/index.html","/sw.js","/manifest.json","/tools/ai-layout-benchmark/preview.js") or route.startswith(
            ("/vendor/","/docs/guide"))
        file=(REPO/route.lstrip("/")).resolve()
        if ".." in pathlib.PurePosixPath(route).parts or not permitted or REPO not in file.parents or not file.is_file() or file.suffix not in STATIC_MIME:
            return self.json(404,{"error":"Файл недоступен"})
        self.send_data(200,file.read_bytes(),STATIC_MIME[file.suffix])

    def do_POST(self):
        if (self.path!="/ai-layout/generate" or self.headers.get("Host")!=HOST or
                self.headers.get("Origin")!=ORIGIN or self.headers.get_content_type()!="application/json"):
            return self.json(403,{"error":"Запрос разрешён из локального редактора"})
        if not BUSY.acquire(blocking=False):
            return self.json(409,{"error":"Расчёт уже запущен"})
        try:
            self.generate()
        except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError):
            self.json(422,{"error":"Не удалось завершить расчёт. Проверьте снимок и квоту."})
        finally:
            BUSY.release()

    def generate(self):
        size=int(self.headers.get("Content-Length",0))
        if not 0<size<=2_000_000: raise ValueError()
        data=json.loads(self.rfile.read(size))
        scene, snapshot, model = data["scene"],data["snapshot"],data["model"]
        if (len(snapshot)!=64 or any(c not in "0123456789abcdef" for c in snapshot)
                or model not in LIMITS or len(data["wishes"])>3000):
            raise ValueError()
        if data.get("room"):
            scene["rooms"]=[r for r in scene["rooms"] if r["id"]==data["room"]]
        STAGES.clear()
        stages=STAGES
        def send(body):
            stages.append("Запрос Gemini " + str(len(stages)+1))
            prompt=OUT/"loopback.request.json"
            prompt.write_text(json.dumps(body,ensure_ascii=False))
            try:
                proc=subprocess.run([sys.executable,str(ROOT/"benchmark.py"),"--model",model,"--prompt",str(prompt)],
                                    capture_output=True,text=True,timeout=195)
            except subprocess.TimeoutExpired:
                stages.append("Локальный тайм-аут Gemini")
                return {}
            if proc.returncode:
                stages.append(proc.stderr.strip().splitlines()[-1] if proc.stderr.strip() else "Ошибка Gemini")
                return {}
            return json.loads(pathlib.Path(proc.stdout.strip()).read_text())["response"]
        wishes=data["wishes"]+" Спланируй все переданные комнаты.  Используй place_inventory с отдельными полями room, type, id у каждого предмета. Сначала размести ключевые функциональные группы. Не удаляй предметы ради снижения числа замечаний. Доступные помещения (ID): "+str([r["id"] for r in scene["rooms"]])+". Коды каталога: "+str([i["t"] for i in scene["catalog"]])
        archive=os.environ.get("FLATDESIGNER_KNOWLEDGE_ARCHIVE")
        semantic=()
        if archive:
            semantic=scene_context(load_knowledge(pathlib.Path(archive)),scene,data.get("jurisdiction"))
            stages.append(f"Отобрано рекомендаций: {len(semantic)}")
        items=run(send,scene,wishes,turns=4,seconds=180,semantic_rules=semantic)
        stages.append("Локальное исправление и проверка")
        items=dispatch(scene,items,[{"action":"repair","room":r["id"]} for r in scene["rooms"]])["items"]
        sizing=data.get("sizing",{})
        mode=sizing.get("mode","mixed")
        if mode not in {"ready","mixed","custom"}:
            raise ValueError()
        furniture=None
        if items and (mode!="ready" or sizing.get("replaceModels")):
            stages.append("Подбор размеров и проверка подходов")
            payload={"scene":scene,"items":items,"sizing":{"mode":mode,
                "capacity":sizing.get("capacity") is True,"replaceModels":sizing.get("replaceModels") is True,
                "lockedIds":sizing.get("lockedIds",[])}}
            try:
                output=subprocess.check_output(["node",str(ROOT/"sizing-refine-api.cjs")],
                    input=json.dumps(payload).encode(),timeout=40)
                adapted=json.loads(output)
                items=adapted["items"]
                furniture=adapted["furniture"]
            except subprocess.TimeoutExpired:
                stages.append("Локальный подбор остановлен по времени")
        rooms=[r["id"] for r in scene["rooms"]]
        check=dispatch(scene,items,[{"action":"validate","room":r} for r in rooms])
        issues=[f"{room}: {item}" for room,invalid in zip(rooms,check["responses"]) for item in invalid]
        zones=dispatch(scene,items,[{"action":"openings","room":r} for r in rooms])
        unknown=[]
        for room,zone in zip(rooms,zones["responses"]):
            issues.extend(f"{room}: {i.get('item','')} — {i['code']}" for i in zone["issues"])
            unknown.extend(f"{room}: {i.get('item','')} — {i['code']}" for i in zone["unknown"])
        try:
            from access import evaluate
            from experiment import geometry
        except ModuleNotFoundError:
            unknown.append("Для оценки проходов запустите сервер из окружения с Shapely 2.")
        else:
            accessible_rooms=[r for r in scene["rooms"] if any(
                i["type"] in {"door","entry","arch"} for i in r.get("fixed",[]))]
            if accessible_rooms and items:
                plan={"items":items,"explanation":""}
                check=geometry("check",{"scene":scene,"plan":plan})
                for warning in evaluate({**scene,"rooms":accessible_rooms},plan,check["placed"]):
                    i=items[warning[0]]
                    issues.append(f"{i['room']}: {i['id']} — {warning[-1]}")
        self.json(200,{"furniture":furniture,"unknown":unknown,"snapshot":snapshot,"items":items,"issues":issues,"stages":stages})


if __name__=="__main__":
    if not os.environ.get("GEMINI_API_KEY"):
        os.environ["GEMINI_API_KEY"]=getpass.getpass("Gemini API key: ")
    print(ORIGIN,flush=True)
    ThreadingHTTPServer(("127.0.0.1",PORT),Handler).serve_forever()
