/**
 * Modelo demostrativo de tipos de licencia.
 * Este módulo NO autoriza acceso real ni emite licencias.
 * Las IDs de escenas son ejemplos y deben mapearse al catálogo de escenas real de Unity.
 * Evaluar/emitir autorizaciones únicamente en backend y firmar el lease resultante.
 */

export const sceneTypes = Object.freeze([
  { id:'training', name:'Entrenamiento', description:'Escenarios de aprendizaje y práctica.' },
  { id:'simulation', name:'Simulación', description:'Escenarios de simulación operacional.' },
  { id:'assessment', name:'Evaluación', description:'Escenarios con criterios de evaluación.' }
]);

export const scenes = Object.freeze([
  { id:'demo_training_01', name:'Práctica inicial', sceneTypeId:'training' },
  { id:'demo_training_02', name:'Procedimientos guiados', sceneTypeId:'training' },
  { id:'demo_simulation_01', name:'Entorno simulado A', sceneTypeId:'simulation' },
  { id:'demo_simulation_02', name:'Entorno simulado B', sceneTypeId:'simulation' },
  { id:'demo_assessment_01', name:'Prueba supervisada', sceneTypeId:'assessment' }
]);

/**
 * Cada definición tiene ID estable y número de revisión.
 * grants.sceneTypeIds habilita todas las escenas de ese tipo registrado.
 * grants.sceneIds habilita escenas individuales, independientemente de su tipo.
 * excludes.sceneTypeIds/sceneIds puede denegar subconjuntos.
 */
export const licenseTypes = Object.freeze([
  {
    id:'demo_basic', revision:1, name:'Esencial',
    description:'Incluye escenas de entrenamiento.',
    grants:{sceneTypeIds:['training'],sceneIds:[]},
    excludes:{sceneTypeIds:[],sceneIds:[]}
  },
  {
    id:'demo_professional', revision:1, name:'Profesional',
    description:'Entrenamiento y una escena de simulación.',
    grants:{sceneTypeIds:['training'],sceneIds:['demo_simulation_01']},
    excludes:{sceneTypeIds:[],sceneIds:[]}
  },
  {
    id:'demo_full', revision:1, name:'Integral',
    description:'Todos los tipos, excepto escenas expresamente excluidas.',
    grants:{sceneTypeIds:['training','simulation','assessment'],sceneIds:[]},
    excludes:{sceneTypeIds:[],sceneIds:[]}
  }
]);

const has = (items,item) => Array.isArray(items) && items.includes(item);
export function isSceneEnabled(definition, scene, overrides = {}) {
  if (!definition || !scene || !scene.id || !scene.sceneTypeId) return false;
  // Las exclusiones siempre prevalecen, incluso sobre la inclusión puntual.
  if (has(definition.excludes?.sceneTypeIds,scene.sceneTypeId) ||
      has(definition.excludes?.sceneIds,scene.id) ||
      has(overrides.denySceneTypeIds,scene.sceneTypeId) ||
      has(overrides.denySceneIds,scene.id)) return false;
  return has(definition.grants?.sceneTypeIds,scene.sceneTypeId) ||
    has(definition.grants?.sceneIds,scene.id) ||
    has(overrides.allowSceneTypeIds,scene.sceneTypeId) ||
    has(overrides.allowSceneIds,scene.id);
}
export function resolveSceneAccess(licenseTypeId, sceneId, overrides = {}) {
  const definition=licenseTypes.find(t=>t.id===licenseTypeId);
  const scene=scenes.find(s=>s.id===sceneId);
  return Boolean(definition && scene && isSceneEnabled(definition,scene,overrides));
}
export function sceneMatrix() {
  return licenseTypes.map(type=>({
    typeId:type.id, name:type.name, revision:type.revision,
    permissions:scenes.map(scene=>({sceneId:scene.id,enabled:isSceneEnabled(type,scene)}))
  }));
}
