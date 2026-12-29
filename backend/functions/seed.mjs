/**
 * Precarga del laboratorio: cuatro puestos ficticios y administrador del Auth emulator.
 * NO contactar con Firebase productivo, no usar credenciales de servicio.
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { randomBytes } from 'node:crypto';
import { LAB_CLIENT,LAB_PRODUCT } from './core.js';

const projectId='demo-vrlab-license-lab';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080' ||
   process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099' ||
   process.env.GCLOUD_PROJECT!==projectId){
 console.error('Solo se permite ejecutar seed sobre emuladores locales del proyecto demo.');
 process.exit(1);
}
initializeApp({projectId});
const db=getFirestore();
const auth=getAuth();
const email='admin@lab.invalid';
const seats=[
 {id:'lab-seat-1',allowedSceneIds:['basic-workshop','basic-garden']},
 {id:'lab-seat-2',allowedSceneIds:['basic-workshop','inter-lab']},
 {id:'lab-seat-3',allowedSceneIds:['inter-station']},
 {id:'lab-seat-4',allowedSceneIds:['basic-workshop','basic-garden','inter-lab','inter-station','advanced-tower']}
];
for(const seat of seats){
 const ref=db.collection('labSeats').doc(seat.id);
 const exists=await ref.get();
 if(!exists.exists)await ref.create({
  productId:LAB_PRODUCT,clientId:LAB_CLIENT,state:'available',
  allowedSceneIds:seat.allowedSceneIds,expiresAt:'2099-12-31T23:59:59Z'
 });
}
let user;
try{user=await auth.getUserByEmail(email);}
catch{
 const password=randomBytes(18).toString('base64url');
 user=await auth.createUser({email,password,emailVerified:true});
 console.log('Admin de laboratorio creado. Usuario:',email);
 console.log('Contraseña local inicial (copiar una vez, no compartir):',password);
}
await auth.setCustomUserClaims(user.uid,{admin:true});
console.log('Puestos ficticios disponibles:',seats.length);
console.log('Se usaron únicamente emuladores; producción no fue modificada.');
