/**
 * Reglas de laboratorio compartidas para tests.
 * Solo producto simdron-lab y escenas ficticias.
 * Ningún código, fingerprint ni cliente real.
 */
export const LAB_PRODUCT='simdron-lab';
export const LAB_CLIENT='lab-institucion-ficticia';
export const LAB_SCENES=new Set(['basic-workshop','basic-garden','inter-lab','inter-station','advanced-tower']);

export function validInstallationId(value) {
 return typeof value==='string' && /^[a-zA-Z0-9_-]{16,90}$/.test(value);
}
export function validActivationCode(value) {
 return typeof value==='string' && /^\d{8}$/.test(value);
}
export function validateEnrollment(data) {
 if (!data || data.productId!==LAB_PRODUCT) return 'Producto de laboratorio no autorizado';
 if (!validInstallationId(data.installationId)) return 'installationId inválido';
 if (typeof data.appVersion!=='string'||data.appVersion.length>64) return 'appVersion inválida';
 return null;
}
export function validateSeat(seat) {
 return seat?.productId===LAB_PRODUCT &&
        seat.clientId===LAB_CLIENT &&
        seat.state==='available' &&
        Array.isArray(seat.allowedSceneIds) &&
        seat.allowedSceneIds.every(id=>LAB_SCENES.has(id));
}
export function sanitizedRequest(id,doc) {
 return {
  requestId:id,
  productId:doc.productId,
  status:doc.status,
  // No enviar digest, secreto de polling o códigos de canje al listado.
  installationHint:String(doc.installationId||'').slice(0,6)+'…',
  appVersion:doc.appVersion,
  createdAt:doc.createdAt?.toDate?.()?.toISOString?.() ?? null,
  seatId:doc.seatId ?? null
 };
}
export function publicStatus(doc) {
 return {status:doc.status==='active'?'activated':doc.status==='assigned'?'ready':'pending'};
}
