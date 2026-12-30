import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createPublicKey,verify} from 'node:crypto';
import {
 PROJECT,PRODUCT,CLIENT,SEAT_IDS,validInstall,validPin,digest,sanitizeRequest,
 validateSeat,issuePin,signStagingLease,getStagingPublicKey
} from '../core.js';

test('Staging separado de proyecto real y catálogo limitado a cuatro puestos',()=>{
 assert.equal(PROJECT,'vrlablicensemanager-staging');
 assert.notEqual(PROJECT,'vrlablicensemanager');
 assert.equal(PRODUCT,'simdron-lab');
 assert.equal(SEAT_IDS.length,4);
});
test('datos de instalación y código válidos',()=>{
 assert.equal(validInstall('x'.repeat(32)),true);
 assert.equal(validInstall('bad!'),false);
 assert.equal(validPin('00000001'),true);
 assert.equal(validPin('1234567'),false);
 assert.match(issuePin(),/^\d{8}$/);
});
test('verificador HMAC es específico por contexto',()=>{
 const secret='012345678901234567890123456789012345';
 assert.notEqual(digest(secret,'pin','a','12345678'),digest(secret,'pin','b','12345678'));
 assert.notEqual(digest(secret,'request','a'),digest(secret,'pin','a'));
});
test('puestos y escenas cruzados no son válidos',()=>{
 const seat={state:'available',productId:PRODUCT,clientId:CLIENT,allowedSceneIds:['basic-workshop']};
 assert.equal(validateSeat(seat),true);
 assert.equal(validateSeat({...seat,productId:'sipre'}),false);
 assert.equal(validateSeat({...seat,allowedSceneIds:['scene-no-autorizada']}),false);
});
test('bandeja no expone credenciales',()=>{
 const row=sanitizeRequest('req-id',{productId:PRODUCT,state:'pending',installationId:'ABCD11112222333344445555',pinVerifier:'private',uid:'user-private',createdAt:null});
 assert.equal('pinVerifier' in row,false);
 assert.equal('uid' in row,false);
 assert.equal('installationId' in row,false);
});
test('lease Ed25519 verificable y limitado a siete días',()=>{
 const {privateKey}=generateKeyPairSync('ed25519');
 const pkcs8=privateKey.export({format:'der',type:'pkcs8'}).toString('base64');
 const now=Date.parse('2026-12-29T00:00:00Z');
 const seat={expiresAt:'2099-12-31T00:00:00Z',allowedSceneIds:['basic-workshop']};
 const result=signStagingLease({privateKeyBase64:pkcs8,uid:'user',installationId:'x'.repeat(32),seatId:'lab-seat-1',seat,now});
 const [h,p,sig]=result.lease.split('.');
 const pub=createPublicKey({key:Buffer.from(getStagingPublicKey(pkcs8),'base64'),format:'der',type:'spki'});
 assert.ok(verify(null,Buffer.from(h+'.'+p),pub,Buffer.from(sig,'base64url')));
 assert.equal(result.payload.aud,'vrlab-staging-only');
 assert.equal(Date.parse(result.payload.expiresAt)-now,7*86400*1000);
 const modified=Buffer.from(JSON.stringify({...result.payload,allowedSceneIds:['advanced-tower']})).toString('base64url');
 assert.equal(verify(null,Buffer.from(h+'.'+modified),pub,Buffer.from(sig,'base64url')),false);
});
test('vence en fecha comercial si es anterior al máximo offline',()=>{
 const {privateKey}=generateKeyPairSync('ed25519');
 const key=privateKey.export({format:'der',type:'pkcs8'}).toString('base64');
 const now=Date.parse('2026-12-29T00:00:00Z');
 const seat={allowedSceneIds:['inter-lab'],expiresAt:'2026-12-30T00:00:00Z'};
 const token=signStagingLease({privateKeyBase64:key,uid:'test',installationId:'x'.repeat(32),seatId:'lab-seat-2',seat,now});
 assert.equal(token.payload.expiresAt,seat.expiresAt.replace('Z','.000Z'));
 assert.throws(()=>signStagingLease({privateKeyBase64:key,uid:'test',installationId:'x'.repeat(32),seatId:'lab-seat-2',seat,now:Date.parse('2026-12-31T00:00:00Z')}),/expired/);
});
