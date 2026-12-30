import {createHmac,createPrivateKey,createPublicKey,sign,randomInt} from 'node:crypto';
export const PROJECT='vrlablicensemanager-staging';
export const PRODUCT='simdron-lab';
export const CLIENT='demo-universidad';
export const SCENES=Object.freeze(['basic-workshop','basic-garden','inter-lab','inter-station','advanced-tower']);
export const SEAT_IDS=Object.freeze(['lab-seat-1','lab-seat-2','lab-seat-3','lab-seat-4']);
export function validInstall(v){return typeof v==='string'&&/^[a-zA-Z0-9_-]{24,80}$/.test(v);}
export function validPin(v){return typeof v==='string'&&/^\d{8}$/.test(v);}
export function digest(secret,...parts){return createHmac('sha256',secret).update(parts.join('|')).digest('hex');}
export function sanitizeRequest(id,v){return {requestId:id,productId:v.productId,state:v.state,
 installationHint:String(v.installationId??'').slice(0,6)+'…',createdAt:v.createdAt?.toDate?.()?.toISOString()??null,
 seatId:v.seatId??null};}
export function validateSeat(v){return v?.productId===PRODUCT&&v?.clientId===CLIENT&&v?.state==='available'&&
 Array.isArray(v.allowedSceneIds)&&v.allowedSceneIds.every(x=>SCENES.includes(x));}
export function issuePin(){return String(randomInt(100000000)).padStart(8,'0');}
export function signStagingLease({privateKeyBase64,uid,installationId,seatId,seat,now=Date.now()}){
 if(!Number.isFinite(now)||!Number.isFinite(Date.parse(seat.expiresAt))||now>=Date.parse(seat.expiresAt))throw Error('expired');
 const key=createPrivateKey({key:Buffer.from(privateKeyBase64,'base64'),format:'der',type:'pkcs8'});
 if(key.asymmetricKeyType!=='ed25519')throw Error('wrong_key_type');
 const payload={aud:'vrlab-staging-only',productId:PRODUCT,uid,installationId,
 seatId,allowedSceneIds:seat.allowedSceneIds,notBefore:new Date(now).toISOString(),
 expiresAt:new Date(Math.min(now+7*86400*1000,Date.parse(seat.expiresAt))).toISOString(),leaseVersion:1};
 const header={alg:'EdDSA',kid:'staging-01',typ:'VRLAB-STAGING-LEASE'};
 const b=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const input=b(header)+'.'+b(payload);
 return {lease:input+'.'+sign(null,Buffer.from(input),key).toString('base64url'),payload};
}
export function getStagingPublicKey(privateKeyBase64){
 const key=createPrivateKey({key:Buffer.from(privateKeyBase64,'base64'),format:'der',type:'pkcs8'});
 return createPublicKey(key).export({format:'der',type:'spki'}).toString('base64');
}
