# VRLabLicenseManager

Consola web administrativa para el licenciamiento institucional de **SIPRE** y otros productos VRLab.

## Estado actual — frontend v0.6 (previsualización)

- [Consola web en GitHub Pages](https://vrlabcys.github.io/VRLabLicenseManager/)
- Inicio de sesión por Firebase Authentication (email/contraseña).
- Acceso visual restringido a usuarios con custom claim `admin: true`.
- Panel rediseñado con referencia estética aportada por el titular del proyecto: superficies translúcidas, paneles amplios, acentos metálicos.
- Navegación: Vista general, Licencias, **Tipos de licencia**, Clientes, Dispositivos, Importaciones, Auditoría.
- Catálogo ilustrativo de escenas, categorías y modalidades de licencia: permisos por definición, tabla comparativa, simulador de acceso y precedencia de exclusiones (todo ficticio).
- Catálogo multiaplicación (SimDron, SiPRE, Asiste, SafeVR y PracticoVR). SimDron incluye cinco nombres de paneles informados y uno pendiente.
- Simulador de **paneles visibles solamente si hay escenas autorizadas**, y teclado numérico de **8 dígitos**, ambos sin conexión con licencias reales.
- Búsqueda y filtros sobre **registros ficticios integrados únicamente para previsualizar**.
- Prevalidación local de CSV y descarga de plantilla; **no se importan filas a Firebase ni se emiten licencias**.

## Arquitectura y seguridad

**La página web estática es pública.** No almacenar licencias reales, huellas, contraseñas, claves privadas ni secretos en el repositorio, los archivos JavaScript o el navegador.

El control `admin: true` del navegador **no autoriza operaciones**: todas las futuras acciones reales deberán pasar por una API que verifique los Firebase ID tokens, roles, validación de entradas, revisiones, idempotencia y auditoría. Firestore no debe habilitar acceso directo de escritura desde el cliente web.

Se conserva como objetivo técnico del traspaso SIPRE un **backend administrativo en Cloud Run protegido por identidad y autorización**, y una API de activación separada para visores. El frontend publicado mediante GitHub Pages es una decisión posterior de experiencia visual. No equivale al modelo Cloud Run + IAP del documento inicial; antes de administrar datos productivos hay que definir y probar explícitamente cómo se protege el backend y cómo se autentica el navegador. La primera etapa recomendada sigue siendo **Firebase Emulator Suite con datos ficticios**. No se ha desplegado backend ni modificado Firestore productivo.

## Estructura

- `index.html`, `styles.css`, `app.js`: interfaz.
- `firebase-config.js`: datos **públicos** de configuración Firebase Web; no es una credencial de servicio.
- `docs/PRIMER_ADMIN.md`: bootstrap manual del primer usuario administrador.
- `scripts/grant-admin.mjs`: script de una sola operación de claim administrativo.
- `visor-access.js`: demostración pura de paneles visibles por escena y validación de formato de PIN.
- `docs/SIMDRON_PANELES_PIN.md`: contrato de presentación de paneles y seguridad de PIN.
- `license-definitions.js`: definiciones ficticias y función de evaluación, exclusivamente como referencia pública del frontend.
- `docs/PERMISOS_ESCENAS.md`: modelo propuesto para plantillas y revisiones de derechos por escenas.
- `tests/license-definitions.test.mjs`: pruebas unitarias del resolvedor de demostración.
- `docs/ARQUITECTURA.md`: propuesta de seguridad.
- `docs/ETAPAS.md`: fases y límites de la previsualización.

## Próximo hito técnico

1. Definir contrato y roles de la API administrativa y reglas Firestore deny-all en entorno de emulador.
2. Validar 20 filas ficticias CSV: 17 válidas y 3 inválidas, corregir y reintentar sin duplicados.
3. Pruebas de acceso denegado, concurrencia y auditoría.
4. Integrar dos Quest de prueba **después** de inspeccionar el esquema legacy vigente y con autorización.
5. Aprobar explícitamente cualquier paso de despliegue, facturación, datos reales o edición de scripts Unity.

## Registro automático de dispositivos (v0.6, maqueta)

Se incorporó una bandeja **Solicitudes** con cuatro visores ficticios de SiPRE sin asignación. La vista representa un futuro registro inicial autónomo desde Quest, verificación de institución por pedido/código de solicitud, asignación de puesto y emisión de PIN de 8 dígitos. No hay conexión de registros reales ni se capturan fingerprints todavía. Consulta [diseño de autoenrolamiento](docs/AUTOENROLAMIENTO_VISOR.md).

## Migración de clientes existentes (sin pérdida de activación)

Se analizó localmente el traspaso de fuentes Unity y el TXT de producción proporcionados por el titular. **Los códigos, fingerprints, sal y archivos sensibles NO se subieron a GitHub**. El [plan de migración legacy de SimDron](docs/PLAN_MIGRACION_LEGACY_SIMDRON.md) documenta preservación de PlayerPrefs, indices de 29 zonas, siete familias de drones, fechas inclusivas, paneles y fases de corte. El modelo de decisión aislado para ensayos está en `legacy-migration-policy.js` y tiene pruebas automáticas. No se ha modificado ningún proyecto Unity ni conectado datos productivos a Firebase.

## Backend Firebase — laboratorio de cuatro puestos (29/12/2026)

Se agregó una primera API Firebase Functions V2, Firestore Rules denegando acceso directo y seed de Auth/Firestore **exclusivamente para emuladores locales**. La API se bloquea fuera del emulador y solo acepta producto `simdron-lab`. Permite registro de instalación, estado, bandeja de solicitudes, reserva de cuatro puestos ficticios y canje de PIN de ocho dígitos. **Las activaciones de laboratorio aún no producen licencias firmadas.** Los datos productivos de SiPRE/SimDron permanecen sin tocar.

- [Instrucciones de ejecución, límites y pruebas](backend/README.md)
- [Cliente local del emulador](laboratorio/firebase.html), ejecutable únicamente desde localhost.
- [Código API](backend/functions/index.js)
- [Reglas Firestore](backend/firestore.rules)

**No ejecutar `firebase deploy` con este código**. El proyecto de emulador configurado es `demo-vrlab-license-lab`, distinto del Firebase real `vrlablicensemanager`. La prueba de flujo completo requiere arrancar los emuladores.
