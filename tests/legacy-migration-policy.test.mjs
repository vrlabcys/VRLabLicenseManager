import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseMigrationSource} from '../legacy-migration-policy.js';
test('sin conexión, licencia legacy válida no se pierde',()=>{
 assert.deepEqual(chooseMigrationSource({legacy:{status:'valid'},remote:{status:'unavailable'}}),{source:'legacy',action:'allow',reason:'preserve_existing_local_entitlement'});
});
test('error de API y pendiente no eliminan acceso legacy',()=>{
 for(const status of ['error','pending','unavailable','not_found']){
   assert.equal(chooseMigrationSource({legacy:{status:'valid'},remote:{status}}).source,'legacy');
 }
});
test('no completar migración antes de mapear y verificar permisos',()=>{
 for(const remote of [{status:'verified',entitlementMapped:false,compatibilityChecked:true},{status:'verified',entitlementMapped:true,compatibilityChecked:false}]){
   assert.equal(chooseMigrationSource({legacy:{status:'valid'},remote}).action,'allow');
 }
});
test('lease verificado y mapeado debe pasar por staging y respaldo',()=>{
 const result=chooseMigrationSource({legacy:{status:'valid'},remote:{status:'verified',entitlementMapped:true,compatibilityChecked:true}});
 assert.equal(result.action,'stage'); assert.equal(result.source,'legacy');
});
test('después del commit no se vuelve a legacy si falta lease',()=>{
 const result=chooseMigrationSource({legacy:{status:'valid'},remote:{status:'unavailable'},migration:{committed:true}});
 assert.equal(result.action,'recover'); assert.equal(result.source,'none');
});
test('revocación explícita prevalece sobre legacy y remoto',()=>{
 const result=chooseMigrationSource({legacy:{status:'valid'},remote:{status:'verified'},migration:{committed:true,revoked:true}});
 assert.equal(result.action,'block');
});
test('licencia vencida no se extiende por error de red',()=>{
 assert.equal(chooseMigrationSource({legacy:{status:'expired'},remote:{status:'error'}}).action,'renew');
});
