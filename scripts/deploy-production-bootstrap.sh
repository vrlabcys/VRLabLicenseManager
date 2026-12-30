#!/usr/bin/env bash
# VRLab — bootstrap productivo de solo lectura.
# No habilita licencias ni importa tablas legacy.
set -euo pipefail
readonly PROJECT='vrlablicensemanager'
if [[ "${VRLAB_PRODUCTION_BOOTSTRAP:-}" != 'YES_READ_ONLY' ]];then
 echo 'No desplegado. Requiere VRLAB_PRODUCTION_BOOTSTRAP=YES_READ_ONLY';exit 2
fi
for cmd in gcloud firebase node npm;do
 command -v "$cmd" >/dev/null||{ echo "Falta $cmd";exit 3; }
done
ACTIVE="$(gcloud config get-value project 2>/dev/null)"
if [[ "$ACTIVE" != "$PROJECT" ]];then
 echo "Cancelado: el proyecto activo es $ACTIVE, no $PROJECT";exit 4
fi
node -e "if(Number(process.versions.node.split('.')[0])<24)process.exit(1)"||{
 echo 'Necesitás Node.js 24+';exit 5;
}
node -e "const f=require('./firebase.production.json');if(f.firestore||f.functions.length!==1||f.functions[0].codebase!=='production')process.exit(1)"||{
 echo 'Configuración de producción insegura';exit 6;
}
if grep -Eq 'getFirestore|stagingApi|issuePin|signStagingLease' backend/production-functions/index.js;then
 echo 'El backend productivo contiene operaciones no autorizadas';exit 7
fi
npm install --prefix backend/production-functions --no-audit --no-fund
npm --prefix backend/production-functions run check
npm --prefix backend/production-functions test
echo "Iniciando solo bootstrap read-only en $PROJECT."
firebase deploy --project "$PROJECT" --config firebase.production.json --only functions:production
echo 'Bootstrap terminado. No se modificó Firestore, Authentication, ni las licencias legacy.'
