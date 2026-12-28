import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateInstalledLicense,decideActivationScreen} from '../activation-lifecycle.js';
const now=Date.parse('2026-12-28T12:00:00Z');
const lease={productId:'simdron',deviceId:'quest-demo-1',leaseVersion:3,notBefore:'2026-12-01T00:00:00Z',expiresAt:'2027-03-01T00:00:00Z',allowedSceneIds:['scene-basic-a','scene-inter-b']};
const args={lease,expectedProductId:'simdron',expectedDeviceId:'quest-demo-1',nowMs:now,signatureVerified:true,minLeaseVersion:2};
test('el visor no solicita PIN si la licencia guardada está verificada y vigente',()=>{
 const status=evaluateInstalledLicense(args);
 assert.equal(status.state,'licensed');
 assert.equal(decideActivationScreen({installState:'existing',licenseResult:status}).showPin,false);
 assert.deepEqual(status.allowedSceneIds,['scene-basic-a','scene-inter-b']);
});
test('en el instante exacto del vencimiento ya no hay permiso',()=>assert.equal(evaluateInstalledLicense({...args,nowMs:Date.parse(lease.expiresAt)}).state,'expired'));
test('licencia sin firma verificada no concede permiso',()=>assert.equal(evaluateInstalledLicense({...args,signatureVerified:false}).state,'activation_required'));
test('cambio de visor o aplicación invalida binding',()=>{
 assert.equal(evaluateInstalledLicense({...args,expectedDeviceId:'otro-quest'}).reason,'device_mismatch');
 assert.equal(evaluateInstalledLicense({...args,expectedProductId:'sipre'}).reason,'product_mismatch');
});
test('una versión anterior no se acepta si existe mínimo actualizado',()=>assert.equal(evaluateInstalledLicense({...args,minLeaseVersion:4}).reason,'stale_license'));
test('factory reset/reinstalación sin almacenamiento obliga reactivación',()=>{
 assert.equal(decideActivationScreen({installState:'factory_reset',licenseResult:{state:'licensed'}}).showPin,true);
 assert.equal(evaluateInstalledLicense({...args,lease:null}).state,'activation_required');
});
test('sin permisos estructurados se deniega',()=>assert.equal(evaluateInstalledLicense({...args,lease:{...lease,allowedSceneIds:null}}).state,'activation_required'));
