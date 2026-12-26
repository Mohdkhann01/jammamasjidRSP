FROM node:24-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --include=dev
COPY frontend/ ./
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app/backend
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5000
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/src ./src
COPY backend/scripts ./scripts
COPY backend/assets ./assets
COPY --from=frontend-build /app/frontend/dist /app/frontend/dist
USER node
EXPOSE 5000
CMD ["node","src/server.js"]
