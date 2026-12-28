# Crear el primer administrador — VRLabLicenseManager

El usuario de Firebase Authentication se crea desde Firebase Console. **Esto no le asigna automáticamente el rol admin**. La interfaz web actual requiere un custom claim `admin: true`. El claim debe establecerlo el SDK Admin en un entorno de confianza, nunca JavaScript del navegador.

## Pasos desde Google Cloud Shell

1. Abrir [Google Cloud Console](https://console.cloud.google.com/?project=vrlablicensemanager), elegir el proyecto **vrlablicensemanager** y abrir **Cloud Shell** (>_).
2. Confirmar que estás usando el proyecto correcto:

   ```bash
   gcloud config set project vrlablicensemanager
   gcloud config get-value project
   ```

3. Obtener el repositorio y preparar Firebase Admin SDK:

   ```bash
   git clone https://github.com/vrlabcys/VRLabLicenseManager.git
   cd VRLabLicenseManager
   npm install --no-save firebase-admin
   ```

4. Si Cloud Shell no tiene credenciales de aplicación disponibles, ejecutar `gcloud auth application-default login` y seguir su flujo de autorización interactiva. Nunca pegar tokens o credenciales en un chat.
5. Otorgar el rol a la cuenta previamente creada en Firebase Authentication:

   ```bash
   node scripts/grant-admin.mjs vrlab.cys@gmail.com
   ```

6. Debería indicar `Rol admin asignado a` o `ya tiene el rol admin`, y el proyecto `vrlablicensemanager`. Si aparece un error de permisos IAM, **no conceder Owner ni Editor indiscriminadamente**: revisar los permisos de autenticación necesarios y el rol mínimo con un administrador del proyecto.
7. Abrir la consola web y entrar con esa cuenta. Si la sesión ya estaba iniciada, cerrar e iniciar sesión nuevamente.

## Seguridad y alcance

- Este es un procedimiento de arranque manual. No es un mecanismo de autorregistro.
- No almacenar service-account JSON, claves API privadas, contraseñas ni tokens de acceso en GitHub.
- La API administrativa que implementemos deberá verificar los ID tokens y claims del lado servidor en cada operación. Un claim `admin` verificado solo en navegador **no** basta para proteger Firestore.
- La configuración web pública de Firebase (apiKey, projectId, appId) no equivale a una clave secreta; requiere reglas e IAM correctamente configurados.
- **No se ha habilitado gestión real de licencias**. Esta etapa permite únicamente probar la autenticación de la consola.
