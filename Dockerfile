# =========================
# Stage 1 — Build
# =========================
FROM node:20-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# deps
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# código
COPY . .

# (Asegura que public/ exista aunque esté vacío)
RUN mkdir -p public

# Tailwind v4 + PostCSS (los archivos ya existen en el repo)
RUN npm install -D tailwindcss @tailwindcss/postcss postcss autoprefixer

# var pública opcional
ARG NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_API_BASE_URL=${NEXT_PUBLIC_API_BASE_URL}

# build
RUN npm run build


# =========================
# Stage 2 — Runtime (prod)
# =========================
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=5173

# instalar solo prod
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

# artefactos
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
# si tienes estilos globales fuera del bundle, cópialos también
COPY --from=build /app/src/styles ./src/styles

EXPOSE 5173
CMD ["npx", "next", "start", "-p", "5173", "-H", "0.0.0.0"]
