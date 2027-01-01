# Cloths Store (HAUTECLOTH) — Architecture, Internals, Optimization & Security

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
npm run dev --port=3001
```

---

## URLs
* **Customer Website:** http://localhost:3000
* **Admin Dashboard:** http://localhost:3001
* **GraphQL Playground (`DEBUG=True` only):** http://localhost:8000/graphql/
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

Both **Customer Website** (`website/`) and **Admin Dashboard** (`dashboard/`) talk to **one shared Django + GraphQL backend** (`backend/`), which reads and writes to PostgreSQL (Neon in production via `DATABASE_URL`, or SQLite `db.sqlite3` locally when `DATABASE_URL` is unset).

```mermaid
flowchart TD
    W["website/ (Next.js :3000)<br/>Home, Collections, PDP, Cart Drawer, Checkout, Wishlist, Orders"]
    D["dashboard/ (Next.js :3001)<br/>Admin Login, Products, Collections, Shop Meta, Media, Orders"]

    W -->|"POST /graphql/ + Optional Customer Bearer Token"| CORS["backend/config/settings.py<br/>(CORS + Security Middleware)"]
    D -->|"POST /graphql/ + Admin Bearer Token"| CORS

    CORS --> URLS["backend/config/urls.py<br/>(/graphql/ -> GraphQLView, /upload/ -> Cloudinary)"]
    URLS --> SCHEMA["backend/store/schema.py<br/>(Auth Helpers, Types, Query & Mutation)"]

    SCHEMA -->|"ORM Read / Write"| MODELS["backend/store/models.py<br/>(Products, Variants, Collections, Orders, Wishlist, ShopMeta, Menus)"]
    MODELS <--> DB[("PostgreSQL (Neon) / SQLite")]
```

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
    Collection }o--o{ Product : "curates"
    User ||--o{ Order : "places"
    User ||--o{ Wishlist : "saves"
    Product ||--o{ Wishlist : "saved in"
    User }o--o{ DashboardMenu : "allowed_users"
    DashboardMenu ||--o{ DashboardMenu : "parent -> children"
```

### 1. Catalog, Variants & Collections
* **`Category`** (`name`): Groups products (e.g., Hoodies, Shirts).
* **`Attribute`** (`name`): Reusable option names (`"Size"`, `"Color"`, `"Fabric"`).
* **`ProductType`** (`name`, `attributes` M2M → `Attribute`): Template defining which attributes belong to a product type.
* **`Product`** (`name`, `description`, `price`, `compare_at_price`, `size`, `stock`, `image_url`, `gallery_images` JSONField, `category` FK, `product_type` FK): Core product record. `compare_at_price` stores the original pre-sale price; `gallery_images` stores extra gallery photo URLs for the PDP.
* **`ProductVariant`** (`product` FK with `related_name="variants"`, `sku` unique, `price`, `stock`, `attributes` JSONField): Buyable SKU combinations (`{"Color": "Black", "Size": "L"}`).
* **`Collection`** (`name`, `slug` unique, `description`, `image_url`, `is_active`, `products` M2M → `Product`, `created_at`): Curated collections (e.g., `best-sellers`) managed from the dashboard.
* **`Coupon`** (`code` unique, `discount_percent`, `min_order_amount`, `max_uses`, `used_count`, `active`, `expires_at`): Promo codes validated via `is_valid_for(subtotal)`.

### 2. Cart, Orders, Profiles, Reviews & Wishlist
* **`Cart`** (`user` OneToOneField, `updated_at`) & **`CartItem`** (`cart` FK, `product` FK, `variant_label`, `quantity`, `created_at`): Persistent database cart for logged-in shoppers with `unique_together = ("cart", "product", "variant_label")`.
* **`Order`** (`product` FK, `user` FK nullable, `customer_name`, `phone`, `shipping_address`, `city`, `pincode`, `coupon_code`, `discount_amount`, `final_price`, `tracking_number`, `courier_name`, `status`, `created_at`): Stores each ordered item, shipping address, coupon discount, and delivery tracking info.
* **`CustomerProfile`** (`user` OneToOneField, `full_name`, `phone`, `shipping_address`, `city`, `pincode`, `updated_at`): Saves a customer's default shipping details for 1-click checkout pre-fill.
* **`Review`** (`product` FK with `related_name="reviews"`, `author_name`, `rating`, `comment`, `created_at`): Shown on `/products/[id]` and used in `AggregateRating` JSON-LD.
* **`Wishlist`** (`user` FK, `product` FK, `created_at`): `Meta.unique_together = ("user", "product")` prevents duplicate saves.

### 3. Storefront Configuration & Admin RBAC
* **`StaticPage`** (`title`, `slug` unique, `image_url`, `sections` JSONField, `show_in_footer` bool, `is_published` bool, `created_at`, `updated_at`): Dashboard-managed CMS pages (`/pages/<slug>`) with optional hero cover image and `{heading, body, imageUrl}` sections.
* **`ShopMeta`** (`key` unique, `value` JSONField, `is_private` bool, `updated_at`): Key-value JSON store (e.g., `banner_slider` with `desktop*`, `mobile*`, and `link*` keys).
* **`DashboardMenu`** (`key` unique, `label`, `route`, `icon`, `parent` self-FK, `order`, `allowed_users` M2M → `User`): Controls sidebar navigation and per-staff permissions.

---

## How `backend/store/schema.py` Works Internally

1. **Signed Token Auth (`TimestampSigner`)**:
   * `get_admin_user(info)` verifies `Authorization: Bearer <token>` (`max_age=86400` = 24h) and `is_staff=True`.
   * `require_menu_access(info, menu_key)` allows superusers or staff assigned to that `DashboardMenu` key.
   * `get_current_user(info)` verifies customer tokens (`max_age=86400 * 7` = 7 days) or returns `None`.
2. **Backend Filtering, Sorting & Pagination (`paginated_collection_products`)**:
   * Returns `PaginatedProductsType` (`items`, `total_count`, `page`, `total_pages`, `has_next`, `has_prev`).
   * Supports `slug="all"` (entire catalog) or any active `Collection.slug`.
   * Filters in PostgreSQL (`icontains`, `iexact`, `price__gte`, `price__lte`, `min_discount` via `price__lte=F("compare_at_price") * multiplier`, `stock__gt=0`), sorts (`price`, `-price`, `-id`), and slices `qs[start : start + per_page]` (default `per_page=12`, SQL `LIMIT`/`OFFSET`).
3. **Hybrid Cart, Atomic Order & Admin Monitoring Mutations**:
   * `my_cart`, `add_to_cart`, `update_cart_item`, and `merge_cart` keep guest `localStorage` carts synced with the database on login/update.
   * `checkout_cart` validates stock and any `coupon_code` against the **full cart subtotal** inside `transaction.atomic()` + `select_for_update()`, creates all order rows, and clears the cart atomically.
   * `validate_coupon(code, subtotal)` checks `active`, `expires_at`, `max_uses`, and `min_order_amount`, returning `discount_amount` and `final_total`.
   * `low_stock_products(threshold=5)` and `active_carts` power admin inventory and abandoned-cart widgets.
   * `CancelOrder` verifies ownership/admin permission inside `transaction.atomic()` before restoring stock.

---

## How Storefront & Dashboard Workflows Work

### 1. Adding & Editing Products (with Sale / Compare-At Pricing)
1. Open **`/products`** in the Admin Dashboard (`http://localhost:3001/products`).
2. Fill in **Product name**, **Price ($)** (current selling price), and optionally **Compare at ($)** (original higher price, e.g., Price `$39.00`, Compare at `$55.00`).
3. Upload or paste the **Main Image URL**, add **+ Gallery Photos** (or newline-separated URLs) for the PDP carousel, choose **Size** and **Category**, and add a **Product Description**.
4. Click **Add Product** (calls `createProduct`) or click **Edit** on any existing row to load it into the form and save via `updateProduct`.
5. **How it renders on the website**: Whenever `compareAtPrice > price`, `ProductCard.tsx` automatically shows a **`X% OFF`** badge and crossed-out original price, and `ProductDetailClient.tsx` displays **`Save X%`** next to the price.

### 2. Creating & Applying Promo Codes (Coupons)
1. **Enable in Dashboard Sidebar (one-time):** In Django Admin (`/admin/` → **Dashboard menus**), add a menu item with `key = coupons`, `label = Coupons`, `route = /coupons` (or open `http://localhost:3001/coupons` directly as a superuser).
2. **Create a Coupon (`/coupons`):** Enter a **Code** (auto-uppercased, e.g. `SAVE15`), **Discount %** (`1–90`), optional **Min Order ($)**, **Max Uses**, and **Expiry Date**, then click **Create Coupon** (`createCoupon`). You can toggle **Enable / Disable** (`toggleCoupon`) or **Delete** (`deleteCoupon`) anytime.
3. **How Checkout Applies It (`/checkout`):**
   * Customer enters the code in the **Promo code** box and clicks **Apply**, which calls `validateCoupon(code, subtotal)` to preview the discount and `finalTotal`.
   * When clicking **Place Order**, `checkout/page.tsx` calls `checkoutCart` with `couponCode`, and the backend re-validates stock and the coupon against the full cart subtotal inside `transaction.atomic()` so client-side totals cannot be spoofed.

### 3. Hybrid Cart API & Centralized GraphQL (`queries.ts` / `mutations.ts`)
* **Hybrid Cart (`CartContext.tsx`)**: Guests get instant `localStorage` cart state; when logged in (or immediately upon signing in via `AuthModal` / `/login`), `mergeCart` merges guest items into the Django `Cart` and syncs `addToCart` / `updateCartItem` with live DB prices and stock.
* **Centralized GraphQL (`website/lib/queries.ts` & `website/lib/mutations.ts`)**: All storefront queries (`GET_PRODUCTS`, `GET_PAGINATED_COLLECTION_PRODUCTS`, `GET_PRODUCT_DETAIL`, `GET_MY_CART`, `GET_MY_ORDERS`, etc.) and mutations (`ADD_TO_CART`, `UPDATE_CART_ITEM`, `MERGE_CART`, `CHECKOUT_CART`, `UPDATE_MY_PROFILE`, etc.) are organized in `website/lib/`.

### 4. Order Tracking, Saved Addresses & Printable Receipt
1. **Saved Addresses (`/account` & `/checkout`):** Logged-in customers can save their phone and shipping address on `/account` (`myProfile` / `updateMyProfile`), or check *"Save this address to my account"* on `/checkout`. Future checkouts auto-fill these fields.
2. **Printable Receipt (`/checkout`):** After `checkoutCart` succeeds, `/checkout` renders an **Order Confirmed** receipt with order reference IDs, itemized totals, coupon discount, delivery estimate, and a **Print Receipt** button (`window.print()`).
3. **Live Order Tracking (`/orders`):** Admins update order status (`Pending` → `Confirmed` → `Shipped` → `Delivered`) and save **Courier** + **Tracking ID** in `dashboard/app/orders/page.tsx` (`updateOrderStatus`). Customers see a 4-step progress timeline and tracking badge on `/orders`.

### 5. Product Discovery, Live Search, Filtering & Mobile UX
* **Live Search Suggestions (`Header.tsx` & `GET_SEARCH_SUGGESTIONS`):** 300ms debounced predictive dropdown on both desktop and mobile search bars showing optimized product thumbnails, prices, and a **"View all results →"** link, closing on outside click or `Escape`.
* **Discount (`Min. X% Off`) Filter (`collections/[slug]/page.tsx`):** Safe SQL-level `minDiscount` filter (`Min. 10% Off`, `Min. 20% Off`, `Min. 30% Off`, `Min. 50% Off`) synced with URL params and removable chips across desktop sidebar and mobile bottom sheet.
* **You May Also Like (`ProductDetailClient.tsx`):** Fetches up to 4 related products from the same category via `paginatedCollectionProducts` (with catalog fallback) below reviews.
* **Recently Viewed (`RecentlyViewedSection.tsx`):** Records viewed products in `localStorage` (`hautecloth_recently_viewed`) and renders a 4-card strip on the homepage and PDP.
* **Cart Drawer & Inline Auth (`CartDrawer.tsx` & `AuthModal.tsx`):** Right-slide animated cart drawer (with Shop All CTA when empty) and inline login/signup popup when unauthenticated shoppers tap Wishlist.
* **Mobile Touch & Layout Polish:** 40–44px touch targets on header icons, product cards, and footer social buttons, plus a full-width two-column mobile **Filter / Sort** bottom bar.
* **Dashboard Low-Stock & Active Carts (`dashboard/app/page.tsx`):** Highlights products with `< 5` stock (with a 1-click **+5 Stock** button) and shows logged-in shoppers' active/abandoned carts with live subtotals.
* **Footer (`Footer.tsx`):** Full-width dark editorial footer with newsletter signup, **Follow Us** social icons row (Instagram, X, Facebook, YouTube, WhatsApp), store/policy links, and payment badges.

---

## How We Optimized the Website (Performance & SEO)

1. **Cloudinary Image Optimization (`website/lib/image.ts`)**:
   * `optimizeImage(url, width)` transforms Cloudinary URLs with `/upload/f_auto,q_auto,w_<width>,c_limit/` so browsers receive compressed **WebP/AVIF** at exact display sizes instead of raw multi-MB PNGs.
2. **LCP, CLS & Network Priority**:
   * Added `<link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />` in `website/app/layout.tsx`.
   * Hero banner uses `fetchPriority="high"` + `aspect-[3/4] sm:aspect-video` to match shimmer heights (`CLS` reduction), while below-the-fold images use `loading="lazy" decoding="async"`.
   * `website/app/page.tsx` loads above-the-fold data (`collections` + `banner_slider`) in **1 combined GraphQL request** before below-the-fold `products`.
3. **SEO & Analytics**:
   * Server-rendered `/products/[id]` (`website/app/products/[id]/page.tsx`) exports `generateMetadata` and `Product` + `AggregateRating` + `BreadcrumbList` JSON-LD.
   * Includes `/robots.txt`, dynamic `/sitemap.xml`, `/manifest.webmanifest`, Google Search Console verification, and GA4 + GTM (`website/lib/analytics.ts` pushing `view_item`, `add_to_cart`, `add_to_wishlist`, `begin_checkout`, `purchase`).

---

## How We Secured the Website (Backend & Frontend)

### Backend (`backend/`)
* **Order Authorization & IDOR Prevention**:
  * `CancelOrder` requires login and checks `order.user_id == user.id` (or staff with `"orders"` permission).
  * `resolve_my_orders` requires a valid authenticated customer token (no unauthenticated `customer_name` lookup of phone/address PII).
* **Rate Limiting & Introspection Protection (`backend/store/schema.py` & `settings.py`)**:
  * Cache-backed per-IP rate limiting (`check_rate_limit`) protects `Login`, `CustomerLogin`, `CustomerRegister`, `validate_coupon`, and `AddReview`.
  * `DisableIntrospectionMiddleware` blocks `__schema` / `__type` GraphQL introspection queries when `DEBUG=False` (in addition to `graphiql=settings.DEBUG`).
* **Input, Password & Race-Condition Protection**:
  * `CustomerRegister` enforces stripped usernames (`>= 3` chars) and Django's `validate_password()`.
  * `AddReview` requires an authenticated customer token; `UpdateOrderStatus` validates against `ALLOWED_ORDER_STATUSES` (`Pending`, `Confirmed`, `Shipped`, `Delivered`, `Cancelled`).
  * `CreateProduct`, `UpdateProduct`, and `CreateVariant` reject negative `price`, `compare_at_price`, or `stock`.
  * `CreateOrder`, `CheckoutCart`, and `CancelOrder` use `transaction.atomic()` + `select_for_update()`.
* **Upload Validation (`backend/store/views.py`)**:
  * `/upload/` restricts uploads to image MIME types (`JPEG`, `PNG`, `WEBP`, `GIF`, `AVIF`) and a **5 MB** max size, and requires an admin Bearer token with `"media"` permission.
* **Django Security Settings (`backend/config/settings.py`)**:
  * `SECURE_CONTENT_TYPE_NOSNIFF = True`, `X_FRAME_OPTIONS = "DENY"`, and `CORS_ALLOW_ALL_ORIGINS = DEBUG` (restricted to `CORS_ALLOWED_ORIGINS` when `DEBUG=False`).
  * **Production Checklist (Render):** Always set `DEBUG=False` and a strong random `DJANGO_SECRET_KEY` in Render environment variables.

### Frontend & Dashboard (`website/` & `dashboard/`)
* **Dashboard Route & Token Guard (`dashboard/components/DashboardShell.tsx` & `dashboard/lib/graphql.ts`)**:
  * Unauthenticated visits to sub-routes (`/products`, `/orders`, `/coupons`, etc.) redirect to `/` login, and expired/invalid admin tokens are auto-cleared.
* **Open Redirect Prevention (`website/app/login/page.tsx`)**:
  * Validates `?next=` / `?redirect=` parameters to only allow relative same-origin paths (`startsWith("/") && !startsWith("//")`).
* **JSON-LD Script Escaping**:
  * Escapes `<` as `\u003c` in all `dangerouslySetInnerHTML` JSON-LD blocks (`layout.tsx` and `products/[id]/page.tsx`).
* **Security Headers (`website/netlify.toml` & `dashboard/netlify.toml`)**:
  * Both apps send `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Strict-Transport-Security`.

---

## Pages, Routes & Features Built

### 1. Customer Website (`website/` — `http://localhost:3000`)
| Route | File | What it does |
| :--- | :--- | :--- |
| `/` | `website/app/page.tsx` | Hero slider (clickable collection links), `PromoDealsStrip`, `TrustStrip`, Shop by Collection, Best Sellers, Featured Pieces, `LookbookSection`, `RecentlyViewedSection`, `VipOfferBanner` |
| `/collections` | `website/app/collections/page.tsx` | Overview of **All Products** (`/collections/all`) and all curated collections |
| `/collections/[slug]` | `website/app/collections/[slug]/page.tsx` | Backend-filtered (`search`, `size`, `category`, `price`, `minDiscount`, `inStock`), sorted, and paginated (12/page) catalog with URL-synced filters, removable chips, desktop sidebar, and mobile bottom bar/sheet |
| `/products/[id]` | `website/app/products/[id]/page.tsx` | SSR SEO PDP with sticky multi-image gallery + hover zoom + fullscreen lightbox, inline `AuthModal` wishlist, share menu (WhatsApp/X/Facebook/Copy), pincode check, variants, reviews, **You May Also Like**, & **Recently Viewed** |
| `/checkout` | `website/app/checkout/page.tsx` | Auto-prefilled shipping form, promo code (`validateCoupon`) apply/remove, & **Order Confirmed / Printable Receipt** view |
| `/account` | `website/app/account/page.tsx` | Customer profile & saved shipping address manager (`myProfile` / `updateMyProfile`) |
| `/wishlist` | `website/app/wishlist/page.tsx` | Saved items with shimmer loading, `<Loader />` remove button, and Move to Cart |
| `/orders` | `website/app/orders/page.tsx` | Authenticated customer order history with 4-step tracking timeline, courier/tracking ID, thumbnails, and cancellation |
| `/login` | `website/app/login/page.tsx` | Customer Sign In / Sign Up (also available inline via `AuthModal` popup) |
| `/pages/[slug]` | `website/app/pages/[slug]/page.tsx` | Dynamic SSR static/CMS pages managed from the dashboard (`StaticPage` with hero & section images) |
| `/privacy`, `/terms`, `/copyright` | `website/app/*/page.tsx` | Built-in Privacy Policy, Terms of Service, Copyright & DMCA Policy |
| `404` / Error | `website/app/not-found.tsx`, `error.tsx` | Branded HAUTECLOTH 404 & error boundary pages with recovery CTAs |

### 2. Admin Dashboard (`dashboard/` — `http://localhost:3001`)
| Route | File | What it does |
| :--- | :--- | :--- |
| `/` | `dashboard/app/page.tsx` | Admin login, clickable store stats, **Low-Stock Alerts** (`< 5` stock + quick restock), & **Active Customer Carts** |
| `/products` | `dashboard/app/products/page.tsx` | Create, **Edit** (name, description, price, **compare-at price**, size, category, main image, multi-image gallery), restock, delete products & variants |
| `/categories` | `dashboard/app/categories/page.tsx` | Create and manage product categories |
| `/coupons` | `dashboard/app/coupons/page.tsx` | Create, enable/disable, and delete promo codes (`discountPercent`, `minOrderAmount`, `maxUses`, `expiresAt`) |
| `/collections` | `dashboard/app/collections/page.tsx` | Create, edit, toggle active, and pick products for collections |
| `/orders` | `dashboard/app/orders/page.tsx` | View orders with thumbnails, customer phone & shipping address, update status (`Pending`/`Confirmed`/`Shipped`/`Delivered`), save **Courier & Tracking ID**, cancel |
| `/media` | `dashboard/app/media/page.tsx` | Upload images to Cloudinary, copy URLs, and **Delete** images from Cloudinary |
| `/pages` | `dashboard/app/pages/page.tsx` | Create, edit, publish/unpublish static pages with cover + section image uploads, **Section Builder**, and footer toggle |
| `/shop-meta` | `dashboard/app/shop-meta/page.tsx` | Key-Value / Raw JSON editor for `ShopMeta` (`banner_slider`, etc.) |
| `/access` | `dashboard/app/access/page.tsx` | Staff menu permission management (`DashboardMenu`) |

---

## Store Owner Guide (No Coding Required)

Anyone managing the store can control products, sales, banners, promo codes, orders, and policy pages directly from the **Admin Dashboard** (`http://localhost:3001` or your deployed dashboard URL) without touching code:

### 1. Log In to the Dashboard
1. Open the Dashboard URL and sign in with your admin username and password.
2. You will see live **Store Stats**, **Recent Orders**, **Low-Stock Alerts**, and **Active Customer Carts**.

### 2. Add Categories & Products (and Run Sales)
1. Go to **Categories** (`/categories`) and add categories like `Hoodies`, `Shirts`, `Trousers`, `Dresses`.
2. Go to **Products** (`/products`):
   * Enter the **Product name**, **Price ($)** (selling price), and optionally **Compare at ($)** (original higher price).
     * *Example:* Set **Price** to `39.00` and **Compare at** to `55.00` → the website automatically shows **`29% OFF`** and crosses out `$55.00`.
   * Click **Upload Image** for the main product photo and **+ Gallery Photos** to add multiple angle photos for the product page.
   * Choose **Size**, **Category**, and write a **Product Description**, then click **Add Product**.
   * To change anything later, click **Edit** on any product row, update the fields, and click **Update Product**.
   * To add extra size/color options (like `Black / L`), use the **Add Product Variant** section below.

### 3. Create Collections (e.g., Best Sellers)
1. Go to **Collections** (`/collections`).
2. Enter a **Name** (e.g., `Best Sellers`), **Slug** (`best-sellers`), upload/paste a cover image, check **Active**, and tick the products you want inside it.
3. Click **Create Collection** (or **Edit** anytime). The homepage **Best Sellers** row and `/collections/best-sellers` update automatically.

### 4. Create Promo Codes (Coupons)
1. Go to **Coupons** (`/coupons`).
2. Enter a code like `SAVE15`, set **Discount %** (e.g., `15`), optional **Min Order ($)**, **Max Uses**, and **Expiry Date**, then click **Create Coupon**.
3. Customers can enter `SAVE15` at **Checkout** (`/checkout`) to get the discount. You can click **Disable** or **Delete** anytime.

### 5. Add Static Pages (Privacy Policy, Return Policy, About Us)
1. Go to **Static Pages** (`/pages`).
2. Enter the **Page Title** (e.g., `Return & Refund Policy`) and optional URL slug (e.g., `returns`).
3. Leave **Show link in Footer** and **Published** checked so the link automatically appears in the website footer.
4. Under **Page Sections**, fill in a **Heading** (e.g., `1. 7-Day Easy Returns`) and **Paragraph Content**, then click **+ Add Section** for each new section.
5. Click **Create Page** — it immediately goes live at `/pages/returns` and appears in the footer.

### 6. Update Homepage Slider Banners
1. Go to **Media** (`/media`) to upload desktop and mobile banner images and copy their URLs (or delete old unused images).
2. Go to **Shop Meta** (`/shop-meta`), select `banner_slider`, and paste the image URLs (`desktop1`, `mobile1`, `link1`, etc.) to update the homepage slider and where each banner links.

### 7. Fulfill Orders & Restock Low-Stock Items
1. On the **Dashboard Home** (`/`), check **Low-Stock Alerts** and click **+5 Stock** to restock any item running low.
2. Go to **Orders** (`/orders`) to view customer phone numbers, addresses, and ordered items.
3. Enter the **Courier** (e.g., `BlueDart`) and **Tracking ID**, click **Save Tracking**, and change the status dropdown from `Pending` → `Confirmed` → `Shipped` → `Delivered`. Customers see the live progress bar on `/orders`.

### 8. Manage Staff Access
* Go to **Access** (`/access`) to choose which sidebar pages (`Products`, `Orders`, `Coupons`, `Pages`, etc.) each staff member is allowed to see and manage.
* *(One-time setup in Django Admin → **Dashboard menus**: ensure menu items exist for `/coupons` and `/pages` if you want them in the sidebar for staff.)*
