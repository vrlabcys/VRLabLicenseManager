# Producción: secuencia de incorporación sin perder licencias legacy

## Proyectos separados

| Proyecto | Identificador | Estado previsto |
|---|---|---|
| Laboratorio conectado | `vrlablicensemanager-staging` | Cuatro puestos ficticios, API funcional y datos de ensayo |
| Productivo existente | `vrlablicensemanager` | Authentication y consola administrativa actuales; preservar licencias locales |

El proyecto de **producción no se puede tratar como una copia de Staging**: la API de ensayo tiene escenas inventadas, cuatro puestos fijos y autenticación de navegador en lugar de prueba de posesión desde Android. Activarla para visores reales permitiría autorizaciones incorrectas.

## Fase P0: bootstrap seguro (preparado en GitHub)

- `firebase.production.json`: configura SOLO Cloud Functions con `backend/production-functions`, código base `production`. No publica reglas Firestore ni intenta reemplazar bases o usuarios.
- `productionApi`: endpoint **GET** `/v1/production/health` autenticado mediante claim `admin:true` de Firebase Auth productivo. Responde `SAFE_BOOTSTRAP_READ_ONLY`. No tiene funciones de alta, activación, revocación, migración ni acceso a Firestore.
- `scripts/deploy-production-bootstrap.sh`: solo se ejecuta en `vrlablicensemanager` con `VRLAB_PRODUCTION_BOOTSTRAP=YES_READ_ONLY`; verifica configuración y corre pruebas.
- Este despliegue **no se ha ejecutado desde ChatGPT**. No existe conexión administrativa directa con Google Cloud.
- Cloud Functions requiere facturación activada en **ese proyecto productivo**. Blaze en Staging no equivale a Blaze en producción. Confirmar plan y alertas antes de publicar.

## Fase P1: catálogo y autorización real — pendiente

Definir documentos definitivos antes de escribirlos:
- `products/{productId}`: aplicaciones reales, IDs/versiones y modelos de licencia.
- `clients/{clientId}`: organizaciones.
- `entitlements/{entitlementId}`: derechos comerciales, vigencia y conjunto de permisos **estables**.
- `seats/{seatId}`: reserva/activación y trazabilidad; no inferir automáticamente puestos desde líneas TXT.
- `devices/{deviceId}`: clave pública del dispositivo, producto, instalación y asociación.
- `enrollmentRequests/{requestId}`: alta pendiente, aprobación y prueba de posesión.
- `audit/{eventId}`: operaciones administrativas inmutables.

El navegador administrativo no debe escribir derechos directamente en Firestore: usar endpoints con rol, validación transaccional y auditoría. Mantener reglas deny-all **solo si** se confirma que no afectan a otros clientes/servicios existentes del proyecto productivo; NO aplicar automáticamente.

## Fase P2: identificación Quest — pendiente

Desde Unity/Quest generar claves asimétricas por instalación usando Android Keystore (cuando esté disponible según arquitectura de plugin), registrar clave pública y probar posesión mediante desafío firmado. Nunca confiar únicamente en un identificador de navegador o Android ID. El servidor autentica y limita intentos; el visor verifica leases Ed25519 con clave pública anclada en APK. Evaluar pérdida de acceso, reinstalación y actualización de APK.

## Fase P3: migración gradual de SimDron y SiPRE — pendiente

Seguir `docs/PLAN_MIGRACION_LEGACY_SIMDRON.md`: preservar completamente `licenses.txt`, `PlayerPrefs`, fecha inclusive local y máscara de categorías. No cargar códigos o huellas existentes en GitHub ni Staging. No convertir las 107 filas legacy a 107 puestos sin inventario comercial. Un lector doble debe seguir honrando licencias antiguas vigentes incluso sin internet durante la transición y evitar desactivar permisos por errores de red.

## Fase P4: despliegue gradual — pendiente

Habilitar primero un pequeño conjunto autorizado de visores reales; auditar asignación y revocación, compatibilidad APK, renovación y recuperación. Solo después activar flujo de licencias productivas. Incorporar alertas de costos, cuotas y recuperación de servicio.

## Ejecutar solamente el bootstrap P0

**Requisitos:** proyecto original en Blaze, autorización para crear Functions y costos, Node 24, permisos de despliegue, y proyecto Google Cloud activo **`vrlablicensemanager`**.

```bash
cd ~/VRLabLicenseManager
git pull --ff-only origin main
nvm install 24
nvm use 24
gcloud config set project vrlablicensemanager
gcloud config get-value project
VRLAB_PRODUCTION_BOOTSTRAP=YES_READ_ONLY bash scripts/deploy-production-bootstrap.sh
```

**No ejecutar** `scripts/deploy-staging.sh` para producción, ni cambiar sus identificadores, ni ejecutar `firebase deploy` sin especificar configuración y codebase. Si el proyecto no tiene Blaze, no ejecutar P0 hasta decidir sobre costos. Es seguro dejar producción sin desplegar y continuar con la versión actual.

**Resultado de P0:** solo servicio de diagnóstico read-only. No es una migración completada ni un sistema comercial listo para emitir licencias.
