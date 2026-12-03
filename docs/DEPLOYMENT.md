# Deployment

Target: Windows Server or any Node 22 / PostgreSQL 16+ host.

## 1. PostgreSQL

CREATE DATABASE bs_supplies_prod;
CREATE ROLE bs_app LOGIN PASSWORD '<strong>';
GRANT CONNECT ON DATABASE bs_supplies_prod TO bs_app;
-- as superuser inside the db:
GRANT USAGE ON SCHEMA public TO bs_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO bs_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO bs_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO bs_app;

## 2. Application

git clone <repo> E:\bs-supplies
cd E:\bs-supplies
npm ci
Copy-Item .env.example apps\api\.env
# fill every CHANGE_ME

## 3. Migrations

npm run migrate:up

## 4. Build web

npm run build --workspace=@bs-supplies/web
# output apps/web/dist — serve statically, proxy /api/* to :4000

## 5. Run API

cd apps\api
node src/server.js
# Windows service: NSSM. Linux: systemd.

## 6. Backups

schtasks /Create /SC DAILY /TN bs-supplies-backup ^
  /TR "powershell -File E:\bs-supplies\scripts\backup-db.ps1" /ST 02:00

Restore: scripts\restore-db.ps1 -File database\backups\<name>.dump

## 7. Smoke test

curl http://localhost:4000/api/v1/health
POST /api/v1/auth/login with admin -> 200 + token
GET /api/v1/products with token -> 200
Web /login -> /dashboard tiles render
