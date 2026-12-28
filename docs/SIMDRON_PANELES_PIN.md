# SimDron: paneles por permisos y activación numérica — v0.5

## Especificación informada

SimDron presenta seis paneles/tipos de escena. El desarrollador recuerda **Basic**, **Intermediate**, **Advanced**, **General** y **Multidomain**; el sexto nombre está pendiente de confirmar. Cada panel incluye escenas individuales. El catálogo debe admitir expansión a más paneles y más escenas sin código fijo.

**Regla de visibilidad:** si una licencia asignada al visor habilita una o más escenas de Basic y una o más de Intermediate, el menú del visor muestra **solamente Basic e Intermediate**. Dentro de esos paneles muestra **solamente las escenas autorizadas**; las restantes se ocultan y no pueden ejecutarse. Paneles sin escenas autorizadas no aparecen. Se interpreta que la frase del usuario «pero si escenas que no compró» se refiere a **no mostrar ni permitir escenas no compradas**, por coherencia con el resto de la explicación; confirmar al inventariar escenas reales.

## Diferencia entre presentación y seguridad
1. El backend recibe una licencia asignada a producto y visor con permisos por `sceneIds` explícitos.
2. Emite un lease firmado asimétricamente con una lista **materializada** de IDs de escenas permitidas, productId, deviceId, revisión, fechas y versión de lease.
3. Unity valida la firma y fechas, construye paneles visibles solamente desde el catálogo de escenas y la lista firmada.
4. Unity debe también rechazar aperturas por atajos o llamadas directas, no limitarse a esconder botones.
5. Si un panel contiene escenas que no se compraron, esas escenas quedan ocultas/inaccesibles. Una licencia de SimDron no sirve para SiPRE.
6. Si el visor no tiene escenas autorizadas, no muestra paneles licenciados.

La UI de GitHub Pages contiene un **simulador visual con escenas inventadas y casillas locales**. No emite autorización, no modifica datos y no puede hacerse valer desde Unity. El sexto panel queda marcado como borrador sin contenido real.

## Código numérico de 8 dígitos — requisito de UX
Se conserva un **teclado numérico** y un código de exactamente ocho dígitos, con ceros iniciales válidos; siempre tratarlo como `string`, nunca `number`. La vista web actual solo comprueba el formato, sin consultar ninguna base de datos.

### Seguridad de un PIN corto
Ocho dígitos decimales dan 100 millones de combinaciones (`00000000` a `99999999`), menos entropía que una invitación criptográficamente aleatoria. Por eso no debe aceptarse como autenticación administrativa, prueba de propiedad ni lease offline. Propuesta:
- El servidor genera códigos de activación **aleatorios y uniformes**; almacena solo el **verificador derivado** (p. ej., HMAC con clave de servidor y tokenización apropiada), nunca el PIN en claro; el backend responde genéricamente ante fallas.
- El PIN es un **canje de un solo uso y vida corta** o, si la compatibilidad legacy exige otra semántica, definirla expresamente antes de cambiar Unity.
- Límites de intentos y velocidad por origen/visor/operación, vigilancia de abuso, controles contra enumeración, expiración y transacciones atómicas contra doble canje.
- Vincular el canje a un puesto específico y a un visor mediante prueba de posesión de clave privada, nunca solo por fingerprint.
- Tras activación, entregar un lease firmado; el visor lo verifica offline, respetando vencimiento y revocación diferida.
- Si el PIN legacy tiene uso distinto, no asumir un cambio silencioso: establecer estrategia de migración y una única actualización coordinada de los clientes Unity.

El documento de traspaso SIPRE describe `ZoneAccessController`, el código actual, vencimientos y permisos de UI, junto a un sistema propuesto de invitaciones de un uso. No se ha inspeccionado el checkout Unity; por tanto, no se modifican sus scripts.

## Pendiente
- Nombre e IDs reales del sexto panel y las escenas de cada panel.
- Definir si el PIN de ocho dígitos es **permanente por visor**, **renovable** o **solo activación** en los builds actuales; requiere compatibilidad.
- Mapear identificadores estables con Unity y catálogo de modelos de drones.
- Contrato de API y pruebas en Firebase Emulator antes de migrar licencias reales.
