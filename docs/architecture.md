# System Architecture — TextAnalyzer AI

## Overview

**TextAnalyzer AI** implements a clean, modular **three-tier architecture** separating the browser presentation tier, the FastAPI application tier, and the PostgreSQL persistence tier, with outbound server-side integration to the Google Gemini API.

```mermaid
flowchart LR
    Browser["User Browser (React + TypeScript + Vite)"]
    API["FastAPI Backend (REST API + Auth + Services)"]
    DB[("PostgreSQL / Neon DB")]
    AI["Google Gemini API (google-genai SDK)"]

    Browser -->|"HTTPS JSON + HttpOnly Cookie + X-CSRF-Token"| API
    API -->|"SQLAlchemy ORM (Parameterized Queries)"| DB
    API -->|"Server-Side API Key + System Prompt"| AI
```

## Layer Breakdown

1. **Presentation Layer (`frontend/src/`)**
   - Built with React, TypeScript, Tailwind CSS, React Router, Axios, Lucide icons, and Framer Motion.
   - Manages interactive live word counting (`150–250` words per input across `Text 01`–`Text 10`), client-side validation indicators, loading overlays, expandable accordions, and submission history search/pagination.
   - Never stores JWT tokens in `localStorage` and never holds `GEMINI_API_KEY` or database credentials.

2. **API and Routing Layer (`backend/app/api/`)**
   - Versioned FastAPI routes under `/api/v1/auth` and `/api/v1/submissions`, plus `/health` and interactive OpenAPI documentation (`/docs`, `/redoc`, `/openapi.json`).
   - Enforces payload size limits (`MAX_REQUEST_BODY_BYTES`), CORS allowlists, security headers, and standardized error responses.

3. **Authentication & Security Layer (`backend/app/core/security.py`, `backend/app/api/dependencies.py`, `backend/app/core/rate_limiter.py`)**
   - Passwords hashed with `bcrypt` (12 salt rounds).
   - Signed JWT access tokens stored strictly in `HttpOnly` cookies (`access_token`), paired with double-submit CSRF validation (`csrf_token` cookie + `X-CSRF-Token` header) on mutating cookie-authenticated requests.
   - Server-side `jti` revocation on logout via `revoked_tokens`.
   - Sliding-window rate limiting returning `429 Too Many Requests` on excessive auth or AI generation requests.

4. **Business Logic & Service Layer (`backend/app/services/`)**
   - `auth_service.py`: registration, login verification, token validation, and logout revocation.
   - `submission_service.py`: orchestrates 10-text validation, AI synthesis, and atomic DB persistence while enforcing user ownership on all reads.

5. **AI Integration Layer (`backend/app/services/ai_service.py`)**
   - Integrates with Google Gemini via the official `google-genai` SDK using a configurable free-tier model (`GEMINI_MODEL`).
   - Isolates untrusted user texts from system instructions using explicit XML-like delimiters.
   - Programmatically enforces the strict `<= 100`-word output ceiling using a bounded shortening pass followed by deterministic safe truncation if needed.
   - Includes a bounded user-scoped in-memory TTL cache keyed by `(user_id, model, sha256(texts))` when `ENABLE_ANALYSIS_CACHE=true`.

6. **Input Validation Layer (`backend/app/utils/word_counter.py`, `backend/app/utils/validators.py`, `backend/app/schemas/`)**
   - Shared whitespace-token word counting rules consistent across frontend and backend.
   - Pydantic request/response schemas and structured `422` per-field validation errors.

7. **Database Access Layer (`backend/app/repositories/`, `backend/app/models/`, `backend/app/database.py`)**
   - Normalized SQLAlchemy 2.0 ORM models with Alembic migrations.
   - Atomic transaction creation for `Submission` and all 10 `SubmissionText` rows so partial submissions are never persisted.
