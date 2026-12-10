#!/bin/sh
set -eu

: "${BACKEND_URL:?Define BACKEND_URL, por ejemplo https://changing-backend-xxxx.run.app}"
: "${API_KEY:?Define API_KEY}"
: "${API_USER_AGENT:?Define API_USER_AGENT}"

# La configuración se sirve como /config.js. Así la API key no se incrusta
# durante el build y puede cambiarse sin reconstruir la imagen.
cat > /tmp/changing-config.js <<EOF
window.__CHANGING_CONFIG__ = {
  apiUrl: "${API_URL:-}",
  apiKey: "${API_KEY}",
  apiUserAgent: "${API_USER_AGENT}"
};
EOF

exec /docker-entrypoint.sh "$@"
