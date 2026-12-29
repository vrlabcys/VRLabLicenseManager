/** Ed25519 lease firmado para laboratorio; nunca insertar clave privada en web/Unity. */
import {createPrivateKey,createPublicKey,sign,verify} from 'node:crypto';

function b64(buffer){return Buffer.from(buffer).toString('base64url');}
function unb64(string){return Buffer.from(string,'base64url');}
function canonical(payload){
 return Buffer.from(JSON.stringify(payload),'utf8');
}
export function signLease(payload,privateKeyDerBase64){
 if(!privateKeyDerBase64 || typeof privateKeyDerBase64!=='string')throw Error('Falta clave de firma');
 const privateKey=createPrivateKey({key:Buffer.from(privateKeyDerBase64,'base64'),format:'der',type:'pkcs8'});
 if(privateKey.asymmetricKeyType!=='ed25519')throw Error('Algoritmo de firma inválido');
 const header={alg:'EdDSA',typ:'VRLAB-LEASE',kid:'lab-2026-01'};
 const h=b64(canonical(header)),p=b64(canonical(payload));
 const signingInput=h+'.'+p;
 return signingInput+'.'+b64(sign(null,Buffer.from(signingInput),privateKey));
}
export function getPublicKeyBase64(privateKeyDerBase64){
 const priv=createPrivateKey({key:Buffer.from(privateKeyDerBase64,'base64'),format:'der',type:'pkcs8'});
 return createPublicKey(priv).export({format:'der',type:'spki'}).toString('base64');
}
export function verifyLease(token,publicKeyDerBase64,{nowMs=Date.now(),productId,deviceId}={}){
 try{
  if(typeof token!=='string'||token.length>10000)return {valid:false,reason:'malformed'};
  const parts=token.split('.');
  if(parts.length!==3||parts.some(x=>!/^[A-Za-z0-9_-]+$/.test(x)))return {valid:false,reason:'malformed'};
  const [h,p,s]=parts;
  const header=JSON.parse(unb64(h).toString('utf8'));
  if(header.alg!=='EdDSA'||header.typ!=='VRLAB-LEASE'||header.kid!=='lab-2026-01')return {valid:false,reason:'header'};
  const pub=createPublicKey({key:Buffer.from(publicKeyDerBase64,'base64'),format:'der',type:'spki'});
  if(pub.asymmetricKeyType!=='ed25519'||!verify(null,Buffer.from(h+'.'+p),pub,unb64(s)))return {valid:false,reason:'signature'};
  const payload=JSON.parse(unb64(p).toString('utf8'));
  if(payload.aud!=='vrlab-lab'||payload.productId!==productId||payload.deviceId!==deviceId)
    return {valid:false,reason:'binding'};
  const nbf=Date.parse(payload.notBefore),exp=Date.parse(payload.expiresAt);
  if(!Number.isFinite(nowMs)||!Number.isFinite(nbf)||!Number.isFinite(exp)||nowMs<nbf||nowMs>=exp)
    return {valid:false,reason:'time'};
  if(!Array.isArray(payload.allowedSceneIds)||!payload.allowedSceneIds.every(x=>typeof x==='string'))
    return {valid:false,reason:'permissions'};
  return {valid:true,payload};
 }catch{return {valid:false,reason:'malformed'};}
}
