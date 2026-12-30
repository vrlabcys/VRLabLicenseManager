# VRLabLicenseManager — Primer despliegue real en Firebase Staging (Blaze)

**Proyecto único:** `vrlablicensemanager-staging`. No se modifica `vrlablicensemanager`, que sigue usando sus licencias anteriores.

**Estado al preparar esta guía:** código desplegable en GitHub y validado con Firebase Emulator Suite. **Ninguna Cloud Function se ha desplegado todavía desde ChatGPT**: no existe aquí una conexión a Google Cloud que permita escribir recursos en tu cuenta. El paso de publicación requiere una sesión de Cloud Shell autorizada por el propietario.

## 0. Controlar costos antes de publicar

Staging usa **una sola instancia máxima**, **cero instancias mínimas**, tiempo máximo 20 segundos y 256 MiB de RAM. Todos los endpoints de trabajo exigen un usuario autorizado de **Authentication Staging**; un usuario arbitrario no puede inscribirse aunque se cree una cuenta con correo/contraseña.

Estas medidas **reducen** consumo, pero no son un techo absoluto de gasto. Antes de desplegar, configurar en Firebase Console un **spend cap** de Cloud Functions y una alerta de presupuesto de Google Cloud Billing; los límites de Cloud Functions no cubren necesariamente todos los servicios, como Artifact Registry, Firestore y Secret Manager. Ver documentación oficial: https://firebase.google.com/docs/projects/billing/spend-caps

## 1. Abrir Google Cloud Shell, proyecto correcto

En https://console.cloud.google.com/?project=vrlablicensemanager-staging, abrir el ícono de **Cloud Shell** (`>_`) y ejecutar:

```bash
gcloud config set project vrlablicensemanager-staging
gcloud config get-value project
```

La segunda línea **debe mostrar exactamente** `vrlablicensemanager-staging`.

## 2. Obtener código y comprobar herramientas

```bash
git clone https://github.com/vrlabcys/VRLabLicenseManager.git
cd VRLabLicenseManager
node --version
firebase --version
```

Si Node.js no es versión 24 o superior, instalar/seleccionar Node 24, por ejemplo con `nvm install 24 && nvm use 24` si Cloud Shell dispone de `nvm`. Si no existe el comando `firebase`, ejecutar `npm install -g firebase-tools`.

Si Firebase CLI solicita iniciar sesión, ejecutar `firebase login --no-localhost` y seguir sus pasos de autenticación. Utilizar la cuenta propietaria; **nunca compartir credenciales en el chat**.

## 3. Despliegue protegido

El script `scripts/deploy-staging.sh` bloquea la ejecución si el proyecto activo no coincide exactamente, si no se declara explícitamente el permiso de despliegue o si las reglas Firestore no están cerradas.

```bash
VRLAB_STAGING_DEPLOY=YES bash scripts/deploy-staging.sh
```

Este comando:

- Crea dos secretos **únicamente dentro del Secret Manager de Staging** si aún no existen: HMAC y clave privada Ed25519. No publica sus valores ni los copia a GitHub.
- Conserva los mismos secretos entre despliegues, para no invalidar licencias de ensayo por una rotación accidental.
- Ejecuta las pruebas unitarias.
- Despliega las **reglas Firestore deny-all** y solamente la función `stagingApi` del código `backend/staging-functions`, por usar `--config firebase.staging.json`.
- Permite que Firebase CLI solicite habilitar APIs necesarias y permisos de la identidad de ejecución.

Si aparecen preguntas relativas a habilitar Cloud Functions, Cloud Build, Artifact Registry o Secret Manager, comprobar que todas nombran `vrlablicensemanager-staging`. Si alguna nombra otro proyecto, **cancelar**.

El despliegue inicial puede generar cargos pequeños por artefactos/compilación, incluso sin usuarios. No es posible garantizar costo cero.

## 4. Vincular la cuenta de prueba como administradora

Ya debe existir una cuenta de correo/contraseña en Authentication **del proyecto Staging**. Para asignarle el rol de pruebas e insertar **cuatro puestos ficticios**, ejecutar en la misma Cloud Shell:

```bash
export GCLOUD_PROJECT=vrlablicensemanager-staging
export ALLOW_VRLAB_STAGING_BOOTSTRAP=yes
node backend/staging-functions/scripts/prepare-admin.mjs "CORREO_DE_TU_CUENTA_DE_PRUEBA"
```

Sustituir el correo por el de la cuenta de prueba de **Staging** (no pasar contraseña). El script se niega a ejecutar si el proyecto no coincide o no se establece `ALLOW_VRLAB_STAGING_BOOTSTRAP=yes`. No vuelve a crear puestos existentes y nunca modifica puestos reales. Si falla con credenciales de Application Default Credentials, habilitar ADC de Cloud Shell con `gcloud auth application-default login` y repetir. La cuenta debe cerrar sesión y volver a entrar para que el nuevo custom claim `admin:true` sea visible.

## 5. Probar desde GitHub Pages, PC y móvil

Abrir:

https://vrlabcys.github.io/VRLabLicenseManager/laboratorio/staging-licenses.html

Primero comprobar que Cloud Functions se desplegó. Iniciar sesión con la cuenta de prueba de Staging. Registrar el navegador y consultar las solicitudes pendientes. Como admin, asignar a un puesto libre y copiar el PIN de prueba. En el mismo navegador donde se creó la solicitud, ingresar el PIN y activar. Después pulsar **Renovar sin ingresar PIN**.

El cliente web verifica la firma Ed25519 con WebCrypto. Esto **no reemplaza** el futuro verificador offline de Unity: la clave pública de Staging se descarga de la API durante el ensayo, y la identidad del navegador es una instalación aleatoria, no un fingerprint de Quest ni una clave privada de dispositivo. No usarlo como control de seguridad de producción.

Para probar distintos dispositivos, repetir desde otro navegador, PC o móvil; una misma cuenta de ensayo puede crear solicitudes diferentes, pero no más de cuatro puestos se asignarán.

## Estado y límites

- Staging real prueba: Auth, Firestore accesible exclusivamente por servidor, transacciones, PIN de un uso/10 minutos, cuatro puestos, leases firmados y renovación sin PIN.
- Staging real NO incluye: alta pública de Quest anónimo, rate limiting industrial, prueba de posesión de clave de dispositivo, recuperación de factory reset ni migración de `licenses.txt` real.
- La futura migración Unity conservará el doble lector local/remoto hasta confirmar licencias históricas.
- Los códigos y permisos usados en Staging son **inventados**. Nunca importar `licenses.txt` real en este ensayo.

## Errores típicos

| Error | Acción |
|---|---|
| `403 Falta rol administrador` | Ejecutar bootstrap, cerrar sesión e iniciar nuevamente. |
| `503 Proyecto no autorizado` | Verificar configuración/deploy, no cambiar el guard de proyecto. |
| `Secret Manager permission denied` | Revisar permisos en el proyecto Staging; no compartir JSON de cuenta de servicio. |
| `API sin respuesta` | Confirmar `stagingApi` en Firebase Console → Functions y revisar su URL. |
| `Node.js incompatible` | Seleccionar Node 24 en Cloud Shell. |
| Mensaje de facturación | Revisar spend caps/alertas antes de aceptar. |
