# Departmental Supply & Inventory Manager

This is a local prototype for managing departmental supplies. Faculty and staff submit supply requests. The Inventory Custodian or the Administrator reviews each request, approves or rejects it, verifies the recipient's identity, collects two signatures, and releases the stock. Every stock movement is recorded.

| Part     | Stack                                                    | URL                    |
|----------|----------------------------------------------------------|------------------------|
| Backend  | Django 5.2 + Django REST Framework, SQLite, token auth   | http://localhost:8000  |
| Frontend | React 19 + Vite + Tailwind CSS 4, React Router, axios    | http://localhost:5173  |
| DB view  | Django admin                                             | http://localhost:8000/admin/ |

## Requirements

- Python 3.11 or newer (tested on 3.13)
- Node.js 20 or newer (tested on 24)

## For teammates

The repo doesn't include the venv, `node_modules`, or the database. Each person creates their own by following these steps. Replace `<repo-url>` with the GitHub URL of this repository.

**1. Clone the repo**

```powershell
git clone <repo-url>
cd <repo-folder>
```

**2. Backend, in Terminal 1**

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1          # if blocked: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
pip install -r requirements.txt
python manage.py migrate             # creates your own local db.sqlite3
python manage.py seed                # adds the demo users, items, and requests
python manage.py runserver 8000
```

**3. Frontend, in Terminal 2**

```powershell
cd frontend
npm install
npm run dev
```

**4. Open the app** at http://localhost:5173. The database view (Django admin) is at http://localhost:8000/admin/.

**Login accounts** (created by `python manage.py seed`):

| Role                | Username    | Password       |
|---------------------|-------------|----------------|
| Administrator       | `admin`     | `admin123`     |
| Inventory Custodian | `custodian` | `custodian123` |
| Faculty / Staff     | `faculty1`  | `faculty123`   |
| Faculty / Staff     | `faculty2`  | `faculty123`   |

**After you pull changes**, run `pip install -r requirements.txt`, `python manage.py migrate`, and `npm install` again in case dependencies or models changed. Each person's database is separate, so to get back to the starting demo data, run `python manage.py seed --reset`.

## Setup (Windows, PowerShell), first time only

Open **Terminal 1** in the project root:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1          # if blocked: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
pip install -r requirements.txt
python manage.py migrate
python manage.py seed
python manage.py runserver 8000
```

Open **Terminal 2** in the project root:

```powershell
cd frontend
npm install
npm run dev
```

Then open http://localhost:5173.

## Running it again later

```powershell
# Terminal 1
cd backend
.\venv\Scripts\Activate.ps1
python manage.py runserver 8000

# Terminal 2
cd frontend
npm run dev
```

If you use Command Prompt (cmd.exe), activate the venv with `venv\Scripts\activate.bat` instead.

## Demo accounts

| Role                | Username    | Password       | Department                         |
|---------------------|-------------|----------------|------------------------------------|
| Administrator       | `admin`     | `admin123`     | Administration Office              |
| Inventory Custodian | `custodian` | `custodian123` | Supply Office                      |
| Faculty / Staff     | `faculty1`  | `faculty123`   | Computer Science Department        |
| Faculty / Staff     | `faculty2`  | `faculty123`   | Business Administration Department |

`admin` is also a Django superuser, so it can sign in at http://localhost:8000/admin/.

## Seed data

```powershell
python manage.py seed           # safe to re-run: resets the demo passwords and adds only what is missing
python manage.py seed --reset   # wipes items, requests, transactions and logs, then rebuilds the demo data
```

The seed creates 4 users, 5 categories, and 12 items. Four of the items have fixed final quantities:

- Bond Paper: 150 reams, In Stock
- Ballpen: 35 pieces, Low Stock
- Folder: 0 pieces, Out of Stock
- Stapler: 15 pieces, In Stock

It also creates 8 requests covering every status (Pending, Under Review, Approved, For Verification and Release, Rejected with a reason, Released). The approvals, release records with signatures, about 20 stock transactions, and the activity log match those requests.

## Tests

```powershell
cd backend
python manage.py test inventory
```

The tests cover the full flow: request, then approve, then release, with stock deducted only at release using the actual released quantity. They also cover the signature and stock checks, the required rejection reason, the rule that a rejected request can't be released, and the role permissions.

## Business rules and where they are enforced (backend)

- **Permissions** are DRF permission classes in `backend/inventory/permissions.py`.
  - Faculty accounts get read-only access to items. They can create requests and can only see their own.
  - Admin and custodian accounts manage items, stock, and requests.
  - Only admin accounts can manage users.
- **Workflow and stock logic** lives in `backend/inventory/services.py`.
  - Status flow: Pending → Under Review → Approved / Rejected → For Verification and Release → Released.
  - Submitting or approving a request does not change stock.
  - Rejecting a request requires a reason, and the requester sees that reason.
  - Before a release, the backend checks: the ID type and number, that the recipient matches the request, both signatures, a released quantity for each item, a quantity no larger than requested, and a quantity no larger than the stock available at release time.
  - Stock is deducted only on release, inside `transaction.atomic()` with `select_for_update()`.
  - Every Stock In and Stock Out creates a `StockTransaction` row with the previous and updated quantity.
  - Item edits can't change the quantity directly. Quantities change only through Stock In or a release, so every movement is recorded.
  - Important actions are written to `ActivityLog`.

## API overview (`/api/`)

| Endpoint | Who | Notes |
|---|---|---|
| `POST auth/login/`, `POST auth/logout/`, `GET/PATCH auth/me/` | all | token auth |
| `GET dashboard/` | all | manager stats or the user's own stats, depending on role |
| `items/` (`?search=&category=&status=`), `items/reorder/` | read: all · write: admin/custodian | |
| `categories/` | read: all · write: admin/custodian | |
| `POST stock-in/` | admin/custodian | |
| `GET transactions/` (`?search=&type=IN|OUT&date_from=&date_to=`) | admin/custodian | |
| `requests/` (`?status=&search=`) | faculty: own only · admin/custodian: all | `POST` creates a request with status Pending |
| `POST requests/{id}/review/ · approve/ · reject/ · for-release/ · release/` | admin/custodian | |
| `users/` | admin | |
| `activity/` | admin/custodian | |

## Project layout

```
backend/
  config/                 Django settings & urls
  inventory/
    models.py             all models
    services.py           business rules (stock in, approve/reject, release)
    permissions.py        DRF role permissions
    serializers.py, views.py, urls.py, admin.py, tests.py
    management/commands/seed.py
frontend/
  src/
    api.js, auth.jsx      axios client and auth context
    components/           Layout (sidebar/topbar), UI kit, RequestDetail
    pages/manage/         admin/custodian portal
    pages/faculty/        faculty/staff portal
```
