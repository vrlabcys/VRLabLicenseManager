import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,connectAuthEmulator,signInWithEmailAndPassword} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
const $=id=>document.getElementById(id);
const project='demo-vrlab-license-lab';
const api='http://127.0.0.1:5001/'+project+'/us-central1/api';
const STORAGE='vrlab.localemulator.installation';
const REQUEST_STORAGE='vrlab.localemulator.request.v1';
let request=null,adminToken=null;
try {
 const saved=JSON.parse(localStorage.getItem(REQUEST_STORAGE)||'null');
 if(saved&&/^[a-f0-9]{32}$/.test(saved.requestId)&&/^[a-f0-9]{64}$/.test(saved.pollToken))request=saved;
} catch {request=null;}
const local=location.hostname==='localhost'||location.hostname==='127.0.0.1';
function message(id,text){$(id).textContent=text;}
function uid(){
 try{let id=localStorage.getItem(STORAGE);if(id)return id;id=crypto.randomUUID().replaceAll('-','');localStorage.setItem(STORAGE,id);return id;}
 catch{return crypto.randomUUID().replaceAll('-','');}
}
if(!local){
 document.querySelectorAll('button,input,select').forEach(x=>x.disabled=true);
 message('client-result','Bloqueado fuera de localhost. Serví esta página localmente para usar los emuladores.');
}else{
 if(request)message('request-details','Solicitud previa recuperada: '+request.requestId.slice(0,12)+'… (se conserva al recargar).');
 const app=initializeApp({apiKey:'emulator-only',authDomain:project+'.firebaseapp.com',projectId:project});
 const auth=getAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
 async function call(path,body,headers={}){
  const response=await fetch(api+path,{
   method:body===undefined?'GET':'POST',
   headers:{'Content-Type':'application/json',...headers},
   body:body===undefined?undefined:JSON.stringify(body)
  });
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'Error '+response.status);
  return data;
 }
 $('enroll').addEventListener('click',async()=>{
  try{
   request=await call('/v1/lab/enroll',{productId:'simdron-lab',installationId:uid(),appVersion:'playlab-emulator-0.1'});
   try{localStorage.setItem(REQUEST_STORAGE,JSON.stringify(request));}catch{}
   message('request-details','Solicitud '+request.requestId.slice(0,12)+'… / estado pendiente. Guardá esta pestaña para consultar.');
   message('client-result','Solicitud enviada. El administrador puede asociarla a un puesto.');
  }catch(e){message('client-result',e.message);}
 });
 $('status').addEventListener('click',async()=>{
  if(!request){message('client-result','Primero registrá la instalación.');return;}
  try{
   const data=await call('/v1/lab/status?requestId='+encodeURIComponent(request.requestId),undefined,{'x-lab-poll-token':request.pollToken});
   message('client-result','Estado: '+data.status);
  }catch(e){message('client-result',e.message);}
 });
 $('activation-code').addEventListener('input',()=>{$('activation-code').value=$('activation-code').value.replace(/\D/g,'').slice(0,8);});
 $('activate').addEventListener('click',async()=>{
  if(!request){message('client-result','Primero registrá la instalación.');return;}
  try{
   const result=await call('/v1/lab/activate',{requestId:request.requestId,pollToken:request.pollToken,code:$('activation-code').value});
   message('client-result','Activado en el emulador: '+result.seatId+' · '+result.allowedSceneIds.join(', ')+' · lease firmado experimental, NO USAR EN PRODUCCIÓN');
   $('activation-code').value='';
  }catch(e){message('client-result',e.message);}
 });
 $('renew').addEventListener('click',async()=>{
  if(!request){message('client-result','No hay una solicitud guardada. Registrá la instalación.');return;}
  try{
   const result=await call('/v1/lab/lease?requestId='+encodeURIComponent(request.requestId),
    undefined,{'x-lab-poll-token':request.pollToken});
   message('client-result','Licencia recuperada sin volver a ingresar PIN: '+result.seatId+
    ' · '+result.allowedSceneIds.join(', ')+' · válida hasta '+result.expiresAt+
    '. Firma aún no verificada en navegador (solo laboratorio).');
  }catch(e){message('client-result',e.message);}
 });
 $('admin-login').addEventListener('click',async()=>{
  try{
   const cred=await signInWithEmailAndPassword(auth,$('admin-email').value,$('admin-password').value);
   adminToken=await cred.user.getIdToken(true);
   message('admin-result','Administrador del emulador autenticado.');
   $('refresh').disabled=false;
   $('assign').disabled=false;
   $('admin-password').value='';
  }catch(e){message('admin-result','No se pudo iniciar sesión en Auth Emulator: '+e.code);}
 });
 $('refresh').addEventListener('click',async()=>{
  if(!adminToken)return;
  try{
   const data=await call('/v1/lab/admin/requests',undefined,{Authorization:'Bearer '+adminToken});
   $('requests').replaceChildren();
   if(!data.requests.length)message('admin-result','No hay solicitudes todavía.');
   for(const r of data.requests){
    const b=document.createElement('button');b.className='outline';b.type='button';
    b.textContent=r.productId+' / '+r.installationHint+' / '+r.status+' / '+r.requestId.slice(0,10);
    b.addEventListener('click',()=>{$('request-id').value=r.requestId;});
    $('requests').append(b);
   }
  }catch(e){message('admin-result',e.message);}
 });
 $('assign').addEventListener('click',async()=>{
  if(!adminToken||!$('request-id').value){message('admin-result','Elegí una solicitud primero.');return;}
  try{
   const data=await call('/v1/lab/admin/assign',{requestId:$('request-id').value,seatId:$('seat').value},{Authorization:'Bearer '+adminToken});
   message('issued-code','Código ficticio de un solo uso: '+data.code+' · copiarlo ahora al visor de ensayo.');
   message('admin-result','Puesto reservado correctamente. El código no se guarda en claro.');
  }catch(e){message('admin-result',e.message);}
 });
}
