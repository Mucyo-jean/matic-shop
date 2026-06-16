# Copilot Instructions for Matic E-Commerce

This is a full-stack e-commerce platform with a Node.js/Express backend and React/Vite frontend.

## Quick Start

### Backend (Node.js + TypeScript + Express + Prisma)

```bash
# From backend/
npm install
npm run prisma:generate
npm run prisma:migrate
npm run db:seed  # Load demo data
npm run dev      # Start development server on port 4000
npm run build    # TypeScript compilation → dist/
npm test         # Jest smoke tests (tests/ folder)
npm run lint     # ESLint check
```

### Frontend (React + TypeScript + Vite + Tailwind CSS)

```bash
# From frontend/
npm install
npm run dev      # Start dev server on port 5173
npm run build    # Build for production
npm run lint     # ESLint check
```

### Docker (recommended for deployment)

```bash
# From root
docker compose up --build    # Starts Postgres + backend + frontend
docker compose exec api npm run db:seed
```

## Architecture

### Backend Module Structure
Each feature area (auth, products, cart, orders, etc.) in `backend/src/modules/<name>/` follows a **consistent 4-file pattern**:

- **`<name>.routes.ts`** — Express routes + Swagger JSDoc documentation
- **`<name>.controller.ts`** — Request/response handling, delegates to service
- **`<name>.service.ts`** — Business logic, Prisma queries, data transformations
- **`<name>.validation.ts`** — Zod schemas for request validation

**Flow:** HTTP request → Route (validation middleware) → Controller → Service → Prisma → PostgreSQL

### Backend Middleware & Utils
- **`middleware/auth.ts`** — JWT verification, `authenticate()` and `authorize(role)` guards
- **`middleware/validate.ts`** — Zod validation middleware factory
- **`middleware/errorHandler.ts`** — Global error catching and formatting
- **`utils/asyncHandler.ts`** — Wraps route handlers to catch async errors
- **`utils/jwt.ts`** — `signToken()`, `verifyToken()`
- **`utils/password.ts`** — bcryptjs hashing, comparison
- **`utils/ApiError.ts`** — Custom error class with status codes

### Frontend Structure
- **`src/api/`** — Axios client instances for each API domain (auth, products, cart, orders, analytics, recommendations, categories)
- **`src/store/`** — Zustand stores: `authStore` (user, tokens), `cartStore` (items, totals)
- **`src/components/`** — Reusable UI components
- **`src/pages/`** — Page components (Home, Products, Cart, Checkout, Dashboard, etc.)
- **`src/lib/`** — Shared utilities (API base URL, Axios instance)
- **`src/types/`** — Shared TypeScript interfaces for API responses

### Database (Prisma + PostgreSQL)
**Key models:** `User`, `Category`, `Product`, `Cart`, `CartItem`, `Order`, `OrderItem`, `Payment`, `ProductView`

Enums:
- `Role` — `CUSTOMER`, `ADMIN`
- `OrderStatus` — `PENDING`, `PAID`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`
- `PaymentMethod` — `MOBILE_MONEY`, `STRIPE_CARD`, `CASH_ON_DELIVERY`
- `PaymentStatus` — `PENDING`, `SUCCESS`, `FAILED`, `REFUNDED`

## Key Conventions

### Naming
- **Routes:** `/api/v1/<resource>` (kebab-case)
- **Services:** Named exports per function, e.g. `export const listProducts = async (...)`
- **Prisma:** Model names are singular, file references use camelCase (e.g., `prisma.product.findMany()`)
- **Frontend API clients:** One file per domain named after the API endpoint, e.g. `products.ts` for `/products`

### Error Handling
**Backend:** Use `ApiError` class with status code. The global `errorHandler` middleware catches all errors and returns JSON:
```ts
if (!product) throw new ApiError('Product not found', 404);
```

**Response format:**
```json
{ "success": true, "data": {...}, "message": "..." }
{ "success": false, "error": "...", "statusCode": 400 }
```

### Authentication
- JWT tokens in Authorization header: `Bearer <accessToken>`
- `authenticate()` middleware sets `req.user` from token claims
- `authorize(Role.ADMIN)` guards admin-only routes
- Refresh tokens stored in secure httpOnly cookies
- Demo accounts: `admin@matic.rw`/`Admin@12345`, `customer@matic.rw`/`Customer@123`

### Validation
All requests validated with Zod schemas in `*.validation.ts`. Apply via:
```ts
router.post('/...', validate('body', createSchema), controller.create)
```

### State Management (Frontend)
Use Zustand stores:
- `authStore` — `user`, `isAuthenticated`, `login()`, `logout()`, `setTokens()`, `refreshToken()`
- `cartStore` — `items`, `total`, `addItem()`, `removeItem()`, `updateQuantity()`, `checkout()`

### API Client Pattern (Frontend)
```ts
// api/products.ts
const instance = axios.create({ baseURL: `${API_BASE_URL}/products` });
export const getProducts = (params) => instance.get('', { params });
export const getProduct = (id) => instance.get(`/${id}`);
```

### Prisma Usage
- Always use the singleton from `src/lib/prisma.ts`: `import { prisma } from '...lib/prisma'`
- Soft-deletes use `deletedAt` flag; queries filter with `where: { deletedAt: null }`
- Seed file at `prisma/seed.ts` runs on `npm run db:seed` and `docker compose up`

## Testing

**Backend:** Jest + Supertest (HTTP integration tests)
```bash
npm test                    # All tests in tests/
npm test -- auth.test.ts    # Single test file
npm test -- --testNamePattern="should list products"  # Single test
```

**Frontend:** 
- Unit testing: Not yet configured
- **E2E Testing with Playwright:** Recommended for critical user flows (checkout, product search, etc.)
  ```bash
  # From frontend/
  npm install -D @playwright/test
  npx playwright install
  npx playwright codegen http://localhost:5173  # Record tests interactively
  npx playwright test                           # Run all E2E tests
  npx playwright test --ui                      # Run tests in UI mode
  ```
  Create `frontend/playwright.config.ts` and store tests in `frontend/e2e/`.

## CI/CD

GitHub Actions workflow in `.github/workflows/ci.yml` on every push/PR to `main`:
1. Install dependencies
2. Run Prisma migrations (uses test DB container)
3. Build TypeScript
4. Run tests
5. Build Docker images
6. On merge to `main`, deploy via deploy hook (Render, Railway, etc.)

**Deploy Secrets Required:**
- `VITE_API_URL` — Frontend build-time API URL (e.g., `https://api.example.com/api/v1`)
- `RENDER_BACKEND_DEPLOY_HOOK`, `RENDER_FRONTEND_DEPLOY_HOOK` (or Railway/SSH equivalents)

## Common Tasks

### Add a new API endpoint
1. Add Prisma model to `schema.prisma`, run `npm run prisma:migrate`
2. Create `modules/<feature>/` folder with `*.routes.ts`, `*.controller.ts`, `*.service.ts`, `*.validation.ts`
3. Add route to `src/routes/index.ts`
4. Add Swagger JSDoc comments in routes file
5. Test with `curl` or Swagger UI at `/docs`

### Connect a new frontend page to the backend
1. Create API client in `frontend/src/api/<resource>.ts`
2. Create Zustand store if needed (`frontend/src/store/`)
3. Add route in `frontend/src/App.tsx`
4. Fetch data in page component using store actions or direct API calls
5. Handle errors and loading states

### Test a feature end-to-end
```bash
# Terminal 1 (backend)
cd backend && npm run dev

# Terminal 2 (frontend)
cd frontend && npm run dev

# Browser
open http://localhost:5173
# Backend available at http://localhost:4000, Swagger at http://localhost:4000/docs
```

### Deploy to production
1. Push to `main` branch
2. GitHub Actions automatically builds and pushes Docker images to `ghcr.io`
3. Deploy hook triggers your hosting platform (Render, Railway, VPS)
4. Verify at your live URL

## Notable Features

- **Payment Gateway Abstraction** — `modules/payments/` provides `PaymentGateway` interface with implementations for MTN Mobile Money, Stripe, and Cash-on-Delivery; mock gateway for testing
- **AI Recommendations** — `modules/recommendations/` uses collaborative filtering, content-based, popularity, and personalized algorithms without external ML
- **Analytics Dashboard** — Admin endpoint `/analytics/dashboard` with KPIs, sales trends, top products, low-stock alerts
- **Product Views** — Fire-and-forget tracking for collaborative recommendations
- **Soft Deletes** — Orders preserved for history; uses `deletedAt` flag instead of hard delete

## Environment Variables

### Backend (.env)
```
DATABASE_URL=postgresql://user:password@localhost:5432/matic
JWT_SECRET=your_jwt_secret_here
JWT_REFRESH_SECRET=your_refresh_secret_here
ADMIN_EMAIL=admin@matic.rw
ADMIN_PASSWORD=Admin@12345
FRONTEND_URL=http://localhost:5173
PORT=4000
```

### Frontend (.env.local)
```
VITE_API_URL=http://localhost:4000/api/v1
```

## Documentation

- **Interactive API docs:** http://localhost:4000/docs (Swagger UI)
- **Backend README:** `backend/README.md`
- **Frontend README:** `frontend/README.md`
- **Deployment guide:** `DEPLOYMENT.md`
