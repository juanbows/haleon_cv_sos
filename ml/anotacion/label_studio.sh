#!/usr/bin/env bash
# Label Studio local, en Docker, para anotar las fotos (ver ml/README.md, sección Anotación).
#
#   ml/anotacion/label_studio.sh            inicia (o reanuda) Label Studio en http://localhost:8080
#   ml/anotacion/label_studio.sh detener    lo detiene; las anotaciones quedan en ml/.label-studio/
#
# - Solo escucha en localhost. Las imágenes se sirven de solo lectura desde ml/.salidas/anotacion/imagenes/.
# - La primera vez crea el usuario local y guarda su clave en ml/.label-studio/credenciales.
# - Deja el token de la API en ml/.label-studio/token para ml/anotacion/proyecto.py. Label Studio 1.23 trae
#   desactivados los tokens de API "legacy"; se activan solo en esta instancia local, de un único usuario.
# - ml/.label-studio/ no se versiona: lo que vale se exporta a datos/etiquetas/ con proyecto.py exportar.
set -euo pipefail
cd "$(dirname "$0")/../.."

NOMBRE=riel-label-studio
IMAGEN=heartexlabs/label-studio:1.23.0
PUERTO=8080
BASE=ml/.label-studio
USUARIO=anotador@riel.local

if [ "${1:-}" = "detener" ]; then
  docker stop "$NOMBRE" >/dev/null && echo "Label Studio detenido. Las anotaciones siguen en $BASE/."
  exit 0
fi

mkdir -p "$BASE/datos" ml/.salidas/anotacion/imagenes
if [ ! -f "$BASE/credenciales" ]; then
  clave=$(python3 -c 'import secrets; print(secrets.token_urlsafe(18))')
  printf 'usuario=%s\nclave=%s\n' "$USUARIO" "$clave" > "$BASE/credenciales"
  chmod 600 "$BASE/credenciales"
fi
clave=$(sed -n 's/^clave=//p' "$BASE/credenciales")

if ! docker container inspect "$NOMBRE" >/dev/null 2>&1; then
  # El contenedor corre como el usuario 1001: la carpeta de datos debe ser suya.
  docker run --rm --user 0 --entrypoint chown -v "$PWD/$BASE/datos:/d" "$IMAGEN" -R 1001:0 /d
  docker run -d --name "$NOMBRE" -p "127.0.0.1:$PUERTO:8080" \
    -v "$PWD/$BASE/datos:/label-studio/data" \
    -v "$PWD/ml/.salidas/anotacion/imagenes:/label-studio/files/imagenes:ro" \
    -e LABEL_STUDIO_LOCAL_FILES_SERVING_ENABLED=true \
    -e LABEL_STUDIO_LOCAL_FILES_DOCUMENT_ROOT=/label-studio/files \
    -e LABEL_STUDIO_DISABLE_SIGNUP_WITHOUT_LINK=true \
    -e LABEL_STUDIO_USERNAME="$USUARIO" -e LABEL_STUDIO_PASSWORD="$clave" \
    "$IMAGEN" >/dev/null
else
  docker start "$NOMBRE" >/dev/null
fi

echo -n "Esperando a Label Studio"
for _ in $(seq 1 90); do
  curl -sf "http://localhost:$PUERTO/health" >/dev/null && break
  if [ -z "$(docker ps -q -f name="^$NOMBRE$")" ]; then
    echo; docker logs --tail 20 "$NOMBRE"; exit 1
  fi
  echo -n "."; sleep 2
done
echo

docker exec "$NOMBRE" bash -c 'cd /label-studio/label_studio && python manage.py shell -c "
from organizations.models import Organization
for o in Organization.objects.all():
    if not o.jwt.legacy_api_tokens_enabled:
        o.jwt.legacy_api_tokens_enabled = True
        o.jwt.save()
"' >/dev/null 2>&1
docker exec "$NOMBRE" label-studio user --username "$USUARIO" 2>/dev/null \
  | grep -o "'token': '[a-f0-9]*'" | cut -d"'" -f4 > "$BASE/token"
chmod 600 "$BASE/token"
[ -s "$BASE/token" ] || { echo "No se pudo leer el token de la API"; exit 1; }

echo "Label Studio listo en http://localhost:$PUERTO"
echo "Usuario: $USUARIO · clave en $BASE/credenciales"
