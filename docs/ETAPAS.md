# Etapas — diciembre de 2026

## Confirmado
- GitHub repositorio con escritura desde ChatGPT.
- Firebase Web App registrada: proyecto ID `vrlablicensemanager`.
- Firebase Authentication email/contraseña habilitado por el titular.
- Primer usuario administrador `vrlab.cys@gmail.com` con custom claim `admin: true` asignado desde Cloud Shell; titular confirmó acceso visual al panel web.
- Frontend v0.2 con diseño referenciado y **datos ficticios**. Ninguna operación de licenciamiento real disponible.

## Sin conexión por ahora
- No hay una integración Firebase administrativa autorizada desde este chat para consultar/modificar su base. Firebase Web SDK está conectado **solo para autenticar el navegador**.
- Cloud Run, API administrativa, Firestore, KMS y API de visores: no implementados ni desplegados.
- No hay licencia real, huellas ni información de organizaciones reales en repositorio.

## Diferencia que debemos mantener visible
El traspaso previo sugería consola admin Cloud Run + IAP. El titular eligió publicación del **frontend en GitHub Pages** y Firebase Authentication. Esto es viable como arquitectura de presentación, pero **NO** garantiza el aislamiento del backend. Las futuras peticiones administrativas necesitarán verificar Firebase ID token y roles del lado servidor; contemplar CORS estricto y defensa CSRF según el mecanismo de credenciales elegido. El frontend jamás debe tener credenciales privilegiadas.

## Restricciones y próximos entregables
- Continuar con proyecto de prueba emulado antes de cualquier cambio Firestore productivo.
- Definir roles admin, operador, soporte, auditor y política de reasignación, revocación, lease version, vencimientos UTC.
- Modelo preliminar: clients, seats, devices, activationInvites y audit; sujeto a inventario del legado.
- CSV: parser local actual NO valida contra registros persistidos, no es un importador seguro definitivo. El servidor realizará validación y reintentos idempotentes.
- No alterar código Unity, recursos reales, IAM, presupuestos, facturación ni despliegues cloud sin revisión y autorización.
