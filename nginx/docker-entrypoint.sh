#!/bin/sh
set -eu

: "${BACKEND_URL:?Define BACKEND_URL}"
: "${API_KEY:?Define API_KEY}"
: "${API_USER_AGENT:?Define API_USER_AGENT}"

# 1. Generar config.js
cat > /tmp/changing-config.js <<EOF
window.__CHANGING_CONFIG__ = {
  apiUrl: "${API_URL:-}",
  apiKey: "${API_KEY}",
  apiUserAgent: "${API_USER_AGENT}"
};
EOF

# 2. Reemplazar las variables en la configuración de Nginx (PORT y BACKEND_URL)
export PORT="${PORT:-8080}"
envsubst '${PORT} ${BACKEND_URL}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf

# 3. Arrancar Nginx
exec /docker-entrypoint.sh "$@"