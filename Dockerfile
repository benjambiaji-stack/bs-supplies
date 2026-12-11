FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
COPY apps/api/package*.json ./apps/api/
COPY packages/shared/package*.json ./packages/shared/
RUN npm ci --workspace=@bs-supplies/api --workspace=@bs-supplies/shared --include-workspace-root
COPY apps/api ./apps/api
COPY packages/shared ./packages/shared
EXPOSE 4000
# Run migrations, then start the server
CMD ["sh", "-c", "npm run migrate -w apps/api && node apps/api/src/server.js"]
