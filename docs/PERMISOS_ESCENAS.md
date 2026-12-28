# Catálogo de licenciamiento por definiciones — propuesta v0.3

## Principio

Separar **tipo de licencia** (plantilla reutilizable) de **licencia asignada** (puesto/dispositivo con vigencia). Un tipo de licencia habilita escenas según la definición; no debe codificarse una lista distinta en cada APK o a mano en cada visor.

El catálogo ficticio de `license-definitions.js` y la pantalla **Tipos de licencia** sirven para validar el diseño; **no tienen relación confirmada con escenas reales de Unity/SIPRE**. Las categorías y IDs reales se mapearán después de revisar el inventario de escenas, `ZoneAccessController` y `ZoneAccessLicenseLoader`.

## Entidades propuestas

- `sceneTypes/{sceneTypeId}`: `id`, `name`, `description`, `status`. Ej.: `training`.
- `scenes/{sceneId}`: `id` estable, `name`, `sceneTypeId`, `unitySceneKey`, `status`, `catalogVersion`. `unitySceneKey` debe consensuarse con el desarrollador Unity; no derivar de una etiqueta visual.
- `licenseTypes/{typeId}/revisions/{revision}`: `name`, `description`, `grants.sceneTypeIds[]`, `grants.sceneIds[]`, `excludes.sceneTypeIds[]`, `excludes.sceneIds[]`, `createdAt`, `createdBy`, `status`. Versionar de forma inmutable.
- `seats/{seatId}`: `clientId`, `licenseTypeId`, `licenseTypeRevision`, `validUntil`, `status`, `leaseVersion`, opcional `overrides` (ver abajo); dispositivos asociados según la arquitectura ya prevista.

## Resolución de permisos (orden)

1. Comprobar que el puesto, la licencia y su binding estén válidos, no revocados, dentro de vigencia y vinculados al producto correcto.
2. Cargar **revisión específica** de la definición asociada (no la última sin confirmación).
3. Comprobar que la escena existe y corresponde al producto/versión de catálogo compatible.
4. **DENY explícito**: cualquier exclusión por categoría o escena del tipo o del asiento deniega el acceso.
5. Si no hay exclusión, **ALLOW** cuando una categoría habilitada coincide con `sceneTypeId`, o la escena aparece en `sceneIds`, o existe una habilitación puntual autorizada en el asiento.
6. Si no se concede expresamente, denegar (**default deny**).

No usar comodín implícito `*` como equivalente a todas las escenas hasta diseñar versionado y alcance. Una categoría que incorpora escenas nuevas genera una ampliación potencial: el servidor debe exigir aprobación y/o revisión de catálogo antes de concederlas automáticamente.

**Precedencia:** `deny` domina a `allow`. Una escena individual se puede conceder sin abrir toda la categoría. Si se excluye una categoría, no se vuelve a permitir una escena de esa categoría con una inclusión puntual, a menos que se publique una nueva revisión que retire la exclusión.

## Ejemplo *ficticio*

```json
{
  "seatId": "seat_demo_001",
  "clientId": "client_demo_001",
  "licenseTypeId": "demo_professional",
  "licenseTypeRevision": 1,
  "status": "active",
  "validUntil": "2027-12-31T23:59:59Z",
  "overrides": {
    "allowSceneTypeIds": [],
    "allowSceneIds": [],
    "denySceneTypeIds": [],
    "denySceneIds": ["demo_training_02"]
  },
  "leaseVersion": 1
}
```

La definición profesional permite entrenamiento completo y `demo_simulation_01`. La excepción del asiento quita `demo_training_02`.

## Contrato de lease propuesto (no implementado)

En el backend: calcular permisos efectivos **antes de emitir**, producir `sceneTypeIds`/ `sceneIds` de modo verificable o una **lista materializada de sceneIds autorizadas**, acompañada de `catalogVersion`, `licenseTypeId`, `licenseTypeRevision`, `leaseVersion`, `aud`, `deviceId`, `iat`, `nbf`, `exp` y la firma asimétrica. La opción de lista de escenas permite congelar el catálogo durante una licencia offline e impide que nuevas escenas de un tipo se habiliten sin renovar.

Unity debe validar criptográficamente el lease, la audiencia, el dispositivo y la vigencia, y **usar solo el resultado firmado** para controlar la habilitación. No se confía en los archivos JS públicos ni en la matriz del navegador.

## Operaciones administrativas futuras

- Crear tipo de licencia en estado borrador.
- Seleccionar categorías de escenas e incluir/excluir escenas puntuales.
- Publicar nueva **revisión inmutable**; vista previa de licencias afectadas.
- Asignar una revisión a un puesto; anotar actor, motivo y diferencias.
- Reemitir leases y aumentar `leaseVersion` cuando haya cambios relevantes.
- Registrar auditoría; no editar definiciones históricas en uso.

**No se ejecutó nada de esto sobre Firebase**: solo frontend y definición demostrativa pública.

## Riesgos a resolver

- Si el tipo evoluciona, decidir migración manual o automática de puestos; preferencia inicial: **actualización explícita por revisión**.
- El lease offline previo conserva permisos hasta caducidad; no prometer revocación inmediata desconectado.
- No permitir `unitySceneKey` arbitrario sin catálogo confiable ni crear permisos desde el cliente.
- Las reglas Firestore deberán denegar el acceso directo de cliente, API admin autenticar y auditar.
