"""FastAPI application entrypoint, middleware, OpenAPI docs, and exception handlers."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
import html

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.api.routes import auth, health, submissions
from app.core.config import get_settings
from app.services.submission_service import SubmissionValidationError

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("textanalyzer.api")


class RequestSizeLimitMiddleware(BaseHTTPMiddleware):
    """Reject oversized payloads early before parsing large JSON bodies."""

    def __init__(self, app, max_body_bytes: int) -> None:
        super().__init__(app)
        self.max_body_bytes = max_body_bytes

    async def dispatch(self, request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                if int(content_length) > self.max_body_bytes:
                    return JSONResponse(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        content={
                            "detail": "Request payload exceeds the maximum allowed size.",
                            "error_code": "PAYLOAD_TOO_LARGE",
                        },
                    )
            except ValueError:
                return JSONResponse(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    content={
                        "detail": "Invalid Content-Length header.",
                        "error_code": "INVALID_HEADER",
                    },
                )

        if request.method in ("POST", "PUT", "PATCH"):
            body = await request.body()
            if len(body) > self.max_body_bytes:
                return JSONResponse(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    content={
                        "detail": "Request payload exceeds the maximum allowed size.",
                        "error_code": "PAYLOAD_TOO_LARGE",
                    },
                )

        return await call_next(request)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach standard HTTP security headers on every response."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy",
            "geolocation=(), microphone=(), camera=()",
        )
        return response


SWAGGER_DESCRIPTION = """
**TextAnalyzer AI** is an intelligent multi-text analysis platform built with FastAPI, PostgreSQL, and Google Gemini.

### Authentication & Swagger Testing Workflow
This API uses **HttpOnly JWT cookies** (`access_token`) paired with **double-submit CSRF protection** (`csrf_token` cookie + `X-CSRF-Token` header) for secure browser and Swagger sessions:

1. Call **`POST /api/v1/auth/register`** (or **`POST /api/v1/auth/login`**) using **Try it out**.
   Your browser automatically stores the HttpOnly `access_token` cookie and `csrf_token` cookie.
2. Copy the **`csrf_token`** field from the JSON response.
3. Click the **Authorize** button at the top right, paste the token into **`CsrfHeader (X-CSRF-Token)`**, and click **Authorize**.
4. You can now execute protected endpoints including **`POST /api/v1/submissions`**, **`GET /api/v1/submissions`**, **`GET /api/v1/submissions/{id}`**, **`GET /api/v1/auth/me`**, and **`POST /api/v1/auth/logout`**.

### Core Validation Rules
- Every submission must contain **exactly 10 texts**.
- Each text must contain **150 to 250 whitespace-separated words** (**1,500 to 2,500** total words).
- Every generated combined analysis is strictly validated to contain **at most 100 words**, including headings.
"""


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    logger.info(
        "Starting %s v%s in %s mode (Gemini configured: %s)",
        settings.APP_NAME,
        settings.APP_VERSION,
        settings.APP_ENV,
        settings.is_gemini_configured,
    )
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()

    application = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description=SWAGGER_DESCRIPTION.strip(),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
        swagger_ui_parameters={
            "persistAuthorization": True,
            "displayRequestDuration": True,
        },
    )

    # Middlewares wrap outermost-last: CORS must be outermost so preflights and
    # error responses (including 413) always receive Access-Control-Allow-Origin.
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        RequestSizeLimitMiddleware,
        max_body_bytes=settings.MAX_REQUEST_BODY_BYTES,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-CSRF-Token"],
        expose_headers=["Retry-After"],
    )

    # Register routers
    application.include_router(health.router)
    application.include_router(auth.router, prefix=settings.API_V1_PREFIX)
    application.include_router(submissions.router, prefix=settings.API_V1_PREFIX)

    @application.get("/", include_in_schema=False)
    def root(request: Request):
        frontend_app = (
            settings.FRONTEND_APP_URL.strip()
            or settings.FRONTEND_URL.strip()
            or "http://localhost:5173"
        )
        accept = request.headers.get("accept", "")
        if "text/html" in accept.lower():
            safe_url = html.escape(frontend_app, quote=True)
            safe_name = html.escape(settings.APP_NAME)
            safe_ver = html.escape(settings.APP_VERSION)
            page_html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{safe_name} — Backend API</title>
  <style>
    body {{ font-family: Inter, system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 32px 16px; }}
    .card {{ max-width: 560px; margin: 48px auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; box-shadow: 0 4px 12px rgba(15,23,42,0.06); }}
    .badge {{ display: inline-block; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; border-radius: 9999px; padding: 4px 12px; font-size: 12px; font-weight: 600; }}
    h1 {{ margin: 16px 0 8px; font-size: 22px; }}
    p {{ color: #475569; line-height: 1.6; font-size: 14px; margin: 0 0 24px; }}
    .links {{ display: grid; gap: 10px; }}
    a {{ display: block; text-decoration: none; padding: 11px 16px; border-radius: 10px; font-size: 14px; font-weight: 600; text-align: center; }}
    .primary {{ background: #4f46e5; color: #fff; }}
    .secondary {{ background: #f8fafc; color: #0f172a; border: 1px solid #e2e8f0; }}
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">API Online · v{safe_ver}</span>
    <h1>{safe_name} Backend Service</h1>
    <p>This Render URL hosts the FastAPI backend API. Open the web application below to sign in and analyze texts, or inspect the interactive API docs.</p>
    <div class="links">
      <a class="primary" href="{safe_url}">Open TextAnalyzer AI Web App</a>
      <a class="secondary" href="/docs">Swagger / OpenAPI Documentation (/docs)</a>
      <a class="secondary" href="/redoc">ReDoc Reference (/redoc)</a>
      <a class="secondary" href="/health">Health Check JSON (/health)</a>
    </div>
  </main>
</body>
</html>"""
            return HTMLResponse(content=page_html)

        return {
            "service": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "frontend": frontend_app,
            "docs": "/docs",
            "health": "/health",
        }

    @application.exception_handler(SubmissionValidationError)
    async def submission_validation_exception_handler(
        _request: Request,
        exc: SubmissionValidationError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": exc.detail,
                "error_code": "VALIDATION_ERROR",
                "errors": exc.errors,
            },
        )

    @application.exception_handler(RequestValidationError)
    async def request_validation_exception_handler(
        _request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        formatted_errors = []
        for err in exc.errors():
            loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
            msg = str(err.get("msg", "Invalid input."))
            if msg.startswith("Value error, "):
                msg = msg[len("Value error, ") :]
            formatted_errors.append(
                {
                    "field": loc or "request",
                    "message": msg,
                }
            )
        summary = formatted_errors[0]["message"] if formatted_errors else "Validation error."
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": summary,
                "error_code": "VALIDATION_ERROR",
                "errors": formatted_errors,
            },
        )

    @application.exception_handler(HTTPException)
    async def http_exception_handler(
        _request: Request,
        exc: HTTPException,
    ) -> JSONResponse:
        code_map = {
            400: "BAD_REQUEST",
            401: "UNAUTHORIZED",
            403: "FORBIDDEN",
            404: "NOT_FOUND",
            409: "CONFLICT",
            422: "VALIDATION_ERROR",
            429: "RATE_LIMIT_EXCEEDED",
            500: "INTERNAL_SERVER_ERROR",
            502: "BAD_GATEWAY",
            503: "SERVICE_UNAVAILABLE",
            504: "GATEWAY_TIMEOUT",
        }
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": str(exc.detail),
                "error_code": code_map.get(exc.status_code, "HTTP_ERROR"),
            },
            headers=exc.headers,
        )

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(
        _request: Request,
        exc: Exception,
    ) -> JSONResponse:
        logger.exception("Unhandled server error (%s)", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "detail": "An unexpected internal server error occurred.",
                "error_code": "INTERNAL_SERVER_ERROR",
            },
        )

    return application


app = create_app()
