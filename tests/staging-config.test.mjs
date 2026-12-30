import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {firebaseConfigStaging} from '../firebase-config.staging.js';

test('Staging utiliza identificadores exclusivos y consistentes',()=>{
 assert.equal(firebaseConfigStaging.projectId,'vrlablicensemanager-staging');
 assert.equal(firebaseConfigStaging.authDomain,'vrlablicensemanager-staging.firebaseapp.com');
 assert.equal(firebaseConfigStaging.appId,'1:331911723211:web:6ea337330005961fdc034e');
});
test('la consola principal no fue redirigida hacia staging',()=>{
 const code=readFileSync(new URL('../firebase-config.js',import.meta.url),'utf8');
 assert.match(code,/projectId:\s*"vrlablicensemanager"/);
 assert.doesNotMatch(code,/projectId:\s*"vrlablicensemanager-staging"/);
});
test('el diagnóstico no escribe Firestore ni usa credenciales del emulador',()=>{
 const js=readFileSync(new URL('../laboratorio/staging.js',import.meta.url),'utf8');
 assert.doesNotMatch(js,/firebase-firestore|setDoc|addDoc|deleteDoc|connectAuthEmulator/);
 assert.match(js,/firebaseConfigStaging/);
});
