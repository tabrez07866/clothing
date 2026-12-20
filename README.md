# Cloths Store — Architecture, Setup & Internals

Open **3 separate terminals** in `c:\Users\Sajid\Desktop\cloths` and run one service in each:

## 1. Shared Backend (Django + GraphQL — Port `8000`)
```powershell
cd backend
.\venv\Scripts\Activate.ps1
python manage.py runserver
```

## 2. Customer Website (Next.js — Port `3000`)
```powershell
cd website
npm run dev
```

## 3. Admin Dashboard (Next.js — Port `3001`)
```powershell
cd dashboard
npm run dev -port=3001
```

---

## URLs
* **Customer Website:** http://localhost:3000
* **Admin Dashboard:** http://localhost:3001
* **GraphQL Playground:** http://localhost:8000/graphql/
* **Django Admin:** http://localhost:8000/admin/

---

## First-Time / Model Change Commands (Backend)
Whenever you edit `backend/store/models.py`, run these inside `backend/` with `venv` active:
```powershell
python manage.py makemigrations
python manage.py migrate
```

---

## How the System Works (Architecture Overview)

Both **Customer Website** (`website/`) and **Admin Dashboard** (`dashboard/`) talk to **one shared Django + GraphQL backend** (`backend/`), which reads and writes to PostgreSQL (Neon in production / `DATABASE_URL` in `.env`, or SQLite `db.sqlite3` if `DATABASE_URL` is unset).

```mermaid
flowchart TD
    W["website/ (Next.js :3000)<br/>Shop, PDP, Cart Drawer, Checkout, Wishlist, Orders"]
    D["dashboard/ (Next.js :3001)<br/>Admin Login, Catalog, Variants, Shop Meta, Orders"]

    W -->|"POST /graphql/ + Optional Customer Bearer Token"| CORS["backend/config/settings.py<br/>(CORS Middleware)"]
    D -->|"POST /graphql/ + Admin Bearer Token"| CORS

    CORS --> URLS["backend/config/urls.py<br/>(/graphql/ -> GraphQLView)"]
    URLS --> SCHEMA["backend/store/schema.py<br/>(Auth Helpers, Types, Query & Mutation)"]

    SCHEMA -->|"ORM Read / Write"| MODELS["backend/store/models.py<br/>(Products, Variants, Orders, Wishlist, ShopMeta, Menus)"]
    MODELS <--> DB[("PostgreSQL (Neon) / SQLite")]
```

### Request Flow in 4 Steps
1. **Frontend (`website/` or `dashboard/`):** Sends a `POST` request to `/graphql/` with a GraphQL `query` (read) or `mutation` (write) plus `Authorization: Bearer <token>` if logged in.
2. **Django Entry (`settings.py` → `urls.py`):** `CorsMiddleware` checks allowed origins, then `urls.py` routes `/graphql/` to `GraphQLView`.
3. **GraphQL Layer (`store/schema.py`):**
   * **Queries** call `resolve_<field>(root, info, ...)` (e.g., `resolve_products`, `resolve_my_orders`, `resolve_my_wishlist`, `resolve_stats`).
   * **Mutations** call `<ClassName>.mutate(root, info, ...)` (e.g., `CreateOrder`, `ToggleWishlist`, `CreateVariant`, `SetShopMeta`).
4. **Database (`store/models.py`):** Django ORM translates Python calls into SQL queries and returns the result as JSON back to Next.js.

---

## How `backend/store/models.py` Works Internally

Django models define your **database tables** (each class = 1 table, each attribute = 1 column).

```mermaid
erDiagram
    Category ||--o{ Product : "has many"
    ProductType ||--o{ Product : "templates"
    ProductType }o--o{ Attribute : "defines"
    Product ||--o{ ProductVariant : "has buyable SKUs"
    Product ||--o{ Review : "receives"
    Product ||--o{ Order : "ordered in"
    User ||--o{ Order : "places"
    User ||--o{ Wishlist : "saves"
    Product ||--o{ Wishlist : "saved in"
    User }o--o{ DashboardMenu : "allowed_users"
    DashboardMenu ||--o{ DashboardMenu : "parent -> children"
```

### 1. Catalog & Dynamic Variants
* **`Category`** (`name`): Groups products (e.g., Hoodies, Shirts).
* **`Attribute`** (`name`): Reusable option names like `"Size"`, `"Color"`, `"Fabric"`.
* **`ProductType`** (`name`, `attributes` M2M → `Attribute`): Template describing what attributes a category of product uses (e.g., `"Apparel"` uses `Size` + `Color`).
* **`Product`** (`name`, `price`, `size`, `stock`, `image_url`, `category` FK, `product_type` FK): The main product displayed on the storefront.
  * `on_delete=models.SET_NULL` on `category` / `product_type` ensures deleting a category doesn't delete your products.
* **`ProductVariant`** (`product` FK with `related_name="variants"`, `sku` unique, `price`, `stock`, `attributes` JSONField): Individual buyable combinations (e.g. SKU `HOODIE-BLK-L` with `{"Color": "Black", "Size": "L"}`).
  * `on_delete=models.CASCADE` automatically deletes variants if the parent `Product` is deleted.

### 2. Orders, Reviews & Wishlist
* **`Order`** (`product` FK, `user` FK nullable, `customer_name`, `phone`, `shipping_address`, `city`, `pincode`, `status`, `created_at`): Tracks each purchased item and shipping info.
* **`Review`** (`product` FK with `related_name="reviews"`, `author_name`, `rating`, `comment`, `created_at`): Customer star ratings shown on `/products/[id]` and used in Google Product JSON-LD (`AggregateRating`).
* **`Wishlist`** (`user` FK, `product` FK, `created_at`): Stores saved products per customer.
  * `Meta.unique_together = ("user", "product")` prevents the same user from saving the same product twice.

### 3. Storefront Configuration & Admin RBAC
* **`ShopMeta`** (`key` unique, `value` JSONField, `is_private` bool, `updated_at`): Key-value JSON store (e.g. `banner_slider`) for dynamic storefront content. `is_private=True` hides internal keys from public storefront queries.
* **`DashboardMenu`** (`key` unique, `label`, `route`, `icon`, `parent` self-FK, `order`, `allowed_users` M2M → `User`): Controls sidebar navigation and per-staff permissions in `dashboard/`.

---

## How `backend/store/schema.py` Works Internally

`schema.py` is built with **Graphene-Django** and has 4 parts:

### 1. Signed Token Authentication (Lines 20–53)
Instead of storing sessions in cookies across different domains, `schema.py` uses Django's `TimestampSigner()`:
* **Signing (`Login` / `CustomerLogin` / `CustomerRegister`):** `signer.sign(user.pk)` creates a tamper-proof token like `"5:1tX9a2:signature..."`.
* **Admin Check (`get_admin_user(info)`):** Reads `Authorization: Bearer <token>`, verifies it is `< 24 hours` old (`max_age=86400`), and checks `is_staff=True`.
* **Menu Permission (`require_menu_access(info, menu_key)`):** Calls `get_admin_user(info)`, then allows either `is_superuser=True` or a staff user assigned to that `DashboardMenu` key.
* **Customer Check (`get_current_user(info)`):** Verifies `Bearer <token>` up to `7 days` (`max_age=86400 * 7`) and returns `User` (or `None` for anonymous browsing).

### 2. GraphQL Types (`DjangoObjectType` — Lines 59–134)
Each `DjangoObjectType` wraps a Django model and chooses which fields GraphQL exposes as JSON (e.g. `ProductType`, `OrderType`, `ProductVariantType`, `WishlistType`, `ShopMetaType`).
* Because `ProductVariant` has `related_name="variants"` and `Review` has `related_name="reviews"`, Graphene automatically lets queries nest `product { variants { ... } reviews { ... } }`!

### 3. Queries (`class Query` — Lines 138–260)
Every field in `Query` has a matching `resolve_<field>(root, info, ...)` method:
* **Lazy QuerySets & SQL Optimization:** `resolve_products` starts with `Product.objects.select_related("category").all()` (SQL `JOIN` to avoid extra queries), chains `.filter(...)` and `.order_by(...)`, and only hits the database when Graphene serializes the result.
* **Aggregations:** `resolve_stats` runs `Order.objects.exclude(status="Cancelled").aggregate(total=Sum("product__price"))` directly in SQL.
* **User-Scoped Queries:** `resolve_my_orders` and `resolve_my_wishlist` call `get_current_user(info)` so customers only see their own data; `resolve_shop_meta` only returns `is_private=True` entries if `require_menu_access(info, "shop-meta")` passes.

### 4. Mutations (`class Mutation` — Lines 265–575)
Each mutation defines `Arguments`, output fields, and `mutate(root, info, ...)`:
* **Stock Integrity:** `CreateOrder` checks `product.stock >= 1`, decrements `product.stock -= 1`, and creates the `Order`. `CancelOrder` restores `product.stock += 1` when cancelling a non-cancelled order.
* **Idempotent Toggle:** `ToggleWishlist` uses `Wishlist.objects.get_or_create(user=user, product=product)` — if it already existed (`not created`), it deletes it and returns `saved=False`; otherwise it keeps it and returns `saved=True`.

---

## Pages, Routes & Features Built

### 1. Customer Website (`website/` — `http://localhost:3000`)
| Route | File | What it does |
| :--- | :--- | :--- |
| `/` | `website/app/page.tsx` | Storefront with banner slider (from `ShopMeta`), search, size & category filters, price sorting, wishlist heart toggle + toast, and Add to Cart |
| `/products/[id]` | `website/app/products/[id]/page.tsx` | Server-rendered PDP with dynamic SEO metadata, `Product` + `AggregateRating` JSON-LD, variant selector, gallery, and 1–5 ★ reviews |
| `/checkout` | `website/app/checkout/page.tsx` | Shipping address form & order summary |
| `/wishlist` | `website/app/wishlist/page.tsx` | Saved wishlist items with shimmer loading UI, Move to Cart, and Remove |
| `/orders` | `website/app/orders/page.tsx` | Customer order history and order cancellation |
| `/login` | `website/app/login/page.tsx` | Customer Sign In / Sign Up |
| `/privacy`, `/terms`, `/copyright` | `website/app/*/page.tsx` | Legal, Privacy Policy, Terms of Service, and Copyright/DMCA pages |
| `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest` | `website/app/{robots,sitemap,manifest}.ts` | Search engine crawling, dynamic product sitemap, and web manifest |

### 2. Admin Dashboard (`dashboard/` — `http://localhost:3001`)
| Feature | What it does |
| :--- | :--- |
| **Store Management & Orders** | Token-protected Admin Login, clickable stats cards, categories, products, variants, and order status management |
| **Shop Meta & Media Library** | JSON / Key-Value store editor (`ShopMeta`) and Cloudinary image uploader (`/upload/`) |
| **Role-Based Menus** | Dynamic sidebar filtered by `myMenus` (`DashboardMenu` permissions) |
