# VRLab PlayLab — Cliente experimental point-and-click

**URL (cuando GitHub Pages termine de publicar):** https://vrlabcys.github.io/VRLabLicenseManager/laboratorio/

## Para qué sirve

Aplicación HTML/CSS/JS sin build ni dependencias, utilizable en PC, tablet o celular. Valida la EXPERIENCIA de usuario: código numérico de ocho dígitos, activación persistente por navegador, ocultamiento de paneles sin escenas habilitadas, bloqueo de escenas ajenas y comportamiento tras borrar el estado local.

## Instrucciones

1. Abrir la URL y probar el código ficticio **10000001**: solo Basic, dos escenas.
2. Borrar activación y probar **20000002**: Basic + Intermediate, una escena de cada panel.
3. Probar **40000004**: solo Intermediate.
4. Probar **30000003**: acceso a todos los paneles de prueba.
5. Probar **90000009**: licencia vencida, bloqueada.
6. Jugar tocando el objeto correcto en el escenario seleccionado.
7. Recargar: conserva el código en ese navegador; probar otro navegador, incógnito o celular para confirmar independencia local. Borrar almacenamiento para simular factory reset.

## Lo que NO prueba

- No hay API de licencias ni Firebase Firestore. El panel de administración usa Firebase Authentication, pero **PlayLab no consulta Firebase**.
- **Los códigos son públicos y están embebidos en JS**. No constituyen un mecanismo seguro y jamás deben reutilizarse en SIPRE/SimDron ni en producción.
- No genera ni compara fingerprint Meta Quest. No puede identificar un Quest desde HTML estándar como lo hace la aplicación Unity/Android.
- No hay sincronización entre PC y celular, cupos, límites de activación, criptografía ni identidad de cliente. La licencia solo se guarda en `localStorage` y puede inspeccionarse/cambiarse.
- No reproduce la persistencia en PlayerPrefs de Unity. Es una maqueta de compatibilidad UX, no una prueba de migración de APK.
- Abrir el código de otro producto no habilita nada: este demo es exclusivo de SimDron-Lab ficticio.

## Próximos hitos para usarlo como cliente real de ensayo

1. Crear **proyecto de ensayo en Firebase Emulator Suite**, no reutilizar datos de producción.
2. Backend emulado (Cloud Functions/Run local) con endpoints `/v1/enrollment-requests`, `/v1/activate`, `/v1/licenses/status`, un cupo por puesto y transacciones.
3. Separar códigos de canje en backend con rate limiting, expiración y almacenamiento no reversible.
4. Identidad de instalación/clave de prueba. La versión web utiliza un ID aleatorio por navegador; el cliente Quest utilizará identidad/clave propias, sin exponer huellas completas.
5. Autorizar escenas con lease firmado criptográficamente, verificable offline; prueba negativa de permisos.
6. Probar múltiples navegadores en dispositivos reales y, después, dos Quest físicos con build puente. **No mezclar con datos legacy hasta demostrar equivalencia.**

## Seguridad de los recursos

No incluir `licenses.txt` real, fingerprints, salt de Unity, claves de servicio ni claves de producción en GitHub. Mantener este laboratorio claramente separado de la consola administrativa.


## Firebase Staging (Spark) — conexión web

Se registró la configuración pública `firebase-config.staging.js` del proyecto **`vrlablicensemanager-staging`**. Se agregó la página [Verificación Firebase Staging](./staging.html), disponible al publicar GitHub Pages en `/VRLabLicenseManager/laboratorio/staging.html`.

Esta página inicializa el SDK Firebase con el proyecto Staging y permite verificar **Authentication Email/Password** usando una cuenta exclusiva de pruebas. No escribe Firestore ni asigna licencias. La cuenta de producción y su custom claim `admin` no se trasladan automáticamente: son proyectos Firebase independientes.

**Para probar:** abrir Firebase Console → Staging → Authentication → Usuarios y crear una cuenta de prueba con una contraseña elegida por el titular (nunca compartirla en chat). Abrir la página Staging, ingresar ese correo y contraseña y verificar el mensaje de acceso. Si Firebase Authentication indica problemas de dominio autorizado, revisar la pestaña Authentication → Configuración → Dominios autorizados e incluir `vrlabcys.github.io` solo cuando Firebase lo requiera para el flujo elegido.

El PlayLab público continúa con códigos ficticios locales; el circuito de PIN de ocho dígitos, cupos y licencias firmadas sigue validado en **Firebase Emulator Suite** y aún no se ha desplegado una API pública, porque el proyecto Staging está en Spark y no tiene Cloud Functions habilitadas. El uso del SDK desde CDN existente no requiere ejecutar `npm install firebase` ni compilar con React.
