/**
 * Regla de transición legacy → licencia firmada (solo diseño/test).
 * Deliberadamente no recibe códigos de 8 dígitos ni huellas de dispositivos.
 * La validación criptográfica, fechas, catálogo y binding ocurre fuera de aquí.
 *
 * Aislamiento: una ausencia de internet NO es una revocación.
 * La revocación explícita, firmada y versionada impide fallback anti-downgrade.
 */
export function chooseMigrationSource({
 legacy={status:'missing'},
 remote={status:'unavailable'},
 migration={committed:false,revoked:false},
}={}){
 if(migration.revoked===true) return {source:'none',action:'block',reason:'confirmed_revocation'};
 if(migration.committed===true){
   if(remote.status==='verified')return {source:'signed',action:'allow',reason:'committed_signed_lease'};
   return {source:'none',action:'recover',reason:'committed_lease_unavailable'};
 }
 if(remote.status==='verified' && remote.entitlementMapped===true && remote.compatibilityChecked===true){
   return {source:'legacy',action:'stage',reason:'backup_then_commit_signed_lease'};
 }
 if(legacy.status==='valid'){
   return {source:'legacy',action:'allow',reason:'preserve_existing_local_entitlement'};
 }
 if(legacy.status==='expired')return {source:'none',action:'renew',reason:'legacy_expired'};
 return {source:'none',action:'activate',reason:'no_valid_local_entitlement'};
}
