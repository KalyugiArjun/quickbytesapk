# QuickBite — Complete A-to-Z Project Documentation

> **Brand Name:** QuickBite  
> **Tagline:** *Khaao Pio Moj Karo*  
> **Purpose of this Document:** Complete technical & functional reference covering everything currently built in QuickBite (UI, color theme, pages, components, state management, backend APIs, database models, workflows, authentication, deployment, and next steps). You can share/paste this entire document directly into ChatGPT to explain the project from A to Z.

---

## 1. Project Overview

**QuickBite** is a full-stack, mobile-first, multi-role **Food Ordering Platform** inspired by Swiggy/Zomato with a custom dark food-tech UI. It supports **three user roles** inside a single unified design system:

1. **Customer** — Browse food & restaurants, search/filter, customize dishes, cart & checkout, track orders, wishlist, Swiggy-style profile & wallet, and AI food assistant (**BiteBot**).
2. **Vendor (Restaurant Owner)** — Manage restaurant profile, menu items & availability, live incoming orders, earnings, and customer reviews.
3. **Admin / Super Admin** — Full platform control panel: analytics, customers, vendors & vendor approvals, restaurants, food moderation, categories, all orders, payments, coupons, reviews/complaints, reports, admin permissions, and settings.

### Live Deployment Links
| Layer | Platform | Live URL |
| :--- | :--- | :--- |
| **Frontend** | Vercel | `https://quickbytesapk.vercel.app` |
| **Backend API** | Render | `https://quickbytesapk.onrender.com` |
| **Health Check** | Render / Vercel Proxy | `https://quickbytesapk.vercel.app/api/health` |
| **GitHub Repo** | GitHub (`main` branch) | `https://github.com/KalyugiArjun/quickbytesapk.git` |

*Future Goal:* Convert the web app into a native Android APK using **Capacitor**.

---

## 2. Technology Stack

### Frontend (`frontend/`)
- **React 18.3** with **Vite 6**
- **React Router DOM v6** (role-protected routes + SPA fallback via `vercel.json`)
- **Axios** (centralized API client with JWT Bearer interceptor)
- **React Context API** (5 global state providers)
- **Lucide React** (modern icon set)
- **Custom CSS + Design Tokens** (`frontend/src/index.css`)
- **canvas-confetti** (celebration effect on actions/orders)
- **Typography:** `Poppins` (headings) & `Inter` (body) via Google Fonts

### Backend (`backend/`)
- **Node.js + Express 4** (ES Modules `"type": "module"`)
- **MongoDB + Mongoose 8** (with automatic fallback to `mongodb-memory-server` + auto-seeder if primary MongoDB URI is unavailable)
- **JWT (`jsonwebtoken`)** for authentication & RBAC
- **Bcrypt (`bcryptjs`)** for password hashing
- **Multer** for image uploads (`/uploads`)
- **Nodemailer** for email notifications (`backend/utils/emailService.js`)
- **CORS** (dynamic origin handling for Vercel, localhost, LAN, Capacitor)
- **Morgan** (dev request logging)
- **dotenv** (environment configuration)

---

## 3. Design System & Color Theme (Unified Across All 3 Roles)

Defined in `frontend/src/index.css` as CSS variables (`:root`). All prices across the entire app are displayed strictly in **₹ (INR Rupees)**.

### Color Palette
| Token Name | CSS Variable | Hex / Value | Usage |
| :--- | :--- | :--- | :--- |
| Primary Background | `--bg-primary` | `#0F0F0F` | Main app background |
| Secondary Background | `--bg-secondary` | `#161616` | Modals, image backplates, subtle bands |
| Card Background | `--bg-card` | `#1E1E1E` | Food cards, restaurant cards, profile cards |
| Card Hover | `--bg-card-hover` | `#262626` | Interactive hover states |
| Surface / Pill | `--bg-surface`, `--bg-pill` | `#242424`, `#262626` | Inputs, secondary surfaces, pills |
| Primary Orange | `--primary-orange` | `#FF7200` | Primary brand accent, buttons, active tabs, prices |
| Secondary Orange | `--secondary-orange` | `#FF5500` | Gradient end stop |
| Orange Gradient | `--orange-gradient` | `linear-gradient(135deg, #FF7200 0%, #FF5500 100%)` | Hero buttons, badges, floating active icon |
| Primary Text | `--text-primary` | `#FFFFFF` | Headings & primary copy |
| Secondary Text | `--text-secondary` | `#9E9E9E` | Descriptions, subtitles |
| Muted Text | `--text-muted` | `#6E6E6E` | Metadata, placeholders |
| Border | `--border-color` | `#2A2A2A` | Standard dividers & outlines |
| Subtle Border | `--border-subtle` | `rgba(255, 255, 255, 0.08)` | Glassmorphic cards & inputs |
| Success | `--success` | `#22C55E` | Delivered orders, wallet balance, veg badge |
| Error | `--error` | `#EF4444` | Cancelled orders, delete actions, alerts |
| Warning | `--warning` | `#F59E0B` | Pending states, ratings, notices |

### Typography, Radius & Layout Rules
- **Headings:** `Poppins`, bold (`700–900`)
- **Body:** `Inter`, clean readable hierarchy (`400–600`)
- **Border Radius:** `--radius-xs: 6px`, `--radius-sm: 10px`, `--radius-md: 14px`, `--radius-lg: 20px`, `--radius-xl: 26px`, `--radius-full: 9999px`
- **Responsive Grid (`.featured-food-grid`):**
  - Mobile: 2 columns (`gap: 16px`)
  - Tablet (`>= 768px`): 3 columns (`gap: 20px`)
  - Desktop (`>= 1024px`): 4 columns (`gap: 22px`)
- **Mobile-First Navigation:**
  - Floating glassmorphic pill bottom dock (`BottomNav.jsx`)
  - Desktop navbar hides on mobile home (`.hide-on-mobile-home`) to avoid duplicate headers
  - Desktop website footer removed (`Footer.jsx` returns `null`) to keep app view clean
  - Vendor & Admin sidebar collapses into a slide-in drawer on mobile (`<= 768px`)

### UI Safety & Polish
- **Global ErrorBoundary** (`frontend/src/components/common/ErrorBoundary.jsx`) prevents black/blank screens and gives a one-click reset button.
- **Instant HTML Splash Loader** in `frontend/index.html` shows QuickBite flame logo + spinner immediately before React mounts.
- **No Image Clipping:** Food detail modal uses a spacious rounded hero frame (`340px × 210px`) with `object-fit: cover` and `object-position: center`; food cards use `148px` height rounded frames; cart thumbnails use `68px × 68px`.
- **Shimmer Skeletons** (`Skeleton.jsx`) for loading states.

---

## 4. Complete Project Folder Structure

```text
quickbytesapp/
├── vercel.json                     # Root Vercel rewrite rules (SPA + /api proxy to Render)
├── render.yaml                     # Render Web Service deployment blueprint
├── README.md
├── QUICKBITE_DOCUMENTATION.md      # This A-to-Z documentation file
│
├── frontend/
│   ├── index.html                  # App entry HTML + instant loader + early error catcher
│   ├── package.json
│   ├── vercel.json                 # Frontend Vercel config (proxies /api/* -> Render backend)
│   ├── vite.config.js              # Dev server host 0.0.0.0, allowedHosts: true, /api proxy
│   └── src/
│       ├── main.jsx                # Root render wrapped in ErrorBoundary + 5 Context Providers
│       ├── App.jsx                 # All routes (Customer, Auth, Vendor, Admin) + ProtectedRoute
│       ├── index.css               # Design tokens, dark theme, responsive grids, animations
│       ├── services/
│       │   └── api.js              # Axios instance (VITE_API_URL or /api) + JWT interceptor
│       ├── data/
│       │   └── mockData.js         # Fallback categories, restaurants, dishes, banners, approvals
│       ├── context/
│       │   ├── AuthContext.jsx     # Auth state, login, register, logout, 1-click demoLogin, profile
│       │   ├── CartContext.jsx     # Cart CRUD, single-restaurant validation, coupons, totals
│       │   ├── LocationContext.jsx # Selected delivery location + presets (localStorage)
│       │   ├── ToastContext.jsx    # Floating toast notifications (success/error/warning/info)
│       │   └── WishlistContext.jsx # Favourite dishes & restaurants (localStorage)
│       ├── components/common/
│       │   ├── Badge.jsx
│       │   ├── BiteBot.jsx         # Floating AI food assistant chatbot with 1-click Add to Cart
│       │   ├── BottomNav.jsx       # Floating pill mobile dock (Home, Cart, Wishlist, Alerts, Profile)
│       │   ├── Button.jsx
│       │   ├── Card.jsx
│       │   ├── CartDrawer.jsx      # Slide-over cart drawer with qty controls, ₹ pricing, checkout
│       │   ├── EmptyState.jsx
│       │   ├── ErrorBoundary.jsx   # Global React crash catcher
│       │   ├── FoodCard.jsx        # Dish card with ₹ price, wishlist heart, qty/add button
│       │   ├── FoodDetailModal.jsx # Dish detail popup: variants, add-ons, qty, full image
│       │   ├── Footer.jsx          # Returns null (keeps mobile-first app clean)
│       │   ├── LocationModal.jsx   # Delivery address / preset selector
│       │   ├── Modal.jsx
│       │   ├── Navbar.jsx          # Top bar with logo, search, notifications, cart, profile dropdown
│       │   ├── OrderStatusStepper.jsx
│       │   ├── OtpModal.jsx
│       │   ├── RestaurantCard.jsx
│       │   ├── Sidebar.jsx         # Collapsible Vendor & Admin dashboard navigation
│       │   └── Skeleton.jsx
│       └── pages/
│           ├── auth/
│           │   ├── LoginPage.jsx           # Email/password + 1-click Demo buttons (Customer/Vendor/Admin)
│           │   ├── RegisterPage.jsx
│           │   └── ResetPasswordPage.jsx
│           ├── customer/
│           │   ├── SplashScreen.jsx
│           │   ├── OnboardingPage.jsx
│           │   ├── HomePage.jsx            # Greeting, location, search, categories, featured food, promo carousel, top kitchens
│           │   ├── SearchExplorePage.jsx   # Search + price/veg/sort filters
│           │   ├── RestaurantListingPage.jsx
│           │   ├── RestaurantDetailPage.jsx
│           │   ├── WishlistPage.jsx
│           │   ├── CheckoutPage.jsx
│           │   ├── OrderTrackingPage.jsx
│           │   ├── CustomerOrdersPage.jsx
│           │   └── CustomerProfilePage.jsx # Swiggy-style My Account, QuickBite ONE banner, wallet top-up, addresses
│           ├── vendor/
│           │   ├── VendorDashboard.jsx
│           │   ├── VendorOrderManagement.jsx
│           │   ├── VendorMenuManagement.jsx
│           │   ├── VendorEarnings.jsx
│           │   ├── VendorReviewsPage.jsx
│           │   └── VendorRestaurantSettings.jsx
│           └── admin/
│               ├── AdminDashboard.jsx
│               ├── AdminUserManagement.jsx
│               ├── AdminVendorApprovals.jsx
│               ├── AdminRestaurantManagement.jsx
│               ├── AdminFoodManagement.jsx
│               ├── AdminCategoryManagement.jsx
│               ├── AdminOrderManagement.jsx
│               ├── AdminPayments.jsx
│               ├── AdminCouponManagement.jsx
│               ├── AdminReviewsComplaints.jsx
│               ├── AdminReportsAnalytics.jsx
│               ├── AdminAdminsPermissions.jsx
│               └── AdminSettings.jsx
│
└── backend/
    ├── server.js                   # Express app, dynamic CORS, /uploads, /api/health, routes
    ├── package.json
    ├── .env                        # Local env variables
    ├── .env.example                # Template env variables
    ├── config/
    │   └── db.js                   # MongoDB connect + auto-seed + In-Memory fallback
    ├── models/
    │   ├── User.js
    │   ├── Restaurant.js
    │   ├── Category.js
    │   ├── MenuItem.js
    │   ├── Order.js
    │   ├── Review.js
    │   ├── Coupon.js
    │   └── Notification.js
    ├── controllers/
    │   ├── authController.js
    │   ├── restaurantController.js
    │   ├── menuController.js
    │   ├── categoryController.js
    │   ├── orderController.js
    │   ├── reviewController.js
    │   ├── couponController.js
    │   ├── analyticsController.js
    │   └── notificationController.js
    ├── routes/
    │   ├── authRoutes.js
    │   ├── restaurantRoutes.js
    │   ├── menuRoutes.js
    │   ├── categoryRoutes.js
    │   ├── orderRoutes.js
    │   ├── reviewRoutes.js
    │   ├── couponRoutes.js
    │   ├── analyticsRoutes.js
    │   ├── notificationRoutes.js
    │   └── uploadRoutes.js
    ├── middleware/
    │   ├── auth.js                 # JWT protect + role authorize() middleware
    │   ├── errorHandler.js         # Centralized error handling
    │   └── upload.js               # Multer image upload middleware
    └── utils/
        ├── emailService.js         # Nodemailer email utility
        └── seeder.js               # seedData() + autoSeedIfEmpty()
```

---

## 5. Frontend Routes & Role Access

Defined in `frontend/src/App.jsx` using `ProtectedRoute`:

### Public / Customer Routes
- `/` — `HomePage`
- `/splash` — `SplashScreen` (hides Navbar, BottomNav, BiteBot)
- `/onboarding` — `OnboardingPage` (hides Navbar, BottomNav, BiteBot)
- `/search` — `SearchExplorePage`
- `/restaurants` — `RestaurantListingPage`
- `/restaurant/:id` — `RestaurantDetailPage`
- `/wishlist` — `WishlistPage`
- `/checkout` — `CheckoutPage`
- `/orders/:id` — `OrderTrackingPage`
- `/orders` — `CustomerOrdersPage` *(Protected: `customer`, `vendor`, `admin`)*
- `/profile` — `CustomerProfilePage` *(Protected: `customer`, `vendor`, `admin`)*

### Auth Routes
- `/login` — `LoginPage`
- `/register` — `RegisterPage`
- `/reset-password/:token` — `ResetPasswordPage`

### Vendor Portal Routes *(Protected: `vendor`, `admin` + `DashboardLayout` with `Sidebar`)*
- `/vendor/dashboard` — Overview & live stats
- `/vendor/orders` — Incoming/active order management
- `/vendor/menu` — Menu CRUD & availability toggle
- `/vendor/earnings` — Revenue & payouts
- `/vendor/reviews` — Customer reviews & replies
- `/vendor/settings` — Restaurant settings

### Admin Portal Routes *(Protected: `admin` + `DashboardLayout` with `Sidebar`)*
- `/admin/dashboard` — Platform KPIs, quick vendor approvals, live orders
- `/admin/users` — Customer management
- `/admin/restaurants` — Restaurant management
- `/admin/vendor-approvals` — Pending vendor review & approve/reject
- `/admin/food-management` — Food listing moderation
- `/admin/categories` — Food categories CRUD
- `/admin/orders` — Global order monitor
- `/admin/payments` — Payment history & settlements
- `/admin/coupons` — Coupon CRUD
- `/admin/reviews-complaints` — Reviews & complaints resolution
- `/admin/reports` — Reports & analytics export
- `/admin/permissions` — Admin management & role permissions
- `/admin/settings` — Platform settings

*Any unknown route falls back to `/`.*

---

## 6. Global State Management (5 Contexts)

1. **`AuthContext` (`frontend/src/context/AuthContext.jsx`)**
   - Manages `user`, `token`, `restaurant`, `role`, `isAuthenticated`, `loading`.
   - Persists session in `localStorage` (`quickbite_token`, `quickbite_user`).
   - Supports `login()`, `register()`, `logout()`, `updateProfile()`, and **`demoLogin(role)`**.
   - **Resilient Demo Login:** Calls `/api/auth/login` first for a real JWT; if backend is offline/unreachable, creates a local fallback demo session (`mock-token-...`) so demo buttons never fail. Also avoids clearing session on network errors (only logs out on explicit `401`).

2. **`CartContext` (`frontend/src/context/CartContext.jsx`)**
   - Persists cart & restaurant in `localStorage` (`quickbite_cart`, `quickbite_cart_restaurant`).
   - Enforces **single-restaurant cart validation** (prompts confirmation before switching restaurants).
   - Supports `addToCart()`, `updateQuantity()`, `removeFromCart()`, `clearCart()`, `applyCoupon()`, `removeCoupon()`.
   - Exposes `items`, `restaurant`, `itemCount`, `subtotal`, `deliveryFee`, `tax`, `discount`, `coupon`, `total`, `isCartOpen`.

3. **`LocationContext` (`frontend/src/context/LocationContext.jsx`)**
   - Manages `currentLocation`, `isLocationModalOpen`, and saved location presets (`Home`, `Work`, `Other`, `Lokhandwala`), persisted in `localStorage`.

4. **`WishlistContext` (`frontend/src/context/WishlistContext.jsx`)**
   - Stores favourite dishes & favourite restaurants in `localStorage`.

5. **`ToastContext` (`frontend/src/context/ToastContext.jsx`)**
   - Displays floating auto-dismissing notifications (`success`, `error`, `warning`, `info`).

---

## 7. Backend REST API Reference

Base URL:
- **Local:** `http://localhost:5000/api`
- **Production (Render):** `https://quickbytesapk.onrender.com/api`
- **Proxied (Vercel):** `https://quickbytesapk.vercel.app/api`

| Route Group | Method & Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /` | Public | Root server status JSON |
| | `GET /api/health` | Public | API health check |
| **Auth** | `POST /api/auth/register` | Public | Register new user |
| | `POST /api/auth/login` | Public | Login & get JWT |
| | `POST /api/auth/forgot-password` | Public | Request password reset |
| | `GET /api/auth/me` | Protected | Current user profile |
| | `PUT /api/auth/profile` | Protected | Update profile |
| | `PUT /api/auth/change-password` | Protected | Change password |
| | `POST /api/auth/address` | Protected | Add saved address |
| | `DELETE /api/auth/address/:addressId` | Protected | Delete saved address |
| **Restaurants** | `GET /api/restaurants` | Public | List approved restaurants |
| | `GET /api/restaurants/:id` | Public | Single restaurant details |
| | `GET /api/restaurants/vendor/me` | Vendor | Get logged-in vendor's restaurant |
| | `PUT /api/restaurants/vendor/me` | Vendor | Update vendor's restaurant |
| | `GET /api/restaurants/admin/all` | Admin | List all restaurants |
| | `PUT /api/restaurants/admin/:id/status` | Admin | Enable/disable/approve restaurant |
| **Menu** | `GET /api/menu/restaurant/:restaurantId` | Public | Restaurant menu items |
| | `POST /api/menu` | Vendor | Create menu item |
| | `PUT /api/menu/:id` | Vendor | Update menu item |
| | `DELETE /api/menu/:id` | Vendor | Delete menu item |
| | `PATCH /api/menu/:id/toggle-availability` | Vendor | Toggle item availability |
| **Categories** | `GET /api/categories` | Public | List food categories |
| | `POST /api/categories` | Admin | Create category |
| | `PUT /api/categories/:id` | Admin | Update category |
| | `DELETE /api/categories/:id` | Admin | Delete category |
| **Orders** | `POST /api/orders` | Protected | Place a new order |
| | `GET /api/orders/my-orders` | Protected | Logged-in customer orders |
| | `GET /api/orders/vendor/orders` | Vendor | Vendor's incoming/past orders |
| | `GET /api/orders/admin/all` | Admin | All platform orders |
| | `GET /api/orders/:id` | Protected | Single order details |
| | `PATCH /api/orders/:id/status` | Vendor / Admin | Update order status |
| | `POST /api/orders/:id/cancel` | Protected | Cancel order |
| **Reviews** | `GET /api/reviews/restaurant/:restaurantId` | Public | Get restaurant reviews |
| | `POST /api/reviews` | Protected | Submit review |
| | `POST /api/reviews/:id/reply` | Vendor | Vendor reply to review |
| **Coupons** | `GET /api/coupons` | Public | List coupons |
| | `POST /api/coupons/validate` | Public | Validate coupon against cart total |
| | `POST /api/coupons` | Admin | Create coupon |
| | `DELETE /api/coupons/:id` | Admin | Delete coupon |
| **Analytics** | `GET /api/analytics/vendor` | Vendor | Vendor analytics |
| | `GET /api/analytics/admin` | Admin | Admin platform analytics |
| **Notifications** | `GET /api/notifications` | Protected | Get user notifications |
| | `PATCH /api/notifications/:id/read` | Protected | Mark single read |
| | `PATCH /api/notifications/read-all` | Protected | Mark all read |
| **Upload** | `POST /api/upload` | Protected | Single image upload via Multer (`image`) |

---

## 8. Database Architecture (MongoDB + Mongoose)

Currently implemented **8 Mongoose models** (`backend/models/`):
1. **`User`** — Customer, Vendor, and Admin accounts (email, bcrypt password, role, phone, avatar, walletBalance, saved addresses, status).
2. **`Restaurant`** — Owner reference (`ownerId`), tagline, description, cuisineType, address, bannerImage, logo, rating, deliveryFee, minOrderValue, deliveryTimeMinutes, commissionRate, `isOpen`, `isApproved`, `isPureVeg`, `isFeatured`.
3. **`Category`** — Food category name, slug, icon, image.
4. **`MenuItem`** — Dish linked to restaurant & category (name, description, price, variants, add-ons, veg/non-veg, image, availability).
5. **`Order`** — Customer, restaurant, ordered items, totals, payment info, driverInfo, validated status (`placed` → `confirmed` → `preparing` → `out_for_delivery` → `delivered` / `cancelled`) + `statusHistory`.
6. **`Review`** — Customer rating & comment for restaurant + optional `vendorReply`.
7. **`Coupon`** — Promo code, discount type/value, min order, expiry.
8. **`Notification`** — User-specific read/unread alerts.

### Auto-Seeding & Fallback Behavior
- `backend/config/db.js` connects to `MONGODB_URI` (5s timeout).
- If connected to a fresh/empty DB, `autoSeedIfEmpty()` automatically populates users, 3 restaurants, categories, menu items, orders, reviews, coupons, and notifications.
- If primary MongoDB connection fails (e.g., no `MONGODB_URI` configured on Render), it automatically boots `mongodb-memory-server` and runs `seedData()` so the live API still works seamlessly.

---

## 9. Core End-to-End Workflows

### A. Authentication & 1-Click Demo Login
1. User clicks **Login** or chooses a 1-click demo button (**Customer**, **Vendor**, **Admin**) on `/login`.
2. `AuthContext` sends `POST /api/auth/login` → backend verifies bcrypt hash → returns JWT + user profile.
3. Token & user saved to `localStorage`; Axios interceptor automatically attaches `Authorization: Bearer <token>`.
4. Redirects by role:
   - Customer → `/`
   - Vendor → `/vendor/dashboard`
   - Admin → `/admin/dashboard`

**Seeded Demo Credentials:**
- **Customer:** `customer@quickbite.com` / `password123` (*Aarav Sharma*, ₹850 wallet)
- **Vendor:** `vendor1@quickbite.com` / `password123` (*Chef Vikram Malhotra*)
- **Admin:** `admin@quickbite.com` / `password123` (*Super Admin QuickBite*)

### B. Customer Food Discovery & Ordering Flow
1. **HomePage** loads greeting, location selector, search bar, horizontal food categories, featured dishes (2-col mobile / 4-col desktop grid), promo banner carousel (copy coupon codes), and top kitchens.
2. **SearchExplorePage** supports searching & filtering by category, price range, veg/non-veg, and sort order.
3. **FoodDetailModal** shows full uncropped dish photo, rating, prep time, calories, **Size Variants** (e.g. Small/Medium +₹80/Large +₹160), **Add-Ons** (Extra Cheese +₹40, Herb Dip +₹30), quantity selector, and real-time ₹ total calculation.
4. **CartDrawer** slides over with item thumbnails, quantity +/-, delete, single-restaurant protection, coupon validation, subtotal/delivery/discount breakdown in ₹, and **Checkout** button.
5. **CheckoutPage** handles address selection/addition, delivery/pickup choice, coupon, payment method UI (COD / UPI / Online), and calls `POST /api/orders`.
6. **OrderTrackingPage** displays progress stepper (`Order Placed` → `Vendor Accepted` → `Preparing` → `Out for Delivery` → `Delivered`).
7. **CustomerProfilePage (Swiggy-style)** features profile edit, **QuickBite ONE Gold** banner, wallet top-up modal (+₹100/+₹200/+₹500), saved addresses manager, and grouped account links.

### C. BiteBot (Interactive AI Food Assistant)
- Floating chat widget mounted globally on customer/public screens (`BiteBot.jsx`).
- Includes quick-prompt chips (Best Pizzas, Royal Biryani, Sweet Desserts, Juicy Burgers, Fast Delivery, Active Coupons).
- Returns conversational replies plus interactive dish recommendation cards (₹ prices, rating) with **1-click Add to Cart** right inside the chat.

### D. Vendor Workflow
- Vendor logs in → accesses `/vendor/*` inside `DashboardLayout` with `Sidebar`.
- Manages live incoming orders and updates status via `PATCH /api/orders/:id/status`.
- Adds/edits/deletes menu items and toggles availability via `/api/menu/*`.
- Tracks earnings, replies to customer reviews, and updates restaurant details.

### E. Admin Workflow
- Admin logs in → accesses `/admin/*` inside `DashboardLayout` with `Sidebar`.
- Monitors platform KPIs, approves/rejects pending vendors, moderates restaurants & food listings, manages categories/coupons/users, tracks all orders, views reports & analytics, and manages admin permissions/settings.

---

## 10. Deployment Architecture (Vercel + Render)

```text
[User Browser / Mobile Phone]
            │
            ▼
https://quickbytesapk.vercel.app   (Vercel — React/Vite SPA)
            │
            │  vercel.json rewrite: /api/:path* → Render
            ▼
https://quickbytesapk.onrender.com (Render — Node/Express API)
            │
            ▼
MongoDB (Atlas via MONGODB_URI, or embedded mongodb-memory-server + auto-seed)
```

- **Vercel Config (`vercel.json` & `frontend/vercel.json`):** Proxies `/api/*` straight to `https://quickbytesapk.onrender.com/api/*` (eliminating CORS hassles on production) and rewrites all other paths to `/index.html` for React Router SPA routes.
- **Render Config (`render.yaml`):**
  - `rootDir: backend`
  - `buildCommand: npm install`
  - `startCommand: npm start`
  - `healthCheckPath: /api/health`
  - Env vars: `NODE_ENV=production`, `PORT=10000`, `JWT_SECRET`, `JWT_EXPIRE=30d`, `CLIENT_URL=https://quickbytesapk.vercel.app`, `MONGODB_URI` (optional).
- **Important Render Free-Tier Note:** Free instances spin down after inactivity (cold start ~50 seconds on first request), and if running on in-memory MongoDB, data resets on server restart. For permanent production data, connect a free **MongoDB Atlas** cluster via `MONGODB_URI` on Render.

---

## 11. Local Development Setup

```bash
# 1. Start Backend (Port 5000)
cd backend
npm install
npm start          # or: npm run dev (watch mode)
# Optional manual seed:
npm run seed

# 2. Start Frontend (Port 5173 — accessible on laptop & mobile LAN)
cd frontend
npm install
npm run dev
```

- **Vite Proxy (`frontend/vite.config.js`):** Uses `host: '0.0.0.0'`, `allowedHosts: true`, and proxies `/api` & `/uploads` to `http://127.0.0.1:5000`.

---

## 12. Current Status & Future Roadmap

### Already Completed
- Full dark food-tech UI across Customer, Vendor, and Admin panels
- 100% INR (₹) pricing across cards, modals, cart, checkout, and chatbot
- Full-frame dish imagery without clipping
- Swiggy-style My Account page (QuickBite ONE banner, wallet top-up, addresses)
- BiteBot AI food assistant with in-chat Add to Cart
- 1-click Demo Login for all 3 roles with resilient session handling
- Global ErrorBoundary + instant HTML loader (no black screen crashes)
- Express + MongoDB backend with JWT auth, RBAC, Multer uploads, Nodemailer utility, and auto-seeding
- Live deployment on **Vercel** (frontend) + **Render** (backend)

### Next Steps / Future Enhancements
1. **Persistent Database:** Add a permanent **MongoDB Atlas** `MONGODB_URI` on Render so user orders/edits persist across server restarts.
2. **Replace Remaining Demo/Mock Fallbacks:** Ensure every Admin & Vendor subpage (e.g., vendor approvals, complaints, settlements, payments, permissions) is backed by dedicated MongoDB models & APIs rather than fallback mock data.
3. **Real Payment Gateway:** Integrate Razorpay / Stripe test mode with webhook verification (never store card/CVV).
4. **Cloud Image Storage:** Replace local Multer `/uploads` with Cloudinary/S3 for persistent uploads on Render.
5. **Security Hardening:** Add rate limiting (`express-rate-limit`), request validation (Joi/Zod), and tighten CORS allowlist in production.
6. **Android APK:** Wrap the production Vite build using **Capacitor**.
