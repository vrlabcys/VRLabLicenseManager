# Migración sin pérdida de licencias existentes — auditoría de Unity (28-12-2026)

## Origen y clasificación de datos

Inspeccionados **localmente, sin incorporarlos al repositorio**:

- `SimDron-Licencias-Astra.zip` (código fuente y documentación redactada).
- `licenses.txt` (tabla con claves de activación y huellas **reales**: confidencial, NO publicar).

Estadísticas internas del TXT: **107 licencias**, todas con 8 dígitos; **91 sin filtro de huella**, **16 con huellas**, **16 con campo séptimo de familias de drones**. No se detectaron códigos duplicados. Estas cantidades describen filas, **no** el número de visores, puestos vendidos, licencias activadas ni clientes únicos. Una fila puede autorizar varios dispositivos o ninguno vinculado todavía.

**Riesgo:** el TXT compartido contiene códigos vigentes y huellas; limitar acceso, no subir a GitHub público y preparar rotación o canje seguro en un plan de transición. No imprimir filas ni loguear códigos/hashes. Este repositorio no incorpora esos datos.

## Ruta exacta de compatibilidad encontrada

1. `ZoneAccessLicenseLoader.Awake()` obtiene la clave preferentemente por `ANDROID_ID`; alternativa `SystemInfo.deviceUniqueIdentifier`. La huella es `SHA256(deviceKey + "|" + Application.identifier + "|" + salt)` truncada a **16 caracteres hexadecimales en mayúsculas**.
2. `QuestDeviceIdToTMP` muestra el hash, pero utiliza el Android ID; para migrar no se puede asumir que siempre coincida con el fallback del loader. El parámetro `salt` debe coincidir EXACTAMENTE entre ambos (el ZIP los redacta).
3. Tabla cargada desde `Application.persistentDataPath/licenses.txt` si existe, en otro caso `Resources/Licenses/licenses.txt`. Formato: `code|client|sprite|expiration(dd/MM/yyyy)|buttonIndices|deviceFingerprints|droneMask`. Campos 6/7 opcionales. Campo de huella vacío o `*` = acepta **cualquier** visor; lista separada por coma/punto y coma = cualquiera de ellas. No pasar a binding de un dispositivo único por deducción.
4. `ZoneAccessController.Start()` lee `PlayerPrefs["ZoneAccess_SavedLicenseCode"]` y verifica contra `licenseTable` ya filtrada. También persiste `ZoneAccess_DroneModelAccess` (cadena de máscara). El teclado permite hasta **12 dígitos** en `AddDigit`, aunque la tabla actual contiene solo códigos de 8: al migrar se puede mostrar 8 en la UI futura, sin cambiar el teclado antiguo antes del cutover.
5. Fecha `dd/MM/yyyy`, comparada con `DateTime.Now.Date > expiry`: **último día inclusive en horario local del visor**. Si falla el parseo, el código no lo declara vencido (comportamiento que hay que tratar explícitamente al importar, sin extender derechos por error).
6. **En vencimiento, el código actual borra las claves PlayerPrefs** de licencia y máscara; no debe considerarse una prueba de que nunca se activó. Preservar trazabilidad antes de llegar a esa rama en una build de migración.
7. Los `buttonIndicesToEnable` son posiciones de `allZoneButtons`, **no** índices de Unity Build Settings. Hay **29 posiciones (0–28)** en `Contratos/zonas.csv`; los huecos son reales y no se deben compactar. Algunos índices no tienen escena identificada. `FlightHistory` y `DebriefingScene` reutilizan permisos. Escenas con nombre repetido necesitan clave estable con ruta/producto.
8. `PanelLicenseMediator` carga opcionalmente `panel_access.txt`; con acceso activo y regla por código, aplica esos `panelIds` a `UIPanelManager`. Si falta regla o no ve botones habilitados, retorna **Basic, Intermediate, Advanced** por defecto. No interpretar esos paneles default como autorización comercial, ni retirarlos sin ensayo funcional.
9. `DroneVariableSwitcher` interpreta máscara en orden: **RTF, FPV, Mini, Pro, HS, Heavy, Enterprise**. Acepta `y,s,1,true`; `*` o máscara vacía permiten todos. Race y Cinewhoop comparten FPV; Galpón añade límites por escena. La autorización real combina máscara, disponibilidad del Inspector y restricciones locales.
10. `SimDronMainPanel` verifica `Button.IsInteractable()` al abrir una escena y no solo al mostrarla. Mantener un control equivalente después de cambiar el origen de los permisos.
11. `UNITY_EDITOR_WIN` incluye acceso de pruebas; el ensayo final debe ser en APK Android sin bypass.
12. No se incluyen escenas serializadas, configuración exacta de componentes ni valor real del salt; falta comprobar cableado de build, archivos locales por instalación y mantenimiento de datos al actualizar el APK.

## Regla obligatoria: no desactivar licencias por migrar

**No hacer cambio brusco del lector local a Firebase.** Un dispositivo sin red o todavía no registrado debe seguir con **su licencia local vigente**, exactamente con las restricciones legacy, durante el período de compatibilidad aprobado. El diseño futuro no es una declaración de que podamos revocar o validar en remoto una licencia legacy sin contexto.

### Fases

**Fase A — Inventario sin escribir:** preparar herramienta local que importe un TXT en entorno controlado, construya un reporte de anomalías y proponga asociaciones; no publicar el archivo ni inferir 91 dispositivos para 91 registros sin huella. Registrar lote/huella de archivo, origen, estado, fecha, producto y política de migración; nunca guardar PIN en claro en el frontend.

**Fase B — Build puente (doble lector):**
- Conservar íntegros y en su orden `ZoneAccessLicenseLoader`, `ZoneAccessController`, `PanelLicenseMediator`, `DroneVariableSwitcher` y `PlayerPrefs`, antes de probar un adaptador adicional.
- En arranque, evaluar primero la licencia local guardada con la ruta **legacy inalterada**. El adaptador remoto se inicia de forma asíncrona y no interfiere con `Awake/Start` ni el mediador de 0,25 s.
- Crear copia de seguridad transaccional de estado local antes de cualquier cambio; no escribir sobre el TXT ni borrar PlayerPrefs por una consulta fallida de Firebase.
- Si la app está offline o la API da error, mantener licencia local **si la validación legacy original la permite**.
- En el primer contacto, enviar solicitud con `productId`, huella legacy de versión declarada, instalación y clave pública sin exponer el PIN; estado `legacy_pending_review`. No llamar a la acción de activación nueva automáticamente con un PIN legado.
- Estado remoto **pendiente, no encontrado, problema de red**: NO invalida licencia legacy.
- Si el admin confirma el mapeo al cliente/puesto, el backend devuelve lease firmado con **los mismos permisos efectivos**, modelo, fecha y paneles (salvo ampliación/reducción explícitamente autorizada y documentada).
- Validar firma, fechas y permisos en APK; escribir el nuevo lease en archivo distinto de `licenses.txt`, de modo atómico; comprobar lectura y firma después del guardado. Recién entonces marcar `migration_committed` conservando respaldo legacy hasta final del piloto.
- Nunca sumar automáticamente nuevos derechos a partir de paneles default o máscara `*` sin revisión de derechos históricos y alcance comercial.

**Fase C — Activación y renovación remotas nuevas:** tras el piloto, los nuevos clientes reciben activaciones por API; existentes usan lease migrado. El formato de 8 dígitos continúa como UX de ingreso único.

**Fase D — Retiro del lector legacy:** solo tras comprobar todos los casos, definir ventana de soporte y aprobación expresa. Los APK antiguos no pueden reportar automáticamente estado a Firebase: necesitan una nueva build o mecanismo previo existente.

## Tabla de decisión de arranque puente

| Licencia local (legacy) | Lease nuevo verificado | Red/API | Resultado |
|---|---|---|---|
| Válida | Ausente | Sin red | **Mantener legacy** y sus permisos |
| Válida | Ausente | API error/pendiente | **Mantener legacy**, registrar pendiente cuando sea posible |
| Válida | Nuevo y validado, mapeo confirmado | Disponible | Migrar a lease, preservar respaldo |
| Válida | Lease inválido/parcial | Cualquiera | **No reemplazar** legacy |
| Vencida | Ausente | Cualquiera | No autorizar; ofrecer renovación |
| Sin local | Ausente | Disponible | Registro / activación nueva |
| Sin local | Ausente | Sin red | Requiere conexión inicial o procedimiento autorizado |
| Lease válido | Legacy existente | Sin red | Validar lease y usar según política de corte; no reactivar legacy si hay revocación explícita confirmada |

**Conflictos a resolver antes de producción:** una revocación firmada por servidor no puede reactivar la antigua tabla local (anti-downgrade); a la vez, ausencia de red no equivale a revocación. El resultado de la revocación se guarda como estado firmado y versión monotónica.

## Decisiones pendientes

- ¿El usuario final puede conservar sus derechos legacy indefinidamente tras migración o solo hasta vencimiento ya otorgado? Política recomendada: como mínimo **hasta el vencimiento contractual existente**, sin ampliaciones implícitas.
- Fecha de expiración en UTC: elegir una zona comercial explícita para convertir el último día inclusivo `dd/MM/yyyy`, evitando adelantar caducidad respecto de la experiencia local.
- Licencias sin huella: no crear automáticamente vínculos a un solo visor; validar pedidos y cupos.
- Múltiples fingerprints y máscaras incompletas: preservar asociaciones legítimas y marcar excepciones.
- Escenas sin mapping, paneles default y permisos extra de historia: revisión en Unity.
- Recuperación de factory reset: proceso de reassignment con auditoría y comprobación de propiedad.
- Para migración segura de clientes reales, recopilar evidencia de activación por puesto sin publicar PIN/fingerprint; efectuar importación desde entorno privilegiado.

## Criterios de aceptación

1. Actualizar APK en Quest con licencia válida y sin red: debe abrir las mismas escenas/paneles/drones.
2. Tras reinicio con y sin conectividad: no pedir PIN otra vez.
3. Rechazo temporal API/timeout: no borrar activación.
4. Migrar licencia válida: mantener expiración **no anterior** al derecho contractual y permisos idénticos o revisados expresamente.
5. No asignar 91 entradas sin huella a visores sin confirmar; registros ambiguos deben quedar pendientes.
6. No duplicar puestos al reintentar ni por ingreso concurrente desde dos visores.
7. Al vencer: no abrir escenas restringidas; conservar constancia histórica sin reactivar automáticamente.
8. Al factory reset: recuperación guiada sin duplicar licencia comercial.
9. Verificar 29 índices, siete familias de drones y rutas de accesos directos.
10. APK de distribución sin bypass de Editor ni tabla global de licencias.

## Seguridad

El archivo `licenses.txt` aportado **contiene códigos y huellas actuales**, equivalentes a credenciales; **no debe subirse al repositorio público, pasarse al navegador ni copiarse al README**. Un TXT embebido en APK puede permitir extracción de códigos. Planificar mitigación progresiva y revocación/rotación al retirarlo, sin apagar a clientes existentes repentinamente.
