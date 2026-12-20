"""Локальный клиент. Ключ передаётся только в заголовке Google API."""
import argparse
import getpass
import http.client
import json
import os
import pathlib
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / "local"
OUT.mkdir(exist_ok=True, mode=0o700)
BASE = "https://generativelanguage.googleapis.com/v1beta/"
LIMITS = {"Gemini 3.6 Flash": 8, "Gemini Helium": 8, "Gemini 3.1 Flash Lite": 30}


def request(path, body=None):
    key = os.environ.get("GEMINI_API_KEY") or getpass.getpass("Gemini API key: ")
    os.environ["GEMINI_API_KEY"] = key
    req = urllib.request.Request(BASE + path, headers={"x-goog-api-key": key,
                                "Content-Type": "application/json"},
                                data=json.dumps(body).encode() if body else None)
    try:
        with urllib.request.urlopen(req, timeout=180) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        raise SystemExit(f"Google API HTTP {error.code}; автоматический повтор отключён.") from None
    except (TimeoutError, urllib.error.URLError, http.client.RemoteDisconnected):
        raise SystemExit("Тайм-аут или ошибка сети; попытка учтена.") from None


def models():
    from urllib.parse import quote
    cached = os.environ.get("AI_LAYOUT_MODEL_CATALOG")
    if cached:
        return json.loads(cached)
    result = []
    path = "models?pageSize=1000"
    while path:
        data = request(path)
        result.extend(m for m in data["models"] if "generateContent" in m.get("supportedGenerationMethods", []))
        token = data.get("nextPageToken")
        path = "models?pageSize=1000&pageToken=" + quote(token, safe="") if token else None
    result = [{k: m[k] for k in ("name", "displayName")} for m in result]
    os.environ["AI_LAYOUT_MODEL_CATALOG"] = json.dumps(result)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", choices=LIMITS)
    parser.add_argument("--prompt", type=pathlib.Path)
    parser.add_argument("--list", action="store_true")
    args = parser.parse_args()
    available = models()
    if args.list:
        for m in available:
            print(m["name"], m["displayName"])
    elif args.model and args.prompt:
        import fcntl
        matches = [m for m in available if m["displayName"].casefold() == args.model.casefold()]
        if len(matches) != 1:
            raise SystemExit("Однозначного совпадения имени модели нет.")
        with (OUT / (args.model + ".lock")).open("a+") as ledger:
            fcntl.flock(ledger, fcntl.LOCK_EX)
            ledger.seek(0)
            attempts = [float(line) for line in ledger]
            count = len(attempts)
            if count >= LIMITS[args.model]:
                raise SystemExit("Бюджет исчерпан")
            if attempts:
                time.sleep(max(0, attempts[-1] + (4.1 if LIMITS[args.model] == 30 else 12.1) - time.time()))
            body = json.loads(args.prompt.read_text())
            print(time.time(), file=ledger, flush=True)
            os.fsync(ledger.fileno())
            start = time.monotonic()
            data = request(matches[0]["name"] + ":generateContent", body)
            result = {"seconds": time.monotonic()-start, "response": data}
            output = OUT / f"{args.model}-{count+1}.json"
            output.write_text(json.dumps(result, ensure_ascii=False))
            print(output)
