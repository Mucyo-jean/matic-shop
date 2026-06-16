# Render.com Deployment Quick Reference

## TL;DR — 5-Minute Setup

1. **Create PostgreSQL database:**
   ```
   Render Dashboard → New → PostgreSQL
   Copy Internal Database URL
   ```

2. **Deploy backend:**
   ```
   Render → New Web Service → GitHub repo
   Root: backend, Environment: Docker
   DATABASE_URL=<from step 1>
   JWT_SECRET=<strong_random_string>
   JWT_REFRESH_SECRET=<strong_random_string>
   ADMIN_EMAIL=admin@matic.rw
   ADMIN_PASSWORD=Admin@12345
   FRONTEND_URL=https://matic-frontend.onrender.com
   NODE_ENV=production
   PORT=4000
   ```
   Copy Deploy Hook → Add to GitHub secret `RENDER_BACKEND_DEPLOY_HOOK`

3. **Deploy frontend:**
   ```
   Render → New Web Service → GitHub repo
   Root: frontend, Environment: Docker
   VITE_API_URL=https://matic-backend.onrender.com/api/v1
   ```
   Copy Deploy Hook → Add to GitHub secret `RENDER_FRONTEND_DEPLOY_HOOK`

4. **Add to GitHub Secrets:**
   ```
   VITE_API_URL=https://matic-backend.onrender.com/api/v1
   RENDER_BACKEND_DEPLOY_HOOK=<from step 2>
   RENDER_FRONTEND_DEPLOY_HOOK=<from step 3>
   ```

5. **Run migrations on deployed backend:**
   - Use Render Dashboard "Shell" tab in backend service
   ```bash
   npm run prisma:deploy
   npm run db:seed
   ```

Done! Frontend at `https://matic-frontend.onrender.com`, API at `https://matic-backend.onrender.com/api/v1`

---

## Database Connection

**Internal URL (services talk to each other):**
```
postgres://user:password@internal-host:5432/matic
```

**External URL (from local dev):**
```
postgres://user:password@external-host:5432/matic
```

Use **Internal URL** for backend `DATABASE_URL` in Render.

---

## Environment Variables Cheat Sheet

### Backend (production)
```
DATABASE_URL=postgresql://...@...com:5432/matic
JWT_SECRET=<generate_random>
JWT_REFRESH_SECRET=<generate_random>
ADMIN_EMAIL=admin@matic.rw
ADMIN_PASSWORD=Admin@12345
FRONTEND_URL=https://matic-frontend.onrender.com
NODE_ENV=production
PORT=4000
```

### Frontend
```
VITE_API_URL=https://matic-backend.onrender.com/api/v1
```

---

## Troubleshooting

**Backend won't start?**
- Check logs in Render Dashboard
- Ensure PostgreSQL is healthy: `Render → PostgreSQL → Connections`
- Verify `DATABASE_URL` is correct

**Frontend shows 502?**
- Check that backend is running
- Verify `VITE_API_URL` is correct in frontend env vars
- Frontend fetches from backend during build: ensure API is reachable

**Migrations fail?**
- Use Render Shell: `Render → Backend → Shell tab`
- Run: `npm run prisma:deploy`
- Check logs: `npm run prisma:generate` first, then migrate

**Demo account doesn't work?**
- Run seed: `npm run db:seed` from Shell
- Default: `admin@matic.rw` / `Admin@12345`

---

## Cost Estimates (free tier)

- **PostgreSQL:** Free with 0.5 GB storage (upgrade if needed)
- **Backend:** Free tier (~$10/mo if upgraded to standard)
- **Frontend:** Free tier (~$10/mo if upgraded to standard)

Starter plans are free but may sleep after 15 min inactivity. Upgrade to standard for always-on.

---

## After Deployment

- Test login with `admin@matic.rw` / `Admin@12345`
- Browse products at `https://matic-frontend.onrender.com`
- Check API docs at `https://matic-backend.onrender.com/api/v1/docs` (Swagger UI)
- Verify analytics dashboard at `/analytics/dashboard` (admin only)

---

## CI/CD Automatic Deployment

Every push to `main` will:
1. Run tests and build
2. Push images to GitHub Container Registry
3. Trigger Render webhooks
4. Auto-deploy both services

No manual redeploy needed after push!
