# College Finder Nepal — EduPool

A full-stack college and course discovery platform for Nepal built as a TypeScript monorepo (`pnpm` workspaces + Turborepo) sharing a **NestJS + Prisma + PostgreSQL 17** REST API across a **Next.js 15 (App Router + Tailwind CSS)** web application and an **Expo SDK 58 (React Native)** mobile application.

---

## Core Features

- **Explore Courses & Colleges**: Server-side multi-facet search with Nepal **Province → District** cascading filters, NPR fee budget range filter, degree level, affiliated university, council accreditation, and server-side pagination.
- **Side-by-Side Comparison (Web & Mobile)**: Separate **Compare Colleges** and **Compare Courses** workflows for comparing campus facilities/location/university vs. tuition fees, seats, eligibility, and scholarships.
- **Interactive Campus Map**: OpenStreetMap campus explorer at `/map` with province/district filtering and proximity sorting.
- **Admissions Workflow & PDFs**: Student applications with duplicate-application prevention, college application review (approve with tuition scholarship / fee waiver or reject with optional remarks), and signed PDF brochures & application receipts.
- **Four Role Dashboards (`/dashboard/*` & Mobile)**:
  - **Student**: Applications tracker, shortlisted colleges/courses, Common Academic Profile, and Change Password.
  - **College**: Received applications inbox, post-save program offering editor (update seats, intake months, status, min GPA, entrance exam, eligibility, admission requirements, career prospects, fee structure, and scholarships), and CSV/Excel/PDF exports.
  - **University**: Affiliated colleges & programs management, exam announcements, and data exports.
  - **System Admin**: Account management, soft-delete approval/restore enforcement, audit logs, and catalog/data exports.
- **Expo Go Mobile App (`apps/mobile`)**: Sidebar navigation drawer, `collegenepal://` deep links, `SecureStore` authentication, offline detail cache, plain-language form validation, PDF downloads, and Change Password.

---

## Project Structure

```text
college_finder_nepal_project/
├── apps/
│   ├── api/                # NestJS + TypeScript + Prisma + PostgreSQL 17 + Swagger (/api/docs)
│   ├── web/                # Next.js 15 (App Router) + TypeScript + Tailwind CSS
│   └── mobile/             # React Native (Expo SDK 58) + TypeScript + SecureStore
├── packages/
│   └── shared/             # Shared TypeScript types, enums, Nepal geography data, Zod schemas
├── scripts/                # Security baseline / helper scripts
├── .env.example            # Environment variable template
├── package.json            # Root workspace & Turborepo scripts
├── pnpm-workspace.yaml     # pnpm workspace definition
├── turbo.json              # Turborepo pipeline configuration
└── README.md               # Project overview, setup & database migration guide
```

---

## Prerequisites

Ensure the following tools are installed on your PC:

- **Node.js 20+** (`node -v`)
- **Git** (`git --version`)
- **pnpm** (`npm install -g pnpm`)
- **PostgreSQL 17** (with `psql` and `pg_dump` available in `PATH`; default Windows service name: `postgresql-x64-17`)
- **Expo Go** app on Android/iOS (optional, to run the mobile app on a physical phone over Wi-Fi)

---

## Installation & Environment Setup

### 1. Clone the repository & install dependencies

```powershell
git clone https://github.com/anon-saurav27/college-finder-nepal.git
cd college-finder-nepal
pnpm install
```

### 2. Configure environment files

Copy `.env.example` to both the repository root `.env` and `apps\api\.env`:

```powershell
Copy-Item .env.example .env
Copy-Item .env.example apps\api\.env
```

Update `DATABASE_URL` in both `.env` and `apps\api\.env` to match your local PostgreSQL username, password, port, and database name:

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/collegenepal?schema=public"
```

*(Optional — Mobile on a physical phone)* Create `apps\mobile\.env` with your PC's Wi-Fi IPv4 address (check via `ipconfig`):

```env
EXPO_PUBLIC_API_URL=http://<YOUR_PC_WIFI_IP>:4000/api/v1
```

### 3. Build the shared workspace package

```powershell
pnpm --filter @collegenepal/shared build
```

---

## PostgreSQL Database Setup & Migration

Ensure PostgreSQL is running (on Windows: `Get-Service postgresql-x64-17`), then create the empty database on your machine:

```powershell
psql -U postgres -c "CREATE DATABASE collegenepal;"
```

Choose **Option A** (copy an existing database with all live data) or **Option B** (fresh schema migration + seed):

### Option A — Migrate / Copy an Existing Database (`pg_dump` & `psql`)

Use this if you want an exact copy of an existing database (all colleges, programs, applications, and accounts):

1. **On the source PC**, export the database to a plain SQL backup file:

   ```powershell
   pg_dump -U postgres -d collegenepal -F p -f collegenepal_backup.sql
   ```

2. **Copy `collegenepal_backup.sql` to the new PC** and restore it into the new database:

   ```powershell
   psql -U postgres -d collegenepal -f collegenepal_backup.sql
   ```

3. **Generate the Prisma client and verify migrations**:

   ```powershell
   pnpm db:generate
   pnpm db:migrate
   ```

### Option B — Fresh Setup with Prisma Migrations & Seed Data

Use this on a clean PC when starting without a database backup file:

```powershell
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

- **Optional (ensure demo accounts exist on an existing DB):**

  ```powershell
  pnpm --filter @collegenepal/api db:demo-accounts
  ```

- **Optional (ingest larger cached Nepal catalog fixture, if cached data is present):**

  ```powershell
  pnpm --filter @collegenepal/api db:ingest-catalog --from-cache
  ```

---

## Running the Project

### Terminal 1 — Backend API (`4000`) & Web App (`3000`)

```powershell
pnpm dev
```

- **Web App**: `http://localhost:3000`
- **REST API**: `http://localhost:4000/api/v1` (Health check: `http://localhost:4000/api/v1/health`)
- **Swagger / OpenAPI Docs**: `http://localhost:4000/api/docs`

### Terminal 2 — Mobile App (Expo Go over LAN, port `8081`)

```powershell
cd apps\mobile
npx expo start --lan --port 8081 --clear
```

- Connect your phone and PC to the **same Wi-Fi network**.
- Allow Node.js / Expo through **Windows Firewall** on Private networks if prompted.
- Scan the terminal QR code using **Expo Go** (make sure `apps\mobile\.env` points to your PC's Wi-Fi IP).

---

## Demo Accounts (4 Roles)

| Role | Web Login Portal | API Endpoint | Email | Password |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | `/login/admin` | `POST /api/v1/auth/login/admin` | `admin@edupool.com` | `admin123` |
| **University (Tribhuvan)** | `/login/university` | `POST /api/v1/auth/login/university` | `tu@edupool.com` | `tu@123` |
| **University (Purbanchal)** | `/login/university` | `POST /api/v1/auth/login/university` | `pu@edupool.com` | `pu@123` |
| **University (Kathmandu)** | `/login/university` | `POST /api/v1/auth/login/university` | `ku@edupool.com` | `ku@123` |
| **College (Himalayan WhiteHouse)** | `/login/college` | `POST /api/v1/auth/login/college` | `whitehouse@edupool.com` | `whitehouse@123` |
| **College (Kantipur City)** | `/login/college` | `POST /api/v1/auth/login/college` | `kcc@edupool.com` | `kcc@123` |
| **College (Deerwalk)** | `/login/college` | `POST /api/v1/auth/login/college` | `deerwalk@edupool.com` | `deerwalk@123` |
| **College (St. Xavier's)** | `/login/college` | `POST /api/v1/auth/login/college` | `admissions@sxc.edu.np` | `CollegeNepal#2026` |
| **Student / Applicant** | `/login/student` | `POST /api/v1/auth/login/user` | `user1@gmail.com` | `user1@123` |

---

## Verification & Tests

```powershell
pnpm typecheck
pnpm --filter @collegenepal/api test
pnpm --filter @collegenepal/mobile test
pnpm --filter @collegenepal/web build
```
