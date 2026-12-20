"""Experimental, declarative checks over measured facts."""
import json
import math
import operator

COMPARE = {"ge": operator.ge, "le": operator.le, "eq": operator.eq}
KINDS = {"mandatory","physical","engineering","manufacturer","ergonomic","design","preference"}


def load_rules(path):
    data=json.loads(path.read_text())
    if data.get("schemaVersion")!=1 or not isinstance(data.get("rules"),list):
        raise ValueError("Unsupported rule document")
    seen=set()
    for rule in data["rules"]:
        if (not all(isinstance(rule.get(k),str) and rule[k] for k in
                    ("id","version","source","metric")) or rule["id"] in seen or
                rule.get("kind") not in KINDS or rule.get("op") not in COMPARE or
                not isinstance(rule.get("value"),(int,float,bool,str)) or
                not isinstance(rule.get("weight"),(int,float)) or not math.isfinite(rule["weight"]) or
                rule["weight"]<0 or any(not isinstance(rule.get(k,{}),dict) for k in ("when","except"))):
            raise ValueError("Invalid rule")
        seen.add(rule["id"])
    return data["rules"]


def condition(expected, facts):
    if any(key in facts and facts[key] is not None and facts[key]!=value for key,value in expected.items()):
        return False
    if any(facts.get(key) is None for key in expected):
        return None
    return True


def evaluate_rules(rules, facts):
    result=[]
    for rule in rules:
        applies=condition(rule.get("when",{}),facts)
        exception=rule.get("except")
        excluded=condition(exception,facts) if exception else False
        actual=facts.get(rule["metric"])
        if applies is False or excluded is True:
            status="not_applicable"
        elif applies is None or excluded is None or actual is None:
            status="unknown"
        else:
            try:
                status="passed" if COMPARE[rule["op"]](actual,rule["value"]) else "failed"
            except TypeError:
                status="unknown"
        result.append({"id":rule["id"],"version":rule["version"],"kind":rule["kind"],
                       "source":rule["source"],"weight":rule["weight"],"status":status})
    return result
