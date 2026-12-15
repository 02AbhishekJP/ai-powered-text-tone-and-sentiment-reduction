# REST API Documentation — TextAnalyzer AI

Interactive OpenAPI documentation is automatically served by FastAPI:

- **Swagger UI:** `/docs`
- **ReDoc:** `/redoc`
- **OpenAPI JSON:** `/openapi.json`

## Authentication & CSRF Testing in Swagger

All authenticated browser endpoints use an **HttpOnly JWT cookie** (`access_token`) paired with **double-submit CSRF protection** (`csrf_token` cookie + `X-CSRF-Token` header):

1. Execute **`POST /api/v1/auth/register`** or **`POST /api/v1/auth/login`** in Swagger UI (`/docs`).
2. Your browser automatically stores the HttpOnly `access_token` cookie and `csrf_token` cookie.
3. Copy `csrf_token` from the JSON response body.
4. Click **Authorize** in Swagger UI and paste it into **`CsrfHeader (X-CSRF-Token)`**.
5. Protected endpoints (`POST /api/v1/submissions`, `GET /api/v1/submissions`, `GET /api/v1/submissions/{id}`, `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`) are now ready to test interactively.

*(Non-browser API clients may alternatively supply `Authorization: Bearer <token>` via `BearerAuth`.)*

---

## Endpoints Summary

### System

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Returns service health, DB connectivity, and AI configuration status (`200` or `503`). |

### Authentication (`/api/v1/auth`)

| Method | Path | Auth | Description | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register user, hash password with bcrypt, set auth cookies | `201`, `409`, `422`, `429` |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user, issue JWT cookie + CSRF token | `200`, `401`, `422`, `429` |
| `POST` | `/api/v1/auth/logout` | Cookie + CSRF / Bearer | Revoke JWT `jti` on server and clear auth cookies | `200`, `403` |
| `GET` | `/api/v1/auth/me` | Required | Return authenticated user profile and active CSRF token | `200`, `401` |

### Text Analysis & History (`/api/v1/submissions`)

| Method | Path | Auth | Description | Status Codes |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/submissions` | Cookie + CSRF / Bearer | Validate 10 texts (150–250 words each), generate <=100-word Gemini analysis, persist atomically | `201`, `401`, `403`, `422`, `429`, `502`, `503`, `504` |
| `GET` | `/api/v1/submissions` | Required | Paginated user history with `search`, `sort` (`newest` \| `oldest`), `page`, `page_size` | `200`, `401` |
| `GET` | `/api/v1/submissions/{id}` | Required | Retrieve full submission analysis and all 10 original texts (owner only) | `200`, `401`, `403`, `404` |

---

## Example Payloads

### `POST /api/v1/submissions` Request
```json
{
  "texts": [
    "<150-250 words for Text 01>",
    "<150-250 words for Text 02>",
    "<150-250 words for Text 03>",
    "<150-250 words for Text 04>",
    "<150-250 words for Text 05>",
    "<150-250 words for Text 06>",
    "<150-250 words for Text 07>",
    "<150-250 words for Text 08>",
    "<150-250 words for Text 09>",
    "<150-250 words for Text 10>"
  ]
}
```

### Standard Error Response
```json
{
  "detail": "1 of 10 text fields failed validation.",
  "error_code": "VALIDATION_ERROR",
  "errors": [
    {
      "field": "text_01",
      "message": "Text 01 has 149 words; 1 more words required (minimum 150).",
      "word_count": 149
    }
  ]
}
```
