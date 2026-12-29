# Activación de Cloud Firestore en Staging (Spark)

**Proyecto:** `vrlablicensemanager-staging`. **Plan:** Spark. **Estado confirmado por el usuario:** base Firestore creada manualmente (29-12-2026).

## Configuración de seguridad inmediata

En Firebase Console, seleccionar `VRLabLicenseManager-Staging` → Firestore Database → **Reglas**. La política para la arquitectura API-first es:

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

La misma política está versionada en `backend/firestore.rules`. No abrir `allow read/write: if true` ni activar acceso global a usuarios autenticados. **El administrador con custom claim tampoco tiene acceso directo por SDK del navegador**: necesitará endpoints de servidor con controles, auditoría y secretos protegidos. En Spark el prototipo no puede utilizar Functions desplegadas, por eso las pruebas online con canje real se posponen hasta una infraestructura segura.

## Configuración del repositorio

`.firebaserc` tiene `default: demo-vrlab-license-lab` (emulador) y alias `staging: vrlablicensemanager-staging`. NO existe alias de producción, para evitar errores. No ejecutar `firebase deploy` indiscriminadamente.

Para publicar **solo las reglas**, con Firebase CLI autenticado por el titular:

```bash
firebase login
firebase deploy --only firestore:rules --project vrlablicensemanager-staging
```

Esto necesita permisos del usuario y no se ha ejecutado desde ChatGPT. Puede hacerse manualmente desde la pestaña Reglas con botón **Publicar**.

## Próxima preparación

1. Verificar que en la pestaña Reglas figure `allow read, write: if false;`.
2. Registrar una aplicación web para staging, y copiar únicamente la configuración web pública (apiKey, authDomain, projectId, appId). **Nunca cuentas de servicio**.
3. Habilitar Authentication Email/Password si se usará consola de staging, con una cuenta de pruebas distinta de producción. No compartir contraseñas.
4. No cargar aún `licenses.txt`, fingerprints ni licencias reales.
5. Mantener PlayLab en GitHub Pages con datos ficticios; para pruebas reales de cupos y PIN el backend se desarrolla y valida en Firebase Emulator Suite.

## Costos

Spark permite un Firestore gratuito dentro de sus cuotas, pero no habilita despliegue de Cloud Functions de la API. **No hace falta cambiar a Blaze para configurar Firestore, Auth y reglas.** Un despliegue de la API real será una decisión separada, acompañada de límites y monitoreo de costos.
