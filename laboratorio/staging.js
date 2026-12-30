import { firebaseConfigStaging } from '../firebase-config.staging.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

const $ = id => document.getElementById(id);
$('project-id').textContent=firebaseConfigStaging.projectId;
$('app-id').textContent=firebaseConfigStaging.appId;
const expected='vrlablicensemanager-staging';
if(firebaseConfigStaging.projectId!==expected) {
 $('connection-status').textContent='Configuración inválida: proyecto no coincide con Staging.';
 $('test-login').querySelector('button').disabled=true;
} else {
 try {
  const app=initializeApp(firebaseConfigStaging,'vrlab-staging-diagnostic');
  const auth=getAuth(app);
  $('connection-status').textContent='SDK inicializado con el proyecto Staging. Autenticación remota aún no probada.';
  onAuthStateChanged(auth,user=>{
    $('sign-out').disabled=!user;
    if(user) $('auth-result').textContent='Sesión de prueba iniciada: '+(user.email||'Usuario autenticado');
  },()=>{
    $('auth-result').textContent='No se pudo verificar el estado remoto de Authentication.';
  });
  $('test-login').addEventListener('submit',async event=>{
    event.preventDefault();
    const email=$('test-email').value.trim(),password=$('test-password').value;
    $('login-button').disabled=true;
    $('auth-result').textContent='Comprobando credenciales con Firebase Staging…';
    try {
      const result=await signInWithEmailAndPassword(auth,email,password);
      if(result.user) $('auth-result').textContent='Authentication Staging respondió correctamente. Sesión: '+(result.user.email||'activa');
    }catch(err) {
      const allowed={
        'auth/invalid-credential':'Credenciales incorrectas o usuario inexistente en Staging.',
        'auth/user-disabled':'Cuenta de prueba deshabilitada.',
        'auth/operation-not-allowed':'El método correo/contraseña no está habilitado.',
        'auth/too-many-requests':'Demasiados intentos. Probá nuevamente más tarde.',
        'auth/network-request-failed':'No hay conexión de red con Firebase.'
      };
      $('auth-result').textContent=allowed[err.code]||'Authentication no pudo iniciar sesión ('+(err.code||'error')+').';
    }finally {
      $('test-password').value='';
      $('login-button').disabled=false;
    }
  });
  $('sign-out').addEventListener('click',async()=>{
    try {await signOut(auth);$('auth-result').textContent='Sesión de prueba cerrada.';}
    catch {$('auth-result').textContent='No se pudo cerrar la sesión de prueba.';}
  });
 }catch {
  $('connection-status').textContent='Error al inicializar SDK Staging.';
  $('test-login').querySelector('button').disabled=true;
 }
}
