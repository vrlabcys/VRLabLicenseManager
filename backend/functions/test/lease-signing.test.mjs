import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {getPublicKeyBase64,signLease,verifyLease} from '../lease-signing.js';

function keys(){
 const {privateKey}=generateKeyPairSync('ed25519');
 const secret=privateKey.export({format:'der',type:'pkcs8'}).toString('base64');
 return {secret,publicKey:getPublicKeyBase64(secret)};
}
const lease={aud:'vrlab-lab',productId:'simdron-lab',deviceId:'example-installation-01',seatId:'lab-seat-1',leaseVersion:1,allowedSceneIds:['basic-workshop'],notBefore:'2026-12-01T00:00:00.000Z',expiresAt:'2027-02-01T00:00:00.000Z'};
const at=Date.parse('2026-12-29T12:00:00Z');
test('lease válido queda verificable sin clave privada',()=>{
 const {secret,publicKey}=keys();
 const token=signLease(lease,secret);
 assert.equal(verifyLease(token,publicKey,{nowMs:at,productId:lease.productId,deviceId:lease.deviceId}).valid,true);
});
test('alterar escenas invalida la firma',()=>{
 const {secret,publicKey}=keys();
 const token=signLease(lease,secret);
 const parts=token.split('.');
 const body=JSON.parse(Buffer.from(parts[1],'base64url'));
 body.allowedSceneIds.push('advanced-tower');
 parts[1]=Buffer.from(JSON.stringify(body)).toString('base64url');
 assert.equal(verifyLease(parts.join('.'),publicKey,{nowMs:at,productId:lease.productId,deviceId:lease.deviceId}).valid,false);
});
test('otro visor y producto no tienen acceso',()=>{
 const {secret,publicKey}=keys(),token=signLease(lease,secret);
 assert.equal(verifyLease(token,publicKey,{nowMs:at,productId:'sipre',deviceId:lease.deviceId}).valid,false);
 assert.equal(verifyLease(token,publicKey,{nowMs:at,productId:lease.productId,deviceId:'different'}).valid,false);
});
test('vence al instante exacto y no vale antes de inicio',()=>{
 const {secret,publicKey}=keys(),token=signLease(lease,secret);
 for(const nowMs of [Date.parse(lease.notBefore)-1,Date.parse(lease.expiresAt)]){
  assert.equal(verifyLease(token,publicKey,{nowMs,productId:lease.productId,deviceId:lease.deviceId}).valid,false);
 }
});
test('no acepta token firmado con otra clave',()=>{
 const a=keys(),b=keys();
 assert.equal(verifyLease(signLease(lease,a.secret),b.publicKey,{nowMs:at,productId:lease.productId,deviceId:lease.deviceId}).valid,false);
});
