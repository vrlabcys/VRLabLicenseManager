# Firebase Backend Lab — Primer prototipo funcional

**Situación actual:** código preparado en GitHub. **NO** se realizó despliegue a Firebase productivo. El proyecto real `vrlablicensemanager` conserva exclusivamente el login administrativo existente. Este backend usa el proyecto ficticio **`demo-vrlab-license-lab`**, imposible de confundir accidentalmente con producción si se siguen los comandos.

## Qué implementa

- Firebase Emulator Suite: Authentication, Firestore, Functions y UI.
- Firestore Rules: denegar acceso directo de todos los clientes.
- API HTTP `api` (solo si `FUNCTIONS_EMULATOR=true` y el proyecto coincide): inscribir instalación, consultar estado, listar solicitudes con admin, reservar un puesto y activar con PIN numérico de ocho dígitos.
- Cuatro puestos de prueba, todos ficticios, con diferentes conjuntos de escenas Basic/Intermediate/Advanced.
- Los administradores utilizan **Auth Emulator**, no usuarios de producción.
- El PIN se genera al reservar, se almacena únicamente su verificador HMAC en Firestore, tiene 5 intentos por solicitud, se canjea una sola vez.
- Todas las asignaciones usan transacciones Firestore; no puede reservarse dos veces el mismo puesto.

**Limitaciones intencionales:** la respuesta de activación incluye ahora un lease **Ed25519 de laboratorio**, marcado `SIGNED_LAB_ONLY`. Su verificación está probada en Node, pero todavía NO es un contrato aprobado para Unity ni sirve para producción. Este laboratorio no incluye resistencia robusta contra abuso público ni funciones de recobro de factory reset. La API está bloqueada si se ejecuta fuera del emulador.

## Requisitos

- Node.js 22 o superior.
- Firebase CLI reciente (`npm install -g firebase-tools`).
- JDK 25 o superior para emular Firestore, según la documentación vigente de Firebase. Verificar con `java -version`. Si Cloud Shell no tiene JDK suficiente, ejecutar en un equipo local compatible.

## Preparación

Desde una terminal de desarrollo, con Git disponible:

```bash
git clone https://github.com/vrlabcys/VRLabLicenseManager.git
cd VRLabLicenseManager
npm install --prefix backend/functions
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Generar además un par Ed25519 local. Tomar el secreto HMAC y la clave privada exportada como PKCS8 DER Base64 para escribirlos **solo en el equipo local**, en `backend/functions/.env.local`:

```text
LAB_HMAC_SECRET=valor_aleatorio_de_64_caracteres_hex
LAB_LEASE_PRIVATE_KEY_DER_BASE64=clave_privada_pkcs8_base64
```

Ese archivo está excluido por `.gitignore`. No publicarlo ni enviarlo en ChatGPT.

Abrir una terminal y ejecutar:

```bash
firebase emulators:start --project demo-vrlab-license-lab --only auth,firestore,functions
```

Abrir una **segunda** terminal:

```bash
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export GCLOUD_PROJECT=demo-vrlab-license-lab
node backend/functions/seed.mjs
```

En Windows PowerShell usar `$env:FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"` (y equivalentes para las otras dos variables) antes de ejecutar el seed.

El seed crea cuatro puestos ficticios y `admin@lab.invalid`. Al crear el administrador por primera vez, imprime una contraseña aleatoria **solo en tu terminal**. Guardarla allí y no compartirla. Si la cuenta ya existía, no genera otra contraseña.

## Abrir el cliente de ensayo

Desde la raíz del repositorio, en una tercera terminal:

```bash
npx --yes http-server . -a 127.0.0.1 -p 5500 -c-1
```

Abrir `http://127.0.0.1:5500/laboratorio/firebase.html`. Esta pantalla está deshabilitada fuera de `localhost` o `127.0.0.1`; **no sirve desde GitHub Pages**, y eso es deliberado.

### Prueba manual completa

1. Abrir el cliente local, presionar **Registrar esta instalación**.
2. Iniciar sesión a la derecha con `admin@lab.invalid` y la contraseña aleatoria que imprimió el seed.
3. Seleccionar **Actualizar pendientes**, elegir una solicitud y un puesto libre (1 a 4).
4. Presionar **Asignar puesto**. Copiar el código ficticio de ocho dígitos que aparece una sola vez.
5. En el sector del visor, ingresar ese PIN y presionar **Activar puesto**.
6. Verificar que solo devuelve las escenas correspondientes al puesto.
7. Abrir otra sesión privada / navegador (otro installationId); repetir con otro puesto.
8. Intentar asignar un quinto visor o reutilizar un mismo puesto: el backend debe denegar por falta de cupo.
9. Probar código incorrecto cinco veces: no debe permitir más canjes para esa solicitud.

## Rutas

| Método | Ruta | Protección |
|---|---|---|
| GET | `/v1/lab/health` | Solo emulador |
| POST | `/v1/lab/enroll` | Solo emulador, datos ficticios validados |
| GET | `/v1/lab/status` | Secreto de consulta por instalación |
| GET | `/v1/lab/admin/requests` | ID token admin de Auth Emulator |
| POST | `/v1/lab/admin/assign` | ID token admin, transacción de cupo |
| POST | `/v1/lab/activate` | Secreto de solicitud + PIN de ocho dígitos y 5 intentos |

Base de URL emulada: `http://127.0.0.1:5001/demo-vrlab-license-lab/us-central1/api`.

## Siguiente fase para múltiples PC y celulares

Cuando se hayan validado los 4 puestos en el emulador, se requerirá un **entorno staging aislado** con Cloud Run/Functions y Firestore, claves de firma asimétrica y protección de abuso. Solo entonces los dispositivos remotos podrán comunicarse por HTTPS. No exponer sin protección los puertos del emulador a Internet o a redes de clientes, ni cargar la tabla `licenses.txt` real. Usar Firebase ID tokens y roles únicamente para administración; un visor no necesita iniciar sesión como administrador.

Para la migración del TXT real: aplicar `docs/PLAN_MIGRACION_LEGACY_SIMDRON.md` y mantener doble lector en Unity.

## Firma de laboratorio (actualización)

La API publica solamente la clave **pública** con `GET /v1/lab/public-key` y emite token Ed25519 tras un canje válido. La clave privada solo existe como variable de entorno del emulador; GitHub Actions genera una nueva para cada ejecución y nunca la publica. Para pruebas locales puede generarse con `crypto.generateKeyPairSync('ed25519')` y exportarse a PKCS8 DER Base64. **No reutilizarla en producción ni cargarla en GitHub**. La emisión y verificación fueron ensayadas en CI, pero aún faltan renovación, rotación de claves, validación de instalación/posesión y compatibilidad Unity.

Para infraestructura real separada, consultar [plan de staging](../docs/FIREBASE_STAGING.md).

## Recuperar la licencia sin PIN (ensayo)

Después de una activación inicial, el cliente de pruebas `laboratorio/firebase.html` conserva el identificador de solicitud y una credencial de seguimiento en el almacenamiento del navegador. Al recargar, el botón **Recuperar o renovar licencia sin PIN** consulta:

`GET /v1/lab/lease?requestId=...`

La API exige la credencial de solicitud, comprueba que el dispositivo sigue vinculado a un puesto activo, que pertenece al producto correcto y que no ha vencido la licencia comercial. Solo entonces emite un nuevo lease Ed25519 de hasta siete días de vigencia offline, nunca superior al plazo comercial. Un puesto revocado o vencido no recibe un lease nuevo. Un lease ya entregado puede continuar funcionando offline hasta su expiración, como se espera en la arquitectura.

**Este es un prototipo:** la credencial de consulta se guarda en `localStorage`, no demuestra posesión de clave privada y podría extraerse del navegador. En Unity/Quest debe reemplazarse por un par de claves protegido por Android Keystore y un desafío de posesión. El ensayo NO se despliega fuera de Firebase Emulator Suite ni permite modificar datos reales.

La integración CI prueba renovación sin PIN, rechazo de credencial ajena, revocación y vencimiento.
