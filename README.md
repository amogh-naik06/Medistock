# MediStock – Medicine Inventory and Expiry Management System

A full-stack pharmacy management platform built with **React.js + Vite + Tailwind CSS**, **Node.js + Express.js**, and **MySQL / TiDB Cloud Serverless (`mysql2/promise`)**, designed for **Vercel** deployment.

## Architecture Overview

- **Frontend (`frontend/`)**: React + Vite + Tailwind CSS SPA served statically from `frontend/dist`.
- **Serverless API (`api/index.js` → `backend/server.js`)**: Express MVC REST API running as a Vercel Serverless Function on `/api/*`.
- **Database (`database/schema.sql`)**: 13-table relational schema compatible with **TiDB Cloud Serverless** (TLS/SSL `minVersion: TLSv1.2`) and local MySQL 8.x.
- **Scheduled Automation (`/api/expiry/cron`)**: Vercel Cron daily job (`30 2 * * *` UTC = 8:00 AM IST) protected by `CRON_SECRET`, running deduplicated expiry & low-stock alerts plus optional Nodemailer email digests.

---

## 1. TiDB Cloud Serverless Setup

1. Create a free **TiDB Cloud Serverless** cluster at https://tidbcloud.com.
2. In the cluster dashboard, click **Connect** → choose **Node.js (`mysql2`)**.
3. Copy your connection parameters:
   - `DB_HOST` (e.g. `gateway01.<region>.prod.aws.tidbcloud.com`)
   - `DB_PORT=4000`
   - `DB_USER` (e.g. `<prefix>.root`)
   - `DB_PASSWORD` (generated cluster password)
   - `DB_NAME=medistock_db`
   - `DB_SSL=true`
4. Ensure public access / allowed IP addresses on TiDB Cloud permit Vercel serverless connections (TiDB Serverless public endpoint requires TLS, which `backend/config/db.js` enables automatically when `DB_SSL=true`).

---

## 2. Import Schema into TiDB Cloud

1. **Production Schema (Required)**:
   Import `database/schema.sql` using the TiDB Cloud SQL Editor or MySQL CLI:
   ```bash
   mysql --ssl-mode=VERIFY_IDENTITY -h <DB_HOST> -P 4000 -u <DB_USER> -p < database/schema.sql
   ```
   This creates `medistock_db` and all 13 tables (`users`, `categories`, `medicines`, `suppliers`, `batches`, `purchases`, `purchase_items`, `customers`, `sales`, `sale_items`, `stock_movements`, `notifications`, `activity_logs`) safely using `CREATE TABLE IF NOT EXISTS` with zero hardcoded users or sample data.

2. **Optional Sample Inventory Data (Non-Production / Demo Only)**:
   If you want demo medicines, categories, suppliers, and batches (still without any default admin/staff accounts):
   ```bash
   mysql --ssl-mode=VERIFY_IDENTITY -h <DB_HOST> -P 4000 -u <DB_USER> -p medistock_db < database/seed.sql
   ```

---

## 3. Vercel Environment Variables

Configure the following environment variables in **Vercel Project → Settings → Environment Variables**:

### Database (TiDB Cloud)
- `DB_HOST` = `<your-tidb-gateway-host>`
- `DB_PORT` = `4000`
- `DB_USER` = `<your-tidb-user>`
- `DB_PASSWORD` = `<your-tidb-password>`
- `DB_NAME` = `medistock_db`
- `DB_SSL` = `true`
- `DB_CONNECTION_LIMIT` = `2`

### Application & Security
- `NODE_ENV` = `production`
- `CLIENT_URL` = `https://your-app.vercel.app`
- `JWT_SECRET` = `<long-random-secret-at-least-32-chars>`
- `JWT_EXPIRES_IN` = `24h`
- `CRON_SECRET` = `<long-random-secret-for-vercel-cron>`
- `VITE_API_URL` = `/api`

### Email Notifications (Optional – Nodemailer SMTP)
- `SMTP_HOST` = `smtp.gmail.com`
- `SMTP_PORT` = `587`
- `SMTP_SECURE` = `false`
- `SMTP_USER` = `<your-smtp-username>`
- `SMTP_PASS` = `<your-smtp-app-password>`
- `SMTP_FROM` = `"MediStock Alerts <alerts@yourdomain.com>"`
- `ALERT_RECIPIENT_EMAIL` = `<admin-alert-email>`

---

## 4. Deploy to Vercel via GitHub

1. Push this repository to GitHub (`.env` files are excluded via `.gitignore`).
2. Log in to https://vercel.com → **Add New Project** → Import your GitHub repository.
3. Keep the **Root Directory** as `./` (repository root). Vercel automatically reads `vercel.json`:
   - Installs both `backend` and `frontend` dependencies (`installCommand`)
   - Builds the Vite app (`frontend/dist`)
   - Routes `/api/*` to `api/index.js` (Express Serverless Function)
   - Rewrites all React Router paths to `index.html`
   - Schedules the daily expiry cron job at `/api/expiry/cron`
4. Add all environment variables listed above and click **Deploy**.

---

## 5. Daily Expiry Monitoring (`CRON_SECRET` & Vercel Cron)

- `vercel.json` configures a daily Vercel Cron job hitting `GET /api/expiry/cron` at `30 2 * * *` UTC (8:00 AM IST; adjust to `0 8 * * *` if you want 8:00 AM UTC).
- Vercel automatically sends `Authorization: Bearer <CRON_SECRET>` when `CRON_SECRET` is defined in Vercel Environment Variables.
- If using an external scheduler (e.g., cron-job.org or GitHub Actions), send `GET` or `POST` to `https://your-app.vercel.app/api/expiry/cron` with header `Authorization: Bearer <CRON_SECRET>` or `x-cron-secret: <CRON_SECRET>`.
- Logged-in Admins can also trigger checks manually from the **Expiry Monitor** page (`POST /api/expiry/check-now`).

---

## 6. Local Development

### Backend
```bash
cd backend
cp .env.example .env   # Set DB_HOST=127.0.0.1, DB_PORT=3306, DB_SSL=false for local MySQL
npm install
npm run dev
```

### Frontend
```bash
cd frontend
cp .env.example .env   # Set VITE_API_URL=http://localhost:5000/api
npm install
npm run dev
```
