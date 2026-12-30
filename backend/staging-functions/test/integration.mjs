import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';

const project='demo-vrlab-staging-test';
if(process.env.GCLOUD_PROJECT!==project||!process.env.FIRESTORE_EMULATOR_HOST||!process.env.FIREBASE_AUTH_EMULATOR_HOST)
 throw Error('Integration must run exclusively on staging test emulators');
initializeApp({projectId:project});
const auth=getAuth(),db=getFirestore();
const base='http://127.0.0.1:5001/'+project+'/us-central1/stagingApi';
async function call(url,{body,token}={}){
 const response=await fetch(base+url,{method:body===undefined?'GET':'POST',
  headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
  body:body===undefined?undefined:JSON.stringify(body)});
 return {status:response.status,data:await response.json()};
}
async function must(status,url,args={}){
 const result=await call(url,args);
 assert.equal(result.status,status,url+': '+JSON.stringify(result.data));
 return result.data;
}
const email='staging-run-'+randomBytes(7).toString('hex')+'@lab.invalid';
const password=randomBytes(20).toString('hex');
const user=await auth.createUser({email,password});
await auth.setCustomUserClaims(user.uid,{admin:true});
const authRes=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=test',{
 method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})
});
assert.equal(authRes.status,200);
const token=(await authRes.json()).idToken;
assert.ok(token);

await must(401,'/v1/staging/health');
await must(200,'/v1/staging/health',{token});
const publicKey=await must(200,'/v1/staging/public-key',{token});
assert.equal(publicKey.algorithm,'Ed25519');
console.log('✓ API autorizada y clave pública de staging en emulador');

for(let i=1;i<=4;i++){
 await db.collection('stagingSeats').doc('lab-seat-'+i).set({
  clientId:'demo-universidad',productId:'simdron-lab',state:'available',stagingOnly:true,
  allowedSceneIds:i===4?['basic-workshop','basic-garden','inter-lab','inter-station','advanced-tower']:['basic-workshop','inter-lab'],
  expiresAt:'2099-12-31T23:59:59Z'
 });
}
const requests=[];
for(let i=0;i<5;i++){
 const installationId=randomBytes(20).toString('hex');
 const enrollment=await must(200,'/v1/staging/enroll',{
  token,body:{productId:'simdron-lab',installationId}
 });
 const repeated=await must(200,'/v1/staging/enroll',{
  token,body:{productId:'simdron-lab',installationId}
 });
 assert.equal(enrollment.requestId,repeated.requestId);
 requests.push({installationId,requestId:enrollment.requestId});
}
await must(400,'/v1/staging/enroll',{token,body:{productId:'sipre',installationId:randomBytes(20).toString('hex')}});
const pending=await must(200,'/v1/staging/admin/requests',{token});
assert.equal(pending.requests.length,5);
console.log('✓ Cinco solicitudes idempotentes; producto incorrecto rechazado');

for(let i=0;i<4;i++){
 const req=requests[i];
 const response=await must(200,'/v1/staging/admin/assign',{
  token,body:{requestId:req.requestId,seatId:'lab-seat-'+(i+1)}
 });
 assert.match(response.code,/^\d{8}$/);
 await must(409,'/v1/staging/admin/assign',{
  token,body:{requestId:req.requestId,seatId:'lab-seat-'+(i+1)}
 });
 if(i===0){
  await must(403,'/v1/staging/activate',{
   token,body:{requestId:req.requestId,installationId:req.installationId,
    code:response.code==='00000000'?'11111111':'00000000'}
  });
 }
 const activated=await must(200,'/v1/staging/activate',{
  token,body:{requestId:req.requestId,installationId:req.installationId,code:response.code}
 });
 assert.equal(activated.mode,'STAGING_DEMO_ONLY');
 assert.equal(activated.payload.installationId,req.installationId);
 assert.ok(activated.lease);
 await must(403,'/v1/staging/activate',{
  token,body:{requestId:req.requestId,installationId:req.installationId,code:response.code}
 });
 const renewed=await must(200,'/v1/staging/renew',{
  token,body:{requestId:req.requestId,installationId:req.installationId}
 });
 assert.ok(renewed.lease);
 assert.deepEqual(renewed.payload.allowedSceneIds,activated.payload.allowedSceneIds);
}
console.log('✓ Cuatro PIN de un uso y renovaciones sin volver a ingresarlos');
await must(409,'/v1/staging/admin/assign',{
 token,body:{requestId:requests[4].requestId,seatId:'lab-seat-1'}
});
await must(403,'/v1/staging/renew',{token,
 body:{requestId:requests[0].requestId,installationId:requests[1].installationId}
});
await db.collection('stagingSeats').doc('lab-seat-1').update({state:'revoked'});
await must(403,'/v1/staging/renew',{token,
 body:{requestId:requests[0].requestId,installationId:requests[0].installationId}
});
console.log('✓ Quinto cupo rechazado; dispositivo ajeno y revocación bloqueados');
const seats=await db.collection('stagingSeats').get();
assert.equal(seats.docs.filter(x=>x.data().state==='active').length,3);
console.log('✓ Pruebas de integración STAGING en emulador aprobadas. No se tocó Firebase real.');
