import {calculatePlannerDraft} from './browser-session.mjs';
self.onmessage=async({data})=>{try{self.postMessage({ok:true,...await calculatePlannerDraft(data.project,data.catalog,data.settings)});}catch(e){self.postMessage({ok:false,error:String(e?.message??e)});}};
