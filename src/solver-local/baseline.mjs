/* Existing geometry is checked before any furniture search. No existing item
 * is removed or moved, and no route-width threshold is silently reduced. */
import {checkApartmentAccess} from './access-routes.mjs';
export const DEFAULT_ROUTE_WIDTH=700, DEFAULT_BATHROOM_ROUTE_WIDTH=550;
export function diagnosePlannerBaseline(scene,{width=DEFAULT_ROUTE_WIDTH,bathroomWidth=DEFAULT_BATHROOM_ROUTE_WIDTH}={}){
 const fixed=scene.items??[];
 const access=checkApartmentAccess(scene,fixed,{width,bathroomWidth});
 const names={hob:'Варочная панель',sink:'Кухонная мойка',basin:'Раковина',wc:'Унитаз',bath:'Ванна',wardrobe:'Шкаф',hall:'Шкаф прихожей'};
 const annotated=access.issues.map(i=>{const target=fixed.find(f=>f.id===i.targetId);return {...i,origin:'existing_project',...(target?{targetName:target.label||target.n||names[target.type]||target.type}: {})};});
 return {valid:access.valid,issues:annotated,warnings:access.warnings.map(i=>({...i,origin:'existing_project'})),entryConnectivity:access.entryConnectivity};
}
const descriptions={existing_furniture_geometry_unconfirmed:'Проверьте габариты или положение существующего предмета',portal_too_narrow:'Ширина проёма меньше заданного прохода',portal_unreachable:'Не доступен проём',item_approach_unreachable:'Нет доступа к существующему предмету',route_disconnected:'Маршрут между точками прерван',room_not_linked_to_entry:'Помещение не связано с входом',route_geometry_missing:'Недостаточно данных о геометрии помещения',route_grid_limit:'Геометрия превышает предел расчёта',apartment_entry_not_defined:'Входная дверь не обозначена',room_portal_not_defined:'Проём помещения не обозначен'};
export function baselineIssueText(issue,roomName){
 const text=descriptions[issue.code]??issue.code;
 const dims=Number.isFinite(issue.widthMm)&&Number.isFinite(issue.requiredMm)?` (${issue.widthMm} мм при заданных ${issue.requiredMm} мм)` : Number.isFinite(issue.clearWidthMm)?` (проход ${issue.clearWidthMm} мм)`:'';
 return text+(issue.targetName?' — '+issue.targetName:'')+dims+(roomName?' · '+roomName:'');
}
