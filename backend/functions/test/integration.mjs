import {verifyLease} from '../lease-signing.js';
/**
 * Integración REAL entre Auth Emulator, Firestore Emulator y Functions Emulator.
 * No usa datos del usuario ni Firebase productivo. Corrida por GitHub Actions.
 */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';

const projectId='demo-vrlab-license-lab';
if(process.env.GCLOUD_PROJECT!==projectId ||
   !process.env.FIRESTORE_EMULATOR_HOST ||
   !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
 throw Error('Seguridad: los emuladores deben estar activos y apuntar al proyecto demo');
}
initializeApp({projectId});
const db=getFirestore();
const auth=getAuth();
const base='http://127.0.0.1:5001/'+projectId+'/us-central1/api';
const email='integration-'+randomBytes(5).toString('hex')+'@lab.invalid';
const password=randomBytes(24).toString('hex');

async function call(path,{body,headers={}}={}){
 const response=await fetch(base+path,{
   method:body===undefined?'GET':'POST',
   headers:{'Content-Type':'application/json',...headers},
   body:body===undefined?undefined:JSON.stringify(body)
 });
 const json=await response.json();
 return {status:response.status,data:json};
}
async function must(status,path,args={}){
 const r=await call(path,args);
 assert.equal(r.status,status,path+' -> '+JSON.stringify(r.data));
 return r.data;
}
function log(text){process.stdout.write('✓ '+text+'\n');}

await must(200,'/v1/lab/health');
log('Functions Emulator accesible y protegido por proyecto demo');
const leaseKey=await must(200,'/v1/lab/public-key');
assert.equal(leaseKey.algorithm,'Ed25519');

const admin=await auth.createUser({email,password,emailVerified:true});
await auth.setCustomUserClaims(admin.uid,{admin:true});
const loginResponse=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',{
 method:'POST',headers:{'Content-Type':'application/json'},
 body:JSON.stringify({email,password,returnSecureToken:true})
});
assert.equal(loginResponse.status,200);
const login=await loginResponse.json();
const token=login.idToken;
assert.ok(token);
log('Cuenta administradora ficticia autenticada en Auth Emulator');

const sceneSets=[
 ['basic-workshop','basic-garden'],
 ['basic-workshop','inter-lab'],
 ['inter-station'],
 ['basic-workshop','basic-garden','inter-lab','inter-station','advanced-tower']
];
for(let i=0;i<4;i++){
 await db.collection('labSeats').doc('lab-seat-'+(i+1)).set({
  productId:'simdron-lab',
  clientId:'lab-institucion-ficticia',
  state:'available',
  allowedSceneIds:sceneSets[i],
  expiresAt:'2099-12-31T23:59:59Z'
 });
}
log('Cuatro puestos de ensayo creados');

await must(401,'/v1/lab/admin/requests');
const pending=[];
for(let i=0;i<5;i++){
 const id=randomBytes(20).toString('hex');
 const result=await must(200,'/v1/lab/enroll',{
  body:{productId:'simdron-lab',installationId:id,appVersion:'test-integration-1'}
 });
 assert.match(result.requestId,/^[a-f0-9]{32}$/);
 assert.match(result.pollToken,/^[a-f0-9]{64}$/);
 const again=await must(200,'/v1/lab/enroll',{body:{productId:'simdron-lab',installationId:id,appVersion:'test-integration-1'}});
 assert.equal(again.requestId,result.requestId);
 pending.push({...result,installationId:id});
}
log('Cinco instalaciones distintas registradas; reintentos idempotentes');
await must(400,'/v1/lab/enroll',{body:{productId:'sipre',installationId:randomBytes(20).toString('hex'),appVersion:'test'}});
await must(404,'/v1/lab/status?requestId='+pending[0].requestId,{headers:{'x-lab-poll-token':randomBytes(32).toString('hex')}});
log('Producto incorrecto y credencial de seguimiento inválida rechazados');

const list=await must(200,'/v1/lab/admin/requests',{headers:{Authorization:'Bearer '+token}});
assert.equal(list.requests.length,5);
assert.equal(list.requests.every(r=>r.status==='pending'),true);
assert.equal(list.requests.some(r=>Object.hasOwn(r,'pollToken')||Object.hasOwn(r,'pinVerifier')),false);
log('Administrador ve cinco pendientes sin secretos');

for(let i=0;i<4;i++){
 const request=pending[i];
 const assignment=await must(200,'/v1/lab/admin/assign',{
  headers:{Authorization:'Bearer '+token},
  body:{requestId:request.requestId,seatId:'lab-seat-'+(i+1)}
 });
 assert.match(assignment.code,/^\d{8}$/);
 await must(409,'/v1/lab/admin/assign',{
  headers:{Authorization:'Bearer '+token},
  body:{requestId:request.requestId,seatId:'lab-seat-'+(i+1)}
 });
 const ready=await must(200,'/v1/lab/status?requestId='+request.requestId,{
  headers:{'x-lab-poll-token':request.pollToken}
 });
 assert.equal(ready.status,'ready');
 if(i===0){
   await must(403,'/v1/lab/activate',{
    body:{requestId:request.requestId,pollToken:request.pollToken,code:assignment.code==='00000000'?'11111111':'00000000'}
   });
 }
 const activation=await must(200,'/v1/lab/activate',{
  body:{requestId:request.requestId,pollToken:request.pollToken,code:assignment.code}
 });
 assert.equal(activation.activated,true);
 assert.equal(activation.mode,'SIGNED_LAB_ONLY');
 const verified=verifyLease(activation.lease,leaseKey.publicKeyDerBase64,{productId:'simdron-lab',deviceId:request.installationId,nowMs:Date.now()});
 assert.equal(verified.valid,true,JSON.stringify(verified));
 assert.deepEqual(verified.payload.allowedSceneIds,sceneSets[i]);
 assert.equal(verifyLease(activation.lease,leaseKey.publicKeyDerBase64,{productId:'sipre',deviceId:request.installationId}).valid,false);
 assert.deepEqual(activation.allowedSceneIds,sceneSets[i]);
 await must(403,'/v1/lab/activate',{
  body:{requestId:request.requestId,pollToken:request.pollToken,code:assignment.code}
 });
}
log('Cuatro activaciones correctas, permisos diferentes y PIN de un solo uso');

// Una instalación ya activada recibe un nuevo lease sin volver a usar el PIN.
const first=pending[0];
const query='/v1/lab/lease?requestId='+first.requestId;
const signedAgain=await must(200,query,{headers:{'x-lab-poll-token':first.pollToken}});
const verifiedAgain=verifyLease(signedAgain.lease,leaseKey.publicKeyDerBase64,{
 productId:'simdron-lab',deviceId:first.installationId,nowMs:Date.now()
});
assert.equal(verifiedAgain.valid,true);
assert.deepEqual(verifiedAgain.payload.allowedSceneIds,sceneSets[0]);
await must(404,query,{headers:{'x-lab-poll-token':randomBytes(32).toString('hex')}});
await must(409,'/v1/lab/lease?requestId='+pending[4].requestId,{
 headers:{'x-lab-poll-token':pending[4].pollToken}
});
log('Renovación de lease sin PIN y rechazo de credenciales ajenas');

const seatOne=db.collection('labSeats').doc('lab-seat-1');
await seatOne.update({state:'revoked'});
await must(403,query,{headers:{'x-lab-poll-token':first.pollToken}});
await seatOne.update({state:'active',expiresAt:'2020-01-01T00:00:00Z'});
await must(403,query,{headers:{'x-lab-poll-token':first.pollToken}});
await seatOne.update({expiresAt:'2099-12-31T23:59:59Z'});
log('Revocación y vencimiento impiden emitir un nuevo lease');



await must(409,'/v1/lab/admin/assign',{
 headers:{Authorization:'Bearer '+token},
 body:{requestId:pending[4].requestId,seatId:'lab-seat-1'}
});
const fifth=await must(200,'/v1/lab/status?requestId='+pending[4].requestId,{
 headers:{'x-lab-poll-token':pending[4].pollToken}
});
assert.equal(fifth.status,'pending');
log('Quinta instalación rechazada por falta de cupo libre');

const seats=await db.collection('labSeats').get();
assert.equal(seats.docs.filter(x=>x.data().state==='active').length,4);
const audits=await db.collection('labAudit').get();
assert.equal(audits.size,4);
log('Firestore confirma cuatro puestos activos y cuatro auditorías');
log('INTEGRACIÓN COMPLETA APROBADA — sin acceder a Firebase real');
