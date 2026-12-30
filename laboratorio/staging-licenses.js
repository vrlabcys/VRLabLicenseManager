import {firebaseConfigStaging} from '../firebase-config.staging.js';
import {demoScenes,demoPanels} from './engine.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

const $=id=>document.getElementById(id);
const project='vrlablicensemanager-staging';
const api='https://us-central1-vrlablicensemanager-staging.cloudfunctions.net/stagingApi';
const IDKEY='vrlab.staging.browser.installation.v1',REQUESTKEY='vrlab.staging.request.v1',LEASEKEY='vrlab.staging.lease.v1';
let user=null,requestId=null,verifiedPayload=null,selectedPanel=null,selectedScene=null;
const notes=(id,message)=>{$(id).textContent=message;};
function installationId(){
 let value;
 try{value=localStorage.getItem(IDKEY)}catch{}
 if(value&&/^[a-f0-9]{32}$/.test(value))return value;
 value=crypto.randomUUID().replaceAll('-','');
 try{localStorage.setItem(IDKEY,value)}catch{}
 return value;
}
const install=installationId();
notes('installation-id','Instalación del navegador: '+install.slice(0,12)+'…');
try{
 const prev=JSON.parse(localStorage.getItem(REQUESTKEY)||'null');
 if(prev?.installationId===install&&/^[a-f0-9]{32}$/.test(prev.requestId))requestId=prev.requestId;
}catch{}
async function call(path,{data,admin=false}={}){
 if(!user)throw Error('Iniciá sesión con una cuenta de Staging.');
 const token=await user.getIdToken();
 const response=await fetch(api+path,{
  method:data===undefined?'GET':'POST',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:data===undefined?undefined:JSON.stringify(data)
 });
 let payload;
 try{payload=await response.json()}catch{throw Error('No respondió la API de Staging. ¿Está desplegada?');}
 if(!response.ok)throw Error(payload.error||('Error HTTP '+response.status));
 return payload;
}
function decode64(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));}
async function verifyToken(token){
 if(!user||typeof token!=='string')throw Error('Licencia ausente');
 const [head,payload,signature,...rest]=token.split('.');
 if(!head||!payload||!signature||rest.length)throw Error('Formato de licencia inválido');
 const header=JSON.parse(new TextDecoder().decode(decode64(head)));
 if(header.alg!=='EdDSA'||header.kid!=='staging-01'||header.typ!=='VRLAB-STAGING-LEASE')
   throw Error('Algoritmo de licencia no reconocido');
 const pub=await call('/v1/staging/public-key');
 if(pub.kid!==header.kid||pub.algorithm!=='Ed25519')throw Error('Clave pública no reconocida');
 const key=await crypto.subtle.importKey('spki',decode64(pub.publicKeyDerBase64),
  {name:'Ed25519'},false,['verify']);
 const authentic=await crypto.subtle.verify({name:'Ed25519'},key,decode64(signature),
  new TextEncoder().encode(head+'.'+payload));
 if(!authentic)throw Error('Firma digital inválida');
 const body=JSON.parse(new TextDecoder().decode(decode64(payload)));
 const now=Date.now();
 if(body.aud!=='vrlab-staging-only'||body.productId!=='simdron-lab'||
    body.uid!==user.uid||body.installationId!==install||
    !Number.isFinite(Date.parse(body.notBefore))||!Number.isFinite(Date.parse(body.expiresAt))||
    now<Date.parse(body.notBefore)||now>=Date.parse(body.expiresAt)||
    !Array.isArray(body.allowedSceneIds))throw Error('Licencia no aplicable a esta instalación');
 return body;
}
async function acceptLease(token){
 // En la maqueta web, la clave pública se obtiene online cada vez.
 // Unity deberá utilizar claves públicas ancladas en el APK y almacenamiento seguro.
 const body=await verifyToken(token);
 verifiedPayload=body;
 try{localStorage.setItem(LEASEKEY,token)}catch{}
 notes('lease-status','Lease verificado. '+body.allowedSceneIds.length+
  ' escenas autorizadas; expira '+new Date(body.expiresAt).toLocaleString('es-AR'));
 renderGame();
}
function noGame(message){
 $('game').className='game empty';$('game').replaceChildren();
 const div=document.createElement('div');div.className='empty-state';
 const title=document.createElement('strong');title.textContent=message;div.append(title);$('game').append(div);
 $('scene-meta').replaceChildren();$('panels').replaceChildren();
}
function renderGame(){
 if(!verifiedPayload){noGame('Activá una licencia firmada de prueba');return;}
 const allow=new Set(verifiedPayload.allowedSceneIds);
 const scenes=demoScenes.filter(x=>allow.has(x.id));
 const panels=demoPanels.filter(x=>scenes.some(s=>s.panelId===x.id));
 if(!panels.length){noGame('Sin escenas permitidas');return;}
 if(!panels.some(p=>p.id===selectedPanel))selectedPanel=panels[0].id;
 const panelView=$('panels');panelView.replaceChildren();
 for(const panel of panels){
  const btn=document.createElement('button');btn.type='button';btn.className='panel-button';
  btn.setAttribute('aria-pressed',String(selectedPanel===panel.id));btn.textContent=panel.name;
  btn.addEventListener('click',()=>{selectedPanel=panel.id;selectedScene=null;renderGame();});
  panelView.append(btn);
 }
 const panelScenes=scenes.filter(s=>s.panelId===selectedPanel);
 if(!panelScenes.some(s=>s.id===selectedScene))selectedScene=panelScenes[0].id;
 const choices=$('scene-meta');choices.replaceChildren();
 for(const scene of panelScenes){
  const btn=document.createElement('button');btn.type='button';btn.className='scene-button';
  btn.setAttribute('aria-pressed',String(selectedScene===scene.id));btn.textContent=scene.title;
  btn.addEventListener('click',()=>{selectedScene=scene.id;renderGame();});choices.append(btn);
 }
 const scene=scenes.find(s=>s.id===selectedScene);if(!scene)return;
 const game=$('game');game.className='game';game.replaceChildren();
 const field=document.createElement('div');field.className='game-stage';
 for(const kind of ['one','two','three']){
  const shape=document.createElement('div');shape.className='stage-shape '+kind;field.append(shape);
 }
 const hint=document.createElement('div');hint.className='target-hint';
 hint.textContent=scene.title+' — '+scene.subtitle+'. Encontrá el objeto correcto.';
 field.append(hint);
 for(const [emoji,x,y,correct] of [['🔩',29,62,false],['🌿',74,41,false],['📡',57,76,true]]){
  const button=document.createElement('button');button.className='hotspot';button.type='button';
  button.textContent=emoji;button.style.left=x+'%';button.style.top=y+'%';
  button.setAttribute('aria-label',correct?'Objetivo':'Distractor');
  button.addEventListener('click',async()=>{
   try{
    const latest=localStorage.getItem(LEASEKEY);
    // Verificar nuevamente antes de usar la escena.
    const rights=await verifyToken(latest);
    if(!rights.allowedSceneIds.includes(scene.id))throw Error('Escena no autorizada');
    notes('game-status',correct?'✓ Escena completada. Acceso autorizado por lease firmado.':'Objeto equivocado. Probá otra vez.');
   }catch(e){
    verifiedPayload=null;noGame('Permisos no verificables');notes('game-status',e.message);
   }
  });
  field.append(button);
 }
 game.append(field);
}
async function recoverLocal(){
 try{
  const token=localStorage.getItem(LEASEKEY);
  if(token){await acceptLease(token);}
 }catch(e){verifiedPayload=null;notes('lease-status','Licencia anterior no verificable: '+e.message);renderGame();}
}
if(firebaseConfigStaging.projectId!==project)throw Error('Proyecto de Staging incorrecto');
const app=initializeApp(firebaseConfigStaging,'vrlab-staging-license-demo');
const auth=getAuth(app);
$('auth-form').addEventListener('submit',async e=>{
 e.preventDefault();
 const mail=$('email').value.trim(),password=$('password').value;
 try{await signInWithEmailAndPassword(auth,mail,password);}
 catch(err){notes('auth-status','No se pudo iniciar sesión en Staging ('+(err.code||'error')+').');}
 finally{$('password').value='';}
});
$('signout').addEventListener('click',()=>signOut(auth));
onAuthStateChanged(auth,async current=>{
 user=current;
 for(const id of ['enroll','status','activate','renew','refresh','assign']){
  $(id).disabled=!current;
 }
 $('signout').disabled=!current;
 if(current){
  const claims=await current.getIdTokenResult(true);
  notes('auth-status','Conectado: '+(current.email||'usuario')+(claims.claims.admin?' · ADMIN STAGING':' · Tester'));
  notes('enroll-status',requestId?'Solicitud previa guardada: '+requestId.slice(0,12)+'…':'Sin solicitud local');
  await recoverLocal();
 }else{
  verifiedPayload=null;notes('auth-status','Sin sesión');
  notes('lease-status','Sin sesión. No se exponen permisos.');renderGame();
 }
});
$('enroll').addEventListener('click',async()=>{
 try{
  const r=await call('/v1/staging/enroll',{data:{productId:'simdron-lab',installationId:install}});
  requestId=r.requestId;
  localStorage.setItem(REQUESTKEY,JSON.stringify({requestId,installationId:install}));
  notes('enroll-status','Solicitud registrada: '+requestId.slice(0,12)+'…');
 }catch(e){notes('enroll-status',e.message);}
});
$('status').addEventListener('click',async()=>{
 try{
  if(!requestId)throw Error('Primero registrá la instalación.');
  const r=await call('/v1/staging/status?requestId='+encodeURIComponent(requestId));
  notes('enroll-status','Estado: '+r.state);
 }catch(e){notes('enroll-status',e.message);}
});
$('refresh').addEventListener('click',async()=>{
 try{
  const r=await call('/v1/staging/admin/requests');
  const container=$('requests');container.replaceChildren();
  for(const item of r.requests){
   const b=document.createElement('button');b.type='button';b.className='outline';
   b.textContent=item.installationHint+' · '+item.state+' · '+item.requestId.slice(0,10);
   b.addEventListener('click',()=>{$('selected-request').value=item.requestId;});
   container.append(b);
  }
  if(!r.requests.length)notes('issued','No hay solicitudes.');
 }catch(e){notes('issued',e.message);}
});
$('assign').addEventListener('click',async()=>{
 try{
  const req=$('selected-request').value;
  if(!req)throw Error('Seleccioná una solicitud de la bandeja.');
  const r=await call('/v1/staging/admin/assign',{data:{requestId:req,seatId:$('seat').value}});
  notes('issued','PIN ficticio de 8 dígitos (mostrar una sola vez): '+r.code);
 }catch(e){notes('issued',e.message);}
});
$('pin').addEventListener('input',()=>{$('pin').value=$('pin').value.replace(/\D/g,'').slice(0,8);});
$('activate').addEventListener('click',async()=>{
 try{
  if(!requestId)throw Error('No existe solicitud de este navegador.');
  const code=$('pin').value;
  if(!/^\d{8}$/.test(code))throw Error('Ingresá exactamente ocho dígitos.');
  const r=await call('/v1/staging/activate',{data:{requestId,installationId:install,code}});
  await acceptLease(r.lease);
  $('pin').value='';
 }catch(e){notes('lease-status',e.message);}
});
$('renew').addEventListener('click',async()=>{
 try{
  if(!requestId)throw Error('No existe solicitud de este navegador.');
  const r=await call('/v1/staging/renew',{data:{requestId,installationId:install}});
  await acceptLease(r.lease);
 }catch(e){notes('lease-status',e.message);}
});
renderGame();
