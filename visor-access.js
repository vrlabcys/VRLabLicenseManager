/**
 * Política de UI de escenas para visor (demostración pura).
 * No autoriza recursos reales; el cliente Unity debe usar grants verificados
 * criptográficamente en un lease del backend, nunca esta biblioteca web pública.
 */
export function isActivationCodeFormat(value) {
  return typeof value === 'string' && /^[0-9]{8}$/.test(value);
}

/**
 * Recibe catálogo de un producto y lista *explícita* de sceneIds autorizadas.
 * Un panel se muestra si contiene al menos una escena autorizada y publicada.
 * Todas las escenas restantes se ocultan, incluso dentro de un panel visible.
 * Un ID de otro producto no habilita nada.
 */
export function projectVisorAccess({productId,groups=[],scenes=[],allowedSceneIds=[]}={}) {
  const safeAllowed=new Set(Array.isArray(allowedSceneIds)?allowedSceneIds:[]);
  const knownGroups=groups.filter(g=>g?.productId===productId && g.status==='published');
  const visibleScenes=scenes.filter(s=>
    s?.productId===productId && s.status==='published' &&
    knownGroups.some(g=>g.id===s.groupId) && safeAllowed.has(s.id));
  const allowedIds=new Set(visibleScenes.map(s=>s.id));
  return {
    visibleGroups:knownGroups.filter(g=>visibleScenes.some(s=>s.groupId===g.id)).map(g=>({
      ...g, scenes:visibleScenes.filter(s=>s.groupId===g.id)
    })),
    canOpenScene:(sceneId)=>allowedIds.has(sceneId)
  };
}

/**
 * Solo simulación: el PIN no es contraseña de cuenta ni token offline.
 * El servidor futuro deberá usar un verificador hasheado y limitado por intentos.
 */
export const demoSimDronGroups=Object.freeze([
  {id:'basic',name:'Basic',productId:'simdron',status:'published'},
  {id:'intermediate',name:'Intermediate',productId:'simdron',status:'published'},
  {id:'advanced',name:'Advanced',productId:'simdron',status:'published'},
  {id:'general',name:'General',productId:'simdron',status:'published'},
  {id:'multidomain',name:'Multidomain',productId:'simdron',status:'published'},
  {id:'pending-sixth',name:'Sexto panel · nombre pendiente',productId:'simdron',status:'draft'}
]);
export const demoSimDronScenes=Object.freeze([
  {id:'demo-basic-1',name:'Escena de ejemplo B-01',groupId:'basic',productId:'simdron',status:'published'},
  {id:'demo-basic-2',name:'Escena de ejemplo B-02',groupId:'basic',productId:'simdron',status:'published'},
  {id:'demo-inter-1',name:'Escena de ejemplo I-01',groupId:'intermediate',productId:'simdron',status:'published'},
  {id:'demo-inter-2',name:'Escena de ejemplo I-02',groupId:'intermediate',productId:'simdron',status:'published'},
  {id:'demo-advanced-1',name:'Escena de ejemplo A-01',groupId:'advanced',productId:'simdron',status:'published'},
  {id:'demo-general-1',name:'Escena de ejemplo G-01',groupId:'general',productId:'simdron',status:'published'},
  {id:'demo-multi-1',name:'Escena de ejemplo M-01',groupId:'multidomain',productId:'simdron',status:'published'}
]);
