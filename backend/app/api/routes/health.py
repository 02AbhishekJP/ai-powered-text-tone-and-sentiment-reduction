"""Health check endpoint for monitoring and deployment readiness probes."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database import get_db
from app.schemas.common import HealthResponse

router = APIRouter(tags=["System"])


@router.get(
    "/health",
    response_model=HealthResponse,
    status_code=status.HTTP_200_OK,
    summary="Backend health and database connectivity check",
    description="Verifies that the FastAPI backend and database connection are healthy.",
)
def health_check(
    response: Response,
    db: Session = Depends(get_db),
) -> HealthResponse:
    settings = get_settings()
    db_status = "connected"
    overall_status = "ok"

    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        db_status = "unavailable"
        overall_status = "degraded"
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return HealthResponse(
        status=overall_status,
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.APP_ENV,
        database=db_status,
        ai_configured=settings.is_gemini_configured,
        timestamp=datetime.now(timezone.utc),
    )
