# Cloths Store — How to Start the Project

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
npm run dev -- -p 3001
```

---

## URLs
* **Customer Website:** http://localhost:3000
* **Admin Dashboard:** http://localhost:3001
* **GraphQL Playground:** http://localhost:8000/graphql/
* **Django Admin (SQLite viewer):** http://localhost:8000/admin/

---

## First-Time / Model Change Commands (Backend)
If you change `backend/store/models.py`, run these inside `backend/` with `venv` active:
```powershell
python manage.py makemigrations
python manage.py migrate
```

---

## How the Website Works (Architecture Overview)

Both **Customer Website** (`website/`) and **Admin Dashboard** (`dashboard/`) talk to **one shared Django + GraphQL backend** (`backend/`), which reads and writes to the **same SQLite database** (`db.sqlite3`).

```mermaid
flowchart TD
    W["website/ (Next.js :3000)<br/>Shop, Product Detail, Track Orders"]
    D["dashboard/ (Next.js :3001)<br/>Admin Login, Categories, Products, Orders"]

    W -->|"POST /graphql/ (Public Queries & Orders)"| CORS["backend/config/settings.py<br/>(CORS Middleware)"]
    D -->|"POST /graphql/ + Bearer Token"| CORS

    CORS --> URLS["backend/config/urls.py<br/>(/graphql/ -> GraphQLView)"]
    URLS --> SCHEMA["backend/store/schema.py<br/>(Query & Mutation)"]

    SCHEMA -->|"Read (products, categories, orders, stats)"| MODELS["backend/store/models.py<br/>(Category, Product, Order)"]
    SCHEMA -->|"Write (createProduct, createOrder, etc.)"| MODELS

    MODELS <--> DB[("backend/db.sqlite3<br/>(SQLite Database)")]
```

### Request Flow in 4 Steps
1. **Frontend (`website/` or `dashboard/`):** Sends a `POST` request to `http://localhost:8000/graphql/` with a GraphQL `query` (read) or `mutation` (write).
2. **Django Entry (`settings.py` → `urls.py`):** `CorsMiddleware` allows requests from ports `3000` and `3001`, then `urls.py` routes `/graphql/` to `GraphQLView`.
3. **GraphQL Layer (`store/schema.py`):**
   * **Queries** call `resolve_<field>(root, info, ...)` (e.g., `resolve_products`, `resolve_my_orders`, `resolve_stats`).
   * **Mutations** call `<ClassName>.mutate(root, info, ...)` (e.g., `CreateOrder`, `CreateProduct`, `UpdateProduct`).
   * **Admin Protection:** Admin-only actions call `get_admin_user(info)` first to verify the `Bearer` token from `dashboard/`.
4. **Database (`store/models.py` → `db.sqlite3`):** Django ORM reads/writes rows in SQLite and returns the result as JSON back to Next.js.
