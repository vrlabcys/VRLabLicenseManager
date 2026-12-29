import test from 'node:test';
import assert from 'node:assert/strict';
import {
 LAB_PRODUCT,LAB_CLIENT,validInstallationId,validActivationCode,
 validateEnrollment,validateSeat,sanitizedRequest,publicStatus
} from '../core.js';
test('solo se inscribe el producto de laboratorio',()=>{
 assert.equal(validateEnrollment({productId:LAB_PRODUCT,installationId:'example_install_abc123456',appVersion:'0.1'}),null);
 assert.match(validateEnrollment({productId:'sipre',installationId:'example_install_abc123456',appVersion:'0.1'}),/Producto/);
});
test('IDs de instalación aleatorios y códigos numéricos',()=>{
 assert.equal(validInstallationId('a'.repeat(32)),true);
 assert.equal(validInstallationId('123'),false);
 assert.equal(validActivationCode('01234567'),true);
 assert.equal(validActivationCode('1234567'),false);
});
test('un puesto solo sirve para este producto y escenas conocidas',()=>{
 const valid={productId:LAB_PRODUCT,clientId:LAB_CLIENT,state:'available',allowedSceneIds:['basic-workshop']};
 assert.equal(validateSeat(valid),true);
 assert.equal(validateSeat({...valid,productId:'sipre'}),false);
 assert.equal(validateSeat({...valid,state:'active'}),false);
 assert.equal(validateSeat({...valid,allowedSceneIds:['nonexistent']}),false);
});
test('la bandeja no expone verificadores, PIN ni fingerprint',()=>{
 const result=sanitizedRequest('req123',{productId:LAB_PRODUCT,status:'pending',installationId:'random-install-123456',appVersion:'test',pollVerifier:'secret',pinVerifier:'secret2',fingerprintDigest:'secret3'});
 assert.equal('pollVerifier' in result,false);
 assert.equal('pinVerifier' in result,false);
 assert.equal('fingerprintDigest' in result,false);
});
test('estado público revela solo estado, nunca asignación institucional',()=>{
 assert.deepEqual(publicStatus({status:'assigned',seatId:'lab-seat-1'}),{status:'ready'});
 assert.deepEqual(publicStatus({status:'active'}),{status:'activated'});
});
