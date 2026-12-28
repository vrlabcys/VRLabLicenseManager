/**
 * Catálogo multiaplicación de demostración. No modifica Firestore ni habilita Unity.
 * Los seis grupos de SimDron son espacios de estructura SIN nombres ni escenas asignadas.
 * 9 no se interpreta como límite: la capacidad debe ser dinámica por grupo y por producto.
 */
export const products = Object.freeze([
 { id:'simdron',name:'SimDron',kind:'simulador de drones',status:'pendiente de inventario',sceneGroupCountReported:6,capabilities:['sceneGroup','scene','droneModel'] },
 { id:'sipre',name:'SiPRE',kind:'simulación VR',status:'pendiente de inventario',capabilities:['sceneGroup','scene'] },
 { id:'asiste',name:'Asiste',kind:'aplicación VR',status:'pendiente de inventario',capabilities:['sceneGroup','scene'] },
 { id:'safevr',name:'SafeVR',kind:'aplicación VR',status:'pendiente de inventario',capabilities:['sceneGroup','scene'] },
 { id:'practicovr',name:'PracticoVR',kind:'aplicación VR',status:'pendiente de inventario',capabilities:['sceneGroup','scene'] }
]);
export const simdronGroups = Object.freeze(Array.from({length:6},(_,i)=>({
 id:'simdron_group_pending_'+(i+1),
 productId:'simdron',
 name:'Grupo '+String(i+1).padStart(2,'0')+' · sin catalogar',
 provisional:true
})));
export const productCatalog = Object.freeze({
 simdron:{sceneGroups:simdronGroups,scenes:[],droneModels:[]},
 sipre:{sceneGroups:[],scenes:[],droneModels:[]},
 asiste:{sceneGroups:[],scenes:[],droneModels:[]},
 safevr:{sceneGroups:[],scenes:[],droneModels:[]},
 practicovr:{sceneGroups:[],scenes:[],droneModels:[]}
});

export const hasValue=(array,value)=>Array.isArray(array)&&array.includes(value);
/**
 * No inventar derechos: comprueba que los IDs sean parte del catálogo de ESE producto.
 * Los grupos provisionales no son elegibles para autorizaciones reales.
 * Las exclusiones prevalecen; default deny.
 * Contexto de producto es obligatorio para evitar permisos cruzados.
 */
export function evaluateProductEntitlement({productId,definition,sceneId,droneModelId,catalog=productCatalog}={}){
 if(!productId || definition?.productId!==productId || !catalog?.[productId])return false;
 const data=catalog[productId];
 const grants=definition.grants??{},denies=definition.excludes??{};
 if(sceneId){
   const scene=data.scenes?.find(s=>s.id===sceneId && s.productId===productId && s.status==='published');
   if(!scene)return false;
   const group=data.sceneGroups?.find(g=>g.id===scene.sceneGroupId && !g.provisional);
   if(!group)return false;
   if(hasValue(denies.sceneGroupIds,group.id)||hasValue(denies.sceneIds,sceneId))return false;
   if(!hasValue(grants.sceneGroupIds,group.id)&&!hasValue(grants.sceneIds,sceneId))return false;
 }
 if(droneModelId){
   const drone=data.droneModels?.find(m=>m.id===droneModelId && m.productId===productId && m.status==='published');
   if(!drone)return false;
   if(hasValue(denies.droneModelIds,droneModelId))return false;
   if(!hasValue(grants.droneModelIds,droneModelId))return false;
 }
 return Boolean(sceneId||droneModelId);
}
export function validateProductCatalog(catalog=productCatalog){
 const errors=[];
 for(const [productId,data] of Object.entries(catalog)){
   const seen=new Set();
   for(const kind of ['sceneGroups','scenes','droneModels']){
     for(const entity of data[kind]??[]){
       if(entity.productId!==productId)errors.push(productId+': entidad con productId incorrecto');
       if(!entity.id||seen.has(entity.id))errors.push(productId+': ID ausente o duplicado '+entity.id);
       seen.add(entity.id);
       if(kind==='scenes'&&!data.sceneGroups.some(g=>g.id===entity.sceneGroupId))errors.push(productId+': escena sin grupo '+entity.id);
     }
   }
 }
 return errors;
}
