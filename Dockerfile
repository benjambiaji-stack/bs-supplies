FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
COPY apps/api/package*.json ./apps/api/
COPY apps/web/package*.json ./apps/web/
COPY packages/shared/package*.json ./packages/shared/
RUN npm ci --workspace=@bs-supplies/api --workspace=@bs-supplies/web --workspace=@bs-supplies/shared --include-workspace-root
COPY apps/api ./apps/api
COPY apps/web ./apps/web
COPY packages/shared ./packages/shared
# Build the React app. VITE_API_BASE_URL is empty by default → frontend calls
# /api/v1 on the same origin → cookie is first-party.
RUN npm run build --workspace=@bs-supplies/web
EXPOSE 4000
CMD ["sh", "-c", "npm run migrate -w apps/api && node apps/api/src/server.js"]
