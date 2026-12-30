#!/usr/bin/env bash
# Despliegue consciente de Staging; NUNCA proyecto original.
set -euo pipefail

readonly PROJECT='vrlablicensemanager-staging'
if [[ "${VRLAB_STAGING_DEPLOY:-}" != 'YES' ]]; then
  echo 'No desplegado. Para habilitar: VRLAB_STAGING_DEPLOY=YES bash scripts/deploy-staging.sh'
  exit 2
fi
for cmd in gcloud node npm firebase; do
  command -v "$cmd" >/dev/null || { echo "Falta instalar $cmd"; exit 3; }
done
ACTIVE="$(gcloud config get-value project 2>/dev/null)"
if [[ "$ACTIVE" != "$PROJECT" ]]; then
  echo "Proyecto gcloud incorrecto: $ACTIVE. Debe ser exactamente $PROJECT"
  exit 4
fi
node -e "if(Number(process.versions.node.split('.')[0])<24)process.exit(1)" || {
 echo 'Se requiere Node.js >=24 para la CLI Firebase actual';exit 5;
}
if ! grep -Eq 'allow read, write: if false;' backend/firestore.rules; then
 echo 'Abortado: reglas Firestore no están cerradas';exit 6;
fi
echo 'Proyecto verificado. Se desplegarán SOLAMENTE servicios de Staging y reglas deny-all.'
echo 'Generando secretos de laboratorio si no existen...'
tmp="$(mktemp)"
chmod 600 "$tmp"
trap 'rm -f "$tmp"' EXIT
if ! gcloud secrets describe VRLAB_STAGING_HMAC --project="$PROJECT" >/dev/null 2>&1; then
  node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" > "$tmp"
  gcloud secrets create VRLAB_STAGING_HMAC --project="$PROJECT" --replication-policy=automatic --data-file="$tmp"
  : > "$tmp"
else
  echo 'Se conserva el secreto HMAC anterior (sin rotarlo).'
fi
if ! gcloud secrets describe VRLAB_STAGING_LEASE_PKCS8 --project="$PROJECT" >/dev/null 2>&1; then
  node -e "const c=require('node:crypto');process.stdout.write(c.generateKeyPairSync('ed25519').privateKey.export({format:'der',type:'pkcs8'}).toString('base64'))" > "$tmp"
  gcloud secrets create VRLAB_STAGING_LEASE_PKCS8 --project="$PROJECT" --replication-policy=automatic --data-file="$tmp"
  : > "$tmp"
else
  echo 'Se conserva la clave de firma anterior para no invalidar leases.'
fi
npm install --prefix backend/staging-functions --no-audit --no-fund
npm --prefix backend/staging-functions run check
npm --prefix backend/staging-functions test
echo 'Comenzando despliegue seguro en Staging...'
firebase deploy --project "$PROJECT" --config firebase.staging.json --only firestore:rules,functions
echo 'Finalizado. Buscá la URL stagingApi en la salida de Firebase CLI.'
