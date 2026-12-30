/**
 * VRLab License Lab API — EMULADOR EXCLUSIVAMENTE.
 * No permite atender solicitudes en un despliegue de Cloud Functions real.
 * NO utilizar identificadores, códigos ni fingerprints de clientes actuales.
 */
import { onRequest } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import {signLease,getPublicKeyBase64} from './lease-signing.js';
import {
 LAB_PRODUCT, LAB_CLIENT, validActivationCode, validateEnrollment,
 validateSeat, sanitizedRequest, publicStatus
} from './core.js';

initializeApp();
const db=getFirestore();
const origins=new Set([
 'http://localhost:3000','http://127.0.0.1:3000',
 'http://localhost:5500','http://127.0.0.1:5500',
 'https://vrlabcys.github.io'
]);
const projectId='demo-vrlab-license-lab';
const getSecret=()=>{
 const key=process.env.LAB_HMAC_SECRET;
 if(typeof key!=='string'||key.length<32)throw Error('LAB_HMAC_SECRET requiere >=32 caracteres');
 return key;
};
function digest(...parts){
 return createHmac('sha256',getSecret()).update(parts.join('|')).digest('hex');
}
function compare(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
 return timingSafeEqual(Buffer.from(a),Buffer.from(b));
}
function reply(res,status,payload){res.status(status).set('Cache-Control','no-store').json(payload);}
function bad(res,status,message){reply(res,status,{error:message});}
function requireBody(req,res){
 const value=req.body;
 if(!value||typeof value!=='object'||Array.isArray(value)||JSON.stringify(value).length>4000){
  bad(res,400,'Cuerpo JSON inválido o demasiado grande'); return null;
 }
 return value;
}
async function requireAdmin(req,res){
 const authHeader=req.get('authorization')??'';
 if(!authHeader.startsWith('Bearer ')){bad(res,401,'Acceso no autorizado');return null;}
 try{
  const claims=await getAuth().verifyIdToken(authHeader.slice(7),true);
  if(claims.admin!==true){bad(res,403,'Se requiere administrador');return null;}
  return claims;
 }catch{bad(res,401,'Autenticación inválida');return null;}
}
function checkPollToken(req,requestId,doc){
 const token=req.get('x-lab-poll-token')??'';
 if(!/^[a-f0-9]{64}$/.test(token))return false;
 return compare(digest('poll-verifier',token),doc.pollVerifier) &&
        compare(requestId,digest('request',doc.productId,doc.installationId).slice(0,32));
}


// Emisión de ensayo: siete días offline como máximo y nunca más allá
// del vencimiento comercial. No usar en producción sin proof-of-possession.
function issueLabLease({seatId,seat,deviceId,signingKey}) {
 const now=new Date();
 const commercialExpiry=Date.parse(seat.expiresAt);
 if(!Number.isFinite(commercialExpiry)||commercialExpiry<=now.getTime())return null;
 const offlineLimit=now.getTime()+7*24*60*60*1000;
 const expiresAt=new Date(Math.min(commercialExpiry,offlineLimit)).toISOString();
 const payload={
  aud:'vrlab-lab',productId:LAB_PRODUCT,deviceId,
  seatId,leaseVersion:1,
  allowedSceneIds:seat.allowedSceneIds,
  notBefore:now.toISOString(),expiresAt
 };
 return {
  activated:true,seatId,productId:LAB_PRODUCT,
  allowedSceneIds:seat.allowedSceneIds,
  expiresAt,lease:signLease(payload,signingKey),
  mode:'SIGNED_LAB_ONLY'
 };
}

export const api=onRequest({
 region:'us-central1',cors:[...origins],invoker:'public',maxInstances:1
},async (req,res)=>{
 // Guardia de producción: aunque alguien despliegue accidentalmente esta función,
 // no puede procesar activaciones fuera de Firebase Emulator Suite.
 if(process.env.FUNCTIONS_EMULATOR!=='true'||process.env.GCLOUD_PROJECT!==projectId){
  bad(res,503,'API de laboratorio solo disponible en el emulador');return;
 }
 try{getSecret();}catch{bad(res,503,'Configuración local incompleta');return;}
 const path=(req.path||'').replace(/\/+$/,'');
 try{
  if(path==='/v1/lab/public-key'&&req.method==='GET'){
    const key=process.env.LAB_LEASE_PRIVATE_KEY_DER_BASE64;
    if(!key){bad(res,503,'Firma de laboratorio no configurada');return;}
    reply(res,200,{algorithm:'Ed25519',kid:'lab-2026-01',publicKeyDerBase64:getPublicKeyBase64(key)});
    return;
  }
  if(path==='/v1/lab/health'&&req.method==='GET'){
    reply(res,200,{ok:true,mode:'emulator-only',productId:LAB_PRODUCT});return;
  }
  if(path==='/v1/lab/enroll'&&req.method==='POST'){
    const data=requireBody(req,res);if(!data)return;
    const validation=validateEnrollment(data);
    if(validation){bad(res,400,validation);return;}
    const requestId=digest('request',data.productId,data.installationId).slice(0,32);
    const pollToken=digest('poll',requestId);
    const pollVerifier=digest('poll-verifier',pollToken);
    const ref=db.collection('labEnrollmentRequests').doc(requestId);
    await db.runTransaction(async tx=>{
      const existing=await tx.get(ref);
      if(existing.exists)return;
      tx.create(ref,{
        productId:LAB_PRODUCT,
        installationId:data.installationId,
        appVersion:data.appVersion,
        status:'pending',
        pollVerifier,
        attempts:0,
        createdAt:FieldValue.serverTimestamp()
      });
    });
    reply(res,200,{requestId,pollToken,status:'pending'});return;
  }
  if(path==='/v1/lab/status'&&req.method==='GET'){
    const requestId=String(req.query.requestId??'');
    if(!/^[a-f0-9]{32}$/.test(requestId)){bad(res,400,'Identificador inválido');return;}
    const snap=await db.collection('labEnrollmentRequests').doc(requestId).get();
    if(!snap.exists||!checkPollToken(req,requestId,snap.data())){bad(res,404,'Solicitud no encontrada');return;}
    reply(res,200,publicStatus(snap.data()));return;
  }
  if(path==='/v1/lab/lease'&&req.method==='GET'){
    const signingKey=process.env.LAB_LEASE_PRIVATE_KEY_DER_BASE64;
    if(!signingKey){bad(res,503,'Clave de firma de laboratorio no configurada');return;}
    const requestId=String(req.query.requestId??'');
    if(!/^[a-f0-9]{32}$/.test(requestId)){bad(res,400,'Solicitud inválida');return;}
    const requestRef=db.collection('labEnrollmentRequests').doc(requestId);
    const requestSnap=await requestRef.get();
    if(!requestSnap.exists||!checkPollToken(req,requestId,requestSnap.data())){
      bad(res,404,'Solicitud no encontrada');return;
    }
    const record=requestSnap.data();
    if(record.status!=='active'||!/^lab-seat-[1-4]$/.test(record.seatId??'')){
      bad(res,409,'Esta instalación no está activada');return;
    }
    const seatSnap=await db.collection('labSeats').doc(record.seatId).get();
    if(!seatSnap.exists||seatSnap.data().state!=='active'||seatSnap.data().requestId!==requestId){
      bad(res,403,'Puesto no activo o desvinculado');return;
    }
    const seat=seatSnap.data();
    if(seat.productId!==LAB_PRODUCT||seat.clientId!==LAB_CLIENT){
      bad(res,403,'Puesto incorrecto');return;
    }
    const lease=issueLabLease({
      seatId:record.seatId,seat,deviceId:record.installationId,signingKey
    });
    if(!lease){bad(res,403,'Licencia comercial vencida');return;}
    reply(res,200,lease);return;
  }
  if(path==='/v1/lab/admin/requests'&&req.method==='GET'){
    if(!await requireAdmin(req,res))return;
    const snaps=await db.collection('labEnrollmentRequests').limit(100).get();
    reply(res,200,{requests:snaps.docs.map(d=>sanitizedRequest(d.id,d.data()))});return;
  }
  if(path==='/v1/lab/admin/assign'&&req.method==='POST'){
    const actor=await requireAdmin(req,res);if(!actor)return;
    const data=requireBody(req,res);if(!data)return;
    if(!/^[a-f0-9]{32}$/.test(data.requestId??'')||typeof data.seatId!=='string'||!/^lab-seat-[1-4]$/.test(data.seatId)){
      bad(res,400,'Solicitud o puesto inválidos');return;
    }
    const pin=String(randomInt(0,100000000)).padStart(8,'0');
    const reqRef=db.collection('labEnrollmentRequests').doc(data.requestId);
    const seatRef=db.collection('labSeats').doc(data.seatId);
    const auditRef=db.collection('labAudit').doc();
    const result=await db.runTransaction(async tx=>{
      const [requestSnap,seatSnap]=await Promise.all([tx.get(reqRef),tx.get(seatRef)]);
      if(!requestSnap.exists||requestSnap.data().status!=='pending')return 'request_unavailable';
      if(!seatSnap.exists||!validateSeat(seatSnap.data()))return 'seat_unavailable';
      tx.update(reqRef,{status:'assigned',seatId:data.seatId,pinVerifier:digest('pin',data.requestId,pin),assignedAt:FieldValue.serverTimestamp(),assignedBy:actor.uid});
      tx.update(seatRef,{state:'reserved',requestId:data.requestId});
      tx.create(auditRef,{action:'lab.assign',actorUid:actor.uid,requestId:data.requestId,seatId:data.seatId,at:FieldValue.serverTimestamp()});
      return 'ok';
    });
    if(result!=='ok'){bad(res,409,'Solicitud o puesto no disponibles');return;}
    // Mostrar el código UNA SOLA VEZ al administrador; jamás se almacena en claro.
    reply(res,200,{assigned:true,code:pin,seatId:data.seatId,
      notice:'Código de demostración: conservarlo solo durante la prueba, no enviarlo a logs.'});return;
  }
  if(path==='/v1/lab/activate'&&req.method==='POST'){
    // Comprobar clave antes de consumir definitivamente un código de un solo uso.
    const signingKey=process.env.LAB_LEASE_PRIVATE_KEY_DER_BASE64;
    if(!signingKey){bad(res,503,'Clave de firma de laboratorio no configurada');return;}
    const data=requireBody(req,res);if(!data)return;
    if(!/^[a-f0-9]{32}$/.test(data.requestId??'')||!validActivationCode(data.code)){
      bad(res,400,'Solicitud o código inválidos');return;
    }
    const reqRef=db.collection('labEnrollmentRequests').doc(data.requestId);
    const result=await db.runTransaction(async tx=>{
      const request=await tx.get(reqRef);
      if(!request.exists)return {status:'invalid'};
      const record=request.data();
      if(!checkPollToken({get:()=>data.pollToken},data.requestId,{
        ...record,
        pollVerifier:record.pollVerifier
      }))return {status:'invalid'};
      if(record.status==='active')return {status:'already_used'};
      if(record.status!=='assigned'||record.attempts>=5)return {status:'invalid'};
      if(!compare(digest('pin',data.requestId,data.code),record.pinVerifier)){
        tx.update(reqRef,{attempts:FieldValue.increment(1)});
        return {status:'invalid'};
      }
      const seatRef=db.collection('labSeats').doc(record.seatId);
      const seat=await tx.get(seatRef);
      if(!seat.exists||seat.data().state!=='reserved'||seat.data().requestId!==data.requestId)
        return {status:'invalid'};
      tx.update(reqRef,{status:'active',activatedAt:FieldValue.serverTimestamp(),pinVerifier:FieldValue.delete()});
      tx.update(seatRef,{state:'active'});
      return {status:'ok',seat:seat.data(),seatId:record.seatId,deviceId:record.installationId};
    });
    if(result.status!=='ok'){bad(res,403,'No se pudo activar el laboratorio');return;}
    // Licencia de laboratorio firmada con clave efímera. NO sirve para producción.
    const issued=issueLabLease({seatId:result.seatId,seat:result.seat,
      deviceId:result.deviceId,signingKey});
    if(!issued){bad(res,403,'Licencia vencida');return;}
    reply(res,200,issued);return;
  }
  bad(res,404,'Ruta no disponible');
 }catch(e){
  console.error('Lab API failure:',e?.message??'error');
  bad(res,500,'Error de laboratorio');
 }
});
