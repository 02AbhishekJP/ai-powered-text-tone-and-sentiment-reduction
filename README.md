# TextAnalyzer AI — Intelligent Text Analysis Platform

> **Live Application:** https://02AbhishekJP.github.io/ai-powered-text-tone-and-sentiment-reduction/  
> **Live Swagger API Docs:** https://textanalyzer-ai-api.onrender.com/docs  
> **Backend Health Check:** https://textanalyzer-ai-api.onrender.com/health

**TextAnalyzer AI** is a full-stack web application built with **React, TypeScript, Vite, Tailwind CSS, FastAPI, SQLAlchemy, Alembic, PostgreSQL, and Google Gemini AI**. Authenticated users submit **exactly 10 texts** (each **150–250 words**) and receive **one combined, actionable AI analysis capped strictly at 100 words** covering recurring themes, overall tone, and key takeaways—stored securely in PostgreSQL for persistent user-isolated history.

---

## Problem Statement

Teams and individuals regularly review large volumes of unstructured text—customer reviews, employee feedback, survey responses, research notes, and bug reports. Reading every lengthy entry manually to identify shared themes, overall sentiment, and actionable priorities is slow and error-prone. TextAnalyzer AI automates multi-text synthesis into a single verified brief of at most 100 words.

## Main Objectives & Real-World Use Cases

- **Generic Multi-Domain Analysis:** Works across e-commerce customer feedback, employee engagement surveys, educational evaluations, research abstracts, and software bug reports.
- **Strict Quality Controls:** Enforces 10 inputs × 150–250 words (`1,500–2,500` total words) on both frontend and backend, plus programmatic `<= 100`-word output guarantees.
- **Persistent User History:** Stores all submissions and source texts atomically in PostgreSQL with search, chronological sorting, pagination, and cross-user isolation.
- **Built-In E-Commerce Demonstration:** Includes a one-click 10-report sample customer feedback dataset covering product quality, delivery delays, support, packaging, pricing, refunds, mobile app UX, descriptions, payment security, and replacement policies.

---

## Features

- **Authentication & Security:** Registration (email validation, password strength checks, duplicate prevention, password visibility toggle, `bcrypt` hashing), Login, Logout with server-side JWT `jti` revocation, `HttpOnly` cookies, double-submit CSRF protection (`X-CSRF-Token`), strict CORS, payload size limits, and rate limiting (`429`).
- **Interactive 10-Text Dashboard:** Responsive 2-column desktop / 1-column mobile layout (`Text 01`–`Text 10`), live whitespace-token word counters, color-coded validation feedback (gray/amber/green/red), interactive progress bar, `Import JSON` comment file upload, `Load Sample Data`, confirmation-guarded `Clear All`, and error preservation on failures.
- **Gemini AI Integration (`google-genai`):** Configurable free-tier Gemini model (`GEMINI_MODEL`), prompt-injection separation delimiters, bounded transient retries, comprehensive timeout/rate-limit/error handling, bounded shortening retry, and deterministic truncation fallback guaranteeing `<= 100` words.
- **Result & History Views:** Parsed `Themes`, `Tone`, and `Takeaways` breakdown within the single `<= 100`-word output, copy-to-clipboard feedback, `.txt` report download, expandable accordions for all 10 original texts, search, newest/oldest sorting, pagination, skeleton loaders, and retryable error states.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Lucide React, Framer Motion |
| **Backend** | Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, Uvicorn |
| **Database** | PostgreSQL (Neon PostgreSQL for cloud deployment) |
| **Security & Auth** | `PyJWT`, `bcrypt`, `HttpOnly` cookies, CSRF double-submit tokens, sliding-window rate limiter |
| **AI Provider** | Google Gemini API (`google-genai` official SDK, free-tier configurable model) |
| **Testing** | Pytest + FastAPI `TestClient`, Vitest |
| **Deployment** | Vercel (Frontend), Render (Backend), Neon (PostgreSQL), Docker Compose (Optional local) |

---

## System Architecture

```text
User Browser (React + TypeScript SPA)
  └─ HTTPS JSON + HttpOnly Cookie + X-CSRF-Token ─▶ FastAPI REST API (Routes / Auth / Rate Limiter)
                                                       ├─▶ Business Services & Validators
                                                       ├─▶ Google Gemini API (google-genai SDK)
                                                       └─▶ SQLAlchemy ORM ─▶ PostgreSQL / Neon DB
```

See [docs/architecture.md](docs/architecture.md) for detailed layer responsibilities.

---

## Database Schema & ER Diagram

Three primary domain tables (**`users`**, **`submissions`**, **`submission_texts`**) plus **`revoked_tokens`** for JWT logout revocation:

```mermaid
erDiagram
    users ||--o{ submissions : "owns many"
    submissions ||--|{ submission_texts : "contains 10"
    users ||--o{ revoked_tokens : "revokes on logout"

    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        timestamptz created_at
    }

    submissions {
        uuid id PK
        uuid user_id FK
        text analysis
        integer analysis_word_count
        timestamptz created_at
    }

    submission_texts {
        uuid id PK
        uuid submission_id FK
        integer text_number
        text content
        integer word_count
    }

    revoked_tokens {
        varchar jti PK
        uuid user_id FK
        timestamptz expires_at
        timestamptz revoked_at
    }
```

Full constraint and index specs: [docs/database-schema.md](docs/database-schema.md) and [docs/er-diagram.md](docs/er-diagram.md).

---

## REST API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Service and database health check |
| `POST` | `/api/v1/auth/register` | Register a new user account |
| `POST` | `/api/v1/auth/login` | Sign in and issue HttpOnly JWT + CSRF cookies |
| `POST` | `/api/v1/auth/logout` | Revoke active JWT and clear auth cookies |
| `GET` | `/api/v1/auth/me` | Retrieve current authenticated user profile |
| `POST` | `/api/v1/submissions` | Validate 10 texts, generate <=100-word analysis, save atomically |
| `GET` | `/api/v1/submissions` | List user's submission history (`search`, `sort`, `page`, `page_size`) |
| `GET` | `/api/v1/submissions/{id}` | Retrieve full analysis and all 10 original texts |

Interactive API docs are available at `/docs` (Swagger UI), `/redoc`, and `/openapi.json`. See [docs/api-documentation.md](docs/api-documentation.md) for the Swagger testing workflow.

---

## Local Setup Instructions

### 1. Environment Variables

Copy templates and configure your local credentials (never commit `.env` files):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Required variables (also listed in root [.env.example](.env.example)):
- `DATABASE_URL` — PostgreSQL or Neon connection string
- `JWT_SECRET_KEY` — Strong random secret (`>= 32` characters)
- `JWT_ALGORITHM` — `HS256`
- `ACCESS_TOKEN_EXPIRE_MINUTES` — `60`
- `GEMINI_API_KEY` — Google AI Studio free-tier API key (backend only)
- `GEMINI_MODEL` — e.g. `gemini-3.1-flash-lite`
- `FRONTEND_URL` — `http://localhost:5173`
- `CORS_ORIGINS` — `http://localhost:5173,http://127.0.0.1:5173`
- `APP_ENV` — `development` or `production`
- `VITE_API_BASE_URL` — `http://localhost:8000` (frontend)

### 2. Backend Setup & Database Migrations

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# Apply Alembic migrations to PostgreSQL
alembic upgrade head

# Start FastAPI server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Frontend Startup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser, and Swagger UI at `http://localhost:8000/docs`.

### Optional Docker Setup

```bash
# With GEMINI_API_KEY exported in your shell or root .env
docker compose up --build
```

Frontend runs at `http://localhost:3000`, backend at `http://localhost:8000`.

---

## Testing

### Backend Automated Tests (Pytest)
```bash
cd backend
pytest -v
```
Covers registration, duplicate email `409`, invalid credentials `401`, unauthorized rejections `401`, CSRF enforcement `403`, rate limiting `429`, exact text counts (`9`, `10`, `11`) and word boundaries (`0`, whitespace, `149`, `150`, `250`, `251`), exact `100`-word AI responses, shortening & truncation over `100` words, AI timeouts/network/empty/missing-key errors, DB transaction rollback on failure, history search/sort/cross-user isolation, logout token revocation, and JWT expiration.

### Frontend Unit Tests & Production Build
```bash
cd frontend
npm test
npm run build
```

---

## Deployment Status & Live URLs

Deployment configuration files are included (`.github/workflows/deploy-pages.yml`, `frontend/vercel.json`, `render.yaml`, and [docs/deployment.md](docs/deployment.md)):
- **GitHub Repository:** https://github.com/02AbhishekJP/ai-powered-text-tone-and-sentiment-reduction
- **Live Frontend Application (GitHub Pages):** https://02AbhishekJP.github.io/ai-powered-text-tone-and-sentiment-reduction/
- **Live Backend API (Render):** https://textanalyzer-ai-api.onrender.com
- **Live Swagger/OpenAPI Documentation:** https://textanalyzer-ai-api.onrender.com/docs
- **Health Check Endpoint:** https://textanalyzer-ai-api.onrender.com/health
- **Database:** Neon PostgreSQL (serverless cloud Postgres with Alembic migrations applied)

---

## Security Considerations & Known Limitations

- Passwords are hashed with `bcrypt`; JWT tokens live exclusively in `HttpOnly` cookies (never `localStorage`) and are revoked on logout via `revoked_tokens`.
- State-changing cookie requests require `X-CSRF-Token` validation; all DB access uses SQLAlchemy parameterized queries; `GEMINI_API_KEY` stays strictly on the backend.
- Users are informed in the UI that submitted texts are sent to Google Gemini for analysis.
- **Known Limitations:** Rate limiting and the optional repeated-submission cache are in-memory per backend worker process (sufficient for single-instance free-tier deployment; swap to Redis for multi-instance scaling). Render free-tier web services and Neon free-tier databases incur a short cold start after inactivity.

---

## Assumptions

- *"Words are counted as whitespace-separated tokens, and all ten inputs are analyzed collectively regardless of their subject matter."*
- *"Only successfully completed analyses are stored in submission history, and the final combined AI output is limited to 100 words, including generated headings."*

See [docs/assumptions.md](docs/assumptions.md) for additional architectural notes.
