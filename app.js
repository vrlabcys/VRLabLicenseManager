import { projectVisorAccess, demoSimDronGroups, demoSimDronScenes, isActivationCodeFormat } from './visor-access.js';
import { products, productCatalog } from './product-catalog.js';
import { sceneTypes, scenes, licenseTypes, isSceneEnabled, resolveSceneAccess } from './license-definitions.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import { getAuth,onAuthStateChanged,signInWithEmailAndPassword,sendPasswordResetEmail,signOut } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

const el = (id) => document.getElementById(id);
const views = ['overview','licenses','products','types','clients','devices','requests','imports','audit'];
const labels = {overview:'VISTA GENERAL', licenses:'LICENCIAS',products:'APLICACIONES',types:'TIPOS DE LICENCIA',clients:'CLIENTES',devices:'DISPOSITIVOS',requests:'SOLICITUDES',imports:'IMPORTACIONES',audit:'AUDITORÍA'};
const hide = (id, flag) => el(id).classList.toggle('hidden', flag);
const setError = (value) => { el('login-error').textContent=value; };
let auth = null;
try {
 const {firebaseConfig} = await import('./firebase-config.js');
 if (!firebaseConfig?.projectId || !firebaseConfig?.appId || !firebaseConfig?.apiKey) throw new Error('Config missing');
 auth=getAuth(initializeApp(firebaseConfig));
} catch { hide('checking',true);hide('setup',false); }

const today=new Date();
el('date-label').textContent=new Intl.DateTimeFormat('es-AR',{day:'2-digit',month:'short',year:'numeric'}).format(today);

// Todos los registros son ficticios. Nunca cargar datos productivos desde el navegador sin API segura.
const sample=[
 {client:'Institución Alfa',clientId:'ALFA',label:'SIPRE / A-001',device:'Quest 3',digest:'DEMO-A001',status:'Activa',valid:'2027-09-30',permissions:'SIPRE',last:'2026-12-27'},
 {client:'Institución Alfa',clientId:'ALFA',label:'SIPRE / A-002',device:'Quest 3S',digest:'DEMO-A002',status:'Por vencer',valid:'2027-01-12',permissions:'SIPRE',last:'2026-12-25'},
 {client:'Centro Beta',clientId:'BETA',label:'SIPRE / B-014',device:'Quest 3',digest:'DEMO-B014',status:'Activa',valid:'2027-06-10',permissions:'SIPRE',last:'2026-12-24'},
 {client:'Centro Beta',clientId:'BETA',label:'SIPRE / B-015',device:'Sin asignar',digest:'—',status:'Revocada',valid:'2026-10-01',permissions:'—',last:'2026-10-01'},
 {client:'Unidad Gamma',clientId:'GAMMA',label:'SIPRE / G-003',device:'Quest 3S',digest:'DEMO-G003',status:'Vencida',valid:'2026-11-30',permissions:'SIPRE',last:'2026-11-29'},
 {client:'Unidad Gamma',clientId:'GAMMA',label:'SIPRE / G-004',device:'Quest 3',digest:'DEMO-G004',status:'Activa',valid:'2027-12-01',permissions:'SIPRE',last:'2026-12-26'}
];
function node(tag,text,className){const n=document.createElement(tag);n.textContent=String(text??'');if(className)n.className=className;return n;}
function makeTable(columns,rows){const container=node('div','','table-scroll');const table=document.createElement('table');table.className='data-table';const thead=document.createElement('thead');const tr=document.createElement('tr');columns.forEach(([title])=>tr.append(node('th',title)));thead.append(tr);table.append(thead);const body=document.createElement('tbody');rows.forEach(row=>{const line=document.createElement('tr');columns.forEach(([,key])=>{const cell=document.createElement('td');if(key==='status')cell.append(node('span',row[key],'tag '+row[key].replaceAll(' ','-')));else if(key==='label')cell.append(node('strong',row[key]));else cell.append(node('span',row[key]));line.append(cell);});body.append(line)});if(!rows.length){const tr=document.createElement('tr');const td=node('td','No se encontraron registros de ejemplo.');td.colSpan=columns.length;tr.append(td);body.append(tr);}table.append(body);container.append(table);return container;}
const cols=[['Puesto','label'],['Cliente','client'],['Visor','device'],['Estado','status'],['Vencimiento','valid']];
el('overview-table').replaceChildren(makeTable(cols,sample.slice(0,4)));
el('metric-all').textContent=sample.length;el('metric-active').textContent=sample.filter(x=>x.status==='Activa').length;el('metric-soon').textContent=sample.filter(x=>x.status==='Por vencer').length;el('metric-revoked').textContent=sample.filter(x=>x.status==='Revocada').length;

// Bandeja simulada: jamás contiene huellas verdaderas ni credenciales.
// La asociación y la emisión de PIN estarán exclusivamente en backend.
const enrollmentSamples=Array.from({length:4},(_,i)=>({
  request:'SIM-REQ-'+String(i+1).padStart(3,'0'),
  product:'SiPRE',
  device:'Quest '+(i%2===0?'3':'3S'),
  deviceHint:'demo-****-'+String(201+i),
  client:'Sin asignar',
  state:'Pendiente'
}));
el('requests-table').replaceChildren(makeTable([
  ['Solicitud','request'],['Producto','product'],['Dispositivo','device'],
  ['Referencia abreviada','deviceHint'],['Institución','client'],['Estado','state']
],enrollmentSamples));

function renderLicenses(){const query=el('license-search').value.trim().toLocaleLowerCase('es');const status=el('license-status').value;const rows=sample.filter(x=>(status==='all'||x.status===status)&&[x.client,x.label,x.device,x.digest].join(' ').toLocaleLowerCase('es').includes(query));el('licenses-table').replaceChildren(makeTable([...cols,['Permisos','permissions']],rows));el('licenses-count').textContent=rows.length+' de '+sample.length+' registros ficticios';}
el('license-search').addEventListener('input',renderLicenses);el('license-status').addEventListener('change',renderLicenses);renderLicenses();
const clients=[...new Set(sample.map(x=>x.client))];
clients.forEach(name=>{const items=sample.filter(x=>x.client===name);const c=node('article','','client-card');c.append(node('h3',name),node('p',items.length+' puestos de ejemplo'),node('small','Sin datos institucionales reales'));el('clients-list').append(c);});
el('devices-table').append(makeTable([['Dispositivo','device'],['Puesto','label'],['Huella ficticia','digest'],['Último contacto','last'],['Estado','status']],sample));



const demoGrantedSceneIds=new Set(['demo-basic-1','demo-inter-1']);
function renderVisorPreview(){
 const section=el('visor-preview');
 hide('visor-preview',selectedProductId!=='simdron');
 if(selectedProductId!=='simdron')return;
 const list=el('visor-grant-checklist');
 list.replaceChildren();
 for(const scene of demoSimDronScenes){
   const group=demoSimDronGroups.find(g=>g.id===scene.groupId);
   const label=node('label','','visor-scene-option');
   const check=document.createElement('input');
   check.type='checkbox';check.checked=demoGrantedSceneIds.has(scene.id);
   check.addEventListener('change',()=>{
     if(check.checked)demoGrantedSceneIds.add(scene.id);else demoGrantedSceneIds.delete(scene.id);
     renderVisorPreview();
   });
   label.append(check,node('span',group.name+' · '+scene.name));list.append(label);
 }
 const access=projectVisorAccess({productId:'simdron',groups:demoSimDronGroups,scenes:demoSimDronScenes,allowedSceneIds:[...demoGrantedSceneIds]});
 const panels=el('visor-visible-panels');panels.replaceChildren();
 const scenes=el('visor-visible-scenes');scenes.replaceChildren();
 if(!access.visibleGroups.length){panels.append(node('p','Ningún panel visible.','subtle'));scenes.append(node('p','Ninguna escena habilitada.','subtle'));}
 for(const group of access.visibleGroups){
   const card=node('div','','visible-panel-card');
   card.append(node('strong',group.name),node('small',group.scenes.length+' escena(s) habilitada(s)'));
   panels.append(card);
   for(const scene of group.scenes)scenes.append(node('div',group.name+' / '+scene.name,'visible-scene-card'));
 }
}
const pinKeys=el('pin-keys');
for(const digit of ['1','2','3','4','5','6','7','8','9','←','0','✓']){
 const button=node('button',digit,'pin-key');button.type='button';
 button.setAttribute('aria-label',digit==='←'?'Borrar último dígito':digit==='✓'?'Comprobar formato':'Dígito '+digit);
 button.addEventListener('click',()=>{
   const input=el('demo-pin');
   if(digit==='←')input.value=input.value.slice(0,-1);
   else if(digit==='✓'){
     el('pin-feedback').textContent=isActivationCodeFormat(input.value)
       ?'Formato válido: ocho dígitos. No se verificó ninguna licencia.'
       :'Debe contener exactamente ocho dígitos.';
     return;
   }else if(input.value.length<8)input.value+=digit;
   el('pin-feedback').textContent=input.value.length+' / 8 dígitos (solo demostración)';
 });
 pinKeys.append(button);
}
el('pin-clear').addEventListener('click',()=>{el('demo-pin').value='';el('pin-feedback').textContent='Sin código ingresado';});

let selectedProductId='simdron';
function renderProductCatalog(){
 const cards=el('product-cards'); cards.replaceChildren();
 for(const product of products){
   const active=product.id===selectedProductId;
   const button=node('button','','product-card'+(active?' selected':''));
   button.type='button';
   button.append(node('span',product.id.toUpperCase(),'overline'),node('strong',product.name),node('small',product.kind),node('span','Ver catálogo ↗','product-card-link'));
   button.addEventListener('click',()=>{selectedProductId=product.id;renderProductCatalog();});
   cards.append(button);
 }
 const product=products.find(x=>x.id===selectedProductId);
 const catalog=productCatalog[selectedProductId];
 el('product-detail-title').textContent=product.name;
 el('product-detail-counter').textContent='SIN CONEXIÓN A DATOS REALES';
 el('product-detail-desc').textContent=product.id==='simdron'
   ? 'Se informó una organización actual de 6 tipos de escenas, con múltiples escenas y modelos de drones. Los nombres e identificadores de esas escenas y modelos aún deben incorporarse desde Unity. La estructura admite ampliaciones sin límite fijo.'
   : 'Producto registrado en el catálogo conceptual. Pendiente de inventario real de escenas, categorías y características licenciables.';
 el('count-groups').textContent=String(catalog.sceneGroups.length);
 el('count-scenes').textContent=String(catalog.scenes.length);
 el('count-drones').textContent=String(catalog.droneModels.length);
 const groups=el('product-groups');groups.replaceChildren();
 if(!catalog.sceneGroups.length)groups.append(node('p','Todavía no se registraron tipos de escenas para este producto.','subtle'));
 for(const group of catalog.sceneGroups){
   const item=node('div','','catalog-group');
   item.append(node('strong',group.name),node('small',group.provisional?'Marcador provisional — requiere nombre e ID reales':'Tipo registrado'));
   groups.append(item);
 }
 renderVisorPreview();
 const resources=el('product-resources');resources.replaceChildren();
 resources.append(node('p',product.id==='simdron'
   ? 'Escenas y modelos de drones pendientes de inventario. Las cantidades no están limitadas a seis ni a nueve.'
   : 'Escenas y otros recursos pendientes de catalogar.','subtle'));
}
renderProductCatalog();

let selectedTypeId=licenseTypes[0].id;
function renderTypeDefinitions(){
  const typeCards=el('type-cards');typeCards.replaceChildren();
  for(const type of licenseTypes){
    const btn=node('button','','license-type-card'+(type.id===selectedTypeId?' selected':''));
    btn.type='button';
    btn.append(node('span','TIPO '+type.id.toUpperCase(),'overline'),
      node('strong',type.name),node('small',type.description),
      node('span','REV. '+type.revision,'type-revision'));
    btn.addEventListener('click',()=>{selectedTypeId=type.id;renderTypeDefinitions();});
    typeCards.append(btn);
  }
  const type=licenseTypes.find(x=>x.id===selectedTypeId);
  el('type-detail-title').textContent=type.name+' / Permisos';
  el('type-detail-description').textContent=type.description;
  const detail=el('type-permission-detail');detail.replaceChildren();
  detail.append(node('div','CATEGORÍAS DE ESCENAS','permissions-subtitle'));
  for(const category of sceneTypes){
    const allowed=type.grants.sceneTypeIds.includes(category.id);
    const row=node('div','','permission-item');
    row.append(node('span',category.name),node('span',allowed?'● Todas las escenas':'○ Por escena','permission-value'+(allowed?' enabled':'')));
    detail.append(row);
  }
  detail.append(node('div','ESCENAS HABILITADAS INDIVIDUALMENTE','permissions-subtitle'));
  const selected=scenes.filter(x=>type.grants.sceneIds.includes(x.id));
  detail.append(node('div',selected.length?selected.map(x=>x.name).join(' · '):'Ninguna. Solo permisos por categoría.','permission-individual'));
  const matrixRows=scenes.map(scene=>{
    const t=sceneTypes.find(x=>x.id===scene.sceneTypeId);
    const row={scene:scene.name,category:t?.name||scene.sceneTypeId};
    for(const license of licenseTypes)row[license.id]=isSceneEnabled(license,scene)?'Sí':'No';
    return row;
  });
  el('type-matrix').replaceChildren(makeTable([['Escena','scene'],['Categoría','category'],...licenseTypes.map(x=>[x.name,x.id])],matrixRows));
  const selector=el('scene-check');
  if(!selector.options.length){
    for(const scene of scenes){const option=document.createElement('option');option.value=scene.id;option.textContent=scene.name;selector.append(option);}
  }
  const allowed=resolveSceneAccess(type.id,selector.value);
  const result=el('scene-check-result');
  result.textContent=allowed?'✓ Habilitada por definición':'× No habilitada por definición';
  result.className=allowed?'permission-result allowed':'permission-result denied';
}
el('scene-check').addEventListener('change',renderTypeDefinitions);
renderTypeDefinitions();

function openView(name){if(!views.includes(name))return;views.forEach(v=>hide('view-'+v,v!==name));document.querySelectorAll('.nav').forEach(b=>{const active=b.dataset.view===name;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false');});el('breadcrumb-view').textContent=labels[name];window.scrollTo({top:0,behavior:'instant'});}
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>openView(b.dataset.view)));
document.querySelectorAll('[data-open-view]').forEach(b=>b.addEventListener('click',()=>openView(b.dataset.openView)));
function parseCsv(source){const lines=source.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());if(!lines.length)return[];const split=line=>{const output=[];let cur='',quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&line[i+1]==='"'&&quoted){cur+='"';i++;}else if(c==='"'){quoted=!quoted;}else if(c===','&&!quoted){output.push(cur.trim());cur='';}else cur+=c;}output.push(cur.trim());return output;};const header=split(lines.shift());const required=['clientId','seatLabel','fingerprintDigest','validUntil','permissions'];if(header.length!==required.length||required.some((c,i)=>header[i]!==c))throw Error('Encabezados incorrectos. Usá la plantilla descargable.');if(lines.length>1000)throw Error('Máximo 1000 filas por archivo en esta vista previa.');const seen=new Set();return lines.map((line,i)=>{const cells=split(line),problems=[];if(cells.length!==5)problems.push('Cantidad de columnas');const [clientId,seatLabel,digest,date,perms]=cells;if(!clientId||!seatLabel||!digest||!date||!perms)problems.push('Campo obligatorio vacío');if(digest&&!/^[A-Za-z0-9_-]{8,128}$/.test(digest))problems.push('Digest de prueba inválido');if(digest&&seen.has(digest))problems.push('Digest duplicado en lote');if(digest)seen.add(digest);const d=new Date(date+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)problems.push('Fecha ISO inválida');return {line:i+2,clientId,seatLabel,digest,date,perms,status:problems.length?'Rechazada':'Válida',reason:problems.join('; ')||'Formato correcto'};});}
el('download-template').addEventListener('click',()=>{const content='clientId,seatLabel,fingerprintDigest,validUntil,permissions\nDEMO,SIPRE-001,DEMO_TEST_123456,2027-12-31,SIPRE\n';const blob=new Blob([content],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='vrlab-plantilla-demo.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
el('csv-file').addEventListener('change',async()=>{const target=el('csv-result');target.replaceChildren();const file=el('csv-file').files?.[0];if(!file)return;if(file.size>1024*1024){target.append(node('p','Máximo 1 MB.'));return;}try{const rows=parseCsv(await file.text());const valid=rows.filter(x=>x.status==='Válida').length;const rejected=rows.length-valid;target.append(node('div',valid+' válidas · '+rejected+' rechazadas · SIN IMPORTAR DATOS','csv-summary'));target.append(makeTable([['Fila','line'],['Cliente','clientId'],['Puesto','seatLabel'],['Estado','status'],['Observaciones','reason']],rows));}catch(err){target.append(node('p',err.message));}});
if(auth){onAuthStateChanged(auth,async(user)=>{if(!user){hide('workspace',true);hide('auth-wrap',false);hide('checking',true);hide('setup',true);hide('login',false);return;}try{const token=await user.getIdTokenResult(true);if(token.claims.admin!==true){await signOut(auth);setError('Esta cuenta no tiene el rol administrador.');return;}el('identity').textContent=user.email||'Cuenta autorizada';hide('auth-wrap',true);hide('workspace',false);}catch{await signOut(auth);setError('No se pudo verificar el acceso.');}});el('login-form').addEventListener('submit',async(event)=>{event.preventDefault();setError('');el('login-button').disabled=true;try{await signInWithEmailAndPassword(auth,el('email').value.trim(),el('password').value);el('password').value='';}catch{setError('No se pudo iniciar sesión. Revisá tus credenciales.');}finally{el('login-button').disabled=false;}});el('reset').addEventListener('click',async()=>{const email=el('email').value.trim();if(!email){setError('Ingresá tu correo primero.');return;}try{await sendPasswordResetEmail(auth,email);setError('Si existe la cuenta, recibirás instrucciones por correo.');}catch{setError('No se pudo procesar la solicitud.');}});el('logout').addEventListener('click',()=>signOut(auth));}


/** Efecto de profundidad: desplazamiento limitado dentro de hero, sin trackers ni red. */
function initHeroMotion(){
 const hero=document.querySelector('.hero');
 const art=hero?.querySelector('.hero-art');
 if(!hero||!art||!window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches)return;
 let raf=0;
 const reset=()=>{if(raf)cancelAnimationFrame(raf);raf=0;art.style.setProperty('--pointer-x','0');art.style.setProperty('--pointer-y','0');art.style.setProperty('--glow-x','50%');art.style.setProperty('--glow-y','50%');};
 hero.addEventListener('pointermove',(event)=>{
   if(event.pointerType!=='mouse'&&event.pointerType!=='pen')return;
   const r=hero.getBoundingClientRect();
   const x=Math.max(-1,Math.min(1,((event.clientX-r.left)/r.width-.5)*2));
   const y=Math.max(-1,Math.min(1,((event.clientY-r.top)/r.height-.5)*2));
   if(raf)cancelAnimationFrame(raf);
   raf=requestAnimationFrame(()=>{
     art.style.setProperty('--pointer-x',String(x));
     art.style.setProperty('--pointer-y',String(y));
     art.style.setProperty('--glow-x',((x+1)*50)+'%');
     art.style.setProperty('--glow-y',((y+1)*50)+'%');
     raf=0;
   });
 },{passive:true});
 hero.addEventListener('pointerleave',reset);
 window.addEventListener('blur',reset);
}
initHeroMotion();
