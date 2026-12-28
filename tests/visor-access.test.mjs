import test from 'node:test';
import assert from 'node:assert/strict';
import {isActivationCodeFormat,projectVisorAccess,demoSimDronGroups,demoSimDronScenes} from '../visor-access.js';

const base={productId:'simdron',groups:demoSimDronGroups,scenes:demoSimDronScenes};
test('un código de activación tiene ocho dígitos, incluidos ceros iniciales',()=>{
 for(const pin of ['00000000','01234567','99999999']) assert.equal(isActivationCodeFormat(pin),true);
 for(const invalid of [12345678,'1234567','123456789','12A45678','1234 678','']) assert.equal(isActivationCodeFormat(invalid),false);
});
test('panel visible solo si tiene al menos una escena explícitamente habilitada',()=>{
 const access=projectVisorAccess({...base,allowedSceneIds:['demo-basic-1','demo-inter-1']});
 assert.deepEqual(access.visibleGroups.map(g=>g.name),['Basic','Intermediate']);
 assert.equal(access.canOpenScene('demo-basic-1'),true);
 assert.equal(access.canOpenScene('demo-inter-1'),true);
 assert.equal(access.canOpenScene('demo-basic-2'),false);
 assert.equal(access.canOpenScene('demo-advanced-1'),false);
});
test('sin escenas compradas no se muestra ningún panel',()=>{
 const access=projectVisorAccess({...base,allowedSceneIds:[]});
 assert.equal(access.visibleGroups.length,0);
 assert.equal(access.canOpenScene('demo-basic-1'),false);
});
test('IDs de otro producto nunca habilitan escenas',()=>{
 const access=projectVisorAccess({productId:'sipre',groups:demoSimDronGroups,scenes:demoSimDronScenes,allowedSceneIds:['demo-basic-1']});
 assert.equal(access.visibleGroups.length,0);
});
test('categorías en borrador no se muestran aunque incluyan escenas',()=>{
 const scenes=[...demoSimDronScenes,{id:'demo-sixth',name:'Demo',groupId:'pending-sixth',productId:'simdron',status:'published'}];
 const access=projectVisorAccess({...base,scenes,allowedSceneIds:['demo-sixth']});
 assert.equal(access.visibleGroups.length,0);
});
test('la cantidad de paneles y escenas no está fijada',()=>{
 const groups=Array.from({length:11},(_,i)=>({id:'g'+i,productId:'simdron',status:'published',name:'Grupo '+i}));
 const scenes=Array.from({length:35},(_,i)=>({id:'s'+i,productId:'simdron',groupId:'g'+(i%11),status:'published'}));
 const access=projectVisorAccess({productId:'simdron',groups,scenes,allowedSceneIds:scenes.map(s=>s.id)});
 assert.equal(access.visibleGroups.length,11);
 assert.equal(access.visibleGroups.flatMap(g=>g.scenes).length,35);
});
