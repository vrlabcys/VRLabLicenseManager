# Alta automática de visor / bandeja de solicitudes — propuesta v0.6

## Objetivo operativo

El cliente no tiene que transcribir ni enviar manualmente el fingerprint. Al abrir SiPRE o SimDron en Quest con conectividad, un módulo cliente integrado en una futura build migratoria envía una solicitud de registro al backend. La consola muestra solicitudes **pendientes y no asignadas**, y un administrador puede asociar una a una institución y un puesto con permisos/licencia. El PIN de ocho dígitos se introduce una sola vez según el contrato acordado.

## Restricción del sistema existente

El traspaso dice que `QuestDeviceIdToTMP` presentaba una huella derivada de identificadores Unity/Android, pero **el algoritmo actual no se ha comprobado inspeccionando scripts vigentes**. Antes de integrar, verificar formato hash, origen, sal o versión, compatibilidad entre builds y persistencia. No migrar fingerprints existentes a ciegas ni subir valores reales al repositorio.

## Flujo recomendado

1. **Primer arranque:** app detecta ausencia de licencia local. Genera `installationId` aleatorio y par de claves locales; guarda clave privada en Keystore si Quest/Unity/IL2CPP lo permite. Calcula referencia del fingerprint existente (no asumir que es una identidad segura). Envía `productId`, `appVersion`, `installationId`, `publicKey`, versión y digest de fingerprint a `POST /v1/enrollment-requests` por HTTPS.
2. **Protección:** API pública independiente de API admin, validación de tamaño y tipos, control de tasa/IP/candidato, idempotencia por instalación y producto, antiflood, posible App Check si es compatible con el canal de distribución Quest, sin escrituras directas a Firestore. No confiar exclusivamente en headers, fingerprint ni clave pública autorreportada.
3. **Respuesta:** ID opaco de solicitud y código corto de asociación (no credencial de licencia). Mostrar a usuario pantalla «Solicitud enviada» con identificador, estado y reintento; no mostrar datos personales.
4. **Consola:** pestaña Solicitudes: producto, versión, identificador abreviado, fecha de alta, estado. «Sin asignar». Se puede filtrar; **no inferir institución por fingerprint**.
5. **Asociación:** operador identifica cliente mediante código de solicitud/QR facilitado por responsable institucional, pedido comercial, lote de entrega preinscripto o método validado. Vincula la solicitud a una licencia/puesto libre del producto correcto en una transacción de backend. Ej.: 4 puestos SiPRE de una institución; se rechaza intentar una quinta asignación sin licencia disponible.
6. **Activación:** backend emite código numérico de ocho dígitos para canje (o flujo de aprobación automático dirigido al mismo visor si se decide). El código NO se interpreta como contraseña administrativa ni prueba única de identidad; usar TTL, rate limit, emisión controlada, atomicidad y prueba de posesión de clave privada. Tras canje, se entrega lease firmado con escenas materializadas, vencimiento y device binding.
7. **Uso posterior:** el visor valida la licencia guardada sin pedir PIN en cada sesión. Renueva silenciosamente al recuperar conexión según política. Tras factory reset se crea una nueva solicitud/revinculación; el admin recupera el puesto y revoca binding anterior.
8. **Auditoría:** registrar envío, asociación, rechazo, activación, vencimiento, reasignación y intentos fallidos sin exponer hashes íntegros, PIN ni claves privadas.

## Diferencia entre datos de dispositivo y cliente

- Fingerprint/installationId identifica el origen técnico de una solicitud; no demuestra qué institución pagó.
- La vinculación a cliente exige confirmación o referencia previa al pedido.
- Permisos por panel y escena se resuelven del lado servidor; el visor solo consume grants firmados.
- El lector de huella no puede garantizar identidad física inmutable después de un reset; Android ID y firmas de APK pueden alterarlo.
- Informar al usuario/institución del registro del dispositivo, minimizando datos almacenados y estableciendo conservación y borrado.

## Datos propuestos (no implementados en Firebase)

```json
{
  "requestId": "request-generated-server",
  "productId": "sipre",
  "installationId": "random-id-client",
  "publicKey": "public-key-client",
  "fingerprintDigest": "digest-not-secret",
  "fingerprintVersion": 1,
  "appVersion": "placeholder",
  "state": "pending",
  "clientId": null,
  "seatId": null,
  "createdAt": "server-time",
  "lastSeen": "server-time"
}
```

Nunca registrar PIN en claro en un documento accesible por cliente. En Firestore: `enrollmentRequests` para pendientes con TTL controlado; `clients`, `seats`, `devices`, `audit` separados, backend con identidad de servicio, cliente web sin acceso Firestore directo. Usar índices/transactions de unicidad lógica apropiados; Firestore no ofrece índices únicos arbitrarios declarativos.

## Contratos API preliminares

- `POST /v1/enrollment-requests` — nuevo pendiente, idempotente. Si falla la red, reintentar con backoff.
- `GET /v1/enrollment-requests/:id/status` — polling autenticado por prueba de posesión o credencial efímera asociada a instalación, sin datos del cliente.
- `GET /v1/admin/enrollment-requests` — bandeja protegida por Firebase ID token/rol admin.
- `POST /v1/admin/enrollment-requests/:id/assign` — transacción asociar cliente+puesto, validar producto/cupo; solicitud de 8-dígitos según política.
- `POST /v1/admin/enrollment-requests/:id/reject` — motivo interno/auditoría.
- `POST /v1/activate` — canje con código, dispositivo y prueba de posesión; entrega de lease firmado.

## Fases

**v0.6 (actual):** especificación y maqueta de bandeja con solicitudes ficticias. Ningún visor envía solicitudes ni Firebase registra fingerprints todavía.

**Siguiente:** emulador Firebase + backend en test, envío de registro desde un cliente Unity en dos Quest de prueba, idempotencia/rate-limit/aislamiento de productos. Luego piloto y migración autorizada.

## Validación del mecanismo legacy

Archivos referidos en traspaso: `QuestDeviceIdToTMP`, `ZoneAccessController`, `ZoneAccessLicenseLoader` y almacenamiento local. Analizarlos de solo lectura, sin credenciales ni fingerprints reales, antes de decidir la equivalencia de identificadores.
