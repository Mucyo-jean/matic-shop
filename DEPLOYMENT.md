# Deployment Guide — Matic E-Commerce (PostgreSQL + Render.com)

This guide covers GitHub setup, CI/CD pipeline, Docker containerization, and deployment to **Render.com** with a managed PostgreSQL database.

---

## 1. Push the project to GitHub (meaningful commit history)

```bash
git init
git add .
git commit -m "Initial commit: Matic e-commerce scaffold (backend, frontend, docker)"

# Make incremental commits as you develop:
git add backend/prisma
git commit -m "Add Prisma schema with PostgreSQL models (users, products, orders, etc.)"

git add backend/src
git commit -m "Implement Express API with auth, products, cart, and checkout modules"

git add frontend/src
git commit -m "Add React/Vite frontend with product listing, cart, and checkout flows"

git add docker-compose.yml backend/Dockerfile frontend/Dockerfile
git commit -m "Add Docker setup for multi-container local development"

git add .github/workflows/ci-cd.yml
git commit -m "Add CI/CD pipeline with GitHub Actions for build and deploy"

# Create the repo on GitHub first, then push:
git remote add origin https://github.com/<your-username>/matic-ecommerce.git
git branch -M main
git push -u origin main
```

> **Tip:** Evaluators look for incremental, descriptive commits. Avoid one large "final commit."

---

## 2. Configure GitHub Secrets (for CI/CD)

In your GitHub repo: **Settings → Secrets and variables → Actions → New repository secret**

**Required secrets:**
- `VITE_API_URL` — Public backend API URL (e.g., `https://matic-backend.onrender.com/api/v1`)
- `RENDER_BACKEND_DEPLOY_HOOK` — Webhook URL from Render backend service
- `RENDER_FRONTEND_DEPLOY_HOOK` — Webhook URL from Render frontend service

The CI/CD workflow at `.github/workflows/ci-cd.yml` will:
1. Install dependencies and run tests
2. Build Docker images
3. Push images to GitHub Container Registry (`ghcr.io`)
4. Trigger Render deploys via webhook

---

## 3. Deployment: Render.com (PostgreSQL + Web Services)

### Step 1: Create a PostgreSQL database on Render

1. Go to **Render Dashboard** → **New +** → **PostgreSQL**
2. Fill in:
   - **Name:** `matic-postgres` (or your choice)
   - **Database:** `matic` (will become `matic_<region>`)
   - **User:** `matic_user`
   - **Region:** Same as your services (e.g., `Ohio`)
   - **PostgreSQL Version:** Latest (14+)
3. Click **Create Database**
4. Copy the **Internal Database URL** (starts with `postgres://`). You'll need this below.

### Step 2: Deploy the backend service

1. **Render Dashboard** → **New +** → **Web Service**
2. **Connect your GitHub repo:**
   - GitHub username and repo search
   - Click **Connect** next to your repo
3. **Service settings:**
   - **Name:** `matic-backend`
   - **Environment:** `Docker`
   - **Build Command:** (leave default)
   - **Start Command:** (leave default)
   - **Plan:** Starter (free tier)
   - **Region:** `Ohio` (or your choice)
4. **Environment variables** → Add:
   ```
   DATABASE_URL = <internal PostgreSQL URL from Step 1>
   JWT_SECRET = your_jwt_secret_here
   JWT_REFRESH_SECRET = your_refresh_secret_here
   ADMIN_EMAIL = admin@matic.rw
   ADMIN_PASSWORD = Admin@12345
   FRONTEND_URL = https://<your-frontend-url>.onrender.com
   NODE_ENV = production
   PORT = 4000
   ```
5. Click **Create Web Service**
6. Once deployed, copy the public URL (e.g., `https://matic-backend.onrender.com`)
7. **Settings** → **Deploy Hook** → Copy the webhook URL into GitHub secret `RENDER_BACKEND_DEPLOY_HOOK`

**Run migrations on Render:**
```bash
# SSH into the backend service OR use Render Shell from the Dashboard
npm run prisma:deploy
npm run db:seed  # Load demo data (admin, customers, products)
```

### Step 3: Deploy the frontend service

1. **Render Dashboard** → **New +** → **Web Service**
2. Connect your repo (same as above)
3. **Service settings:**
   - **Name:** `matic-frontend`
   - **Environment:** `Docker`
   - **Plan:** Starter
   - **Region:** Same as backend (`Ohio`)
4. **Environment variables** → Add:
   ```
   VITE_API_URL = https://matic-backend.onrender.com/api/v1
   ```
5. Click **Create Web Service**
6. Copy the public URL (e.g., `https://matic-frontend.onrender.com`)
7. **Settings** → **Deploy Hook** → Copy the webhook URL into GitHub secret `RENDER_FRONTEND_DEPLOY_HOOK`

### Step 4: Update GitHub Secrets

Go to your repo **Settings → Secrets and variables → Actions** and add:
```
VITE_API_URL = https://matic-backend.onrender.com/api/v1
RENDER_BACKEND_DEPLOY_HOOK = <webhook from backend service>
RENDER_FRONTEND_DEPLOY_HOOK = <webhook from frontend service>
```

---

## 4. Local Docker — Build & Run

To verify everything works locally before pushing:

```bash
# Build all images
docker compose build

# Run the stack with PostgreSQL
docker compose up -d

# Verify services are running
docker ps
# Expected: matic_backend (port 4000), matic_frontend (port 8080), matic_postgres

# Check logs
docker compose logs -f backend
docker compose logs -f frontend

# Run database migrations and seed
docker compose exec backend npm run prisma:deploy
docker compose exec backend npm run db:seed

# Test the API
curl http://localhost:4000/
# Should see something like: {"success": true, ...}

# Open frontend
open http://localhost:8080
```

**Take screenshots for evidence:**
1. `docker compose build` output showing successful builds
2. `docker ps` with all containers running
3. Frontend loading in browser at `http://localhost:8080`
4. Backend API responding at `http://localhost:4000/api/v1/products`

---

## 5. Database — PostgreSQL Setup

### Local development
```bash
# Docker Compose includes PostgreSQL service
# Migrations run automatically on `npm run dev`
npm run prisma:migrate
npm run db:seed
```

### Production (Render)
```bash
# Render gives you an internal database URL
# Set as DATABASE_URL in environment variables (Step 2 above)

# After first deploy, run migrations via Render Shell or SSH:
npm run prisma:deploy
npm run db:seed
```

**Database schema includes:**
- `User` — Customers and admins (JWT authentication)
- `Product` — Product catalog with categories, pricing, stock
- `Cart` → `CartItem` — Shopping cart per user
- `Order` → `OrderItem` — Order history with statuses
- `Payment` — Payment records (mobile money, Stripe, cash)
- `ProductView` — Analytics for recommendations

All managed via Prisma migrations in `backend/prisma/migrations/`.

---

## 6. CI/CD — GitHub Actions Workflow

Create `.github/workflows/ci-cd.yml`:

```yaml
name: CI/CD Pipeline

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

env:
  REGISTRY: ghcr.io

jobs:
  build-and-test:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_DB: matic_test
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 5432:5432

    steps:
      - uses: actions/checkout@v4
      
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      # Backend: test and build
      - name: Backend - Install dependencies
        working-directory: backend
        run: npm ci

      - name: Backend - Run migrations
        working-directory: backend
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/matic_test
        run: npm run prisma:migrate -- --skip-generate

      - name: Backend - Build
        working-directory: backend
        run: npm run build

      - name: Backend - Run tests
        working-directory: backend
        run: npm test

      # Frontend: test and build
      - name: Frontend - Install dependencies
        working-directory: frontend
        run: npm ci

      - name: Frontend - Build
        working-directory: frontend
        run: npm run build

      # Docker builds and push to GHCR (on main only)
      - name: Set up Docker Buildx
        if: github.ref == 'refs/heads/main'
        uses: docker/setup-buildx-action@v3

      - name: Login to Container Registry
        if: github.ref == 'refs/heads/main'
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Build and push backend image
        if: github.ref == 'refs/heads/main'
        uses: docker/build-push-action@v5
        with:
          context: backend
          push: true
          tags: ${{ env.REGISTRY }}/${{ github.repository }}-backend:${{ github.sha }}

      - name: Build and push frontend image
        if: github.ref == 'refs/heads/main'
        uses: docker/build-push-action@v5
        with:
          context: frontend
          push: true
          tags: ${{ env.REGISTRY }}/${{ github.repository }}-frontend:${{ github.sha }}

      # Trigger Render deploys
      - name: Deploy backend to Render
        if: github.ref == 'refs/heads/main'
        run: |
          curl --request POST \
            --url "${{ secrets.RENDER_BACKEND_DEPLOY_HOOK }}" \
            --header 'content-type: application/json'

      - name: Deploy frontend to Render
        if: github.ref == 'refs/heads/main'
        run: |
          curl --request POST \
            --url "${{ secrets.RENDER_FRONTEND_DEPLOY_HOOK }}" \
            --header 'content-type: application/json'
```

---

## 7. Dockerfiles

### backend/Dockerfile

```dockerfile
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

ENV NODE_ENV=production
EXPOSE 4000

CMD ["npm", "start"]
```

### frontend/Dockerfile

```dockerfile
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
```

### frontend/nginx.conf

```nginx
events { worker_connections 256; }

http {
  server {
    listen 8080;
    root /usr/share/nginx/html;
    index index.html;

    location / {
      try_files $uri /index.html;
    }

    location /api/v1 {
      proxy_pass $VITE_API_URL;
      proxy_set_header Host $host;
      proxy_set_header X-Real-IP $remote_addr;
    }
  }
}
```

---

## 8. Docker Compose (local development)

Create `docker-compose.yml`:

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: matic_user
      POSTGRES_PASSWORD: matic_pass
      POSTGRES_DB: matic
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  backend:
    build:
      context: ./backend
    ports:
      - "4000:4000"
    environment:
      DATABASE_URL: postgresql://matic_user:matic_pass@postgres:5432/matic
      JWT_SECRET: dev_secret
      JWT_REFRESH_SECRET: dev_refresh_secret
      ADMIN_EMAIL: admin@matic.rw
      ADMIN_PASSWORD: Admin@12345
      FRONTEND_URL: http://localhost:8080
      NODE_ENV: development
    depends_on:
      postgres:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:4000/"]
      interval: 10s
      timeout: 5s
      retries: 5

  frontend:
    build:
      context: ./frontend
    ports:
      - "8080:8080"
    environment:
      VITE_API_URL: http://localhost:4000/api/v1
    depends_on:
      - backend

volumes:
  postgres_data:
```

---

## 9. Deployment Checklist

- [ ] GitHub repo created and `main` branch has commits
- [ ] GitHub Secrets configured: `VITE_API_URL`, `RENDER_BACKEND_DEPLOY_HOOK`, `RENDER_FRONTEND_DEPLOY_HOOK`
- [ ] Render PostgreSQL database created and URL copied
- [ ] Render backend service created with environment variables
- [ ] Render frontend service created with `VITE_API_URL`
- [ ] `.github/workflows/ci-cd.yml` created and committed
- [ ] `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml` created and committed
- [ ] Local `docker compose up` works end-to-end
- [ ] Migrations run on Render: `npm run prisma:deploy && npm run db:seed`
- [ ] Frontend loads at `https://matic-frontend.onrender.com`
- [ ] Backend API responds at `https://matic-backend.onrender.com/api/v1`
- [ ] Demo accounts work: `admin@matic.rw` / `Admin@12345`
