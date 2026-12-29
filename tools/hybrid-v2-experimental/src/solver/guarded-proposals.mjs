/**
 * Import poses only. A complete independently checked baseline remains the
 * fallback. Donor types, dimensions, room IDs and deletions never propagate.
 */
export function applyGuardedProposals(baseline, suggestions, evaluate) {
  let items=baseline.map(i=>({...i}));
  let state=evaluate(items);
  const byId=new Map();
  const duplicateIds=new Set();
  for(const item of suggestions){
    if(byId.has(item.id))duplicateIds.add(item.id);
    byId.set(item.id,item);
  }
  // The same group label may occur in multiple rooms.
  const keyOf=i=>JSON.stringify([i.room,i.groupId||i.id]);
  const groups=[...new Set(baseline.map(keyOf))];
  const accepted=[];
  for(const key of groups) {
    const group=items.filter(i=>keyOf(i)===key);
    // Reject the whole assembly on an ambiguous or malformed member pose.
    if(group.some(i=>{
      const pose=byId.get(i.id);
      return i.locked||i.fixed||duplicateIds.has(i.id)||!pose||
        pose.room!==i.room||!['x','y','ang'].every(k=>Number.isFinite(pose[k]));
    }))continue;
    const trial=items.map(i=>{
      if(keyOf(i)!==key)return i;
      const pose=byId.get(i.id);
      return {...i,x:pose.x,y:pose.y,ang:pose.ang};
    });
    const check=evaluate(trial);
    if(check.missing.length||check.changedProtected.length||check.issues.length||check.openings?.length||check.blocked>=state.blocked)continue;
    if(state.rooms.some(room=>room.status==='passed'&&!check.rooms.some(r=>r.room===room.room&&r.status==='passed')))continue;
    if(state.access.some(item=>item.status==='passed'&&!check.access.some(a=>a.id===item.id&&a.status==='passed')))continue;
    state=check;
    items=trial;
    accepted.push(group[0].groupId||group[0].id);
  }
  return {items,accepted};
}
