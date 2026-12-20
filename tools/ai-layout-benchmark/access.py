"""Дополнительные проверки, миллиметры. Требуется Shapely 2."""
import math
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union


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
            depth=600 if opening else fixed.get("d",100)+fixed.get("wallGap",0)
            zone=Polygon([point(offset,0),point(offset+width,0),point(offset+width,depth),point(offset,depth)])
            if opening: entries.append(Point(point(offset+width/2,360)))
            for p,it,box in furniture:
                if box.intersection(zone).area>1 and it["mount"]<fixed.get("h",0)+fixed.get("oh",2100) and it["mount"]+it["h"]>fixed.get("h",0):
                    issues.append([p["i"],fixed["type"],"opening approach or fixed footprint"])
        obstacles=[box for _,it,box in furniture if it["mount"]<1900]
        free=boundary.difference(unary_union(obstacles)).buffer(-300)
        parts=list(free.geoms) if free.geom_type=="MultiPolygon" else [free]
        reachable=[part for part in parts if any(part.covers(e) for e in entries)]
        for p,it,box in furniture:
            if it["mount"]>=1900:continue
            if not any(part.distance(box)<=310 for part in reachable):
                issues.append([p["i"],"no approach from entry at 600 mm"])
    return issues
