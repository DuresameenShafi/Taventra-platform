# Taventra

AI-powered, multi-business e-commerce platform (MVP). One shared React app serves many businesses:
each gets its own dashboard, public storefront (`/store/<slug>`), products, orders, analytics and chatbot.
Data is mocked in `localStorage` behind a service layer, so a real backend can replace it later.

## Run locally (Windows CMD / VS Code terminal)

```cmd
cd taventra
npm install
npm run dev
```
Open the URL Vite prints (usually http://localhost:5173).

Other commands: `npm run build` (production build), `npm run preview` (serve the build).

**Demo login:** `demo@taventra.app` / `demo1234` (owns Petals & Pearl and Urban Nook).
Public stores: `/store/petals-and-pearl`, `/store/urban-nook`.

To reset all demo data, open the browser console and run `localStorage.clear()`, then refresh.

## Stack
React 18, JavaScript, Vite, React Router DOM, external CSS (Flexbox/Grid), Lucide React, Recharts. No other runtime dependencies.

## Project structure (src/)
```
config/        api.js, businessTypes.js (per-type dashboard nav), constants.js
context/       AuthContext, BusinessContext (owner-scoped list + active business), CartContext (one cart per business), ToastContext
services/api/  index.js  <- UI imports ONLY from here
services/mock/ db.js (localStorage tables), authService, businessService, productService, orderService, analyticsService, chatbotService
data/          seed.js (users, businesses, chatbot FAQs), seedCatalog.js (products, orders)
layouts/       AuthLayout, DashboardLayout, StorefrontLayout
pages/auth/        Login, Signup, ForgotPassword, RegisterBusiness, Onboarding
pages/dashboard/   DashboardHome, Products, Inventory, Orders, Analytics, Assistant, StoreSettings
pages/storefront/  StoreHome, StoreProducts, ProductDetail, Cart, Checkout, OrderConfirmation
components/    common/, dashboard/, products/, storefront/, chatbot/
hooks/ utils/ styles/
```

## Optional: run the automated tests
Not part of `package.json` (keeps installs light). From the project folder:
```cmd
npm install -D vitest@2 jsdom@25 @testing-library/react@16 @testing-library/user-event@14 @testing-library/jest-dom@6
npx vitest run
```
22 tests: multi-tenant isolation, registration/slugs, stock and orders, publish rules, chatbot scoping, and a full
signup-to-analytics UI journey. They run in jsdom (no real browser), so they do not check visual layout.

## Backend integration roadmap
1. **Replace `src/services/mock/*`** with HTTP calls using `API_BASE_URL` (`src/config/api.js`, env var `VITE_API_BASE_URL`). Keep the same function names and return shapes; nothing else in the UI changes. `src/services/api/index.js` is the only switch point.
2. **Database (e.g. MongoDB/Postgres):** collections `users`, `businesses`, `products`, `orders`, `faqs`. Every document except users carries `businessId`; every query filters by it.
3. **Authentication:** hash passwords (argon2/bcrypt), issue JWT (httpOnly cookie preferred). Replace `AuthContext` localStorage session. `ProtectedRoute` then checks a verified session.
4. **Authorization (critical):** the server must verify the logged-in user owns `businessId` on every dashboard endpoint, including update/delete by id (`updateProduct`, `deleteProduct`, `updateOrderStatus` currently trust the id). Today `BusinessContext` only hides other owners' businesses in the UI.
5. **Public endpoints:** `GET /stores/:slug` (published only), `GET /stores/:slug/products` (active only), `POST /stores/:slug/orders`. These must never return orders, customers or drafts. Re-price orders and check stock/published state server side (the mock already does).
6. **Images:** upload logos, banners and product images to object storage (S3/Cloudinary) and store URLs, instead of data URLs in localStorage.
7. **Chatbot:** keep `getChatbotResponse(businessId, message, context)`; implement it as `POST /stores/:slug/chat` that sends only that business's catalogue and FAQs to Gemini. Keep the "never invent policies" rule in the system prompt. Put the API key on the server only.
8. **Analytics:** move `getAnalytics` aggregation into SQL/aggregation pipelines.
9. **Orders in real time (later):** Socket.io on the owner dashboard to push new orders; customer-owner chat would also attach here.
10. **Restaurants later:** add a `restaurant` entry in `config/businessTypes.js` (nav + pages for menu/reservations). Auth, routing and layouts are unchanged.

### Where things connect later
- **Axios/HTTP calls:** every file in `services/mock/`.
- **Dummy/seed data:** `data/seed.js`, `data/seedCatalog.js`, and the demo FAQs in `SEED_CHATBOT`.
- **Auth + JWT handling:** `context/AuthContext.jsx`, `services/mock/authService.js`, `components/common/ProtectedRoute.jsx`.
- **Should be protected routes:** everything under `/dashboard` and `/register-business`, `/onboarding/:id`.
- **State that should come from the API:** `BusinessContext` businesses, all `useAsync(...)` data in dashboard pages, storefront product lists.
- **Env vars:** `VITE_API_BASE_URL` now; later a server-side Gemini key (never in the frontend).

## Known limitations (prototype)
- localStorage is not secure or shared between devices; passwords are stored in plain text in the mock only.
- Browser storage is about 5 MB, so large images can fill it. Logos are resized to 256 px and banners to 1400 px automatically.
- The chatbot is rule-based, not a real AI model. It answers from the business's catalogue and owner-written FAQs.
- No online payments (cash on delivery wording). No emails are sent.
- Draft-store preview and ownership checks happen in the browser only.
