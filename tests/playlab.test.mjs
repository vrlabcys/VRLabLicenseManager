import test from 'node:test';
import assert from 'node:assert/strict';
import {demoPanels,demoScenes,DEMO_CODES,redeemDemoCode,getDemoAccess} from '../laboratorio/engine.js';
const now=Date.parse('2026-12-28T12:00:00Z');
test('todos los códigos demo tienen ocho dígitos y los ID de escenas son únicos',()=>{
 assert.ok(Object.keys(DEMO_CODES).every(k=>/^\d{8}$/.test(k)));
 assert.equal(new Set(demoScenes.map(s=>s.id)).size,demoScenes.length);
 assert.ok(demoScenes.every(s=>demoPanels.some(p=>p.id===s.panelId)));
});
test('código Basic solo abre Basic y dos escenas',()=>{
 const r=redeemDemoCode('10000001',now);
 assert.ok(r.ok);
 const access=getDemoAccess(r.license,now);
 assert.deepEqual(access.panels.map(p=>p.id),['basic']);
 assert.equal(access.scenes.length,2);
});
test('licencia mixta solo abre escenas compradas de Basic e Intermediate',()=>{
 const r=redeemDemoCode('20000002',now);
 const a=getDemoAccess(r.license,now);
 assert.deepEqual(a.panels.map(p=>p.id),['basic','intermediate']);
 assert.deepEqual(a.scenes.map(s=>s.id),['basic-workshop','inter-lab']);
});
test('licencia con Intermediate sola no muestra Basic ni Advanced',()=>{
 const a=getDemoAccess(redeemDemoCode('40000004',now).license,now);
 assert.deepEqual(a.panels.map(p=>p.id),['intermediate']);
 assert.deepEqual(a.scenes.map(s=>s.id),['inter-station']);
});
test('sin licencia el acceso es denegado',()=>{
 assert.equal(getDemoAccess(null,now).valid,false);
 assert.equal(getDemoAccess(null,now).panels.length,0);
});
test('PIN inválido o vencido no activa',()=>{
 assert.equal(redeemDemoCode('00000000',now).ok,false);
 assert.equal(redeemDemoCode('90000009',now).ok,false);
 assert.equal(redeemDemoCode('111',now).ok,false);
});
test('modificar los permisos guardados localmente no amplía esta maqueta',()=>{
 const stored=redeemDemoCode('10000001',now).license;
 stored.allowedSceneIds=['advanced-tower'];
 const a=getDemoAccess(stored,now);
 assert.deepEqual(a.panels.map(p=>p.id),['basic']);
});
test('reinicio simulado mantiene mismo acceso a partir del registro local',()=>{
 const stored=redeemDemoCode('20000002',now).license;
 const reloaded=JSON.parse(JSON.stringify(stored));
 assert.deepEqual(getDemoAccess(reloaded,now).scenes,getDemoAccess(stored,now).scenes);
});
