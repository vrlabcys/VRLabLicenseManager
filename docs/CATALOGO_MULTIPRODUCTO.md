# Catálogo multiaplicación — VRLabLicenseManager v0.4

## Aplicaciones identificadas por el desarrollador
- SimDron
- SiPRE
- Asiste
- SafeVR
- PracticoVR

Cada producto es un espacio de licenciamiento **aislado**. Debe contar con su propio catálogo de tipos de escenas, escenas, modelos/recursos y definiciones de licencias.

## Árbol lógico

```text
VRLab
├── SimDron
│   ├── Tipos de escenas (seis grupos actuales informados; nombres pendientes)
│   │   └── Escenas individuales (cantidad variable)
│   ├── Modelos de drones (inventario pendiente)
│   └── Tipos de licencias / revisiones / asignaciones
├── SiPRE
├── Asiste
├── SafeVR
└── PracticoVR
```

**Alcance numérico:** la expresión «pueden expandirse a 9 actualmente» requiere confirmar si se refiere a tipos de escena o cantidad de escenas por grupo. No se ha impuesto un máximo de 9 en código. Sí están reflejados seis grupos provisionales en SimDron, sin atribuirles nombres reales.

## Entidades propuestas
- `products/{productId}`: metadatos y versión del catálogo.
- `products/{productId}/sceneGroups/{groupId}`: tipo de escena.
- `products/{productId}/scenes/{sceneId}`: escena, referencia al grupo, `unitySceneKey`, estado y versión.
- `products/{productId}/resources/{resourceId}`: recursos licenciables (p.ej., modelos de drones para SimDron), `kind` y estado.
- `products/{productId}/licenseTypes/{licenseTypeId}/revisions/{revision}`: definiciones inmutables de concesiones y exclusiones.
- `seats/{seatId}`: licencia asignada a cliente/dispositivo, `productId`, tipo y revisión, vigencia y lease version.

## Reglas
1. Siempre verificar el `productId` de la definición y del recurso.
2. Las licencias de un producto nunca deben conceder permisos sobre otro.
3. Los permisos explícitos pueden habilitar grupos o escenas específicas y, en SimDron, modelos de drones individuales.
4. `deny` prevalece sobre `allow`; ausencia de permiso implica denegación.
5. El visor valida un **lease firmado** calculado por backend; ninguna definición del frontend público habilita recursos reales.
6. Las nuevas escenas/modelos no obtienen acceso automáticamente sin política de aprobación/versionado (preferencia inicial: materializar IDs permitidos al firmar).
7. Los seis grupos actuales de SimDron son **marcadores de inventario** y no identificadores operativos.

## Estado implementado
- UI de Aplicaciones con cinco productos, estructura y vista de grupos para SimDron.
- Módulo de validación conceptual `product-catalog.js` con comprobaciones de aislamiento y permisos.
- Tests automáticos Node; sin Firebase/Unity real.
- La antigua pantalla «Tipos de licencia» conserva ejemplos *genéricos* de entrenamiento/simulación/evaluación **NO vinculados a SimDron** hasta migrar el selector de productos y completar inventarios.

## Próximo paso
Recopilar IDs y nombres reales de los seis tipos, escena por escena y modelos de drones. Integrar selector por producto en la pantalla de definiciones. Implementar persistencia y API de backend en emulador con revisión y validación antes de producción.
