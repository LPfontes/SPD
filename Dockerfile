# Stage 1: Build do Frontend React + Vite
FROM node:22-slim AS frontend-builder
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# Stage 2: Runtime do Backend Node.js + Frontend Estático
FROM node:22-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY backend/package*.json ./backend/
RUN npm --prefix backend ci --omit=dev

COPY backend/ ./backend/
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

RUN mkdir -p /app/backend/uploads

EXPOSE 3000

CMD ["node", "backend/src/server.js"]
