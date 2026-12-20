/**
 * Import poses only. A complete independently checked baseline remains the
 * fallback. Donor types, dimensions, room IDs and deletions never propagate.
 */
export function applyGuardedProposals(baseline, suggestions, evaluate) {
  let items=baseline.map(i=>({...i}));
  let state=evaluate(items);
  const byId=new Map(suggestions.map(i=>[i.id,i]));
  const groups=[...new Set(baseline.map(i=>i.groupId||i.id))];
  const accepted=[];
  for(const key of groups) {
    const group=items.filter(i=>(i.groupId||i.id)===key);
    if(group.some(i=>i.locked||i.fixed||!byId.has(i.id)))continue;
    const trial=items.map(i=>{
      if((i.groupId||i.id)!==key)return i;
      const pose=byId.get(i.id);
      if(pose.room!==i.room||!['x','y','ang'].every(k=>Number.isFinite(pose[k])))return i;
      return {...i,x:pose.x,y:pose.y,ang:pose.ang};
    });
    const check=evaluate(trial);
    if(check.missing.length||check.changedProtected.length||check.issues.length||check.openings?.length||check.blocked>=state.blocked)continue;
    if(state.rooms.some(room=>room.status==='passed'&&!check.rooms.some(r=>r.room===room.room&&r.status==='passed')))continue;
    if(state.access.some(item=>item.status==='passed'&&!check.access.some(a=>a.id===item.id&&a.status==='passed')))continue;
    state=check;
    items=trial;
    accepted.push(key);
  }
  return {items,accepted};
}
