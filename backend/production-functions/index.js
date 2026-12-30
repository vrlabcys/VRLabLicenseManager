/**
 * Producción: fase 0/infraestructura SOLAMENTE.
 * No emitir ni administrar licencias hasta completar migración,
 * prueba de posesión de dispositivos y auditoría de autorizaciones.
 * API aislada de Staging y de las funciones del emulador.
 */
import {onRequest} from 'firebase-functions/v2/https';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';

const PROJECT='vrlablicensemanager';
const VERSION='0.1.0';
initializeApp({projectId:PROJECT});
function respond(res,status,data){res.set('Cache-Control','no-store').status(status).json(data);}
async function requireAdmin(req,res){
 const token=req.get('authorization')??'';
 if(!/^Bearer [^ ]{20,}$/.test(token)){
  respond(res,401,{error:'Se requiere inicio de sesión de administrador'});return null;
 }
 try{
  const claims=await getAuth().verifyIdToken(token.slice(7),true);
  if(claims.admin!==true){
   respond(res,403,{error:'Se requiere administrador del proyecto productivo'});return null;
  }
  return claims;
 }catch{
  respond(res,401,{error:'Sesión no válida'});return null;
 }
}
export const productionApi=onRequest({
 region:'us-central1',invoker:'public',
 cors:['https://vrlabcys.github.io'],
 maxInstances:1,minInstances:0,concurrency:10,
 memory:'256MiB',timeoutSeconds:15
},async(req,res)=>{
 const active=process.env.GCLOUD_PROJECT||process.env.GOOGLE_CLOUD_PROJECT;
 if(active!==PROJECT){
  respond(res,503,{error:'Proyecto de Firebase no autorizado'});return;
 }
 if(req.method!=='GET'||req.path!=='/v1/production/health'){
  respond(res,404,{error:'No disponible. Activaciones de producción no habilitadas.'});return;
 }
 if(!await requireAdmin(req,res))return;
 respond(res,200,{
  ok:true,projectId:PROJECT,version:VERSION,
  mode:'SAFE_BOOTSTRAP_READ_ONLY',
  issuingEnabled:false,
  enrollmentEnabled:false,
  migrationEnabled:false,
  note:'Sin acceso a Firestore y sin modificación de licencias existentes.'
 });
});
