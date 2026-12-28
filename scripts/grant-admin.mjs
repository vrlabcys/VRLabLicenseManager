/**
 * Bootstrap manual del primer administrador.
 * Ejecutar únicamente desde una sesión autenticada y autorizada de Google Cloud Shell.
 *
 * Ejemplo:
 *   npm install --no-save firebase-admin
 *   node scripts/grant-admin.mjs vrlab.cys@gmail.com
 *
 * No requiere ni acepta archivos JSON de service accounts.
 * Conserva cualquier custom claim existente y añade admin: true.
 */
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const PROJECT_ID = 'vrlablicensemanager';
const [email, ...extras] = process.argv.slice(2);
if (!email || extras.length || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Uso: node scripts/grant-admin.mjs admin@dominio.com');
  process.exit(2);
}
initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });
const auth = getAuth();
try {
  const user = await auth.getUserByEmail(email);
  if (user.disabled) throw new Error('Usuario deshabilitado: no se asignó el rol.');
  const current = user.customClaims ?? {};
  if (current.admin === true) {
    console.log('Este usuario ya tiene el rol admin:', user.email);
  } else {
    await auth.setCustomUserClaims(user.uid, { ...current, admin: true });
    console.log('Rol admin asignado a:', user.email);
  }
  console.log('Proyecto:', PROJECT_ID);
  console.log('Cerrá y volvé a iniciar sesión para actualizar los claims.');
} catch (error) {
  console.error('No se pudo asignar el rol:', error.message);
  process.exitCode = 1;
}
