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
