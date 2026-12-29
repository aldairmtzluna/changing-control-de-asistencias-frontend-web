#!/bin/sh
set -eu

: "${BACKEND_URL:?Define BACKEND_URL}"
: "${API_KEY:?Define API_KEY}"
: "${API_USER_AGENT:?Define API_USER_AGENT}"

# 1. Generar config.js
cat > /tmp/changing-config.js <<EOF
window.__CHANGING_CONFIG__ = {
  apiUrl: "${API_URL:-}"
};
EOF

# 2. Reemplazar las variables en la configuración de Nginx (URL y credenciales internas)
export PORT="${PORT:-8080}"
envsubst '${PORT} ${BACKEND_URL} ${API_KEY} ${API_USER_AGENT}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf

# 3. Arrancar Nginx
exec /docker-entrypoint.sh "$@"