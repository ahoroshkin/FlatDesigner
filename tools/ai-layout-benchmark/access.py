"""Дополнительные проверки, миллиметры. Требуется Shapely 2."""
import math
import json
from pathlib import Path
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

CONFIG = json.loads(Path(__file__).with_name("ergonomics-experimental.json").read_text())


def evaluate(scene, plan, placed):
    issues = []
    for room in scene["rooms"]:
        boundary = Polygon(room["points"])
        furniture = [(p, plan["items"][p["i"]], Polygon(p["box"])) for p in placed if p["room"] == room["id"]]
        entries = []
        for fixed in room["fixed"]:
            if fixed["type"] not in {"window","radiator","arch","door","entry"}:
                continue
            j = fixed["wall"]
            a,b = room["points"][j],room["points"][(j+1)%len(room["points"])]
            dx,dy=b[0]-a[0],b[1]-a[1]
            length=math.hypot(dx,dy)
            ux,uy=dx/length,dy/length
            nx,ny=-uy,ux
            if not boundary.exterior.is_ccw:
                nx,ny=-nx,-ny
            width=fixed["w"]
            offset=min(max(0,fixed["t"]),max(0,length-width))
            def point(t,d):
                return (a[0]+ux*t+nx*d,a[1]+uy*t+ny*d)
            opening=fixed["type"] in {"door","arch","entry"}
            depth=CONFIG["door_approach_mm"] if opening else fixed.get("d",CONFIG["window_proxy_depth_mm"])+fixed.get("wallGap",0)
            zone=Polygon([point(offset,0),point(offset+width,0),point(offset+width,depth),point(offset,depth)])
            if opening: entries.append(Point(point(offset+width/2,CONFIG["passage_mm"]/2+CONFIG["door_probe_extra_mm"])))
            for p,it,box in furniture:
                if box.intersection(zone).area>1 and it["mount"]<fixed.get("h",0)+fixed.get("oh",2100) and it["mount"]+it["h"]>fixed.get("h",0):
                    issues.append([p["i"],fixed["type"],"opening approach or fixed footprint"])
        obstacles=[box for _,it,box in furniture if it["mount"]<CONFIG["obstacle_height_mm"]]
        free=boundary.difference(unary_union(obstacles)).buffer(-CONFIG["passage_mm"]/2)
        parts=list(free.geoms) if free.geom_type=="MultiPolygon" else [free]
        reachable=[part for part in parts if any(part.covers(e) for e in entries)]
        for p,it,box in furniture:
            if it["mount"]>=CONFIG["obstacle_height_mm"]:continue
            if not any(part.distance(box)<=CONFIG["passage_mm"]/2+CONFIG["legacy_approach_slack_mm"] for part in reachable):
                issues.append([p["i"],"no approach from entry at 600 mm"])
    return issues


def check_passages(contour, obstacles, entrances, targets, width_mm=CONFIG["passage_mm"]):
    """Check center-line connectivity in usable floor space for a circular clearance."""
    if not math.isfinite(width_mm) or width_mm <= 0:
        raise ValueError("width_mm must be positive")
    floor = Polygon(contour).difference(unary_union([Polygon(r) for r in obstacles]))
    usable = floor.buffer(-width_mm / 2)
    components = list(usable.geoms) if usable.geom_type == "MultiPolygon" else [usable]
    reachable = [p for p in components if any(p.covers(Point(entry)) for entry in entrances)]
    checks = []
    for key, approach in targets.items():
        if not entrances or approach is None:
            status = "unknown"
        else:
            status = "passed" if any(p.covers(Point(approach)) for p in reachable) else "blocked"
        checks.append({"target": key, "status": status})
    return {"width_mm": width_mm, "entrance_blocked": bool(entrances) and not reachable,
            "checks": checks}
