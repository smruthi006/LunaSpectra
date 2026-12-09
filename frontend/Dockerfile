FROM node:20-bookworm-slim AS build

WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
ARG VITE_PUBLIC_APP_URL=
ARG VITE_BUILD_ENV=production
ARG VITE_DIAGNOSTICS=false
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_PUBLIC_APP_URL=$VITE_PUBLIC_APP_URL \
    VITE_BUILD_ENV=$VITE_BUILD_ENV \
    VITE_DIAGNOSTICS=$VITE_DIAGNOSTICS
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/healthz
