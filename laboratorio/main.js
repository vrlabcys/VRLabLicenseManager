import { demoScenes,demoPanels,DEMO_CODES,redeemDemoCode,getDemoAccess } from './engine.js';
const $=id=>document.getElementById(id);
const KEY='vrlab.playlab.mock.license.v1';
let selectedPanel=null;
let selectedScene=null;
let solved=new Set();
const sceneProps={
 'basic-workshop':{icon:'📡',target:'baliza',x:71,y:66,decoys:[['🧰',29,66],['🔩',45,31]]},
 'basic-garden':{icon:'🔑',target:'llave',x:27,y:74,decoys:[['🌿',75,58],['🍃',53,33]]},
 'inter-lab':{icon:'💾',target:'chip',x:70,y:32,decoys:[['🧪',29,65],['⚙️',40,38]]},
 'inter-station':{icon:'🔋',target:'batería',x:39,y:66,decoys:[['🛠️',72,40],['🧲',25,30]]},
 'advanced-tower':{icon:'🛰️',target:'satélite',x:76,y:25,decoys:[['🌙',28,38],['📍',50,76]]}
};
function getStored(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{return null}}
function store(value){try{if(value)localStorage.setItem(KEY,JSON.stringify(value));else localStorage.removeItem(KEY);return true;}catch{return false;}}
function render(){
 const access=getDemoAccess(getStored());
 $('activation-panel').hidden=access.valid;
 $('active-panel').hidden=!access.valid;
 $('access-label').textContent=access.valid?access.label:'Sin licencia';
 if(access.valid){
   $('active-name').textContent=access.label;
   $('active-expiry').textContent='Vigencia de ejemplo: '+new Intl.DateTimeFormat('es-AR',{dateStyle:'long',timeZone:'UTC'}).format(new Date(access.expiresAt));
 }
 const panels=$('panels');panels.replaceChildren();
 if(!access.valid||!access.panels.length){
   selectedPanel=null;selectedScene=null;
   $('scene-meta').replaceChildren();
   $('game').className='game empty';
   $('game').replaceChildren();
   const empty=document.createElement('div');empty.className='empty-state';const title=document.createElement('strong');title.textContent=access.reason==='Licencia vencida'?'Licencia de demostración vencida':'Ingresá una licencia de prueba';const desc=document.createElement('p');desc.textContent='Los paneles y escenas aparecerán después de activar.';empty.append(title,desc);$('game').append(empty);$('game-message').textContent='';return;
 }
 if(!access.panels.some(p=>p.id===selectedPanel))selectedPanel=access.panels[0].id;
 for(const panel of access.panels){
   const b=document.createElement('button');b.className='panel-button';b.textContent=panel.name;b.type='button';b.setAttribute('aria-pressed',String(panel.id===selectedPanel));b.addEventListener('click',()=>{selectedPanel=panel.id;selectedScene=null;render();});panels.append(b);
 }
 const available=access.scenes.filter(s=>s.panelId===selectedPanel);
 if(!available.some(s=>s.id===selectedScene))selectedScene=available[0]?.id;
 const container=$('scene-meta');container.replaceChildren();
 for(const scene of available){
   const button=document.createElement('button');button.className='scene-button';button.type='button';button.setAttribute('aria-pressed',String(scene.id===selectedScene));button.textContent=scene.title;button.addEventListener('click',()=>{selectedScene=scene.id;render();});container.append(button);
 }
 renderScene(access);
}
function renderScene(access){
 const scene=access.scenes.find(x=>x.id===selectedScene);
 const game=$('game');game.className='game';game.replaceChildren();$('game-message').textContent='';
 if(!scene)return;
 const props=sceneProps[scene.id];
 const stage=document.createElement('div');stage.className='game-stage';
 for(const type of ['one','two','three']){const shape=document.createElement('div');shape.className='stage-shape '+type;stage.append(shape);}
 const hint=document.createElement('div');hint.className='target-hint';hint.textContent=scene.title+' — '+scene.subtitle+'. Tocá el objeto correcto.';stage.append(hint);
 function addHotspot(icon,x,y,target){
   const btn=document.createElement('button');btn.className='hotspot';btn.type='button';btn.textContent=icon;btn.style.left=x+'%';btn.style.top=y+'%';btn.setAttribute('aria-label',target?'Objeto objetivo':'Objeto distractor');
   btn.addEventListener('click',()=>{
     // Volver a comprobar acceso incluso si se cambió el almacenamiento de otra pestaña.
     const current=getDemoAccess(getStored());
     if(!current.valid||!current.scenes.some(s=>s.id===scene.id)){render();return;}
     if(target){solved.add(scene.id);$('game-message').textContent='✓ Encontraste '+props.target+'. Escena completada.';btn.disabled=true;btn.style.background='#b0ead4';}
     else $('game-message').textContent='Ese objeto no es el objetivo. Probá con otro.';
   });
   stage.append(btn);
 }
 for(const [icon,x,y] of props.decoys)addHotspot(icon,x,y,false);
 addHotspot(props.icon,props.x,props.y,true);
 game.append(stage);
 if(solved.has(scene.id))$('game-message').textContent='Esta escena ya fue completada en la sesión actual.';
}
$('keypad').replaceChildren();
for(const digit of ['1','2','3','4','5','6','7','8','9','←','0','C']){
 const b=document.createElement('button');b.type='button';b.textContent=digit;b.setAttribute('aria-label',digit==='←'?'Borrar último dígito':digit==='C'?'Borrar código':'Dígito '+digit);
 b.addEventListener('click',()=>{
  const field=$('pin');field.value=digit==='C'?'':digit==='←'?field.value.slice(0,-1):field.value.length<8?field.value+digit:field.value;
  $('pin-feedback').textContent='';
 });$('keypad').append(b);
}
$('pin').addEventListener('input',()=>{$('pin').value=$('pin').value.replace(/\D/g,'').slice(0,8);});
$('activate').addEventListener('click',()=>{
 const result=redeemDemoCode($('pin').value);
 if(!result.ok){$('pin-feedback').textContent=result.reason;return;}
 if(!store(result.license)){$('pin-feedback').textContent='No se pudo guardar en este navegador (almacenamiento bloqueado).';return;}
 $('pin').value='';selectedPanel=null;selectedScene=null;solved.clear();render();
});
$('clear').addEventListener('click',()=>{store(null);selectedPanel=null;selectedScene=null;solved.clear();render();});
for(const [code,definition] of Object.entries(DEMO_CODES)){
 const row=document.createElement('div');row.className='demo-code';const label=document.createElement('span');label.textContent=definition.label;const b=document.createElement('button');b.type='button';b.textContent=code;b.setAttribute('aria-label','Usar código de prueba '+code);b.addEventListener('click',()=>{$('pin').value=code;$('pin-feedback').textContent='Código cargado: presioná Activar demostración.';});
 row.append(label,b);$('codes').append(row);
}
window.addEventListener('storage',e=>{if(e.key===KEY){selectedPanel=null;selectedScene=null;render();}});
render();
