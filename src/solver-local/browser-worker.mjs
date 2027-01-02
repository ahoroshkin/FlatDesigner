import {calculatePlannerDraft} from './browser-session.mjs';
import {calculateHybridDraft,createGatewayProvider} from './hybrid.mjs';
self.onmessage=async({data})=>{try{
 const {project,catalog,settings,hybridConnection}=data;
 let output;if(hybridConnection){let provider;try{provider=createGatewayProvider(hybridConnection);}catch{}output=await calculateHybridDraft(project,catalog,settings,{provider,progress:(stage,note)=>self.postMessage({progress:true,stage,note})});}
 else output=await calculatePlannerDraft(project,catalog,settings);
 self.postMessage({ok:true,...output});
}catch(e){self.postMessage({ok:false,error:String(e?.message??e)});}};
