"""Read-only professional knowledge adapter. The archive is data, never code."""
import json
from zipfile import ZipFile

MAX_MEMBER = 4_000_000
UNKNOWN = "unknown"


def read_json(archive, name):
    member = archive.getinfo(name)
    if member.file_size > MAX_MEMBER:
        raise ValueError(f"Oversized knowledge member: {name}")
    return json.loads(archive.read(member))


def load_knowledge(path, modules=None):
    """Load v1-compatible archives, or named modules, without extracting anything."""
    with ZipFile(path) as archive:
        paths = {name[8:-5]:name for name in archive.namelist()
                 if name.startswith("modules/") and name.endswith(".json") and name.count("/")==1}
        selected = sorted(paths) if modules is None else list(dict.fromkeys(modules))
        if set(selected)-paths.keys():
            raise ValueError("Unknown knowledge module")
        rules = {}
        for module in selected:
            payload = read_json(archive,paths[module])
            if "schema_version" not in payload or not isinstance(payload.get("rules"),list):
                raise ValueError("Unsupported knowledge schema")
            for rule in payload["rules"]:
                if not all(isinstance(rule.get(field),str) and rule[field] for field in ("id","title_ru","description_ru")):
                    raise ValueError("Invalid rule")
                if rule["id"] in rules:
                    raise ValueError(f"Duplicate rule: {rule['id']}")
                rules[rule["id"]] = {**rule,"module":module}
        if modules is None:
            canonical = read_json(archive,"DESIGN_RULES.json")["rules"]
            if {r["id"] for r in canonical}!=rules.keys() or len(canonical)!=len(rules):
                raise ValueError("Module index and complete dataset disagree")
        return list(rules.values())


def condition(expression, facts):
    """Three-valued allowlist. Text conditions are intentionally opaque."""
    if not isinstance(expression,dict):
        return None
    if "all" in expression or "any" in expression:
        conjunction = "all" in expression
        terms = expression.get("all" if conjunction else "any")
        if not isinstance(terms,list) or not terms:
            return None
        values = [condition(term,facts) for term in terms]
        if conjunction:
            return False if False in values else None if None in values else True
        return True if True in values else None if None in values else False
    field = expression.get("field")
    if not isinstance(field,str) or facts.get(field) is None or "value" not in expression:
        return None
    actual, expected = facts[field], expression["value"]
    operation = expression.get("op")
    if operation=="eq":
        return actual==expected
    if operation=="in" and isinstance(expected,list):
        return actual in expected
    if operation in {"le","ge"} and all(isinstance(n,(float,int)) and not isinstance(n,bool) for n in (actual,expected)):
        return actual<=expected if operation=="le" else actual>=expected
    return None


def relevant(rules, *, modules=(), objects=(), limit=16):
    requested, tags = set(modules),set(objects)
    ranked=[]
    for rule in rules:
        matches=tags.intersection(rule.get("objects") or [])
        if matches or rule["module"] in requested:
            ranked.append((bool(matches),len(matches),rule))
    ranked.sort(key=lambda result:(-int(result[0]),-result[1],result[2]["id"]))
    return [result[2] for result in ranked[:max(0,limit)]]


def prompt_rules(rules, *, characters=5000):
    """Return bounded semantic context, independent of hard geometry."""
    selected=[]
    for r in rules:
        note=f"{r['id']} {r['title_ru']}: {r['description_ru']}"
        if len(note)+1>characters:
            continue
        selected.append(note)
        characters-=len(note)+1
    return selected


def mathematical_status(rule, facts, registry=None):
    # The caller supplies reviewed Python checks keyed by rule ID.
    implementation, evaluate = (registry or {}).get(rule["id"],("not_implemented",None))
    result={"id":rule["id"],"implementation":implementation,"status":UNKNOWN,"blocking":False}
    if implementation not in {"implemented","partial"} or evaluate is None:
        return result
    applies=[condition(c,facts) for c in rule.get("conditions",[])]
    exceptions=[condition(c,facts) for c in rule.get("exceptions",[])]
    if False in applies or True in exceptions:
        result["status"]="not_applicable"
    elif None not in applies and None not in exceptions:
        result["status"]=evaluate(facts)
    return result


def coverage(rules, registry=None):
    counts = {"implemented":0,"partial":0,"not_implemented":0}
    modules = {}
    for rule in rules:
        status = mathematical_status(rule,{},registry)["implementation"]
        if status not in counts:
            raise ValueError(f"Unknown implementation status for {rule['id']}")
        counts[status] += 1
        by_module = modules.setdefault(rule["module"],dict.fromkeys(counts,0))
        by_module[status] += 1
    return {"total":len(rules),"coverage":counts,"modules":modules}


if __name__=="__main__":
    import argparse
    from pathlib import Path
    parser=argparse.ArgumentParser()
    parser.add_argument("archive",type=Path)
    parser.add_argument("--module",action="append")
    parser.add_argument("--object",action="append",default=[])
    parser.add_argument("--preview",action="store_true")
    args=parser.parse_args()
    rules=load_knowledge(args.archive,args.module)
    result=coverage(rules)
    if args.preview:
        result["semantic_preview"]=prompt_rules(relevant(rules,modules=args.module or [],objects=args.object))
    print(json.dumps(result,ensure_ascii=False,indent=2))
