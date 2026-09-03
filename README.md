# College Finder Nepal

Initial architecture for a premium, trustworthy college discovery platform for Nepal. This phase creates independently runnable web, backend, and mobile foundations. It does not implement AI/ML, authentication workflows, or the production database schema.

## Architecture

```text
Web (React + TypeScript + Vite + Tailwind)
  -> Node.js + Express REST API
  -> Prisma ORM
  -> PostgreSQL

Mobile (React Native + Expo)
  -> Node.js + Express REST API
  -> Prisma ORM
  -> PostgreSQL
```

A future Python/FastAPI service may connect to the backend for ML features. No ML service or fake recommendations are included here.

## Project structure

```text
college-finder-nepal/
├── apps/
│   ├── web/                 # React web application
│   └── mobile/              # React Native / Expo application
├── backend/                 # Express REST API
├── database/prisma/         # Prisma configuration placeholder
├── docs/                    # Architecture and development notes
├── tests/                   # Cross-application test planning
├── docker/                  # Local infrastructure notes
├── .env.example
├── .gitignore
└── README.md
```

## Install dependencies

Run each command from the repository root:

```powershell
cd apps/web; npm install
cd ../../backend; npm install
cd ../apps/mobile; npm install
```

Copy `.env.example` to `backend/.env` when backend configuration is needed. PostgreSQL is intentionally not initialized in this phase.

## Run applications

Use separate terminals from the repository root:

```powershell
npm run web
npm run backend
npm run mobile
```

The web app runs on the Vite port shown in the terminal, the API on `http://localhost:4000`, and Expo opens its developer menu for a simulator or device.

## Validation

```powershell
cd apps/web; npm run build
cd ../../backend; npm run build
cd ../apps/mobile; npm run typecheck
```

## Development boundaries

Step 1 establishes structure, configuration, route/navigation shells, and API health endpoints. Step 2 will define the PostgreSQL schema, Prisma migrations, authentication flows, and domain APIs after requirements are confirmed.
