import test from 'node:test';
import assert from 'node:assert/strict';
import {licenseTypes,sceneTypes,scenes,isSceneEnabled,resolveSceneAccess,sceneMatrix} from '../license-definitions.js';

test('IDs únicos y referencias válidas',()=>{
 assert.equal(new Set(licenseTypes.map(x=>x.id)).size,licenseTypes.length);
 assert.equal(new Set(sceneTypes.map(x=>x.id)).size,sceneTypes.length);
 assert.equal(new Set(scenes.map(x=>x.id)).size,scenes.length);
 for(const scene of scenes) assert.ok(sceneTypes.some(t=>t.id===scene.sceneTypeId));
 for(const type of licenseTypes){
  assert.ok(Number.isInteger(type.revision)&&type.revision>0);
  for(const id of [...type.grants.sceneTypeIds,...type.excludes.sceneTypeIds]) assert.ok(sceneTypes.some(x=>x.id===id));
  for(const id of [...type.grants.sceneIds,...type.excludes.sceneIds]) assert.ok(scenes.some(x=>x.id===id));
 }
});
test('categoría habilita todas sus escenas',()=>{
 assert.ok(resolveSceneAccess('demo_basic','demo_training_01'));
 assert.ok(resolveSceneAccess('demo_basic','demo_training_02'));
 assert.equal(resolveSceneAccess('demo_basic','demo_simulation_01'),false);
});
test('escena individual no abre toda la categoría',()=>{
 assert.ok(resolveSceneAccess('demo_professional','demo_simulation_01'));
 assert.equal(resolveSceneAccess('demo_professional','demo_simulation_02'),false);
});
test('exclusión por escena prevalece sobre concesión por categoría',()=>{
 assert.equal(resolveSceneAccess('demo_basic','demo_training_01',{denySceneIds:['demo_training_01']}),false);
});
test('exclusión por categoría prevalece sobre concesión individual',()=>{
 const type=licenseTypes.find(x=>x.id==='demo_professional');
 const scene=scenes.find(x=>x.id==='demo_simulation_01');
 assert.equal(isSceneEnabled(type,scene,{denySceneTypeIds:['simulation']}),false);
});
test('permiso puntual del puesto y conflicto deny wins',()=>{
 assert.equal(resolveSceneAccess('demo_basic','demo_assessment_01',{allowSceneIds:['demo_assessment_01']}),true);
 assert.equal(resolveSceneAccess('demo_basic','demo_assessment_01',{allowSceneIds:['demo_assessment_01'],denySceneIds:['demo_assessment_01']}),false);
});
test('IDs desconocidos se deniegan',()=>{
 assert.equal(resolveSceneAccess('demo_full','scene_not_registered'),false);
 assert.equal(resolveSceneAccess('type_not_registered','demo_training_01'),false);
 assert.equal(isSceneEnabled(null,scenes[0]),false);
});
test('matriz consistente',()=>{assert.equal(sceneMatrix().length,licenseTypes.length);assert.equal(sceneMatrix()[0].permissions.length,scenes.length);});
