# MyFinance

Personal finance management web application designed for everyday manual tracking in **ETB** (`Africa/Addis_Ababa` timezone).

> **Build status:** Phase 4 — Accounts, manual transactions, transfers, and balance calculation complete.

## Architecture Overview

This repository keeps the frontend and backend cleanly separated:

```text
money-managment/
├── backend/              # Node.js + Express REST API (Prisma + PostgreSQL)
│   ├── .env.example
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma # User, Account, Category, Transaction, SavingsGoal
│   │   └── seed.js       # Starter ETB categories, accounts, and savings goal
│   └── src/
│       ├── config/       # Environment variables & defaults
│       ├── controllers/  # HTTP request/response handlers
│       ├── middleware/   # Error handling, (auth & validation in later phases)
│       ├── models/       # PrismaClient singleton & database health check
│       ├── routes/       # Express route definitions mounted under /api
│       ├── services/     # Financial business logic (balances, MoM comparisons, insights)
│       ├── utils/        # Timezone and formatting helpers
│       ├── app.js        # Express app configuration
│       └── server.js     # HTTP server entry point
└── frontend/             # React + Vite SPA
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/          # REST API client wrapper
        ├── assets/       # Static assets
        ├── components/   # Reusable UI & layout components
        ├── context/      # App-wide providers (ThemeContext)
        ├── hooks/        # Custom React hooks
        ├── pages/        # Route-level pages
        ├── styles/       # Design system tokens (light & dark) and global CSS
        ├── utils/        # Currency (ETB) and date formatting
        ├── App.jsx
        └── main.jsx
```

## Getting Started (Phase 2)

### 1. Configure & Start the Backend API

```powershell
cd backend
Copy-Item .env.example .env
# Set DATABASE_URL in .env to your PostgreSQL instance
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Verify the API at: `http://localhost:5000/api/health` (reports `database.status` as `connected`, `disconnected`, or `not_configured`).

### 2. Start the Frontend App

In a second terminal:

```powershell
cd frontend
Copy-Item .env.example .env   # Optional for Phase 1; defaults to http://localhost:5000/api
npm install
npm run dev
```

Open: `http://localhost:5173`

## Roadmap

- [x] **Phase 1:** Project setup, folder architecture, React + Vite frontend, Express backend, light/dark theme tokens, and API health handshake
- [x] **Phase 2:** PostgreSQL database & Prisma schema (`User`, `Account`, `Category`, `Transaction`, `SavingsGoal`)
- [x] **Phase 3:** Authentication, password hashing, session management, and protected routes
- [x] **Phase 4:** Accounts, manual transactions, transfers, and consistent balance calculation
- [ ] **Phase 5:** Savings page, deposits/withdrawals, and savings goals
- [ ] **Phase 6:** Analytics (Chart.js), automatic month-over-month comparison, and data-driven insights

## Security Principles

- Never commit `.env` files or real secrets.
- Manual transaction entry only—never ask for bank passwords, PINs, OTPs, or card credentials.
- Monetary values will use PostgreSQL `DECIMAL` via Prisma (never floating-point types).
