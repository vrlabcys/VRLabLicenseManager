/**
 * Modelo puro del ciclo de vida de activación para ensayar la migración del
 * flujo legacy de SiPRE y SimDron. No valida PIN contra un archivo real,
 * no consulta Firebase ni almacena fingerprints.
 *
 * El backend definitivo deberá verificar la asociación con dispositivo y
 * entregar un lease firmado. Este evaluador solo consume un lease ya verificado.
 */
export function evaluateInstalledLicense({
  lease,
  expectedProductId,
  expectedDeviceId,
  nowMs,
  signatureVerified = false,
  minLeaseVersion = 0
} = {}) {
  if (!lease) return { state:'activation_required', reason:'no_stored_license' };
  if (!signatureVerified) return { state:'activation_required', reason:'unverified_license' };
  if (!expectedProductId || lease.productId !== expectedProductId)
    return { state:'activation_required', reason:'product_mismatch' };
  if (!expectedDeviceId || lease.deviceId !== expectedDeviceId)
    return { state:'activation_required', reason:'device_mismatch' };
  if (!Number.isInteger(lease.leaseVersion) || lease.leaseVersion < minLeaseVersion)
    return { state:'activation_required', reason:'stale_license' };
  if (!Number.isFinite(nowMs) || !Number.isFinite(Date.parse(lease.notBefore)) ||
      !Number.isFinite(Date.parse(lease.expiresAt)))
    return { state:'activation_required', reason:'invalid_date' };
  if (nowMs < Date.parse(lease.notBefore))
    return { state:'activation_required', reason:'not_yet_valid' };
  if (nowMs >= Date.parse(lease.expiresAt))
    return { state:'expired', reason:'license_expired' };
  if (!Array.isArray(lease.allowedSceneIds))
    return { state:'activation_required', reason:'invalid_permissions' };
  return { state:'licensed', reason:'stored_license_valid', allowedSceneIds:[...lease.allowedSceneIds] };
}

export function decideActivationScreen({installState,licenseResult}={}){
  // El PIN se solicita solo si no existe una licencia guardada y verificable,
  // si caducó o si el binding de dispositivo no coincide.
  if (installState==='factory_reset' || installState==='fresh_install')
    return {showPin:true,reason:'no_local_license'};
  if (licenseResult?.state==='licensed')
    return {showPin:false,reason:'license_restored_locally'};
  return {showPin:true,reason:licenseResult?.reason??'license_unavailable'};
}
