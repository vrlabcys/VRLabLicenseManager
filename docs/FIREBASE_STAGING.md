# Despliegue a Firebase real — plan de habilitación controlada

Estado: **NO DESPLEGADO**. Proyecto existente `vrlablicensemanager` tiene Authentication configurado y login GitHub Pages funcional. El backend actual opera exclusivamente con `demo-vrlab-license-lab` en emuladores y responde 503 fuera de ese ambiente.

## Decisión de arquitectura

La infraestructura real debe existir para que celulares, PC y Meta Quest se comuniquen a través de Internet. **Pero no se debe desplegar el prototipo emulado directamente al proyecto productivo.** Antes se requiere un ambiente de **staging independiente**, por ejemplo `vrlablicensemanager-staging`, separado en IAM, Firestore, secretos y facturación.

## Requisitos de staging

1. Crear proyecto Firebase nuevo y vincular el plan/billing necesario para Functions o Cloud Run.
2. Habilitar Firestore, Authentication, Functions/Cloud Run y APIs relacionadas; usar permisos mínimos.
3. Configurar reglas Firestore deny-all para clientes; acceso a los datos solo desde API autorizada.
4. Gestionar claves Ed25519 de emisión de licencias usando Secret Manager o KMS cuando el servicio lo permita, nunca GitHub Pages ni app Unity.
5. Implantar autenticación de administrador por Firebase ID token + custom claims, control de operaciones, auditoría, validación de permisos y cupos.
6. Asegurar endpoints públicos de registro con límites de tasa/abuso, cuotas, monitoreo, idempotencia, token de seguimiento y vinculación autenticada a dispositivo.
7. Usar dominios de staging para CORS; evitar exponer funciones desde hostnames desconocidos, aunque CORS no es control de autenticación.
8. Validar revocación, renovación y reemisión de leases, compensación y transacciones, condiciones de carrera, rotación de claves y clock skew.
9. Validar periodos offline, huellas e identidad del dispositivo sin perder permisos en builds bridge Unity.
10. Pasar escenarios de prueba PC/móvil antes de conectar clientes reales o importar TXT.

## Estado actual de firma

El archivo `backend/functions/lease-signing.js` implementa la firma y verificación Ed25519 de un token de laboratorio y el emulador genera una clave efímera por ejecución CI. No es todavía un protocolo congelado para Unity ni equivalente a un lease de producción. Requerirá un esquema versionado, `kid` con rotación, verificación en Quest, almacenamiento de clave pública, y documentación criptográfica revisada.

## Qué no puede hacerse desde este chat todavía

- No está conectado un complemento Firebase o Google Cloud con permisos para gestionar este proyecto.
- No se puede verificar directamente la configuración vigente de Firestore, Functions, IAM o billing.
- No se han creado colecciones reales, secretos ni APIs desplegadas.
- El nombre visible Firebase y el ID de proyecto son conceptos distintos; el ID de proyecto confirmado por configuración web existente es `vrlablicensemanager`.

## Acción recomendada

Preparar un proyecto staging separado en Firebase Console y conceder el mínimo acceso operativo al flujo de despliegue acordado, sin compartir archivos de service account ni tokens en el chat. En paralelo, seguir endureciendo el backend en GitHub Actions. La promoción a producción deberá ser explícita y con rollback.
