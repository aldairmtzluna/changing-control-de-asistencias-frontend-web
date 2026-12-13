# =============================================================================
# Changing · Frontend web
#
# Construcción:
#   docker build -t changing-web .
#
# Ejecución local:
#   docker run --rm -p 8080:8080 \
#     -e BACKEND_URL=http://host.docker.internal:4000 \
#     -e API_KEY=... \
#     -e API_USER_AGENT=... \
#     changing-web
#
# En Cloud Run las variables BACKEND_URL, API_KEY y API_USER_AGENT se
# configuran en el servicio. No se copia .env dentro de la imagen.
# =============================================================================

# -----------------------------------------------------------------------------
# Etapa 1: compilación de Vite
# -----------------------------------------------------------------------------
FROM node:22-bookworm-slim AS build

WORKDIR /app

ARG VITE_API_URL
ARG VITE_API_KEY
ARG VITE_API_USER_AGENT
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_API_KEY=$VITE_API_KEY
ENV VITE_API_USER_AGENT=$VITE_API_USER_AGENT

COPY package.json package-lock.json ./
# npm 10 de la imagen no acepta el lockfile actual porque omite dos
# dependencias opcionales de wasm. npm install las resuelve dentro del build.
RUN npm install --no-audit --no-fund

COPY . .

# El .env local se excluye con .dockerignore. El frontend queda preparado para
# consumir /api mediante el proxy de nginx; la URL real se recibe en runtime.
RUN npm run build

# -----------------------------------------------------------------------------
# Etapa 2: servidor estático y proxy
# -----------------------------------------------------------------------------
FROM nginxinc/nginx-unprivileged:1.27-alpine

ENV PORT=8080

# Cambiamos a root temporalmente para evitar el error de chmod
USER root
COPY nginx/docker-entrypoint.sh /usr/local/bin/changing-entrypoint.sh
RUN chmod +x /usr/local/bin/changing-entrypoint.sh

# Copiamos la plantilla de Nginx (el script la usará para generar la config final)
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template

# Volvemos al usuario sin privilegios
USER 101

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/changing-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]
