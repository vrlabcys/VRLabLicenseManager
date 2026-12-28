import test from 'node:test';
import assert from 'node:assert/strict';
import {products,productCatalog,evaluateProductEntitlement,validateProductCatalog} from '../product-catalog.js';

test('cinco aplicaciones identificadas y cada una con catálogo propio',()=>{
 assert.deepEqual(products.map(p=>p.id),['simdron','sipre','asiste','safevr','practicovr']);
 assert.deepEqual(validateProductCatalog(),[]);
});
test('SimDron tiene seis marcadores de grupo, sin simular escenas ni drones reales',()=>{
 assert.equal(productCatalog.simdron.sceneGroups.length,6);
 assert.equal(productCatalog.simdron.scenes.length,0);
 assert.equal(productCatalog.simdron.droneModels.length,0);
 assert.ok(productCatalog.simdron.sceneGroups.every(x=>x.provisional));
});
test('cualquier recurso desconocido se deniega por defecto',()=>{
 assert.equal(evaluateProductEntitlement({productId:'simdron',definition:{productId:'simdron',grants:{sceneIds:['no-existe']}},sceneId:'no-existe'}),false);
});
test('ningún permiso debe habilitar recursos de otra aplicación',()=>{
 const mock={
  simdron:{sceneGroups:[{id:'group-a',productId:'simdron'}],scenes:[{id:'scene-a',productId:'simdron',sceneGroupId:'group-a',status:'published'}],droneModels:[]},
  sipre:{sceneGroups:[{id:'group-b',productId:'sipre'}],scenes:[{id:'scene-b',productId:'sipre',sceneGroupId:'group-b',status:'published'}],droneModels:[]}
 };
 const definition={productId:'simdron',grants:{sceneGroupIds:['group-a']}};
 assert.equal(evaluateProductEntitlement({productId:'simdron',definition,sceneId:'scene-a',catalog:mock}),true);
 assert.equal(evaluateProductEntitlement({productId:'sipre',definition,sceneId:'scene-b',catalog:mock}),false);
});
test('acceso a drones requiere modelo registrado y permiso explícito',()=>{
 const mock={simdron:{sceneGroups:[],scenes:[],droneModels:[{id:'drone-demo',productId:'simdron',status:'published'}]}};
 const definition={productId:'simdron',grants:{droneModelIds:['drone-demo']}};
 assert.equal(evaluateProductEntitlement({productId:'simdron',definition,droneModelId:'drone-demo',catalog:mock}),true);
 assert.equal(evaluateProductEntitlement({productId:'simdron',definition,droneModelId:'no-existe',catalog:mock}),false);
 assert.equal(evaluateProductEntitlement({productId:'simdron',definition:{...definition,excludes:{droneModelIds:['drone-demo']}},droneModelId:'drone-demo',catalog:mock}),false);
});
test('se soporta un número variable de categorías y escenas, sin límite estático',()=>{
 const groups=Array.from({length:12},(_,i)=>({id:'g'+i,productId:'simdron'}));
 const scenes=Array.from({length:24},(_,i)=>({id:'s'+i,productId:'simdron',sceneGroupId:'g'+(i%12),status:'published'}));
 const mock={simdron:{sceneGroups:groups,scenes,droneModels:[]}};
 assert.deepEqual(validateProductCatalog(mock),[]);
 assert.equal(evaluateProductEntitlement({productId:'simdron',definition:{productId:'simdron',grants:{sceneGroupIds:['g11']}},sceneId:'s23',catalog:mock}),true);
});
