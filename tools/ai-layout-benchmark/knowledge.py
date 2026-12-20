"""Read-only professional knowledge adapter. The archive is data, never code."""
import json
import re
from pathlib import Path
from zipfile import ZipFile

MAX_MEMBER = 4_000_000
UNKNOWN = "unknown"
# Exact rule ID and unconditional marker reviewed against v2. This only
# reports facts from the independent geometry checker.
PHYSICAL_CHECKS = {"GEN_COLLISION_001": ("partial", lambda facts:
    UNKNOWN if facts.get("collision_count") is None else
    "failed" if facts["collision_count"] else UNKNOWN)}


def read_json(archive, name):
    member = archive.getinfo(name)
    if member.file_size > MAX_MEMBER:
        raise ValueError(f"Oversized knowledge member: {name}")
    return json.loads(archive.read(member))


def load_knowledge(path, modules=None):
    """Load v1-compatible archives, or named modules, without extracting anything."""
    with ZipFile(path) as archive:
        schema=read_json(archive,"DESIGN_RULES_SCHEMA.json")
        required=set(schema["$defs"]["Rule"]["required"])
        paths = {name[8:-5]:name for name in archive.namelist()
                 if name.startswith("modules/") and name.endswith(".json") and name.count("/")==1}
        selected = sorted(paths) if modules is None else list(dict.fromkeys(modules))
        if set(selected)-paths.keys():
            raise ValueError("Unknown knowledge module")
        rules = {}
        for module in selected:
            payload = read_json(archive,paths[module])
            if not isinstance(payload.get("schema_version"),str) or not re.fullmatch(r"1\.\d+\.\d+",payload["schema_version"]) or not isinstance(payload.get("rules"),list):
                raise ValueError("Unsupported knowledge schema")
            for rule in payload["rules"]:
                if not required.issubset(rule) or not all(isinstance(rule.get(field),str) and rule[field] for field in ("id","title_ru","description_ru")):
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


def relevant(rules, *, modules=(), objects=(), systems=(), jurisdiction=None, limit=16):
    requested, tags = set(modules)|set(systems),set(objects)|set(systems)
    ranked=[]
    for rule in rules:
        applicable=rule.get("jurisdiction") or []
        if jurisdiction and applicable and jurisdiction not in applicable and "INTL" not in applicable:
            continue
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
    applies=[True if c=="always" and rule["id"]=="GEN_COLLISION_001" else condition(c,facts)
             for c in rule.get("conditions",[])]
    exceptions=[condition(c,facts) for c in rule.get("exceptions",[])]
    if False in applies or True in exceptions:
        result["status"]="not_applicable"
    elif None not in applies and None not in exceptions:
        result["status"]=evaluate(facts)
    return result


def scene_context(rules, scene, jurisdiction=None, *, characters=4000):
    modules={"general","accessibility"}
    tags={"walkway"}
    type_modules={"wc":("bathroom","toilet","plumbing"),"basin":("bathroom","sink","plumbing"),
                  "dish":("kitchen","dishwasher","plumbing"),"sink":("kitchen","sink","plumbing"),
                  "hob":("kitchen","cooktop","ventilation"),"kpenfr":("kitchen","refrigerator","electrical"),
                  "bed2":("bedroom","bed","double_bed"),"sofa":("living-room","sofa"),
                  "dtable":("dining-room","table"),"sliding":("wardrobe","wardrobe"),
                  "radiator":("heating","radiator"),"socket":("electrical","socket"),
                  "entry":("hallway","door")}
    observed={i["type"] for room in scene["rooms"] for i in room.get("fixed",[]) if "type" in i}
    observed.update(i["type"] for i in scene.get("inventory",[]) if "type" in i)
    for kind in observed:
        entry=type_modules.get(kind)
        if entry:
            modules.add(entry[0])
            tags.update(entry[1:])
            modules.update(t for t in entry[1:] if t in {"plumbing","ventilation","electrical"})
    return prompt_rules(relevant(rules,modules=modules,objects=tags,jurisdiction=jurisdiction),characters=characters)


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


def inspect_archive(path):
    rules=load_knowledge(path)
    ids={r["id"] for r in rules}
    with ZipFile(path) as archive:
        catalog=read_json(archive,"DESIGN_RULES.json")
        sources=read_json(archive,"DESIGN_RULES_SOURCES.json")["sources"]
        registry={s["source_id"] for s in sources}
        cases=read_json(archive,"DESIGN_RULES_TEST_CASES.json")["test_cases"]
        schema=read_json(archive,"DESIGN_RULES_SCHEMA.json")
    references={source["source_id"] for rule in rules for source in rule.get("sources",[])
                if isinstance(source,dict) and "source_id" in source}
    quarantine=json.loads(Path(__file__).with_name("knowledge-v2-quarantine.json").read_text())
    isolated={}
    invalid_cases=[]
    for case in cases:
        missing=sorted(set(case["rules_checked"])-ids)
        if missing or not isinstance(case.get("expected_result"),dict):
            invalid_cases.append(case["test_id"])
        if (catalog.get("version")==quarantine["version"] and missing and
                missing==quarantine["cases"].get(case["test_id"])):
            isolated[case["test_id"]]=missing
    return {**coverage(rules,PHYSICAL_CHECKS),"version":catalog.get("version"),"schema_version":catalog["schema_version"],
            "schema_draft":schema["$schema"],"sources":len(sources),"distinct_sources":len(registry),
            "missing_source_ids":sorted(references-registry),"scenarios":len(cases),
            "distinct_scenarios":len({case["test_id"] for case in cases}),
            "invalid_scenario_references":invalid_cases,"quarantined_scenarios":isolated,
            "unexpected_invalid_scenarios":[i for i in invalid_cases if i not in isolated],
            "execution":{"passed":0,"failed":0,"unknown":len(cases)-len(isolated),"quarantined":len(isolated)}}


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
    result=coverage(rules) if args.module else inspect_archive(args.archive)
    if args.preview:
        result["semantic_preview"]=prompt_rules(relevant(rules,modules=args.module or [],objects=args.object))
    print(json.dumps(result,ensure_ascii=False,indent=2))
