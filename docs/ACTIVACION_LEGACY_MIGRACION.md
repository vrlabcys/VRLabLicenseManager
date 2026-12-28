# Compatibilidad de activación local — SiPRE y SimDron

## Comportamiento confirmado por el desarrollador (28/12/2026)

1. El visor Meta Quest expone un **fingerprint hash**.
2. Existe un **archivo TXT previamente preparado** con los datos de la licencia.
3. El usuario introduce una **clave numérica de ocho dígitos** mediante un teclado en la aplicación.
4. Si el código coincide con la licencia del TXT correspondiente al visor, queda activado.
5. La aplicación conserva el estado de activación **sin volver a pedir el código** hasta que llega su caducidad.
6. Un **factory reset** del Quest puede eliminar la persistencia y requerir reactivación.

Este es el funcionamiento **legacy actual**, no una validación ya realizada del APK: los scripts vigentes y el contenido TXT no se han inspeccionado. No asumir que el TXT es seguro, que el fingerprint es secreto ni que PlayerPrefs impide manipulaciones.

## Requisito funcional para la migración

- Preservar la experiencia de un solo ingreso de ocho dígitos: el operador no debe ingresarlo en cada apertura, escena o encendido.
- Persistir de forma atómica el estado/licencia verificable localmente, incluido vencimiento y **permisos de escenas**; el cambio de panel debe reflejar escenas efectivamente habilitadas.
- Al abrir sin red, una licencia **firmada, vinculada al visor y vigente** debe poder usarse offline, sujeta al plazo real del lease. El vencimiento comercial puede ser mayor que el plazo de lease offline, por lo que el cliente puede necesitar una **renovación silenciosa** al conectarse aun antes de la caducidad comercial.
- La migración no debe recompilar la app para altas, cambios de permisos, renovaciones y reemplazos normales.
- Si falta el estado local después de factory reset, no reusar automáticamente el código viejo: se necesita un **flujo de recuperación/revinculación** autorizado en la consola, con un nuevo canje o procedimiento equivalente. No perder la historia de la licencia comercial ni duplicar puestos.
- Un factory reset puede modificar el fingerprint observable y destruir claves guardadas; tratar la vinculación como nueva instalación, revisar la identidad y auditar el reemplazo. No afirmar que el antiguo fingerprint siempre cambia o siempre permanece.
- Si un código ya consumido se vuelve a presentar, no habilitar otra instalación indiscriminadamente; canalizar la recuperación por el administrador.
- Para licencias expiradas, presentar el estado de caducidad; no reactivar localmente con el mismo texto sin validación nueva.
- El cliente Unity nunca almacena un secreto de firma de servidor. El backend debe validar el código con rate limiting, binding y transacción atómica; la autenticación administrativa es distinta del PIN.

## Flujo conceptual futuro

```text
Primer arranque sin licencia local
  → Teclado de 8 dígitos
  → API de activación (requiere red)
  → Verificación de PIN + puesto + producto + vínculo de visor
  → Lease firmado con escenas habilitadas y caducidad
  → Persistencia local atómica
  → Menú habilita solo paneles que contienen escenas concedidas

Siguientes arranques
  → Leer lease local → validar firma, producto, visor, fechas y permisos
  → Si válido, abrir directamente (sin PIN)
  → Al conectarse, renovación silenciosa según política y estado en servidor

Caducidad / reinstalación / factory reset / reemplazo
  → Bloqueo o estado de recuperación → validación con servidor
  → Nueva licencia/lease autorizado → registrar auditoría
```

## Dos tiempos que debemos distinguir

- **Caducidad comercial:** hasta cuándo el cliente tiene derecho a usar el producto.
- **Caducidad del lease offline:** hasta cuándo la copia local puede funcionar sin volver a contactar con el servidor.

El lease no debería durar más que el derecho comercial. La revocación remota no puede hacerse efectiva en un visor que permanece desconectado hasta que vence el lease local.

## Código desarrollado

`activation-lifecycle.js` es un **evaluador puro de prueba**, deliberadamente separado de la validación de la firma. No es un control de seguridad ni una biblioteca final de Unity; supone que un validador criptográfico independiente ya comprobó el token y que la hora confiable/retrasos de reloj se resolvieron. Las pruebas están en `tests/activation-lifecycle.test.mjs`.

## Pendientes imprescindibles

- Inspeccionar los scripts actuales `ZoneAccessController`, `ZoneAccessLicenseLoader`, persistencia y formato TXT con **valores ficticios**.
- Identificar fuente y estabilidad del fingerprint, y qué cambia tras reinstalación / factory reset / actualización de SO.
- Decidir duración del lease offline, política de recuperación, renovación y revocación.
- Probar en dos Quest de ensayo con builds migratorios autorizados.
