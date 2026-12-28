# Arquitectura inicial — VRLabLicenseManager
Estado: propuesta sin despliegue ni conexión productiva.

## Decisiones
- Repositorio GitHub: código público, nunca credenciales ni datos identificables de licencias.
- La URL estática del frontend (GitHub Pages si se activa) es pública; el login no protege el código HTML/JS.
- Firebase Authentication: inicio de sesión por correo y contraseña, sin registro público. El frontend solo verifica el claim `admin` a efectos de UI.
- API administrativa futura: servicio protegido, verificación de ID tokens y roles del lado servidor en CADA operación. Nunca permitir escrituras administrativas por el solo hecho de que el navegador muestre un panel.
- Firestore: denegación por defecto al SDK de cliente y acceso de servicios backend con privilegio mínimo.
- Activación de Quest: endpoints separados de la API de administración, prueba de posesión de dispositivo y lease firmado asimétricamente para operación offline.
- Auditoría de altas, renovaciones, reasignaciones y revocaciones sin exponer fingerprints completos.
- Modelo preliminar, sujeto a inspección: clients, seats, devices, activationInvites, audit.

## Limitaciones
No hay todavía usuarios, claims, servicios backend ni datos vinculados. No activar GitHub Pages para operar con licencias reales antes de implementar autenticación y API seguras.
No se ha verificado la existencia del proyecto Firebase llamado VRLabLicenseManager desde esta conversación.

## Traspaso
La base de diseño es SIPRE_Traspaso.zip, proporcionado por el usuario. No subir ese archivo íntegro al repositorio público.
