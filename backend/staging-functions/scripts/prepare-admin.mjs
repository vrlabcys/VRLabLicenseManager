/**
 * Único bootstrap de STAGING real. Usar en Cloud Shell con credenciales
 * del propietario, jamás con una service-account key publicada en GitHub.
 * Ejecuta SOLO si el operador establece ALLOW_VRLAB_STAGING_BOOTSTRAP=yes.
 */
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';

const PROJECT='vrlablicensemanager-staging';
const target=process.env.GCLOUD_PROJECT||process.env.GOOGLE_CLOUD_PROJECT;
if(process.env.ALLOW_VRLAB_STAGING_BOOTSTRAP!=='yes'||target!==PROJECT){
 console.error('Operación cancelada. Verificá el proyecto de Staging y la variable de habilitación.');
 process.exit(1);
}
const email=process.argv[2]?.trim();
if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
 console.error('Uso: node scripts/prepare-admin.mjs correo-de-prueba@dominio');
 process.exit(1);
}
initializeApp({projectId:PROJECT});
const db=getFirestore(),auth=getAuth();

const user=await auth.getUserByEmail(email); // nunca crea usuarios sin autorización
const current=user.customClaims??{};
await auth.setCustomUserClaims(user.uid,{...current,admin:true});
console.log('Rol admin habilitado SOLO en Staging para un usuario existente.');
console.log('El usuario debe cerrar sesión y entrar nuevamente para renovar su token.');

const seats=[
 ['lab-seat-1',['basic-workshop','basic-garden']],
 ['lab-seat-2',['basic-workshop','inter-lab']],
 ['lab-seat-3',['inter-station']],
 ['lab-seat-4',['basic-workshop','basic-garden','inter-lab','inter-station','advanced-tower']]
];
for(const [id,scenes] of seats){
 const ref=db.collection('stagingSeats').doc(id);
 try {
  await ref.create({
   productId:'simdron-lab',clientId:'demo-universidad',
   state:'available',allowedSceneIds:scenes,
   expiresAt:'2099-12-31T23:59:59Z',stagingOnly:true
  });
  console.log('Puesto ficticio creado:',id);
 }catch(e){
  if(e.code===6||e.code==='already-exists'){
   console.log('Puesto ya existente, sin modificar:',id);
  }else throw e;
 }
}
console.log('Bootstrap completado: nada fue cargado en producción.');
