#!/bin/sh
set -eu

: "${BACKEND_URL:?Define BACKEND_URL}"
: "${API_KEY:?Define API_KEY}"
: "${API_USER_AGENT:?Define API_USER_AGENT}"

# Generar config.js para el frontend
cat > /tmp/changing-config.js <<EOF
window.__CHANGING_CONFIG__ = {
  apiUrl: "${API_URL:-}",
  apiKey: "${API_KEY}",
  apiUserAgent: "${API_USER_AGENT}"
};
EOF

# Sustituir variables en la configuración de Nginx (Puerto y Backend)
export PORT="${PORT:-8080}"
envsubst '${PORT} ${BACKEND_URL}' < /etc/nginx/conf.d/default.conf > /etc/nginx/conf.d/default.conf.tmp
mv /etc/nginx/conf.d/default.conf.tmp /etc/nginx/conf.d/default.conf

# Arrancar Nginx
exec /docker-entrypoint.sh "$@"
