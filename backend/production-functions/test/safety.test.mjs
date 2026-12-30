import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../index.js',import.meta.url),'utf8');
const config=JSON.parse(readFileSync(new URL('../../../firebase.production.json',import.meta.url),'utf8'));
test('despliegue productivo exclusivo de funciones sin reglas Firestore',()=>{
 assert.equal(config.functions[0].codebase,'production');
 assert.equal(config.functions[0].source,'backend/production-functions');
 assert.equal(Object.hasOwn(config,'firestore'),false);
});
test('producción sin altas ni activación de licencias',()=>{
 assert.match(source,/SAFE_BOOTSTRAP_READ_ONLY/);
 assert.match(source,/issuingEnabled:false/);
 assert.match(source,/migrationEnabled:false/);
 assert.doesNotMatch(source,/getFirestore|collection\(|\.set\(|\.update\(|\.create\(|defineSecret/);
 assert.doesNotMatch(source,/STAGING_HMAC|STAGING_LEASE/);
});
test('Firebase productivo y cuenta administradora requerida',()=>{
 assert.match(source,/const PROJECT='vrlablicensemanager'/);
 assert.match(source,/verifyIdToken\(token\.slice\(7\),true\)/);
 assert.match(source,/claims\.admin!==true/);
});
