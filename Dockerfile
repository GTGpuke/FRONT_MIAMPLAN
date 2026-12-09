# syntax=docker/dockerfile:1

# ---------- Étape 1 : build du bundle Vite ----------
FROM node:26-slim AS build
WORKDIR /app

# Variables injectées DANS le bundle au moment du build (Vite les fige à la compilation).
# VITE_APP_KEY est fournie par le déploiement via --build-arg (un secret du dépôt).
# VITE_API_URL reste VIDE en production, et c'est voulu : le navigateur appelle /api sur l'origine
# du front, et nginx relaie vers le backend (nginx.conf). Elle ne sert qu'en développement.
ARG VITE_API_URL
ARG VITE_APP_KEY
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_APP_KEY=$VITE_APP_KEY

COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---------- Étape 2 : runtime nginx (non-root, port 8080) ----------
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
# Application à page unique, en-têtes de sécurité, relais de l'API et contrôle de santé.
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Fichiers statiques compilés.
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

# Surveillance interne (busybox wget est présent dans l'image alpine).
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O- http://127.0.0.1:8080/health || exit 1
