import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

const $ = (id) => document.getElementById(id);
const show = (id) => { for (const panel of ['setup','login','dashboard']) $(panel).classList.toggle('hidden', panel !== id); };
const error = (message) => { $('login-error').textContent = message; };
let auth;
try {
  const { firebaseConfig } = await import('./firebase-config.js');
  if (!firebaseConfig?.projectId || !firebaseConfig?.appId || !firebaseConfig?.apiKey) throw new Error('incomplete configuration');
  auth = getAuth(initializeApp(firebaseConfig));
} catch { show('setup'); }
if (auth) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) { show('login'); return; }
    try {
      const token = await user.getIdTokenResult(true);
      // UI-only gate. Every real admin API call MUST verify token + roles server-side.
      if (token.claims.admin !== true) {
        await signOut(auth); show('login');
        error('Esta cuenta no tiene permisos administrativos.');
        return;
      }
      $('identity').textContent = user.email || 'Cuenta autorizada';
      show('dashboard');
    } catch { show('login'); error('No se pudo verificar el acceso.'); }
  });
  $('login-form').addEventListener('submit', async (event) => {
    event.preventDefault(); error('');
    $('login-button').disabled = true;
    try { await signInWithEmailAndPassword(auth, $('email').value.trim(), $('password').value); $('password').value = ''; }
    catch { error('No se pudo iniciar sesión. Revisá tus credenciales.'); }
    finally { $('login-button').disabled = false; }
  });
  $('reset').addEventListener('click', async () => {
    const email = $('email').value.trim();
    if (!email) { error('Ingresá primero tu correo.'); return; }
    try { await sendPasswordResetEmail(auth, email); error('Si la cuenta existe, recibirás un correo de restablecimiento.'); }
    catch { error('No se pudo procesar la solicitud.'); }
  });
  $('logout').addEventListener('click', () => signOut(auth));
}
