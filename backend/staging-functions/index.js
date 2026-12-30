/**
 * STAGING, no producción: API de ensayo autenticada y restringida a cuatro puestos.
 * Todo endpoint que escribe Firestore exige Firebase Authentication de Staging.
 * No recibe fingerprints ni claves actuales de SiPRE/SimDron.
 */
import {onRequest} from 'firebase-functions/v2/https';
import {defineSecret} from 'firebase-functions/params';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore,FieldValue} from 'firebase-admin/firestore';
import {createPrivateKey} from 'node:crypto';
import {
 PROJECT,PRODUCT,CLIENT,SEAT_IDS,validInstall,validPin,digest,sanitizeRequest,
 validateSeat,issuePin,signStagingLease,getStagingPublicKey
} from './core.js';

initializeApp();
const db=getFirestore();
const secretHmac=defineSecret('VRLAB_STAGING_HMAC');
const secretSign=defineSecret('VRLAB_STAGING_LEASE_PKCS8');
const origin='https://vrlabcys.github.io';
function out(res,code,data){res.set('Cache-Control','no-store').status(code).json(data);}
function error(res,code,message){out(res,code,{error:message});}
function body(req,res){
 const data=req.body;
 if(!data||typeof data!=='object'||Array.isArray(data)||JSON.stringify(data).length>2048){
  error(res,400,'JSON inválido');return null;
 }
 return data;
}
async function identify(req,res,admin=false){
 const token=req.get('authorization')??'';
 if(!/^Bearer [^ ]{20,}$/.test(token)){error(res,401,'Se requiere Firebase Authentication');return null;}
 try{
  const decoded=await getAuth().verifyIdToken(token.slice(7),true);
  if(decoded.firebase?.sign_in_provider==='anonymous'){error(res,403,'Cuenta de prueba no permitida');return null;}
  if(decoded.admin!==true&&decoded.stagingTester!==true){error(res,403,'Acceso limitado a testers autorizados de Staging');return null;}
  if(admin&&decoded.admin!==true){error(res,403,'Falta rol administrador de Staging');return null;}
  return decoded;
 }catch{error(res,401,'Sesión no válida');return null;}
}
function checkConfig(){
 const key=secretSign.value(),hmac=secretHmac.value();
 if(!hmac||hmac.length<32||!key)throw Error('Secrets staging incompletos');
 const parsed=createPrivateKey({key:Buffer.from(key,'base64'),format:'der',type:'pkcs8'});
 if(parsed.asymmetricKeyType!=='ed25519')throw Error('Clave de staging inválida');
 return {hmac,key};
}
function issue(config,record,seat){
 return signStagingLease({
  privateKeyBase64:config.key,uid:record.uid,
  installationId:record.installationId,seatId:record.seatId,seat
 });
}

export const stagingApi=onRequest({
 region:'us-central1',
 cors:[origin],
 invoker:'public',
 secrets:[secretHmac,secretSign],
 maxInstances:1,minInstances:0,concurrency:10,
 memory:'256MiB',timeoutSeconds:20
},async(req,res)=>{
 // Defensa explícita contra despliegues y errores de selección de proyecto.
 const activeProject=process.env.GCLOUD_PROJECT||process.env.GOOGLE_CLOUD_PROJECT;
 const emulatorProject=process.env.FUNCTIONS_EMULATOR==='true'&&activeProject==='demo-vrlab-staging-test';
 if(activeProject!==PROJECT&&!emulatorProject){
  error(res,503,'Proyecto no autorizado');return;
 }
 const path=(req.path||'').replace(/\/+$/,'');
 if(req.method==='GET'&&path==='/v1/staging/health'){
  if(!await identify(req,res))return;
  out(res,200,{ok:true,projectId:PROJECT,mode:'staging-auth-required',
  warning:'No es un servicio de licenciamiento de producción.'});return;
 }
 try{
  if(req.method==='GET'&&path==='/v1/staging/public-key'){
   if(!await identify(req,res))return;
   const config=checkConfig();
   out(res,200,{algorithm:'Ed25519',kid:'staging-01',
    publicKeyDerBase64:getStagingPublicKey(config.key)});return;
  }
  if(req.method==='POST'&&path==='/v1/staging/enroll'){
   const user=await identify(req,res);if(!user)return;
   const data=body(req,res);if(!data)return;
   if(data.productId!==PRODUCT||!validInstall(data.installationId)){
    error(res,400,'Producto o instalación inválidos');return;
   }
   const config=checkConfig();
   const requestId=digest(config.hmac,'request',user.uid,PRODUCT,data.installationId).slice(0,32);
   const ref=db.collection('stagingEnrollmentRequests').doc(requestId);
   await db.runTransaction(async tx=>{
    const snap=await tx.get(ref);
    if(snap.exists)return;
    tx.create(ref,{uid:user.uid,installationId:data.installationId,productId:PRODUCT,
     state:'pending',createdAt:FieldValue.serverTimestamp(),attempts:0});
   });
   out(res,200,{requestId,state:'pending',note:'Solicitud de laboratorio, requiere aprobación.'});
   return;
  }
  if(req.method==='GET'&&path==='/v1/staging/status'){
   const user=await identify(req,res);if(!user)return;
   const id=String(req.query.requestId??'');
   if(!/^[a-f0-9]{32}$/.test(id)){error(res,400,'Solicitud inválida');return;}
   const doc=await db.collection('stagingEnrollmentRequests').doc(id).get();
   if(!doc.exists||doc.data().uid!==user.uid){error(res,404,'Solicitud no encontrada');return;}
   out(res,200,{state:doc.data().state});return;
  }
  if(req.method==='GET'&&path==='/v1/staging/admin/requests'){
   const user=await identify(req,res,true);if(!user)return;
   const found=await db.collection('stagingEnrollmentRequests').limit(50).get();
   out(res,200,{requests:found.docs.map(x=>sanitizeRequest(x.id,x.data()))});return;
  }
  if(req.method==='POST'&&path==='/v1/staging/admin/assign'){
   const user=await identify(req,res,true);if(!user)return;
   const data=body(req,res);if(!data)return;
   if(!/^[a-f0-9]{32}$/.test(data.requestId??'')||!SEAT_IDS.includes(data.seatId)){
    error(res,400,'Solicitud o puesto inválidos');return;
   }
   const config=checkConfig(),pin=issuePin();
   const requestRef=db.collection('stagingEnrollmentRequests').doc(data.requestId);
   const seatRef=db.collection('stagingSeats').doc(data.seatId);
   const auditRef=db.collection('stagingAudit').doc();
   const status=await db.runTransaction(async tx=>{
    const [requestSnap,seatSnap]=await Promise.all([tx.get(requestRef),tx.get(seatRef)]);
    if(!requestSnap.exists||requestSnap.data().state!=='pending')return 'request_unavailable';
    if(!seatSnap.exists||!validateSeat(seatSnap.data()))return 'seat_unavailable';
    tx.update(requestRef,{
     state:'assigned',seatId:data.seatId,pinVerifier:digest(config.hmac,'pin',data.requestId,pin),
     pinExpiresAt:Date.now()+10*60*1000,
     assignedBy:user.uid,assignedAt:FieldValue.serverTimestamp()
    });
    tx.update(seatRef,{state:'reserved',requestId:data.requestId});
    tx.create(auditRef,{actorUid:user.uid,action:'staging.assign',
     requestId:data.requestId,seatId:data.seatId,at:FieldValue.serverTimestamp()});
    return 'ok';
   });
   if(status!=='ok'){error(res,409,'Solicitud o puesto no disponible');return;}
   out(res,200,{assigned:true,seatId:data.seatId,code:pin,
    warning:'PIN de ensayo: dura diez minutos y solo se muestra una vez.'});return;
  }
  if(req.method==='POST'&&path==='/v1/staging/activate'){
   const user=await identify(req,res);if(!user)return;
   const data=body(req,res);if(!data)return;
   if(!/^[a-f0-9]{32}$/.test(data.requestId??'')||!validInstall(data.installationId)||!validPin(data.code)){
    error(res,400,'Código o instalación inválidos');return;
   }
   const config=checkConfig(),ref=db.collection('stagingEnrollmentRequests').doc(data.requestId);
   const result=await db.runTransaction(async tx=>{
    const request=await tx.get(ref);
    if(!request.exists)return null;
    const record=request.data();
    if(record.uid!==user.uid||record.installationId!==data.installationId
       ||record.state!=='assigned'||record.attempts>=5)return null;
    if(!Number.isFinite(record.pinExpiresAt)||Date.now()>=record.pinExpiresAt)return null;
    if(digest(config.hmac,'pin',data.requestId,data.code)!==record.pinVerifier){
      tx.update(ref,{attempts:FieldValue.increment(1)});return null;
    }
    const seatRef=db.collection('stagingSeats').doc(record.seatId);
    const seatSnap=await tx.get(seatRef);
    if(!seatSnap.exists||seatSnap.data().state!=='reserved'
      ||seatSnap.data().requestId!==data.requestId)return null;
    const seat=seatSnap.data();
    if(seat.productId!==PRODUCT||seat.clientId!==CLIENT||!Array.isArray(seat.allowedSceneIds)
      ||seat.allowedSceneIds.some(id=>!['basic-workshop','basic-garden','inter-lab','inter-station','advanced-tower'].includes(id))
      ||Date.parse(seat.expiresAt)<=Date.now())return null;
    tx.update(ref,{state:'active',pinVerifier:FieldValue.delete(),
      activatedAt:FieldValue.serverTimestamp()});
    tx.update(seatRef,{state:'active'});
    return {record:{...record,state:'active'},seat};
   });
   if(!result){error(res,403,'No se pudo activar');return;}
   out(res,200,{...issue(config,result.record,result.seat),mode:'STAGING_DEMO_ONLY'});
   return;
  }
  if(req.method==='POST'&&path==='/v1/staging/renew'){
   const user=await identify(req,res);if(!user)return;
   const data=body(req,res);if(!data)return;
   if(!/^[a-f0-9]{32}$/.test(data.requestId??'')||!validInstall(data.installationId)){
    error(res,400,'Solicitud o instalación inválidos');return;
   }
   const config=checkConfig();
   const request=await db.collection('stagingEnrollmentRequests').doc(data.requestId).get();
   if(!request.exists||request.data().uid!==user.uid||
      request.data().installationId!==data.installationId||
      request.data().state!=='active'){error(res,403,'No activado');return;}
   const record=request.data();
   const seatSnap=await db.collection('stagingSeats').doc(record.seatId).get();
   if(!seatSnap.exists||seatSnap.data().state!=='active'
       ||seatSnap.data().requestId!==data.requestId
       ||seatSnap.data().productId!==PRODUCT
       ||seatSnap.data().clientId!==CLIENT){error(res,403,'Puesto no disponible');return;}
   if(Date.parse(seatSnap.data().expiresAt)<=Date.now()){
    error(res,403,'Licencia vencida');return;
   }
   out(res,200,{...issue(config,record,seatSnap.data()),mode:'STAGING_DEMO_ONLY'});
   return;
  }
  error(res,404,'Ruta no disponible');
 }catch(e){
  console.error('Staging failure:',e?.message??'error');
  error(res,500,'Error interno de Staging');
 }
});
