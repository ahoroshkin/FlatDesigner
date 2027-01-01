import {electricalPoint} from './electrical-access.mjs';
import {wallsOf, wallBox, validBox} from './geometry.mjs';
const arr = value => Array.isArray(value) ? value : [];
const clone = value => JSON.parse(JSON.stringify(value));
const n = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;

export function projectToPlannerScene(project = {}) {
  const rooms = arr(project.rooms).map(room => ({
    id: String(room.id),
    name: room.name ?? '',
    points: arr(room.points).map(p => [n(p[0] ?? p.x), n(p[1] ?? p.y)]),
    ceiling: n(room.ceiling, 2700),
    width: n(room.width),
    height: n(room.height), wids:arr(room.wids), wopen:arr(room.wopen), pos:room.pos
  }));
  const items = [], openings = arr(project.openings).map(clone), sourcePortals=[],electricalPoints=[],serviceAnchors=arr(project.serviceAnchors).map(clone);
  const doorTypes=new Set(['door','entry','arch','balcony','glassgr','elevator']);
  const nonPhysical=new Set(['socket','switch','cable','weak','water','sewer','spot','lamp','chandelier','sconce','vent','inlet','panel','thermostat285']);
  for (const room of arr(project.rooms)) {
    const shape=rooms.find(r=>r.id===String(room.id)),walls=wallsOf(shape);
    for(const wall of walls.filter(w=>w.open))openings.push({...wallBox(wall,0,wall.len,700),id:`open-${room.id}-${wall.i}`,roomId:shape.id,kind:'portal',portalKey:wall.wid?`open-${wall.wid}`:null});
    for (const item of arr(room.items)) {
      const wall=walls.find(w=>w.i===item.wall)||walls.find(w=>w.wid&&w.wid===item.wid);
      if(wall&&(doorTypes.has(item.type)||['window','radiator','radv'].includes(item.type))){
        const start=Math.max(0,n(item.t)),width=Math.min(n(item.w),wall.len-start);
        if(width<=0)continue;
        const depth=doorTypes.has(item.type)?Math.max(700,item.type==='arch'||item.swingDir==='out'?700:width):item.type==='window'?300:n(item.d,150)+n(item.wallGap,50)+100;
        openings.push({...wallBox(wall,start,width,depth),id:item.id,roomId:shape.id,kind:doorTypes.has(item.type)?'portal':item.type,portalKey:doorTypes.has(item.type)?String(item.id):null,external:item.type==='entry'});
        if(doorTypes.has(item.type)&&wall.wid)sourcePortals.push({roomId:shape.id,wid:wall.wid,wall,start,width,id:item.id});
        continue;
      }
      if(['water','sewer'].includes(item.type)){
        // Only actual saved connection points, not nearby sockets or guessed wet zones.
        const t=Number(item.t),p=wall&&Number.isFinite(t)?[wall.a[0]+wall.u[0]*t,wall.a[1]+wall.u[1]*t]:[item.x,item.y];
        if(p.every(Number.isFinite))serviceAnchors.push({id:item.id,roomId:shape.id,kind:item.type,x:p[0],y:p[1],wallIndex:wall?.i,wallId:wall?.wid});
      }
      const point=electricalPoint(shape.id,item,wall);if(point)electricalPoints.push(point);
      if(nonPhysical.has(item.type)||doorTypes.has(item.type)||item.type==='window')continue;
      const fixed={
        ...clone(item),
        roomId: String(room.id),
        semanticType: item.semanticType ?? item.type,
        w: n(item.w)+(/^template-bed-(140|160|180|200)x200$/.test(item.planningTemplateId??'')&&item.type==='bed2'?40:0), d: n(item.d), h: n(item.h)>0?n(item.h):shape.ceiling,
        x: item.x == null ? null : n(item.x),
        y: item.y == null ? null : n(item.y), plannerFixed:true
      };
      if(validBox(fixed)&&fixed.h>0)items.push(fixed);
    }
  }
  // The same physical wall may store its opening only on one side. Reserve the
  // matching interval for the other room using the shared wall ID and projection.
  for(const p of sourcePortals)for(const r of rooms){if(r.id===p.roomId)continue;for(const wall of wallsOf(r).filter(w=>w.wid===p.wid)){
    const a=[p.wall.a[0]+p.wall.u[0]*p.start,p.wall.a[1]+p.wall.u[1]*p.start],b=[a[0]+p.wall.u[0]*p.width,a[1]+p.wall.u[1]*p.width];
    const proj=q=>(q[0]-wall.a[0])*wall.u[0]+(q[1]-wall.a[1])*wall.u[1];
    const start=Math.max(0,Math.min(proj(a),proj(b))),end=Math.min(wall.len,Math.max(proj(a),proj(b)));
    if(end-start>50){const pose=wallBox(wall,start,end-start,700),existing=openings.find(o=>o.roomId===r.id&&o.kind==='portal'&&Math.hypot(o.x-pose.x,o.y-pose.y)<100);if(existing){const key=[String(p.id),String(existing.portalKey??existing.id)].sort()[0];existing.portalKey=key;const source=openings.find(o=>o.id===p.id);if(source)source.portalKey=key;}else openings.push({...pose,id:`shared-${p.id}-${r.id}`,roomId:r.id,kind:'portal',portalKey:openings.find(o=>o.id===p.id)?.portalKey??String(p.id),external:false});}
  }}
  return {rooms, items, openings,serviceAnchors,electricalPoints};
}

export function plannerRequestFromProject(project, {scenario = 'owner-occupied', requirements = [], options = {}} = {}) {
  const scene = projectToPlannerScene(project);
  return {
    projectId: project.id == null ? null : String(project.id),
    projectSnapshot: scene,
    scenario, requirements, options
  };
}

export function applyPlannerVariant(project, variant, {replaceGenerated = false,allowUnverified = false} = {}) {
  if (!variant || !Array.isArray(variant.items)) throw new TypeError('planner_variant_required');
  if(variant.requiresReview&&!allowUnverified)throw new Error('planner_variant_requires_review');
  const next = clone(project);
  const byRoom = new Map(arr(next.rooms).map(room => [String(room.id), room]));
  if (replaceGenerated) {
    for (const room of arr(next.rooms)) room.items = arr(room.items).filter(item => item.generatedBy !== 'local-planner');
  }
  for (const item of variant.items) {
    const room = byRoom.get(String(item.roomId));
    if (!room) continue;
    const copy = clone(item);
    // A proposed variant must never overwrite existing engineering or fixed furniture.
    if(copy.plannerFixed&&variant.source==='local')continue;
    // The editor's generic 3D bed adds 20 mm of headboard overhang per
    // side. Its stored body width is separate from the solver envelope.
    if(/^template-bed-(140|160|180|200)x200$/.test(copy.planningTemplateId??'')&&copy.type==='bed2'&&copy.w===copy.editorWidthMm+40)copy.w=copy.editorWidthMm;
    copy.generatedBy = 'local-planner';
    delete copy.roomId;
    const index = room.items.findIndex(existing => String(existing.id) === String(copy.id));
    if (index >= 0) room.items[index] = copy;
    else room.items.push(copy);
  }
  return next;
}
