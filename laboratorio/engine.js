/**
 * Laboratorio de licenciamiento DEMOSTRATIVO de VRLab.
 * Códigos ficticios, públicos, NO SEGUROS. No usar en productos reales.
 * Las escenas se autorizan por lista de IDs concretos; paneles sin escenas se ocultan.
 */
export const demoScenes=Object.freeze([
 {id:'basic-workshop',panelId:'basic',title:'Taller de señales',subtitle:'Encontrá la baliza'},
 {id:'basic-garden',panelId:'basic',title:'Jardín de objetos',subtitle:'Encontrá la llave'},
 {id:'inter-lab',panelId:'intermediate',title:'Laboratorio',subtitle:'Encontrá el chip'},
 {id:'inter-station',panelId:'intermediate',title:'Estación',subtitle:'Encontrá la batería'},
 {id:'advanced-tower',panelId:'advanced',title:'Torre avanzada',subtitle:'Encontrá el satélite'}
]);
export const demoPanels=Object.freeze([
 {id:'basic',name:'Basic'},
 {id:'intermediate',name:'Intermediate'},
 {id:'advanced',name:'Advanced'}
]);
export const DEMO_CODES=Object.freeze({
 '10000001':{label:'Licencia Basic',allowedSceneIds:['basic-workshop','basic-garden'],expiresAt:'2099-12-31T23:59:59Z'},
 '20000002':{label:'Licencia mixta',allowedSceneIds:['basic-workshop','inter-lab'],expiresAt:'2099-12-31T23:59:59Z'},
 '30000003':{label:'Licencia integral',allowedSceneIds:demoScenes.map(s=>s.id),expiresAt:'2099-12-31T23:59:59Z'},
 '40000004':{label:'Solo Intermediate',allowedSceneIds:['inter-station'],expiresAt:'2099-12-31T23:59:59Z'},
 '90000009':{label:'Licencia vencida',allowedSceneIds:['basic-workshop'],expiresAt:'2020-12-31T23:59:59Z'}
});
export function redeemDemoCode(input,nowMs=Date.now()){
 if(typeof input!=='string'||!/^[0-9]{8}$/.test(input))return {ok:false,reason:'Ingresá exactamente ocho dígitos.'};
 const license=DEMO_CODES[input];
 if(!license)return {ok:false,reason:'Código de prueba no reconocido.'};
 if(!Number.isFinite(nowMs)||nowMs>=Date.parse(license.expiresAt))return {ok:false,reason:'Esta licencia de prueba está vencida.'};
 return {ok:true,license:{version:1,code:input,productId:'simdron-lab',...license,activatedAt:new Date(nowMs).toISOString()}};
}
export function getDemoAccess(license,nowMs=Date.now()){
 if(!license||license.version!==1||license.productId!=='simdron-lab'||!DEMO_CODES[license.code])
  return {valid:false,reason:'Sin licencia de prueba',panels:[],scenes:[]};
 const canonical=DEMO_CODES[license.code];
 // No confía en allowedSceneIds guardado localmente: siempre usa definición estática pública
 // (aun así, TODO ESTE LAB ES INSEGURO; el backend futuro firmará derechos).
 if(!Number.isFinite(nowMs)||nowMs>=Date.parse(canonical.expiresAt))
  return {valid:false,reason:'Licencia vencida',panels:[],scenes:[]};
 const allowed=new Set(canonical.allowedSceneIds);
 const scenes=demoScenes.filter(x=>allowed.has(x.id));
 const panels=demoPanels.filter(p=>scenes.some(s=>s.panelId===p.id));
 return {valid:true,label:canonical.label,expiresAt:canonical.expiresAt,panels,scenes};
}
